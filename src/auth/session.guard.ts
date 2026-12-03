import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { IncomingMessage } from "node:http";
import { AuthService, type AuthUser } from "./auth.service.js";
import { readSessionToken } from "./session-cookie.js";

type AuthRequest = IncomingMessage & { user?: AuthUser };

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = readSessionToken(request);
    const user = token ? await this.auth.findSessionUser(token) : null;
    if (!user) throw new UnauthorizedException("Not logged in");
    request.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
