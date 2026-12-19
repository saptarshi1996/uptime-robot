import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { AuthUser } from "../auth/auth.service.js";
import { SESSION_COOKIE } from "../auth/session-cookie.js";
import { CurrentUser, SessionGuard } from "../auth/session.guard.js";
import { CreateMaintenanceDto } from "./maintenance.dto.js";
import { MaintenanceService } from "./maintenance.service.js";

@ApiTags("maintenance")
@ApiCookieAuth(SESSION_COOKIE)
@ApiUnauthorizedResponse()
@Controller("monitors/:id/maintenance")
@UseGuards(SessionGuard)
export class MaintenanceController {
  constructor(private readonly maintenance: MaintenanceService) {}

  @ApiOkResponse()
  @ApiNotFoundResponse()
  @Get()
  list(@CurrentUser() user: AuthUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.maintenance.list(user, id);
  }

  @ApiCreatedResponse()
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: CreateMaintenanceDto,
  ) {
    return this.maintenance.create(user, id, body);
  }

  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @Delete(":windowId")
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("windowId", ParseUUIDPipe) windowId: string,
  ) {
    return this.maintenance.remove(user, id, windowId);
  }
}
