import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.service.js";
import { DAY_MS, inMaintenance, uptimeByMonitor } from "../monitors/monitor-stats.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { StatusPageDto } from "./status.dto.js";

const INCIDENT_DAYS = 7;

@Injectable()
export class StatusService {
  constructor(private readonly prisma: PrismaService) {}

  async get(user: AuthUser) {
    const page = await this.prisma.statusPage.findUnique({
      where: { userId: user.id },
      include: { monitors: { select: { monitorId: true } } },
    });
    if (!page) return { page: null };
    return {
      page: { slug: page.slug, title: page.title, monitorIds: page.monitors.map((m) => m.monitorId) },
    };
  }

  async put(user: AuthUser, dto: StatusPageDto) {
    const monitorIds = [...new Set(dto.monitorIds)];
    const owned = await this.prisma.monitor.count({ where: { id: { in: monitorIds }, userId: user.id } });
    if (owned !== monitorIds.length) throw new NotFoundException("Monitor not found");
    try {
      await this.prisma.$transaction(async (tx) => {
        const page = await tx.statusPage.upsert({
          where: { userId: user.id },
          create: { userId: user.id, slug: dto.slug, title: dto.title },
          update: { slug: dto.slug, title: dto.title },
        });
        await tx.statusPageMonitor.deleteMany({ where: { pageId: page.id } });
        await tx.statusPageMonitor.createMany({
          data: monitorIds.map((monitorId) => ({ pageId: page.id, monitorId })),
        });
      });
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        throw new ConflictException("That address is already taken");
      }
      throw error;
    }
    return this.get(user);
  }

  async remove(user: AuthUser) {
    await this.prisma.statusPage.deleteMany({ where: { userId: user.id } });
  }

  // Public. Shows names and state only: never addresses, tokens or error details.
  async publicPage(slug: string, now = new Date()) {
    const page = await this.prisma.statusPage.findUnique({
      where: { slug },
      include: { monitors: { include: { monitor: true } } },
    });
    if (!page) throw new NotFoundException("Status page not found");
    const monitors = page.monitors.map((entry) => entry.monitor).sort((a, b) => a.name.localeCompare(b.name));
    const ids = monitors.map((monitor) => monitor.id);
    const [uptime, maintenance, incidents] = await Promise.all([
      uptimeByMonitor(this.prisma, ids, now),
      inMaintenance(this.prisma, ids, now),
      this.prisma.incident.findMany({
        where: { monitorId: { in: ids }, startedAt: { gte: new Date(now.getTime() - INCIDENT_DAYS * DAY_MS) } },
        orderBy: { startedAt: "desc" },
        take: 20,
        include: { monitor: { select: { name: true } } },
      }),
    ]);
    return {
      title: page.title,
      monitors: monitors.map((monitor) => ({
        name: monitor.name,
        status: monitor.status,
        inMaintenance: maintenance.has(monitor.id),
        uptime: uptime.get(monitor.id) ?? null,
      })),
      incidents: incidents.map((incident) => ({
        monitor: incident.monitor.name,
        startedAt: incident.startedAt,
        resolvedAt: incident.resolvedAt,
      })),
    };
  }
}
