import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../auth/auth.service.js";
import { MonitorsService } from "./monitors.service.js";

const user: AuthUser = { id: "u1", email: "me@example.test", verified: true };

function setup(monitor: { id: string; status: string; type?: string; heartbeatToken?: string } | null) {
  const prisma = {
    monitor: {
      findFirst: vi.fn(async ({ where }: { where: { id: string; userId: string } }) =>
        monitor && where.id === monitor.id && where.userId === user.id ? { ...monitor, url: "https://example.com", intervalSeconds: 60 } : null,
      ),
      create: vi.fn(async ({ data }: { data: object }) => ({ id: "new", ...data })),
      findUnique: vi.fn(async ({ where }: { where: { heartbeatToken: string } }) =>
        monitor && monitor.heartbeatToken === where.heartbeatToken ? monitor : null,
      ),
      update: vi.fn(async ({ data }: { data: object }) => ({ ...monitor, url: "https://example.com", intervalSeconds: 60, ...data })),
    },
    maintenanceWindow: { findMany: vi.fn(async () => []) },
    incident: { updateMany: vi.fn(async () => ({ count: 1 })) },
    check: { groupBy: vi.fn(async () => []), findFirst: vi.fn(async () => null) },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const scheduler = { schedule: vi.fn(), unschedule: vi.fn() };
  return { prisma, scheduler, service: new MonitorsService(prisma as never, scheduler as never) };
}

describe("MonitorsService", () => {
  it("does not let an unverified user create monitors", async () => {
    const { service, prisma } = setup(null);
    await expect(
      service.create({ ...user, verified: false }, { name: "x", type: "HTTP", url: "https://1.1.1.1", intervalSeconds: 60, timeoutMs: 1000 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.monitor.findFirst).not.toHaveBeenCalled();
  });

  it("returns 404 for a monitor owned by someone else", async () => {
    const { service } = setup({ id: "m1", status: "UP" });
    await expect(service.get({ ...user, id: "other" }, "m1")).rejects.toBeInstanceOf(NotFoundException);
  });

  it("pause closes open incidents and removes the scheduler", async () => {
    const { service, prisma, scheduler } = setup({ id: "m1", status: "DOWN" });
    await service.pause(user, "m1");
    expect(prisma.monitor.update).toHaveBeenCalledWith({ where: { id: "m1" }, data: { status: "PAUSED" } });
    expect(prisma.incident.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { monitorId: "m1", resolvedAt: null } }),
    );
    expect(scheduler.unschedule).toHaveBeenCalledWith("m1");
  });

  it("resume resets the failure count and recreates the scheduler", async () => {
    const { service, prisma, scheduler } = setup({ id: "m1", status: "PAUSED" });
    await service.resume(user, "m1");
    expect(prisma.monitor.update).toHaveBeenCalledWith({
      where: { id: "m1" },
      data: { status: "PENDING", failureCount: 0 },
    });
    expect(scheduler.schedule).toHaveBeenCalledTimes(1);
  });

  it("refuses to resume a monitor that is not paused", async () => {
    const { service, scheduler } = setup({ id: "m1", status: "UP" });
    await expect(service.resume(user, "m1")).rejects.toBeInstanceOf(ConflictException);
    expect(scheduler.schedule).not.toHaveBeenCalled();
  });

  describe("heartbeat monitors", () => {
    it("creates a secret token and no address to probe", async () => {
      const { service, prisma, scheduler } = setup(null);
      await service.create(user, { name: "Backup job", type: "HEARTBEAT", intervalSeconds: 300, timeoutMs: 1000 });
      const data = prisma.monitor.create.mock.calls[0][0].data as { url: string; heartbeatToken: string };
      expect(data.url).toBe("");
      expect(data.heartbeatToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(scheduler.schedule).toHaveBeenCalledTimes(1);
    });

    it("records a ping for a known token", async () => {
      const { service, prisma } = setup({ id: "m1", status: "UP", type: "HEARTBEAT", heartbeatToken: "tok" });
      await service.heartbeat("tok");
      expect(prisma.monitor.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "m1" }, data: { lastHeartbeatAt: expect.any(Date) } }),
      );
    });

    it("ignores pings while paused and rejects unknown tokens", async () => {
      const { service, prisma } = setup({ id: "m1", status: "PAUSED", type: "HEARTBEAT", heartbeatToken: "tok" });
      await service.heartbeat("tok");
      expect(prisma.monitor.update).not.toHaveBeenCalled();
      await expect(service.heartbeat("wrong")).rejects.toBeInstanceOf(NotFoundException);
    });

    it("gives a resumed heartbeat monitor a fresh grace period", async () => {
      const { service, prisma } = setup({ id: "m1", status: "PAUSED", type: "HEARTBEAT" });
      await service.resume(user, "m1");
      expect(prisma.monitor.update).toHaveBeenCalledWith({
        where: { id: "m1" },
        data: { status: "PENDING", failureCount: 0, lastHeartbeatAt: expect.any(Date) },
      });
    });
  });
});
