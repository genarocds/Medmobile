import test from "node:test";
import assert from "node:assert/strict";
import { analyzeLocally, applyRedactions } from "./engine";

test("detects and redacts email, phone, SSN, DOB, MRN and labelled patient name", () => {
  const source = [
    "Patient: María Example",
    "DOB: 02/14/1980",
    "Email: maria@example.test",
    "Phone: (787) 555-0142",
    "SSN: 123-45-6789",
    "MRN: MRN-12345678",
  ].join("\n");
  const result = analyzeLocally(source);
  const categories = result.findings.map((item) => item.category);
  for (const expected of ["name", "date", "email", "phone", "ssn", "record"]) {
    assert.ok(categories.includes(expected as (typeof result.findings)[number]["category"]), expected);
  }
  assert.ok(!result.redactedText.includes("maria@example.test"));
  assert.ok(!result.redactedText.includes("123-45-6789"));
  assert.ok(!result.redactedText.includes("María Example"));
});

test("clinical terms are review-only by default and are not redacted", () => {
  const source = "History: hypertension; medication: lisinopril 10 mg.";
  const result = analyzeLocally(source);
  assert.ok(result.findings.some((item) => item.category === "condition" && !item.redact));
  assert.ok(result.findings.some((item) => item.category === "medication" && !item.redact));
  assert.equal(result.redactedText, source);
});

test("manual review can include or exclude a finding from redaction", () => {
  const source = "Contact maria@example.test for follow-up.";
  const result = analyzeLocally(source);
  const email = result.findings.find((item) => item.category === "email");
  assert.ok(email);
  assert.ok(result.redactedText.includes("[EMAIL]"));
  const kept = result.findings.map((item) => item.id === email.id ? { ...item, redact: false } : item);
  assert.equal(applyRedactions(source, kept), source);
  const manuallyAdded = [...kept, { id: "manual-1", category: "name" as const, value: "Contact", start: 0, end: 7, confidence: "review" as const, redact: true }];
  assert.ok(applyRedactions(source, manuallyAdded).startsWith("[NAME]"));
});

test("Spanish accents and Unicode offsets are preserved", () => {
  const source = "Paciente: José Pérez. Correo: jose@example.test. Tiene hipertensión.";
  const result = analyzeLocally(source);
  assert.ok(result.findings.some((item) => item.category === "name" && item.value === "José Pérez"));
  assert.ok(result.findings.some((item) => item.category === "condition" && item.value.toLowerCase() === "hipertensión"));
  assert.ok(result.redactedText.includes("hipertensión"));
});

test("does not redact ordinary numbers or unlabelled dates as identifiers", () => {
  const source = "Follow-up in 30 days. Reference value 12345. Appointment 03/12/2025.";
  const result = analyzeLocally(source);
  assert.equal(result.piiCount, 0);
  assert.equal(result.redactedText, source);
});
