import dns from "node:dns";
import { lookup } from "node:dns/promises";
import { BlockList, isIP, type LookupFunction } from "node:net";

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
 * Resolves a host and returns an address to connect to, throwing unless every
 * address it resolves to is public. Connect to the returned address rather
 * than the name, so DNS cannot change between this check and the connection.
 */
export async function resolvePublic(host: string, family?: 4 | 6): Promise<string> {
  let addresses: string[];
  if (isIP(host)) {
    addresses = [host];
  } else {
    try {
      addresses = (await lookup(host, { all: true, family })).map((entry) => entry.address);
    } catch {
      throw new UrlNotAllowedError("Could not resolve that host");
    }
  }
  if (addresses.length === 0 || addresses.some(isBlockedAddress)) {
    throw new UrlNotAllowedError("Private and internal addresses are not allowed");
  }
  if (family && isIP(host) && isIP(host) !== family) {
    throw new UrlNotAllowedError("Expected an IPv4 address");
  }
  return addresses[0];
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
  await resolvePublic(url.hostname.replace(/^\[|\]$/g, ""));
  return url;
}

/**
 * DNS lookup for sockets: refuses to connect when the host resolves to a
 * non-public address. This is the check that holds even if DNS changes after
 * the URL was validated, and it applies to every redirect hop.
 */
export const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, options, (error, address, family) => {
    if (!error) {
      const addresses = Array.isArray(address) ? address.map((entry) => entry.address) : [address];
      if (addresses.some(isBlockedAddress)) {
        error = Object.assign(new Error("Private and internal addresses are not allowed"), {
          code: "EBLOCKED",
        }) as NodeJS.ErrnoException;
      }
    }
    // The callback type depends on options.all, which TypeScript cannot follow here.
    (callback as (...args: unknown[]) => void)(error, address, family);
  });
};
