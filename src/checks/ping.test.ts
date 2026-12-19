import { describe, expect, it } from "vitest";
import { parsePingOutput } from "./ping.js";

describe("parsePingOutput", () => {
  it("reads the Linux output", () => {
    expect(parsePingOutput("64 bytes from 1.1.1.1: icmp_seq=1 ttl=57 time=48.4 ms\n")).toBe(48.4);
  });

  it("reads the macOS output", () => {
    expect(parsePingOutput("64 bytes from 1.1.1.1: icmp_seq=0 ttl=58 time=45.002 ms")).toBe(45.002);
  });

  it("reads sub-millisecond replies", () => {
    expect(parsePingOutput("64 bytes from 10.0.0.1: icmp_seq=1 ttl=64 time<1 ms")).toBe(1);
  });

  it("is null without a reply", () => {
    expect(parsePingOutput("Request timeout for icmp_seq 0")).toBeNull();
  });
});
