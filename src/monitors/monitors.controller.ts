import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { AuthUser } from "../auth/auth.service.js";
import { SESSION_COOKIE } from "../auth/session-cookie.js";
import { CurrentUser, SessionGuard } from "../auth/session.guard.js";
import { CreateMonitorDto, UpdateMonitorDto } from "./monitors.dto.js";
import { MonitorsService } from "./monitors.service.js";

@ApiTags("monitors")
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse()
@Controller("monitors")
@UseGuards(SessionGuard)
export class MonitorsController {
  constructor(private readonly monitors: MonitorsService) {}

  @ApiOkResponse()
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.monitors.list(user);
  }

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @Get(":id")
  get(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.monitors.get(user, id);
  }

  @ApiCreatedResponse()
  @ApiBadRequestResponse()
  @ApiForbiddenResponse()
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreateMonitorDto) {
    return this.monitors.create(user, body);
  }

  @ApiOkResponse()
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateMonitorDto,
  ) {
    return this.monitors.update(user, id, body);
  }

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @Get(":id/timings")
  timings(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.monitors.timings(user, id);
  }

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @Get(":id/incidents")
  incidents(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.monitors.incidents(user, id);
  }

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @Post(":id/pause")
  @HttpCode(200)
  pause(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.monitors.pause(user, id);
  }

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  @Post(":id/resume")
  @HttpCode(200)
  resume(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.monitors.resume(user, id);
  }

  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.monitors.remove(user, id);
  }
}
