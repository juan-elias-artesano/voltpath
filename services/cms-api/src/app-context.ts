import type { SessionUser } from "./lib/session";

export type AppContext = { Variables: { user: SessionUser | null } };
