import { describe, expect, it } from "vitest";
import { HEARTBEAT_GRACE, heartbeatResult } from "./heartbeat.js";

const now = new Date("2026-12-19T12:00:00Z");
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

describe("heartbeatResult", () => {
  it("is up when the last ping is within the interval", () => {
    expect(heartbeatResult(ago(30), ago(9999), 60, now).up).toBe(true);
  });

  it("allows a late ping within the grace period", () => {
    expect(heartbeatResult(ago(60 * HEARTBEAT_GRACE), ago(9999), 60, now).up).toBe(true);
    expect(heartbeatResult(ago(60 * HEARTBEAT_GRACE + 1), ago(9999), 60, now).up).toBe(false);
  });

  it("reports how long it has been quiet", () => {
    const result = heartbeatResult(ago(10 * 60), ago(9999), 60, now);
    expect(result.up).toBe(false);
    expect(result.error).toBe("No heartbeat for 10 min");
  });

  it("counts from creation until the first ping arrives", () => {
    expect(heartbeatResult(null, ago(20), 60, now).up).toBe(true);
    expect(heartbeatResult(null, ago(600), 60, now).up).toBe(false);
  });
});
