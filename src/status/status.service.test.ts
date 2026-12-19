import { ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../auth/auth.service.js";
import { StatusService } from "./status.service.js";

const user: AuthUser = { id: "u1", email: "me@example.test", verified: true };
const monitor = { id: "m1", name: "Blog", url: "https://secret.example.com/admin", heartbeatToken: "tok", status: "UP" };

function setup(options: { owned?: number } = {}) {
  const tx = {
    statusPage: { upsert: vi.fn(async () => ({ id: "p1" })) },
    statusPageMonitor: { deleteMany: vi.fn(), createMany: vi.fn() },
  };
  const prisma = {
    monitor: { count: vi.fn(async () => options.owned ?? 1) },
    statusPage: {
      findUnique: vi.fn(async () => ({ slug: "acme", title: "Acme", monitors: [{ monitor, monitorId: "m1" }] })),
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<void>) => fn(tx)),
    check: { groupBy: vi.fn(async () => [{ monitorId: "m1", up: true, _count: { _all: 9 } }, { monitorId: "m1", up: false, _count: { _all: 1 } }]) },
    maintenanceWindow: { findMany: vi.fn(async () => [{ monitorId: "m1" }]) },
    incident: {
      findMany: vi.fn(async () => [
        { monitor: { name: "Blog" }, startedAt: new Date("2026-12-18T10:00:00Z"), resolvedAt: null, cause: "ECONNREFUSED 10.0.0.5:5432" },
      ]),
    },
  };
  return { prisma, tx, service: new StatusService(prisma as never) };
}

describe("StatusService", () => {
  it("saves the page and its monitors in one transaction", async () => {
    const { service, tx } = setup();
    await service.put(user, { slug: "acme", title: "Acme", monitorIds: ["m1", "m1"] });
    expect(tx.statusPageMonitor.createMany).toHaveBeenCalledWith({ data: [{ pageId: "p1", monitorId: "m1" }] });
  });

  it("refuses monitors that belong to someone else", async () => {
    const { service } = setup({ owned: 0 });
    await expect(service.put(user, { slug: "acme", title: "Acme", monitorIds: ["m1"] })).rejects.toBeInstanceOf(NotFoundException);
  });

  it("reports a taken address as a conflict", async () => {
    const { service, prisma } = setup();
    prisma.$transaction.mockRejectedValueOnce(Object.assign(new Error("unique"), { code: "P2002" }));
    await expect(service.put(user, { slug: "acme", title: "Acme", monitorIds: ["m1"] })).rejects.toBeInstanceOf(ConflictException);
  });

  it("serves a public page with names and state only", async () => {
    const { service } = setup();
    const page = await service.publicPage("acme", new Date("2026-12-19T00:00:00Z"));
    expect(page.monitors).toEqual([{ name: "Blog", status: "UP", inMaintenance: true, uptime: 90 }]);
    expect(page.incidents).toEqual([{ monitor: "Blog", startedAt: new Date("2026-12-18T10:00:00Z"), resolvedAt: null }]);
    const text = JSON.stringify(page);
    expect(text).not.toContain("secret.example.com");
    expect(text).not.toContain("tok");
    expect(text).not.toContain("ECONNREFUSED");
  });

  it("returns 404 for an unknown page", async () => {
    const { service, prisma } = setup();
    prisma.statusPage.findUnique.mockResolvedValueOnce(null as never);
    await expect(service.publicPage("nope")).rejects.toBeInstanceOf(NotFoundException);
  });
});
