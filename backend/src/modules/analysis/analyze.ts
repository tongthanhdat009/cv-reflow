import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { AnalysisError, analysisFiles, parseAnalysis, promptFor, sourcePages } from "./format.ts";

export { AnalysisError };

const extractText = [
  "cd / && exec runuser -u cvreflow -- setpriv --no-new-privs bwrap --unshare-all --die-with-parent",
  "--ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --dev /dev --tmpfs /tmp",
  "-- /usr/bin/prlimit --as=536870912 --cpu=10 -- /usr/bin/timeout -k 2 15",
  "/usr/bin/pdftotext -raw -enc UTF-8 - -",
].join(" ");

const codex = [
  "exec timeout -k 3 150 codex-cv exec --json --ephemeral --sandbox read-only --web-search disabled",
  `--output-schema /workspace/cv-reflow/${analysisFiles.schema}`,
  `-c 'model_instructions_file="/workspace/cv-reflow/${analysisFiles.instructions}"'`,
  "--no-subagents --no-read-memories --disable shell_tool --disable apps --disable hooks --disable multi_agent",
  `--color never -c 'history.persistence="none"' -c 'log_dir="/tmp"' -c 'sqlite_home="/tmp"' -`,
].join(" ");

export type AnalysisStage = "extract" | "connect" | "analyze" | "save";
type Report = (stage: AnalysisStage) => void;

function remote(command: string, input: Buffer | string, signal: AbortSignal, report: Report) {
  signal.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const ssh = spawn(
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
        command,
      ],
      { signal, windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
    );
    let output = "";
    let completed = false;
    let size = 0;
    ssh.on("error", reject);
    ssh.stdin.on("error", () => ssh.kill());
    ssh.stdout.setEncoding("utf8");
    ssh.stdout.on("data", (chunk: string) => {
      size += Buffer.byteLength(chunk);
      if (size > 512_000) {
        ssh.kill();
        reject(
          command === extractText
            ? new AnalysisError(422, "too_much_text")
            : new AnalysisError(502, "invalid_analysis"),
        );
      } else if (command === extractText) output += chunk;
    });
    if (command === codex) {
      const events = createInterface({ input: ssh.stdout, crlfDelay: Infinity });
      events.on("line", (line) => {
        if (!line.trim() || signal.aborted || ssh.killed) return;
        try {
          const event = JSON.parse(line);
          if (event.type === "turn.started") report("analyze");
          if (event.type === "item.completed" && event.item?.type === "agent_message")
            output = event.item.text;
          if (event.type === "turn.completed") completed = true;
        } catch {
          ssh.kill();
          reject(new AnalysisError(502, "invalid_analysis"));
        }
      });
    }
    ssh.on("close", (code) => {
      if (code === 0 && (command === extractText || completed)) resolve(output);
      else if (code === 124 || code === 137) reject(new AnalysisError(504, "timeout"));
      else if (command === extractText && code === 1) reject(new AnalysisError(422, "invalid_pdf"));
      else reject(new AnalysisError(503, "analysis_unavailable"));
    });
    ssh.stdin.end(input);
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
    const output = await infer(promptFor(pages), signal, report);
    try {
      return parseAnalysis(output, pages);
    } catch (error) {
      if (error instanceof AnalysisError) throw error;
      throw new AnalysisError(502, "invalid_analysis");
    }
  };
}

export const analyzePdf = createAnalyzer(remote.bind(null, extractText), remote.bind(null, codex));
