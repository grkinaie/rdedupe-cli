import assert from "node:assert/strict";
import test from "node:test";

import { bucketKey, dedupe } from "../src/dedupe.ts";
import { jaccard, normalizeText, shingles, tokenize } from "../src/normalize.ts";

test("normalizeText strips punctuation and case", () => {
  assert.equal(normalizeText("  Hello,   WORLD! "), "hello world");
});

test("tokenize returns an empty list for blank input", () => {
  assert.deepEqual(tokenize("   ... "), []);
});

test("shingles respects the width", () => {
  const set = shingles(["a", "b", "c", "d"], 2);
  assert.deepEqual([...set].sort(), ["a b", "b c", "c d"]);
});

test("jaccard scores identical sets as one", () => {
  const left = new Set(["a", "b"]);
  assert.equal(jaccard(left, new Set(["a", "b"])), 1);
  assert.equal(jaccard(left, new Set(["c"])), 0);
});

test("bucketKey groups shared prefixes", () => {
  const one = { response: "the webhook payload arrived twice" };
  const two = { response: "the webhook payload arrived twice today" };
  assert.equal(bucketKey(one, 3), bucketKey(two, 3));
});

test("dedupe collapses near-identical responses", () => {
  const records = [
    { id: "a", response: "Webhook payload retried twice, dedupe key ignored." },
    { id: "b", response: "webhook payload retried twice dedupe key ignored" },
    { id: "c", response: "Completely different answer about queues." },
  ];
  const buckets = dedupe(records, { bucket: 2, threshold: 0.7, shingle: 2 });
  assert.equal(buckets.length, 2);
  assert.equal(buckets[0].members.length, 2);
  assert.equal(buckets[0].canonical.id, "a");
});

test("dedupe keeps empty responses together", () => {
  const buckets = dedupe([{ id: "a", response: "" }, { id: "b", response: "   " }], {});
  assert.equal(buckets.length, 1);
  assert.equal(buckets[0].key, "empty");
  assert.equal(buckets[0].members.length, 2);
});
