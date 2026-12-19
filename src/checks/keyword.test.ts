import { describe, expect, it } from "vitest";
import { containsKeyword } from "./keyword.js";

describe("containsKeyword", () => {
  it("matches regardless of case", () => {
    expect(containsKeyword("<h1>Example Domain</h1>", "example domain")).toBe(true);
    expect(containsKeyword("<h1>example domain</h1>", "EXAMPLE")).toBe(true);
  });

  it("is false when the text is absent", () => {
    expect(containsKeyword("<h1>Hello</h1>", "goodbye")).toBe(false);
  });

  it("treats the keyword as plain text, not a pattern", () => {
    expect(containsKeyword("price (USD) 5.00", "(USD) 5.00")).toBe(true);
    expect(containsKeyword("abc", "a.c")).toBe(false);
  });
});
