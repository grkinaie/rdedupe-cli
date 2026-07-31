# rdedupe-cli

Model responses arrive as near-duplicates: same answer, different casing,
punctuation, or wrapper text. `rdedupe` collapses them into similarity buckets
so a reviewer reads one canonical response per cluster instead of the whole
file.

## What it does

- Reads JSONL where each line carries a `response` string and optional `id` or `prompt`.
- Normalizes with NFKC, lowercasing, punctuation stripping, whitespace collapsing.
- Builds token shingles and compares them with Jaccard similarity.
- Groups records whose leading `--bucket` tokens match and whose score clears `--threshold`.

## Usage

```
node --experimental-strip-types src/cli.ts responses.jsonl --bucket 3
```

```
bucket 9f2c1a7d (3)
  a41 webhook payload retried twice, dedupe key ignored
  b07 webhook payload retried twice dedupe key ignored
  c55 Webhook payload retried twice. Dedupe key ignored.
bucket 3b81ee02 (1)
  d12 completely different answer about queue depth
```

Flags: `--bucket N` prefix window, `--threshold F` similarity floor,
`--shingle N` shingle width, `--json` machine-readable report, `--help`.

## Edge cases

- Blank or punctuation-only responses land in the shared `empty` bucket.
- Malformed JSONL exits 2 and names the offending line on stderr.
- Records without an `id` are labeled `line-N` from their input position.
- A second cluster sharing a prefix gets a `-2`, `-3` key suffix.

## Caveats

- Prefix bucketing misses clusters that only agree after the first N tokens.
- Similarity is lexical, not semantic; paraphrases stay separate.
- The whole file is read into memory before bucketing.

## Tests

```
node --experimental-strip-types --test tests/
```
