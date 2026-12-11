import { test } from "node:test";
import assert from "node:assert/strict";
import { categoryFor, entitiesToFindings } from "../openmedMapping";

test("maps known PII labels to app categories", () => {
  assert.equal(categoryFor("first_name"), "name");
  assert.equal(categoryFor("phone_number"), "phone");
  assert.equal(categoryFor("date_of_birth"), "date");
});

test("unknown PII labels still redact, under record", () => {
  assert.equal(categoryFor("vehicle_identifier"), "record");
});

test("builds findings with exact spans and redaction on by default", () => {
  const text = "Patient Alice Nguyen, alice@example.org";
  const findings = entitiesToFindings(text, [
    { label: "email", start: 22, end: 39, score: 0.97 },
    { label: "first_name", start: 8, end: 13, score: 0.7 },
  ]);
  assert.deepEqual(findings.map((f) => [f.category, f.value, f.confidence, f.redact]), [
    ["name", "Alice", "review", true],
    ["email", "alice@example.org", "high", true],
  ]);
});

test("drops invalid spans instead of guessing", () => {
  const findings = entitiesToFindings("short", [
    { label: "email", start: 3, end: 99, score: 0.9 },
    { label: "email", start: 2, end: 2, score: 0.9 },
    { label: "email", start: -1, end: 2, score: 0.9 },
  ]);
  assert.equal(findings.length, 0);
});
