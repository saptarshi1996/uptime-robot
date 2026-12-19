import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../auth/auth.service.js";
import { MaintenanceService, validateWindow } from "./maintenance.service.js";

const user: AuthUser = { id: "u1", email: "me@example.test", verified: true };
const now = new Date("2026-12-19T12:00:00Z");
const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

describe("validateWindow", () => {
  it("accepts a window that is active or upcoming", () => {
    expect(() => validateWindow(at(-1), at(2), now)).not.toThrow();
    expect(() => validateWindow(at(24), at(26), now)).not.toThrow();
  });

  it("rejects one that ends before it starts, is over, or is too long", () => {
    expect(() => validateWindow(at(2), at(1), now)).toThrow(BadRequestException);
    expect(() => validateWindow(at(-5), at(-1), now)).toThrow(BadRequestException);
    expect(() => validateWindow(at(0), at(15 * 24), now)).toThrow(BadRequestException);
    expect(() => validateWindow(new Date("nope"), at(1), now)).toThrow(BadRequestException);
  });
});

describe("MaintenanceService", () => {
  const setup = (owned: boolean) => {
    const prisma = {
      monitor: { findFirst: vi.fn(async () => (owned ? { id: "m1" } : null)) },
      maintenanceWindow: {
        create: vi.fn(async ({ data }: { data: object }) => ({ id: "w1", ...data })),
        deleteMany: vi.fn(async () => ({ count: 1 })),
        findMany: vi.fn(async () => []),
      },
    };
    return { prisma, service: new MaintenanceService(prisma as never) };
  };

  it("does not touch another user's monitor", async () => {
    const { service, prisma } = setup(false);
    await expect(service.list(user, "m1")).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove(user, "m1", "w1")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.maintenanceWindow.deleteMany).not.toHaveBeenCalled();
  });

  it("stores a valid window with a trimmed note", async () => {
    const { service, prisma } = setup(true);
    const start = new Date(Date.now() + 3_600_000).toISOString();
    const end = new Date(Date.now() + 7_200_000).toISOString();
    await service.create(user, "m1", { startsAt: start, endsAt: end, note: "  deploy  " });
    expect(prisma.maintenanceWindow.create.mock.calls[0][0].data).toMatchObject({ monitorId: "m1", note: "deploy" });
  });

  it("returns 404 when the window does not belong to the monitor", async () => {
    const { service, prisma } = setup(true);
    prisma.maintenanceWindow.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.remove(user, "m1", "w9")).rejects.toBeInstanceOf(NotFoundException);
  });
});
