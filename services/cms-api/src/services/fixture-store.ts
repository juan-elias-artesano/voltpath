import {
  contentFilePath,
  CONTENT_PATHS,
  parseEntry,
  serializeEntry,
  type EntryKind,
  type RedirectRule
} from "@voltpath/content-model";

import type {
  ContentStore,
  SiteFileKey,
  SiteFilesStore,
  StoredEntry
} from "../contracts";

const articleFrontmatter = {
  title: "Is a home battery worth it in the UK?",
  description:
    "A practical way to judge a home battery: the value of shifted energy, lost export, losses and the loads that actually fill it.",
  publishedAt: "2026-12-20",
  updatedAt: "2026-12-25",
  topic: "battery-storage" as const,
  tags: ["home battery", "payback"],
  featured: true
};

const pageFrontmatter = {
  title: "About VoltPath",
  description: "What VoltPath is and why it focuses on UK home energy decisions.",
  updatedAt: "2026-12-25"
};

export const FIXTURE_ENTRIES: { kind: EntryKind; id: string; markdown: string }[] = [
  {
    kind: "article",
    id: "is-a-home-battery-worth-it-uk",
    markdown: serializeEntry(
      "article",
      articleFrontmatter,
      [
        "> **Local preview fixture.** This text exists only for the development admin and is never committed to the public site.",
        "",
        "A home battery moves electricity from one time to another. Its value depends on the spread between charging cost and the value of the energy it displaces.",
        "",
        "## A worked example",
        "",
        "Suppose five kWh of solar surplus goes into a battery each day. With 90% round-trip efficiency it delivers 4.5 kWh later.",
        "",
        "## What to check",
        "",
        "- Usable capacity and depth of discharge.",
        "- Continuous output as well as stored energy.",
        "- The export payment given up and the import cost avoided."
      ].join("\n")
    )
  },
  {
    kind: "page",
    id: "about",
    markdown: serializeEntry(
      "page",
      pageFrontmatter,
      "VoltPath is an independent, UK-first editorial project about home energy. This page is a local admin preview fixture and is not part of the published website."
    )
  }
];

export class FixtureContentStore implements ContentStore {
  private readonly files = new Map<string, string>();
  private revision = 0;

  constructor(entries: { kind: EntryKind; id: string; markdown: string }[] = FIXTURE_ENTRIES) {
    for (const entry of entries) this.files.set(contentFilePath(entry.kind, entry.id), entry.markdown);
  }

  async list(kind: EntryKind): Promise<StoredEntry[]> {
    const prefix = kind === "article" ? CONTENT_PATHS.articleDirectory : CONTENT_PATHS.pageDirectory;
    return [...this.files.entries()]
      .filter(([path]) => path.startsWith(`${prefix}/`) && path.endsWith(".md"))
      .map(([path, markdown]) => {
        const id = path.slice(prefix.length + 1, -3);
        return { ...parseEntry(kind, markdown), kind, id } satisfies StoredEntry;
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async get(kind: EntryKind, id: string): Promise<StoredEntry | null> {
    const markdown = this.files.get(contentFilePath(kind, id));
    if (!markdown) return null;
    return { ...parseEntry(kind, markdown), kind, id };
  }

  async commit(kind: EntryKind, id: string, markdown: string, _message: string): Promise<{ sha: string }> {
    // Parse before storing: the fixture adapter must enforce the same content contract as GitHub.
    parseEntry(kind, markdown);
    this.files.set(contentFilePath(kind, id), markdown);
    this.revision += 1;
    return { sha: `fixture-commit-${this.revision}` };
  }
}

const initialMenus = {
  primary: [
    { label: "Solar", href: "/solar/" },
    { label: "Battery storage", href: "/battery-storage/" },
    { label: "Backup power", href: "/backup-power/" },
    { label: "Calculators", href: "/tools/" },
    { label: "Guides", href: "/guides/" }
  ],
  footer: [
    { label: "About", href: "/about/" },
    { label: "Editorial policy", href: "/editorial-policy/" },
    { label: "Affiliate disclosure", href: "/affiliate-disclosure/" },
    { label: "Privacy", href: "/privacy/" },
    { label: "Terms", href: "/terms/" },
    { label: "Contact", href: "/contact/" }
  ]
};

export class FixtureSiteFilesStore implements SiteFilesStore {
  private readonly state: Record<SiteFileKey, unknown> = {
    menus: structuredClone(initialMenus),
    redirects: structuredClone([] as RedirectRule[])
  };
  private revision = 0;

  async get(file: SiteFileKey): Promise<unknown> {
    return structuredClone(this.state[file]);
  }

  async commit(file: SiteFileKey, value: unknown, _message: string): Promise<{ sha: string }> {
    this.state[file] = structuredClone(value);
    this.revision += 1;
    return { sha: `fixture-site-${this.revision}` };
  }
}
