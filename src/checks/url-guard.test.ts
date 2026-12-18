import { describe, expect, it } from "vitest";
import { assertPublicUrl, isBlockedAddress, UrlNotAllowedError } from "./url-guard.js";

describe("isBlockedAddress", () => {
  it.each([
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "not-an-ip",
  ])("blocks %s", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(["1.1.1.1", "8.8.8.8", "172.32.0.1", "93.184.216.34", "2606:4700:4700::1111"])(
    "allows %s",
    (address) => {
      expect(isBlockedAddress(address)).toBe(false);
    },
  );
});

describe("assertPublicUrl", () => {
  it.each([
    ["not a url", "Not a valid URL"],
    ["ftp://1.1.1.1/", "Only http and https"],
    ["file:///etc/passwd", "Only http and https"],
    ["http://user:pass@1.1.1.1/", "username or password"],
    ["http://127.0.0.1:3000/", "Private and internal"],
    ["http://[::1]/", "Private and internal"],
    ["http://[::ffff:127.0.0.1]/", "Private and internal"],
    ["http://169.254.169.254/latest/meta-data", "Private and internal"],
    ["http://2130706433/", "Private and internal"],
    ["http://0x7f.0.0.1/", "Private and internal"],
  ])("rejects %s", async (url, message) => {
    const error = await assertPublicUrl(url).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UrlNotAllowedError);
    expect((error as Error).message).toContain(message);
  });

  it("accepts public IP addresses without a lookup", async () => {
    await expect(assertPublicUrl("https://1.1.1.1/path")).resolves.toBeInstanceOf(URL);
    await expect(assertPublicUrl("http://[2606:4700:4700::1111]/")).resolves.toBeInstanceOf(URL);
  });
});
