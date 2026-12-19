import { describe, expect, it } from "vitest";
import { parsePingTarget, parseTcpTarget } from "./target.js";
import { UrlNotAllowedError } from "./url-guard.js";

describe("parseTcpTarget", () => {
  it("reads host:port", () => {
    expect(parseTcpTarget("example.com:5432")).toEqual({ host: "example.com", port: 5432 });
    expect(parseTcpTarget(" 1.1.1.1:53 ")).toEqual({ host: "1.1.1.1", port: 53 });
    expect(parseTcpTarget("[2606:4700:4700::1111]:443")).toEqual({ host: "2606:4700:4700::1111", port: 443 });
  });

  it.each(["example.com", "example.com:", "example.com:0", "example.com:65536", "http://example.com:80", "exa mple.com:80", "-bad.com:80", "a..b:80", ":80"])(
    "rejects %s",
    (value) => {
      expect(() => parseTcpTarget(value)).toThrow(UrlNotAllowedError);
    },
  );
});

describe("parsePingTarget", () => {
  it("accepts host names and IP addresses", () => {
    expect(parsePingTarget("example.com")).toBe("example.com");
    expect(parsePingTarget("8.8.8.8")).toBe("8.8.8.8");
  });

  it.each(["", "-c 100 example.com", "example.com;ls", "$(id)", "a b", "http://example.com", "-example.com", "example.com:80"])(
    "rejects %j",
    (value) => {
      expect(() => parsePingTarget(value)).toThrow(UrlNotAllowedError);
    },
  );
});
