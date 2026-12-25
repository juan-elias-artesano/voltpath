import { decodeBase64Url, decodeBase64UrlText, encodeBase64Url, encodeBase64UrlText } from "./encoding";

export const SESSION_COOKIE = "vp_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface SessionUser {
  sub: string;
  login: string;
  exp: number;
  id?: number;
}

export interface SessionInput {
  sub: string;
  login: string;
  id?: number;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

async function sign(value: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

export async function createSessionToken(input: SessionInput, secret: string, nowMs: number): Promise<string> {
  const payload: SessionUser = {
    sub: input.sub,
    login: input.login,
    ...(input.id === undefined ? {} : { id: input.id }),
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS
  };
  const encoded = encodeBase64UrlText(JSON.stringify(payload));
  const signature = encodeBase64Url(await sign(encoded, secret));
  return `${encoded}.${signature}`;
}

export async function verifySessionToken(token: string, secret: string, nowMs: number): Promise<SessionUser | null> {
  if (!token || !secret) return null;
  const [encoded, encodedSignature, ...extra] = token.split(".");
  if (!encoded || !encodedSignature || extra.length > 0) return null;
  const signature = decodeBase64Url(encodedSignature);
  if (!signature) return null;
  const expected = await sign(encoded, secret);
  if (!timingSafeEqual(signature, expected)) return null;
  const text = decodeBase64UrlText(encoded);
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (
      typeof value.sub !== "string" ||
      typeof value.login !== "string" ||
      typeof value.exp !== "number" ||
      !Number.isFinite(value.exp)
    ) {
      return null;
    }
    if (value.exp <= Math.floor(nowMs / 1000)) return null;
    return {
      sub: value.sub,
      login: value.login,
      ...(typeof value.id === "number" ? { id: value.id } : {}),
      exp: value.exp
    };
  } catch {
    return null;
  }
}

export function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name) result[name] = value;
  }
  return result;
}

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
  path?: string;
  maxAge?: number;
}

export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  const parts = [`${name}=${value}`, `Path=${options.path ?? "/"}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  parts.push(`SameSite=${options.sameSite ?? "Lax"}`);
  return parts.join("; ");
}

export async function sessionFromRequest(request: Request, secret: string | undefined, nowMs: number): Promise<SessionUser | null> {
  if (!secret) return null;
  const token = parseCookies(request.headers.get("Cookie"))[SESSION_COOKIE];
  if (!token) return null;
  return verifySessionToken(token, secret, nowMs);
}
