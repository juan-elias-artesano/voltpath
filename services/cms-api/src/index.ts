import { createApp } from "./app";
import type { Env } from "./types";
import { createDependencies } from "./wiring";

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    return createApp(createDependencies(env)).fetch(request, env);
  }
};
