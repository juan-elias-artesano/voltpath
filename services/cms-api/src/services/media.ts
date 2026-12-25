import type { MediaMetadata, MediaObject, MediaService } from "../contracts";
import { AppError } from "../lib/errors";

export interface ImageType {
  mime: string;
  ext: string;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  let value = "";
  for (let index = start; index < end && index < bytes.length; index += 1) value += String.fromCharCode(bytes[index] ?? 0);
  return value;
}

/** Detect supported raster formats from magic bytes rather than trusting the upload label. */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a")) {
    return { mime: "image/gif", ext: "gif" };
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    return { mime: "image/webp", ext: "webp" };
  }
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === "ftyp" && (ascii(bytes, 8, 32).includes("avif") || ascii(bytes, 8, 32).includes("avis"))) {
    return { mime: "image/avif", ext: "avif" };
  }
  return null;
}

interface MediaRow {
  id: string;
  object_key: string;
  src: string;
  alt: string;
  content_type: string;
  bytes: number;
  created_at: string;
}

function metadataFromRow(row: MediaRow): MediaMetadata {
  return {
    id: row.id,
    objectKey: row.object_key,
    src: row.src,
    alt: row.alt,
    contentType: row.content_type,
    bytes: row.bytes,
    createdAt: row.created_at
  };
}

const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

export class D1MediaService implements MediaService {
  constructor(
    private readonly db: D1Database,
    private readonly bucket: R2Bucket,
    private readonly publicBase: string,
    private readonly now: () => Date = () => new Date()
  ) {}

  async upload(file: File, alt: string): Promise<MediaMetadata> {
    const cleanedAlt = alt.trim();
    if (!cleanedAlt || cleanedAlt.length > 240) {
      throw new AppError(422, "invalid_media", "Alt text is required and must be no longer than 240 characters.");
    }
    if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
      throw new AppError(422, "invalid_media", "Images must be between 1 byte and 8 MiB.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = detectImageType(bytes);
    if (!type) {
      throw new AppError(422, "invalid_media", "Only JPEG, PNG, WebP, GIF and AVIF raster images are accepted.");
    }
    const createdAt = this.now();
    const id = crypto.randomUUID();
    const year = String(createdAt.getUTCFullYear());
    const month = String(createdAt.getUTCMonth() + 1).padStart(2, "0");
    const objectKey = `${year}/${month}/${id}.${type.ext}`;
    const base = this.publicBase.replace(/\/+$/, "");
    const src = `${base}/${objectKey}`;
    await this.bucket.put(objectKey, bytes, { httpMetadata: { contentType: type.mime } });
    await this.db
      .prepare(
        "INSERT INTO media (id, object_key, src, alt, content_type, bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(id, objectKey, src, cleanedAlt, type.mime, bytes.byteLength, createdAt.toISOString())
      .run();
    return {
      id,
      objectKey,
      src,
      alt: cleanedAlt,
      contentType: type.mime,
      bytes: bytes.byteLength,
      createdAt: createdAt.toISOString()
    };
  }

  async list(): Promise<MediaMetadata[]> {
    const result = await this.db
      .prepare("SELECT id, object_key, src, alt, content_type, bytes, created_at FROM media ORDER BY created_at DESC, id DESC")
      .all<MediaRow>();
    return (result.results ?? []).map(metadataFromRow);
  }

  async getObject(objectKey: string): Promise<MediaObject | null> {
    const object = await this.bucket.get(objectKey);
    if (!object) return null;
    return {
      body: object.body,
      contentType: object.httpMetadata?.contentType,
      size: object.size
    };
  }
}
