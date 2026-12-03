import type { IncomingMessage } from "node:http";
import { parseCookie } from "cookie";

export const SESSION_COOKIE = "session";

export const readSessionToken = (request: IncomingMessage) =>
  parseCookie(request.headers.cookie ?? "")[SESSION_COOKIE];
