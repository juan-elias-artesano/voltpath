import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

type SqlValue = string | number | null;

class LocalStatement {
  private params: SqlValue[] = [];

  constructor(
    private readonly db: DatabaseSync,
    private readonly sql: string
  ) {}

  bind(...params: unknown[]): this {
    this.params = params as SqlValue[];
    return this;
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.params) as T | undefined;
    return row ?? null;
  }

  async all<T = Record<string, unknown>>(): Promise<{ results: T[]; success: true }> {
    const results = this.db.prepare(this.sql).all(...this.params) as T[];
    return { results, success: true };
  }

  async run(): Promise<{ success: true; meta: { changes: number } }> {
    const result = this.db.prepare(this.sql).run(...this.params);
    return { success: true, meta: { changes: Number(result.changes) } };
  }
}

/**
 * Local-only D1 stand-in used by the Node preview server because workerd cannot
 * start in this Windows sandbox. It supports just the prepare/bind/first/all/run
 * calls made by D1DraftStore and D1MediaService, backed by Node's SQLite.
 */
export class LocalD1 {
  private readonly db: DatabaseSync;

  constructor(path: string, migrationPath: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(readFileSync(migrationPath, "utf8"));
  }

  prepare(sql: string): LocalStatement {
    return new LocalStatement(this.db, sql);
  }
}

interface StoredObject {
  bytes: Uint8Array;
  contentType: string;
}

/**
 * Local-only in-memory R2 stand-in with the put/get shape used by D1MediaService.
 * State survives browser reloads while the local preview server is running.
 */
export class LocalR2 {
  private readonly store = new Map<string, StoredObject>();

  async put(
    key: string,
    value: Uint8Array | string | ArrayBuffer,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<object> {
    let bytes: Uint8Array;
    if (value instanceof Uint8Array) bytes = value;
    else if (typeof value === "string") bytes = new TextEncoder().encode(value);
    else bytes = new Uint8Array(value);
    this.store.set(key, {
      bytes,
      contentType: options?.httpMetadata?.contentType ?? "application/octet-stream"
    });
    return { key };
  }

  async get(key: string) {
    const object = this.store.get(key);
    if (!object) return null;
    return {
      body: new Response(Uint8Array.from(object.bytes)).body,
      httpMetadata: { contentType: object.contentType },
      size: object.bytes.byteLength
    };
  }
}
