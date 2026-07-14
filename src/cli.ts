#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { DEFAULTS, dedupe, label, type Bucket, type DedupeOptions, type ResponseRecord } from "./dedupe.ts";

export interface ParsedArgs {
  file: string;
  options: DedupeOptions;
  json: boolean;
  help: boolean;
}

export const USAGE = [
  "rdedupe <responses.jsonl> [options]",
  "",
  "  --bucket N      leading-token window used to form buckets (default 3)",
  "  --threshold F   Jaccard similarity floor between 0 and 1 (default 0.8)",
  "  --shingle N     token shingle width (default 3)",
  "  --json          emit the bucket report as JSON",
  "  --help          print this message",
].join("\n");

function toNumber(flag: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${flag} expects a number`);
  return parsed;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = { file: "", options: { ...DEFAULTS }, json: false, help: false };
  const rest: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      parsed.help = true;
      continue;
    }
    if (arg === "--json") {
      parsed.json = true;
      continue;
    }
    if (arg === "--bucket" || arg === "--threshold" || arg === "--shingle") {
      const value = argv[i + 1];
      if (value === undefined) throw new Error(`missing value for ${arg}`);
      i += 1;
      if (arg === "--bucket") parsed.options.bucket = toNumber(arg, value);
      if (arg === "--threshold") parsed.options.threshold = toNumber(arg, value);
      if (arg === "--shingle") parsed.options.shingle = toNumber(arg, value);
      continue;
    }
    if (arg.startsWith("--")) throw new Error(`unknown flag ${arg}`);
    rest.push(arg);
  }

  if (rest.length > 1) throw new Error("expected a single input file");
  parsed.file = rest[0] ?? "";
  return parsed;
}

export function readRecords(path: string): ResponseRecord[] {
  const text = readFileSync(path, "utf8");
  const records: ResponseRecord[] = [];
  text.split("\n").forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.length === 0) return;
    let value: unknown;
    try {
      value = JSON.parse(trimmed);
    } catch {
      throw new Error(`invalid JSON on line ${index + 1}`);
    }
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`line ${index + 1} is not an object`);
    }
    const record = value as ResponseRecord;
    if (typeof record.response !== "string") {
      throw new Error(`line ${index + 1} has no response string`);
    }
    if (typeof record.id !== "string" || record.id.length === 0) record.id = `line-${index + 1}`;
    records.push(record);
  });
  return records;
}

export function formatText(buckets: Bucket[]): string {
  const lines: string[] = [];
  for (const bucket of buckets) {
    lines.push(`bucket ${bucket.key} (${bucket.members.length})`);
    for (const member of bucket.members) {
      const text = member.response.replace(/\s+/g, " ").trim();
      const preview = text.length > 64 ? `${text.slice(0, 61)}...` : text;
      lines.push(`  ${label(member)} ${preview}`);
    }
  }
  return lines.join("\n");
}

export function formatJson(buckets: Bucket[]): string {
  const report = buckets.map((bucket) => ({
    key: bucket.key,
    size: bucket.members.length,
    canonical: bucket.canonical.id ?? null,
    members: bucket.members.map((member) => member.id ?? null),
  }));
  return JSON.stringify(report, null, 2);
}

export function main(argv: string[]): number {
  let parsed: ParsedArgs;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  if (parsed.help) {
    console.log(USAGE);
    return 0;
  }
  if (parsed.file.length === 0) {
    console.error(USAGE);
    return 2;
  }
  let records: ResponseRecord[];
  try {
    records = readRecords(parsed.file);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  const buckets = dedupe(records, parsed.options);
  const report = parsed.json ? formatJson(buckets) : formatText(buckets);
  if (report.length > 0) console.log(report);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
