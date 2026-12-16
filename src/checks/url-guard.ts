import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

export class UrlNotAllowedError extends Error {}

const blocked = new BlockList();
const v4: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];
const v6: [string, number][] = [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96], // NAT64
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
];
for (const [address, prefix] of v4) blocked.addSubnet(address, prefix, "ipv4");
for (const [address, prefix] of v6) blocked.addSubnet(address, prefix, "ipv6");

/** True for loopback, private, link-local, reserved and other non-public addresses. */
export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return true;
  return blocked.check(address, family === 4 ? "ipv4" : "ipv6");
}

/**
 * Checks a monitor URL: http(s) only, no credentials, and every address the
 * host resolves to must be public. Also used by the worker (including after
 * redirects), which must re-check at connect time because DNS can change.
 */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlNotAllowedError("Not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UrlNotAllowedError("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw new UrlNotAllowedError("URLs with a username or password are not allowed");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true })).map((entry) => entry.address);
    } catch {
      throw new UrlNotAllowedError("Could not resolve that host");
    }
  }
  if (addresses.length === 0 || addresses.some(isBlockedAddress)) {
    throw new UrlNotAllowedError("Private and internal addresses are not allowed");
  }
  return url;
}
