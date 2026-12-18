import type { Job } from "bullmq";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChecksProcessor, FAILURE_THRESHOLD } from "./checks.processor.js";
import type { ProbeResult } from "./probe.js";

const probeMock = vi.hoisted(() => vi.fn());
vi.mock("./probe.js", () => ({ probe: probeMock }));

const UP: ProbeResult = {
  up: true,
  statusCode: 200,
  error: null,
  dnsMs: 1,
  tcpMs: 1,
  tlsMs: 1,
  firstByteMs: 1,
  downloadMs: 1,
  totalMs: 4,
};
const DOWN: ProbeResult = { ...UP, up: false, statusCode: 503, error: "HTTP 503" };

type Where = { id?: string; status?: { not: string }; failureCount?: { gte: number } };
type Data = { status?: string; failureCount?: number | { increment: number } };

// Just enough of Prisma, kept in memory, for the processor's queries.
function setup(options: { verified?: boolean } = {}) {
  const monitor = {
    id: "m1",
    name: "Site",
    url: "https://example.com",
    timeoutMs: 1000,
    status: "PENDING",
    failureCount: 0,
    user: { email: "me@example.test", emailVerifiedAt: options.verified === false ? null : new Date() },
  };
  const incidents: { id: string; startedAt: Date; resolvedAt: Date | null; cause: string | null }[] = [];
  const checks: unknown[] = [];

  const prisma = {
    monitor: {
      findUnique: async () => ({ ...monitor }),
      updateMany: async ({ where, data }: { where: Where; data: Data }) => {
        if (where.status?.not === monitor.status) return { count: 0 };
        if (where.failureCount && monitor.failureCount < where.failureCount.gte) return { count: 0 };
        if (typeof data.failureCount === "object") monitor.failureCount += data.failureCount.increment;
        else if (data.failureCount !== undefined) monitor.failureCount = data.failureCount;
        if (data.status) monitor.status = data.status;
        return { count: 1 };
      },
    },
    check: { create: async ({ data }: { data: unknown }) => void checks.push(data) },
    incident: {
      create: async ({ data }: { data: { cause: string | null } }) => {
        // Mirrors the partial unique index: one open incident per monitor.
        if (incidents.some((i) => i.resolvedAt === null)) throw new Error("unique violation");
        incidents.push({ id: `i${incidents.length}`, startedAt: new Date(Date.now() - 120_000), resolvedAt: null, cause: data.cause });
      },
      findFirst: async () => incidents.find((i) => i.resolvedAt === null) ?? null,
      updateMany: async ({ where, data }: { where: { id: string }; data: { resolvedAt: Date } }) => {
        const open = incidents.find((i) => i.id === where.id && i.resolvedAt === null);
        if (!open) return { count: 0 };
        open.resolvedAt = data.resolvedAt;
        return { count: 1 };
      },
    },
  };
  const sent: { to: string; subject: string }[] = [];
  const mail = { send: async (email: { to: string; subject: string }) => void sent.push(email) };
  const config = { get: () => "http://localhost:5173" };
  const scheduler = { unschedule: vi.fn(), syncAll: vi.fn() };

  const processor = new ChecksProcessor(prisma as never, scheduler as never, mail as never, config as never);
  const run = async (result: ProbeResult) => {
    probeMock.mockResolvedValueOnce(result);
    await processor.process({ name: "check", data: { monitorId: "m1" } } as Job);
  };
  return { monitor, incidents, checks, sent, run, scheduler };
}

beforeEach(() => probeMock.mockReset());

describe("check results", () => {
  it("marks the monitor UP and stores the check", async () => {
    const t = setup();
    await t.run(UP);
    expect(t.monitor.status).toBe("UP");
    expect(t.checks).toHaveLength(1);
    expect(t.sent).toHaveLength(0);
  });

  it(`stays out of DOWN until ${FAILURE_THRESHOLD} failures in a row`, async () => {
    const t = setup();
    await t.run(DOWN);
    await t.run(DOWN);
    expect(t.monitor.status).toBe("PENDING");
    expect(t.incidents).toHaveLength(0);
    await t.run(DOWN);
    expect(t.monitor.status).toBe("DOWN");
    expect(t.incidents).toHaveLength(1);
    expect(t.incidents[0].cause).toBe("HTTP 503");
  });

  it("restarts the count when a check succeeds in between", async () => {
    const t = setup();
    await t.run(DOWN);
    await t.run(DOWN);
    await t.run(UP);
    await t.run(DOWN);
    await t.run(DOWN);
    expect(t.monitor.status).toBe("UP");
    expect(t.incidents).toHaveLength(0);
  });
});

describe("incidents and alerts", () => {
  it("sends one down email, however long the outage lasts", async () => {
    const t = setup();
    for (let i = 0; i < 6; i++) await t.run(DOWN);
    expect(t.incidents).toHaveLength(1);
    expect(t.sent.map((e) => e.subject)).toEqual(["Down: Site"]);
  });

  it("resolves the incident and sends a recovery email", async () => {
    const t = setup();
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    await t.run(UP);
    expect(t.monitor.status).toBe("UP");
    expect(t.monitor.failureCount).toBe(0);
    expect(t.incidents[0].resolvedAt).not.toBeNull();
    expect(t.sent.map((e) => e.subject)).toEqual(["Down: Site", "Recovered: Site"]);
  });

  it("sends nothing on recovery when no incident was open", async () => {
    const t = setup();
    await t.run(DOWN);
    await t.run(UP);
    expect(t.sent).toHaveLength(0);
  });

  it("records incidents but sends no email to an unverified owner", async () => {
    const t = setup({ verified: false });
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    await t.run(UP);
    expect(t.incidents).toHaveLength(1);
    expect(t.sent).toHaveLength(0);
  });
});

describe("skipped checks", () => {
  it("does not probe a paused monitor", async () => {
    const t = setup();
    t.monitor.status = "PAUSED";
    await t.run(DOWN);
    expect(probeMock).not.toHaveBeenCalled();
    expect(t.checks).toHaveLength(0);
  });

  it("removes the scheduler of a monitor that no longer exists", async () => {
    const t = setup();
    const prisma = { monitor: { findUnique: async () => null } };
    const orphan = new ChecksProcessor(prisma as never, t.scheduler as never, {} as never, { get: () => "" } as never);
    await orphan.process({ name: "check", data: { monitorId: "gone" } } as Job);
    expect(t.scheduler.unschedule).toHaveBeenCalledWith("gone");
  });
});
