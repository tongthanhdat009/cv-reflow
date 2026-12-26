import { spawnSync } from "node:child_process";
import { z } from "zod";
import { analysisFiles, extracted } from "./format.ts";

const schema = JSON.stringify(z.toJSONSchema(extracted, { target: "draft-7" }));
const install = `cd /var/lib/cv-reflow-codex/workspace && exec runuser -u cv-reflow-codex -- sh -ec '
    test -s ${analysisFiles.instructions} && test -r ${analysisFiles.instructions} || {
      echo "Missing or unreadable Codex instructions: ${analysisFiles.instructions}" >&2
      exit 1
    }
    umask 077
    file=$(mktemp .cv-analysis.XXXXXXXX)
    trap "rm -f -- $file" EXIT
    cat > "$file"
    mv -fT "$file" ${analysisFiles.schema}
  '`;
const setup = spawnSync("ssh", ["-T", "-o", "BatchMode=yes", "vps70", install], {
  input: schema,
  timeout: 15000,
  stdio: ["pipe", "inherit", "inherit"],
});
if (setup.status !== 0) throw new Error(`Could not install ${analysisFiles.schema} on vps70.`);
console.info("Verified the VPS prompt and installed the CV output schema.");
