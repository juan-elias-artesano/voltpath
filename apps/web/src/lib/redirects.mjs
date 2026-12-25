const STATUSES = new Set([301, 302, 307, 308]);
const DATE_OR_PATH = /^\/(?!\/)[^\s\\]*$/;

function isInternalPath(value) {
  return typeof value === "string" && DATE_OR_PATH.test(value);
}

function isHttps(value) {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validate redirects and render Cloudflare's static _redirects format.
 * @param {unknown} rules
 * @returns {string}
 */
export function renderRedirects(rules) {
  if (!Array.isArray(rules) || rules.length > 200) {
    throw new Error("Redirects must be an array of at most 200 rules");
  }

  const seen = new Set();
  const lines = rules.map((rule, index) => {
    if (!rule || typeof rule !== "object" || Array.isArray(rule)) {
      throw new Error(`Redirect ${index + 1} must be an object`);
    }
    const keys = Object.keys(rule);
    if (keys.some((key) => !["from", "to", "status"].includes(key))) {
      throw new Error(`Redirect ${index + 1} contains an unknown field`);
    }
    if (!isInternalPath(rule.from)) {
      throw new Error(`Redirect ${index + 1} has an unsafe source`);
    }
    if (!isInternalPath(rule.to) && !isHttps(rule.to)) {
      throw new Error(`Redirect ${index + 1} has an unsafe target`);
    }
    if (!STATUSES.has(rule.status)) {
      throw new Error(`Redirect ${index + 1} has an unsupported status`);
    }
    if (seen.has(rule.from)) {
      throw new Error(`Redirect source is duplicated: ${rule.from}`);
    }
    seen.add(rule.from);
    return `${rule.from} ${rule.to} ${rule.status}`;
  });

  return [
    "# Generated from src/data/redirects.json by scripts/generate-redirects.mjs.",
    "# Add redirects through the VoltPath admin or edit the JSON and rebuild.",
    "",
    ...lines,
    ""
  ].join("\n");
}
