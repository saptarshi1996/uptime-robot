import { isIP } from "node:net";
import tls from "node:tls";
import { safeLookup } from "./url-guard.js";

const TIMEOUT_MS = 10_000;

/** When the certificate of an https URL expires, or null for other URLs. */
export function sslExpiry(url: URL): Promise<Date | null> {
  if (url.protocol !== "https:") return Promise.resolve(null);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host,
        port: Number(url.port) || 443,
        servername: isIP(host) ? undefined : host,
        // An expired or self-signed certificate is still worth reading.
        rejectUnauthorized: false,
        lookup: safeLookup,
        timeout: TIMEOUT_MS,
      },
      () => {
        const validTo = socket.getPeerCertificate().valid_to;
        socket.end();
        resolve(validTo ? new Date(validTo) : null);
      },
    );
    socket.on("timeout", () => socket.destroy(new Error("TLS connection timed out")));
    socket.on("error", reject);
  });
}
