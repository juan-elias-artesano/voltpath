import { encodeBase64Url, encodeBase64UrlText } from "./encoding";

function decodePem(pem: string): { bytes: Uint8Array; kind: "pkcs8" | "pkcs1" } | null {
  const normalized = pem.replace(/\\n/g, "\n").trim();
  const isPkcs1 = normalized.includes("BEGIN RSA PRIVATE KEY");
  const isPkcs8 = normalized.includes("BEGIN PRIVATE KEY");
  if (!isPkcs1 && !isPkcs8) return null;
  const base64 = normalized
    .replace(/-----BEGIN (?:RSA )?PRIVATE KEY-----/g, "")
    .replace(/-----END (?:RSA )?PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  try {
    const binary = atob(base64);
    return {
      bytes: Uint8Array.from(binary, (character) => character.charCodeAt(0)),
      kind: isPkcs1 ? "pkcs1" : "pkcs8"
    };
  } catch {
    return null;
  }
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function derLength(length: number): Uint8Array {
  if (length < 0x80) return Uint8Array.of(length);
  const bytes: number[] = [];
  let remaining = length;
  while (remaining > 0) {
    bytes.unshift(remaining & 0xff);
    remaining >>= 8;
  }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}

function der(tag: number, content: Uint8Array): Uint8Array {
  const length = derLength(content.length);
  return concatBytes(Uint8Array.of(tag), length, content);
}

function wrapPkcs1InPkcs8(pkcs1: Uint8Array): Uint8Array {
  const version = Uint8Array.of(0x02, 0x01, 0x00);
  const rsaAlgorithm = Uint8Array.of(
    0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00
  );
  return der(0x30, concatBytes(version, rsaAlgorithm, der(0x04, pkcs1)));
}

/**
 * Creates the short-lived JWT GitHub requires to authenticate as a GitHub App.
 * GitHub may issue either PKCS#8 or PKCS#1 PEM keys; both are accepted.
 */
export async function createGitHubAppJwt(appId: string, privateKeyPem: string, nowSeconds: number): Promise<string> {
  const pem = decodePem(privateKeyPem);
  if (!pem) throw new Error("GitHub App private key is not a supported PEM private key");
  const pkcs8Source = pem.kind === "pkcs1" ? wrapPkcs1InPkcs8(pem.bytes) : pem.bytes;
  const pkcs8 = Uint8Array.from(pkcs8Source);
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pkcs8,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const header = encodeBase64UrlText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = encodeBase64UrlText(JSON.stringify({ iat: nowSeconds - 60, exp: nowSeconds + 540, iss: appId }));
  const signingInput = `${header}.${payload}`;
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signingInput))
  );
  return `${signingInput}.${encodeBase64Url(signature)}`;
}
