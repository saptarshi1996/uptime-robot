import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { AuthUser } from "../auth/auth.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { CreateMaintenanceDto } from "./maintenance.dto.js";

export const MAX_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/** Throws unless the window ends after it starts, is not over, and is not too long. */
export function validateWindow(startsAt: Date, endsAt: Date, now = new Date()) {
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    throw new BadRequestException("Invalid dates");
  }
  if (endsAt <= startsAt) throw new BadRequestException("The window must end after it starts");
  if (endsAt <= now) throw new BadRequestException("The window has already ended");
  if (endsAt.getTime() - startsAt.getTime() > MAX_WINDOW_MS) {
    throw new BadRequestException("A window can last at most 14 days");
  }
}

@Injectable()
export class MaintenanceService {
  constructor(private readonly prisma: PrismaService) {}

  // Windows that are active or still to come, soonest first.
  async list(user: AuthUser, monitorId: string) {
    await this.ownMonitor(user, monitorId);
    return this.prisma.maintenanceWindow.findMany({
      where: { monitorId, endsAt: { gt: new Date() } },
      orderBy: { startsAt: "asc" },
    });
  }

  async create(user: AuthUser, monitorId: string, dto: CreateMaintenanceDto) {
    await this.ownMonitor(user, monitorId);
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    validateWindow(startsAt, endsAt);
    return this.prisma.maintenanceWindow.create({
      data: { monitorId, startsAt, endsAt, note: dto.note?.trim() || null },
    });
  }

  async remove(user: AuthUser, monitorId: string, windowId: string) {
    await this.ownMonitor(user, monitorId);
    const { count } = await this.prisma.maintenanceWindow.deleteMany({
      where: { id: windowId, monitorId },
    });
    if (count === 0) throw new NotFoundException("Maintenance window not found");
  }

  private async ownMonitor(user: AuthUser, id: string) {
    const monitor = await this.prisma.monitor.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!monitor) throw new NotFoundException("Monitor not found");
  }
}
