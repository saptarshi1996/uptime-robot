import type { PrismaService } from "../prisma/prisma.service.js";

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Share of successful checks in the last 24 hours per monitor, as a percent. */
export async function uptimeByMonitor(prisma: PrismaService, ids: string[], now = new Date()) {
  const counts = await prisma.check.groupBy({
    by: ["monitorId", "up"],
    where: { monitorId: { in: ids }, checkedAt: { gte: new Date(now.getTime() - DAY_MS) } },
    _count: { _all: true },
  });
  const uptime = new Map<string, number | null>();
  for (const id of ids) {
    const mine = counts.filter((row) => row.monitorId === id);
    const total = mine.reduce((sum, row) => sum + row._count._all, 0);
    const up = mine.find((row) => row.up)?._count._all ?? 0;
    uptime.set(id, total === 0 ? null : Math.round((up / total) * 1000) / 10);
  }
  return uptime;
}

/** Ids of the monitors that have a maintenance window active right now. */
export async function inMaintenance(prisma: PrismaService, ids: string[], now = new Date()) {
  const windows = await prisma.maintenanceWindow.findMany({
    where: { monitorId: { in: ids }, startsAt: { lte: now }, endsAt: { gt: now } },
    select: { monitorId: true },
  });
  return new Set(windows.map((window) => window.monitorId));
}
