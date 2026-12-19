import net from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { tcpProbe } from "./tcp.js";

// Local addresses are blocked in real use, so let the lookup through for the test.
vi.mock("./url-guard.js", () => ({ resolvePublic: async () => "127.0.0.1", UrlNotAllowedError: class extends Error {} }));

let server: net.Server;
let port: number;

beforeAll(async () => {
  server = net.createServer((socket) => socket.end()).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  port = (server.address() as net.AddressInfo).port;
});
afterAll(() => void server.close());

describe("tcpProbe", () => {
  it("is up with timings when the port accepts connections", async () => {
    const result = await tcpProbe(`localhost:${port}`, 2000);
    expect(result.up).toBe(true);
    expect(result.tcpMs).not.toBeNull();
    expect(result.totalMs).not.toBeNull();
    expect(result.statusCode).toBeNull();
  });

  it("is down when nothing is listening", async () => {
    const closed = await new Promise<number>((resolve) => {
      const probe = net.createServer().listen(0, "127.0.0.1", () => {
        const free = (probe.address() as net.AddressInfo).port;
        probe.close(() => resolve(free));
      });
    });
    const result = await tcpProbe(`localhost:${closed}`, 2000);
    expect(result.up).toBe(false);
    expect(result.error).toContain("ECONNREFUSED");
  });

  it("is down for a malformed target without throwing", async () => {
    const result = await tcpProbe("not a target", 1000);
    expect(result.up).toBe(false);
  });
});
