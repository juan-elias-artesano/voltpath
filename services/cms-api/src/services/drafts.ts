import type { EntryKind } from "@voltpath/content-model";

import type { DraftRecord, DraftStore, EntryFrontmatter } from "../contracts";

interface DraftRow {
  kind: EntryKind;
  id: string;
  payload_json: string;
  updated_at: string;
}

function recordFromRow(row: DraftRow): DraftRecord {
  const payload = JSON.parse(row.payload_json) as { frontmatter: EntryFrontmatter; body: string };
  return { kind: row.kind, id: row.id, frontmatter: payload.frontmatter, body: payload.body, updatedAt: row.updated_at };
}

export class D1DraftStore implements DraftStore {
  constructor(
    private readonly db: D1Database,
    private readonly now: () => Date = () => new Date()
  ) {}

  async get(kind: EntryKind, id: string): Promise<DraftRecord | null> {
    const row = await this.db
      .prepare("SELECT kind, id, payload_json, updated_at FROM drafts WHERE kind = ? AND id = ?")
      .bind(kind, id)
      .first<DraftRow>();
    return row ? recordFromRow(row) : null;
  }

  async list(kind: EntryKind): Promise<DraftRecord[]> {
    const result = await this.db
      .prepare("SELECT kind, id, payload_json, updated_at FROM drafts WHERE kind = ? ORDER BY updated_at DESC")
      .bind(kind)
      .all<DraftRow>();
    return (result.results ?? []).map(recordFromRow);
  }

  async put(
    kind: EntryKind,
    id: string,
    payload: { frontmatter: EntryFrontmatter; body: string }
  ): Promise<DraftRecord> {
    const updatedAt = this.now().toISOString();
    await this.db
      .prepare(
        "INSERT INTO drafts (kind, id, payload_json, updated_at) VALUES (?, ?, ?, ?) " +
          "ON CONFLICT(kind, id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at"
      )
      .bind(kind, id, JSON.stringify(payload), updatedAt)
      .run();
    return { kind, id, frontmatter: payload.frontmatter, body: payload.body, updatedAt };
  }

  async delete(kind: EntryKind, id: string): Promise<void> {
    await this.db.prepare("DELETE FROM drafts WHERE kind = ? AND id = ?").bind(kind, id).run();
  }
}
