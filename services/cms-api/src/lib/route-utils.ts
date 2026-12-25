import type { Context } from "hono";

import type { AppContext } from "../app-context";
import { AppError } from "./errors";
import type { SessionUser } from "./session";

export function requireUser(c: Context<AppContext>): SessionUser {
  const user = c.get("user");
  if (!user) throw new AppError(401, "unauthenticated", "Sign in to continue.");
  return user;
}
