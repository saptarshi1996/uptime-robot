import { describe, expect, it } from "vitest";
import { downEmail, formatDuration, recoveryEmail } from "./alert-emails.js";

const monitor = { id: "abc", name: "My blog", url: "https://blog.example.com" };

describe("formatDuration", () => {
  it.each([
    [0, "1 min"],
    [29_000, "1 min"],
    [5 * 60_000, "5 min"],
    [59 * 60_000, "59 min"],
    [60 * 60_000, "1 h 0 min"],
    [135 * 60_000, "2 h 15 min"],
    [26 * 60 * 60_000, "1 d 2 h"],
  ])("%d ms is %s", (ms, text) => {
    expect(formatDuration(ms)).toBe(text);
  });
});

describe("alert emails", () => {
  it("names the monitor, cause and a link in the down email", () => {
    const email = downEmail("me@example.test", monitor, "HTTP 503", "http://localhost:5173/");
    expect(email.to).toBe("me@example.test");
    expect(email.subject).toBe("Down: My blog");
    expect(email.text).toContain("Cause: HTTP 503");
    expect(email.text).toContain("http://localhost:5173/monitors/abc");
  });

  it("says Unknown when there is no cause", () => {
    expect(downEmail("me@example.test", monitor, null, "http://x").text).toContain("Cause: Unknown");
  });

  it("reports how long the monitor was down on recovery", () => {
    const email = recoveryEmail("me@example.test", monitor, 7 * 60_000, "http://localhost:5173");
    expect(email.subject).toBe("Recovered: My blog");
    expect(email.text).toContain("back up after 7 min");
  });
});
