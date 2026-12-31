import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import {
  AnalysisError,
  analysisFiles,
  hasSilentOmission,
  parseAnalysis,
  promptFor,
  sourcePages,
} from "./format.ts";

export { AnalysisError };

const transport = process.env.ANALYSIS_TRANSPORT ?? "ssh";
if (transport !== "ssh" && transport !== "local") throw new Error("Invalid ANALYSIS_TRANSPORT.");
if (transport === "local" && process.getuid?.() === 0) {
  throw new Error("Run local analysis as an unprivileged service account.");
}

const extractArgs = [
  "--no-new-privs /usr/bin/bwrap --unshare-all --die-with-parent",
  "--ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --dev /dev --tmpfs /tmp",
  "-- /usr/bin/prlimit --as=536870912 --cpu=10 -- /usr/bin/timeout -k 2 15",
  "/usr/bin/pdftotext -layout -enc UTF-8 - -",
].flatMap((group) => group.split(" "));

const extractText = `cd / && exec runuser -u cvreflow -- /usr/bin/setpriv ${extractArgs.join(" ")}`;

const codex = [
  "exec timeout -k 3 150 codex-cv exec --json --ephemeral --sandbox read-only --web-search disabled",
  `--output-schema /workspace/cv-reflow/${analysisFiles.schema}`,
  `-c 'model_instructions_file="/workspace/cv-reflow/${analysisFiles.instructions}"'`,
  "--no-subagents --no-read-memories --disable shell_tool --disable apps --disable hooks --disable multi_agent",
  `--color never -c 'history.persistence="none"' -c 'log_dir="/tmp"' -c 'sqlite_home="/tmp"' -`,
].join(" ");

export type AnalysisStage = "extract" | "connect" | "analyze" | "save";
type Report = (stage: AnalysisStage) => void;

type Operation = "extract" | "infer";

function startProcess(operation: Operation, signal: AbortSignal) {
  const stdio: ["pipe", "pipe", "ignore"] = ["pipe", "pipe", "ignore"];
  const options = { signal, windowsHide: true, stdio };
  if (transport === "local") {
    const local = { ...options, cwd: "/", env: { PATH: "/usr/bin:/bin", LANG: "C.UTF-8" } };
    return operation === "extract"
      ? spawn("/usr/bin/setpriv", extractArgs, local)
      : spawn("/usr/bin/sudo", ["-n", "/usr/local/sbin/cv-reflow-infer"], local);
  }
  return spawn(
    "ssh",
    [
      "-T",
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=10",
      "-o",
      "ServerAliveInterval=15",
      "-o",
      "ServerAliveCountMax=2",
      "vps70",
      operation === "extract" ? extractText : codex,
    ],
    options,
  );
}

function run(operation: Operation, input: Buffer | string, signal: AbortSignal, report: Report) {
  signal.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const child = startProcess(operation, signal);
    let output = "";
    let completed = false;
    let size = 0;
    child.on("error", reject);
    child.stdin.on("error", () => child.kill());
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      size += Buffer.byteLength(chunk);
      if (size > 512_000) {
        child.kill();
        reject(
          operation === "extract"
            ? new AnalysisError(422, "too_much_text")
            : new AnalysisError(502, "invalid_analysis"),
        );
      } else if (operation === "extract") output += chunk;
    });
    if (operation === "infer") {
      const events = createInterface({ input: child.stdout, crlfDelay: Infinity });
      events.on("line", (line) => {
        if (!line.trim() || signal.aborted || child.killed) return;
        try {
          const event = JSON.parse(line);
          if (event.type === "turn.started") report("analyze");
          if (event.type === "item.completed" && event.item?.type === "agent_message")
            output = event.item.text;
          if (event.type === "turn.completed") completed = true;
        } catch {
          child.kill();
          reject(new AnalysisError(502, "invalid_analysis"));
        }
      });
    }
    child.on("close", (code) => {
      if (code === 0 && (operation === "extract" || completed)) resolve(output);
      else if (code === 124 || code === 137) reject(new AnalysisError(504, "timeout"));
      else if (operation === "extract" && code === 1) reject(new AnalysisError(422, "invalid_pdf"));
      else reject(new AnalysisError(503, "analysis_unavailable"));
    });
    child.stdin.end(input);
  });
}

type Transport<Input> = (input: Input, signal: AbortSignal, report: Report) => Promise<string>;

export function createAnalyzer(extract: Transport<Buffer>, infer: Transport<string>) {
  return async (pdf: Buffer, signal: AbortSignal, report: Report) => {
    const content = await extract(pdf, signal, report);
    const pages = sourcePages(content);
    if (!pages.some((page) => page.length)) throw new AnalysisError(422, "no_text");
    if (content.length > 65_000 || pages.length > 50) throw new AnalysisError(422, "too_much_text");
    report("connect");
    const input = promptFor(pages);
    for (let attempt = 0; attempt < 2; attempt++) {
      signal.throwIfAborted();
      const output = await infer(input, signal, report);
      try {
        const result = parseAnalysis(output, pages);
        if (!hasSilentOmission(result, pages)) return result;
      } catch (error) {
        if (error instanceof AnalysisError) throw error;
        throw new AnalysisError(502, "invalid_analysis");
      }
    }
    throw new AnalysisError(502, "invalid_analysis");
  };
}

export const analyzePdf = createAnalyzer(run.bind(null, "extract"), run.bind(null, "infer"));
