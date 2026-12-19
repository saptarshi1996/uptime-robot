import net from "node:net";
import { failed, type ProbeResult } from "./probe.js";
import { parseTcpTarget } from "./target.js";
import { resolvePublic } from "./url-guard.js";

/** Up when a TCP connection to host:port opens within the timeout. Never throws. */
export async function tcpProbe(target: string, timeoutMs: number): Promise<ProbeResult> {
  try {
    const { host, port } = parseTcpTarget(target);
    const started = performance.now();
    const address = await resolvePublic(host);
    const resolved = performance.now();
    await new Promise<void>((resolve, reject) => {
      const socket = net.connect({ host: address, port, timeout: timeoutMs });
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("timeout", () => {
        socket.destroy();
        reject(Object.assign(new Error(`No connection within ${timeoutMs} ms`), { code: "ETIMEDOUT" }));
      });
      socket.once("error", reject);
    });
    const done = performance.now();
    return {
      up: true,
      statusCode: null,
      error: null,
      dnsMs: Math.round(resolved - started),
      tcpMs: Math.round(done - resolved),
      tlsMs: null,
      firstByteMs: null,
      downloadMs: null,
      totalMs: Math.round(done - started),
    };
  } catch (error) {
    return failed(error);
  }
}
