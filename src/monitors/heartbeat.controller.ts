import { Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { ApiNoContentResponse, ApiNotFoundResponse, ApiTags } from "@nestjs/swagger";
import { MonitorsService } from "./monitors.service.js";

// Public: a cron job or script calls this to say it is still running.
@ApiTags("heartbeat")
@Controller("heartbeat")
export class HeartbeatController {
  constructor(private readonly monitors: MonitorsService) {}

  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @Get(":token")
  @HttpCode(204)
  get(@Param("token") token: string) {
    return this.monitors.heartbeat(token);
  }

  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @Post(":token")
  @HttpCode(204)
  post(@Param("token") token: string) {
    return this.monitors.heartbeat(token);
  }
}
