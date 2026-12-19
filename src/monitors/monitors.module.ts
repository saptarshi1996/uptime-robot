import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { ChecksModule } from "../checks/checks.module.js";
import { HeartbeatController } from "./heartbeat.controller.js";
import { MaintenanceController } from "./maintenance.controller.js";
import { MaintenanceService } from "./maintenance.service.js";
import { MonitorsController } from "./monitors.controller.js";
import { MonitorsService } from "./monitors.service.js";

@Module({
  imports: [AuthModule, ChecksModule],
  controllers: [MonitorsController, HeartbeatController, MaintenanceController],
  providers: [MonitorsService, MaintenanceService],
})
export class MonitorsModule {}
