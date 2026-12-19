import { describe, expect, it } from "vitest";
import { certificateRenewed, daysUntil, sslWarningLevel } from "./ssl-warning.js";

describe("sslWarningLevel", () => {
  it("stays quiet while there is plenty of time", () => {
    expect(sslWarningLevel(60, null)).toBeNull();
    expect(sslWarningLevel(15, null)).toBeNull();
  });

  it("warns at 14 days, then at 3, each once", () => {
    expect(sslWarningLevel(14, null)).toBe(14);
    expect(sslWarningLevel(10, 14)).toBeNull();
    expect(sslWarningLevel(3, 14)).toBe(3);
    expect(sslWarningLevel(1, 3)).toBeNull();
  });

  it("sends only the closest warning when a threshold was missed", () => {
    expect(sslWarningLevel(2, null)).toBe(3);
  });

  it("keeps warning-worthy status for expired certificates, once", () => {
    expect(sslWarningLevel(-5, 3)).toBeNull();
    expect(sslWarningLevel(-5, null)).toBe(3);
  });
});

describe("certificateRenewed", () => {
  const day = 24 * 60 * 60 * 1000;
  const expiry = new Date("2027-03-01T00:00:00Z");

  it("is true when the new expiry is later", () => {
    expect(certificateRenewed(expiry, new Date(expiry.getTime() + 60 * day))).toBe(true);
  });

  it("ignores small differences and unknown dates", () => {
    expect(certificateRenewed(expiry, new Date(expiry.getTime() + 1000))).toBe(false);
    expect(certificateRenewed(null, expiry)).toBe(false);
    expect(certificateRenewed(expiry, null)).toBe(false);
  });
});

describe("daysUntil", () => {
  it("rounds down to whole days", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    expect(daysUntil(new Date("2026-12-22T12:00:00Z"), now)).toBe(3);
    expect(daysUntil(new Date("2026-12-18T00:00:00Z"), now)).toBe(-1);
  });
});
