import type { Job } from "bullmq";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChecksProcessor, FAILURE_THRESHOLD } from "./checks.processor.js";
import type { ProbeResult } from "./probe.js";

const probeMock = vi.hoisted(() => vi.fn());
const webhookMock = vi.hoisted(() => vi.fn());
vi.mock("./probe.js", () => ({ probe: probeMock }));
const sslMock = vi.hoisted(() => vi.fn());
vi.mock("../alerts/webhook.js", () => ({ sendWebhook: webhookMock }));
vi.mock("./ssl.js", () => ({ sslExpiry: sslMock }));
vi.mock("./url-guard.js", () => ({ assertPublicUrl: async (url: string) => new URL(url) }));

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
function setup(options: { verified?: boolean; webhook?: string } = {}) {
  const monitor = {
    id: "m1",
    name: "Site",
    url: "https://example.com",
    timeoutMs: 1000,
    status: "PENDING",
    failureCount: 0,
    type: "HTTP",
    keyword: null as string | null,
    intervalSeconds: 60,
    createdAt: new Date(),
    lastHeartbeatAt: null as Date | null,
    sslExpiresAt: null as Date | null,
    sslWarnLevel: null as number | null,
    user: { email: "me@example.test", emailVerifiedAt: options.verified === false ? null : new Date(),
      alertWebhookUrl: options.webhook ?? null,
    },
  };
  const incidents: { id: string; startedAt: Date; resolvedAt: Date | null; cause: string | null }[] = [];
  const checks: unknown[] = [];
  const maintenance = { active: false };

  const prisma = {
    monitor: {
      findUnique: async () => ({ ...monitor }),
      update: async ({ data }: { data: { sslExpiresAt: Date | null; sslWarnLevel: number | null } }) => {
        monitor.sslExpiresAt = data.sslExpiresAt;
        monitor.sslWarnLevel = data.sslWarnLevel;
      },
      updateMany: async ({ where, data }: { where: Where; data: Data }) => {
        if (where.status?.not === monitor.status) return { count: 0 };
        if (where.failureCount && monitor.failureCount < where.failureCount.gte) return { count: 0 };
        if (typeof data.failureCount === "object") monitor.failureCount += data.failureCount.increment;
        else if (data.failureCount !== undefined) monitor.failureCount = data.failureCount;
        if (data.status) monitor.status = data.status;
        return { count: 1 };
      },
    },
    maintenanceWindow: { findFirst: async () => (maintenance.active ? { id: "w1" } : null) },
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
  const runSsl = async (expiresAt: Date) => {
    sslMock.mockResolvedValueOnce(expiresAt);
    await processor.process({ name: "ssl", data: { monitorId: "m1" } } as Job);
  };
  const run = async (result: ProbeResult) => {
    probeMock.mockResolvedValueOnce(result);
    await processor.process({ name: "check", data: { monitorId: "m1" } } as Job);
  };
  return { monitor, incidents, checks, sent, run, runSsl, scheduler, processor, maintenance };
}

beforeEach(() => {
  probeMock.mockReset();
  webhookMock.mockReset();
  sslMock.mockReset();
});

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

describe("webhook alerts", () => {
  const webhook = "https://hooks.slack.com/services/T/B/x";

  it("posts to the webhook on down and on recovery", async () => {
    const t = setup({ webhook });
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    await t.run(UP);
    expect(webhookMock).toHaveBeenCalledTimes(2);
    expect(webhookMock.mock.calls[0][0]).toBe(webhook);
    expect(webhookMock.mock.calls[0][1]).toContain("Down: Site");
    expect(webhookMock.mock.calls[1][1]).toContain("Recovered: Site");
  });

  it("does nothing extra when no webhook is set", async () => {
    const t = setup();
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    expect(webhookMock).not.toHaveBeenCalled();
  });

  it("does not post for an unverified owner", async () => {
    const t = setup({ webhook, verified: false });
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    expect(webhookMock).not.toHaveBeenCalled();
  });

  it("still sends the email and keeps the incident when the webhook fails", async () => {
    webhookMock.mockRejectedValue(new Error("boom"));
    const t = setup({ webhook });
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    expect(t.incidents).toHaveLength(1);
    expect(t.sent.map((e) => e.subject)).toEqual(["Down: Site"]);
  });
});

describe("SSL expiry", () => {
  const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000 + 60_000);

  it("stores the expiry date without warning when far away", async () => {
    const t = setup();
    await t.runSsl(inDays(90));
    expect(t.monitor.sslExpiresAt).not.toBeNull();
    expect(t.sent).toHaveLength(0);
  });

  it("warns once at 14 days and once at 3 days", async () => {
    const t = setup();
    await t.runSsl(inDays(13));
    await t.runSsl(inDays(12));
    expect(t.sent.map((e) => e.subject)).toEqual(["SSL certificate expiring: Site"]);
    expect(t.monitor.sslWarnLevel).toBe(14);
    await t.runSsl(inDays(2));
    expect(t.sent).toHaveLength(2);
    expect(t.monitor.sslWarnLevel).toBe(3);
  });

  it("warns again for a renewed certificate that later nears expiry", async () => {
    const t = setup();
    await t.runSsl(inDays(2));
    await t.runSsl(inDays(90));
    expect(t.monitor.sslWarnLevel).toBeNull();
    await t.runSsl(inDays(10));
    expect(t.sent).toHaveLength(2);
  });

  it("does not mark a warning as sent for an unverified owner", async () => {
    const t = setup({ verified: false });
    await t.runSsl(inDays(2));
    expect(t.sent).toHaveLength(0);
    expect(t.monitor.sslWarnLevel).toBeNull();
  });
});

describe("heartbeat monitors", () => {
  it("counts a missing heartbeat as a failed check and never probes", async () => {
    const t = setup();
    t.monitor.type = "HEARTBEAT";
    t.monitor.lastHeartbeatAt = new Date(Date.now() - 60 * 60_000);
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.processor.process({ name: "check", data: { monitorId: "m1" } } as Job);
    expect(probeMock).not.toHaveBeenCalled();
    expect(t.incidents).toHaveLength(1);
    expect(t.incidents[0].cause).toContain("No heartbeat for");
  });

  it("stays up while pings keep arriving", async () => {
    const t = setup();
    t.monitor.type = "HEARTBEAT";
    t.monitor.lastHeartbeatAt = new Date();
    await t.processor.process({ name: "check", data: { monitorId: "m1" } } as Job);
    expect(t.monitor.status).toBe("UP");
  });
});

describe("maintenance windows", () => {
  it("keeps failed checks but does not count them or open an incident", async () => {
    const t = setup();
    t.maintenance.active = true;
    for (let i = 0; i < FAILURE_THRESHOLD + 2; i++) await t.run(DOWN);
    expect(t.checks).toHaveLength(FAILURE_THRESHOLD + 2);
    expect(t.monitor.failureCount).toBe(0);
    expect(t.monitor.status).toBe("PENDING");
    expect(t.incidents).toHaveLength(0);
    expect(t.sent).toHaveLength(0);
  });

  it("counts failures normally once the window is over", async () => {
    const t = setup();
    t.maintenance.active = true;
    await t.run(DOWN);
    await t.run(DOWN);
    t.maintenance.active = false;
    for (let i = 0; i < FAILURE_THRESHOLD; i++) await t.run(DOWN);
    expect(t.incidents).toHaveLength(1);
  });

  it("still marks a monitor UP when it recovers during a window", async () => {
    const t = setup();
    t.maintenance.active = true;
    await t.run(UP);
    expect(t.monitor.status).toBe("UP");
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
