import { createHash } from "node:crypto";

import { jaccard, shingles, tokenize } from "./normalize.ts";

export interface ResponseRecord {
  id?: string;
  prompt?: string;
  response: string;
  [key: string]: unknown;
}

export interface Bucket {
  key: string;
  canonical: ResponseRecord;
  members: ResponseRecord[];
}

export interface DedupeOptions {
  bucket: number;
  threshold: number;
  shingle: number;
}

export const DEFAULTS: DedupeOptions = { bucket: 3, threshold: 0.8, shingle: 3 };

function digest(text: string): string {
  return createHash("sha1").update(text).digest("hex").slice(0, 8);
}

export function clamp(value: number, low: number, high: number): number {
  if (!Number.isFinite(value)) return low;
  return Math.min(high, Math.max(low, value));
}

export function bucketKey(record: ResponseRecord, width: number): string {
  const tokens = tokenize(record.response);
  if (tokens.length === 0) return "empty";
  const size = Math.max(1, Math.min(width, tokens.length));
  return digest(tokens.slice(0, size).join(" "));
}

export function label(record: ResponseRecord): string {
  if (typeof record.id === "string" && record.id.length > 0) return record.id;
  return "unlabeled";
}

export function dedupe(records: ResponseRecord[], options: Partial<DedupeOptions> = {}): Bucket[] {
  const merged: DedupeOptions = { ...DEFAULTS, ...options };
  const threshold = clamp(merged.threshold, 0, 1);
  const shingleWidth = Math.max(1, Math.trunc(merged.shingle));
  const buckets = new Map<string, { bucket: Bucket; set: Set<string> }>();

  records.forEach((record) => {
    const set = shingles(tokenize(record.response), shingleWidth);
    const base = bucketKey(record, merged.bucket);
    let key = base;
    let slot = buckets.get(key);

    if (slot && jaccard(slot.set, set) < threshold) {
      let suffix = 2;
      key = `${base}-${suffix}`;
      slot = buckets.get(key);
      while (slot && jaccard(slot.set, set) < threshold) {
        suffix += 1;
        key = `${base}-${suffix}`;
        slot = buckets.get(key);
      }
    }

    if (slot) {
      slot.bucket.members.push(record);
      return;
    }

    buckets.set(key, { bucket: { key, canonical: record, members: [record] }, set });
  });

  return [...buckets.values()]
    .map((entry) => entry.bucket)
    .sort((left, right) => right.members.length - left.members.length || left.key.localeCompare(right.key));
}
