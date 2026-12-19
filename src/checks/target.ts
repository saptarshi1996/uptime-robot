import { isIP } from "node:net";
import { UrlNotAllowedError } from "./url-guard.js";

const HOSTNAME = /^(?=.{1,253}$)[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;

const checkHost = (host: string) => {
  if (!isIP(host) && !HOSTNAME.test(host)) throw new UrlNotAllowedError("Not a valid host name");
};

/** Reads "host:port" or "[ipv6]:port". */
export function parseTcpTarget(raw: string): { host: string; port: number } {
  const match = /^(?:\[([^\]]+)\]|([^:\s]+)):(\d{1,5})$/.exec(raw.trim());
  if (!match) throw new UrlNotAllowedError("Use host:port, for example example.com:5432");
  const host = match[1] ?? match[2];
  const port = Number(match[3]);
  if (port < 1 || port > 65535) throw new UrlNotAllowedError("Port must be between 1 and 65535");
  checkHost(host);
  return { host, port };
}

/** Reads a bare host name or IP address. */
export function parsePingTarget(raw: string): string {
  const host = raw.trim();
  checkHost(host);
  return host;
}
