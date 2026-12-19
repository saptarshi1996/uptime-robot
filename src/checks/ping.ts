import { execFile } from "node:child_process";
import { failed, type ProbeResult } from "./probe.js";
import { parsePingTarget } from "./target.js";
import { resolvePublic } from "./url-guard.js";

/** Round-trip time in ms from the output of `ping`, or null if there is none. */
export function parsePingOutput(output: string): number | null {
  const match = /time[=<]\s*([\d.]+)\s*ms/i.exec(output);
  return match ? Number(match[1]) : null;
}

/**
 * One ICMP echo, using the system `ping` command (Node has no raw sockets).
 * IPv4 only. The command gets the resolved address, never the raw input.
 */
export async function pingProbe(target: string, timeoutMs: number): Promise<ProbeResult> {
  try {
    const address = await resolvePublic(parsePingTarget(target), 4);
    const output = await new Promise<string>((resolve, reject) => {
      execFile("ping", ["-c", "1", address], { timeout: timeoutMs }, (error, stdout) => {
        if (!error) return resolve(stdout);
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          return reject(new Error("The ping command is not installed on the server"));
        }
        reject(Object.assign(new Error(error.killed ? `No reply within ${timeoutMs} ms` : "No reply"), { code: "NOREPLY" }));
      });
    });
    const rtt = parsePingOutput(output);
    if (rtt === null) throw new Error("Could not read the ping result");
    return {
      up: true,
      statusCode: null,
      error: null,
      dnsMs: null,
      tcpMs: null,
      tlsMs: null,
      firstByteMs: null,
      downloadMs: null,
      totalMs: Math.round(rtt),
    };
  } catch (error) {
    return failed(error);
  }
}
