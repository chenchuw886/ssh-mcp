import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const options = [
  "-n", "-T", "-x",
  "-o", "BatchMode=yes",
  "-o", "StrictHostKeyChecking=yes",
  "-o", "ConnectTimeout=5",
  "-o", "ClearAllForwardings=yes",
  "-o", "ForwardAgent=no",
  "-o", "PermitLocalCommand=no",
  "-o", "RemoteCommand=none",
];

async function probe(alias, command) {
  try {
    const { stdout } = await execFileAsync("ssh", [...options, "--", alias, command], {
      encoding: "utf8",
      timeout: 12_000,
      maxBuffer: 16 * 1024,
      windowsHide: true,
    });
    return { ok: true, stdout };
  } catch (error) {
    if (error.code === "ENOENT") return { ok: false, reason: "ssh_not_found" };
    if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return { ok: false, reason: "output_limit" };
    if (error.killed) return { ok: false, reason: "timeout" };
    return { ok: false, reason: error.code === 255 ? "ssh_failed" : "remote_probe_failed" };
  }
}

export async function checkConnection(alias) {
  const result = await probe(alias, "true");
  return result.ok ? { ok: true, connected: true } : result;
}

export async function getHostInfo(alias) {
  const result = await probe(alias, "uname -sm");
  if (!result.ok) return result;

  const info = result.stdout.trim().match(/^([A-Za-z0-9._+-]{1,40})[ \t]+([A-Za-z0-9._+-]{1,40})$/);
  if (!info) return { ok: false, reason: "unexpected_output" };
  return { ok: true, os: info[1], architecture: info[2] };
}
