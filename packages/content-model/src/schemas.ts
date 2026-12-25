import { z } from "zod";

import { TOPIC_SLUGS } from "./topics";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function calendarDateIsReal(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  if (month < 1 || month > 12 || day < 1) return false;
  const probe = new Date(0);
  probe.setUTCHours(0, 0, 0, 0);
  probe.setUTCFullYear(year, month, 0);
  return day <= probe.getUTCDate();
}

export const dateOnlySchema = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
  z
    .string({ error: "Use a date in YYYY-MM-DD format" })
    .regex(DATE_ONLY, "Use a date in YYYY-MM-DD format")
    .refine(calendarDateIsReal, "That calendar date does not exist")
);

export function isValidSlug(value: string): boolean {
  return value.length >= 1 && value.length <= 80 && SLUG.test(value);
}

export function isSafeInternalPath(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value);
}

export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function safeLink(value: string): boolean {
  return isSafeInternalPath(value) || isHttpsUrl(value);
}

function safeImageSource(value: string): boolean {
  return (value.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value)) || isHttpsUrl(value);
}

export const seoSchema = z
  .object({
    title: z.string().trim().min(3).max(70).optional(),
    description: z.string().trim().min(20).max(160).optional(),
    canonical: z.string().trim().refine(isHttpsUrl, "Canonical URLs must use https://").optional(),
    noindex: z.boolean().optional()
  })
  .strict();

const imageSchema = z
  .object({
    src: z.string().trim().refine(safeImageSource, "Image source must be an https URL or a local path"),
    alt: z.string().trim().min(1).max(240)
  })
  .strict();

const tagsSchema = z
  .array(z.string().trim().min(1).max(30))
  .max(8)
  .default([]);

const baseArticleFields = {
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(50).max(180),
  publishedAt: dateOnlySchema,
  updatedAt: dateOnlySchema.optional(),
  author: z.string().trim().regex(SLUG).default("voltpath-editorial"),
  topic: z.enum(TOPIC_SLUGS),
  tags: tagsSchema,
  featured: z.boolean().default(false),
  image: imageSchema.optional(),
  seo: seoSchema.optional(),
  draft: z.boolean().default(false)
};

export const articleFrontmatterSchema = z
  .object(baseArticleFields)
  .strict()
  .superRefine((value, context) => {
    if (value.updatedAt && value.updatedAt < value.publishedAt) {
      context.addIssue({
        code: "custom",
        path: ["updatedAt"],
        message: "updatedAt cannot be earlier than publishedAt"
      });
    }
  });

export const pageFrontmatterSchema = z
  .object({
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().min(40).max(180),
    updatedAt: dateOnlySchema.optional(),
    seo: seoSchema.optional()
  })
  .strict();

export const menuItemSchema = z
  .object({
    label: z.string().trim().min(1).max(40),
    href: z.string().trim().refine(safeLink, "Use a local path or an https:// URL")
  })
  .strict();

export const menuConfigSchema = z
  .object({
    primary: z.array(menuItemSchema).max(12),
    footer: z.array(menuItemSchema).max(20)
  })
  .strict();

export const redirectSchema = z
  .object({
    from: z.string().trim().refine(isSafeInternalPath, "Redirect sources must be local paths"),
    to: z.string().trim().refine(safeLink, "Redirect targets must be local paths or https:// URLs"),
    status: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)])
  })
  .strict();

export const redirectsSchema = z
  .array(redirectSchema)
  .max(200)
  .superRefine((rules, context) => {
    const seen = new Set<string>();
    rules.forEach((rule, index) => {
      if (seen.has(rule.from)) {
        context.addIssue({
          code: "custom",
          path: [index, "from"],
          message: "Each redirect source must be unique"
        });
      }
      seen.add(rule.from);
    });
  });

export type SeoFields = z.infer<typeof seoSchema>;
export type ArticleFrontmatter = z.infer<typeof articleFrontmatterSchema>;
export type PageFrontmatter = z.infer<typeof pageFrontmatterSchema>;
export type MenuConfig = z.infer<typeof menuConfigSchema>;
export type MenuItem = z.infer<typeof menuItemSchema>;
export type RedirectRule = z.infer<typeof redirectSchema>;
