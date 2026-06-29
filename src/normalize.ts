const PUNCTUATION = /[^\p{L}\p{N}\s]+/gu;

export function normalizeText(input: string): string {
  if (typeof input !== "string") return "";
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(PUNCTUATION, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  const text = normalizeText(input);
  if (text.length === 0) return [];
  return text.split(" ");
}

export function shingles(tokens: string[], width: number): Set<string> {
  const size = Math.max(1, Math.min(width, tokens.length));
  const out = new Set<string>();
  for (let i = 0; i + size <= tokens.length; i += 1) {
    out.add(tokens.slice(i, i + size).join(" "));
  }
  if (out.size === 0 && tokens.length > 0) out.add(tokens.join(" "));
  return out;
}

export function jaccard(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 && right.size === 0) return 1;
  const [small, large] = left.size <= right.size ? [left, right] : [right, left];
  let shared = 0;
  for (const item of small) {
    if (large.has(item)) shared += 1;
  }
  const union = left.size + right.size - shared;
  return union === 0 ? 1 : shared / union;
}

export function fingerprint(input: string, limit = 6): string {
  const tokens = tokenize(input);
  if (tokens.length === 0) return "empty";
  return tokens.slice(0, limit).join("-");
}
