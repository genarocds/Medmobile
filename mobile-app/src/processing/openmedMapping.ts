import type { Finding, FindingCategory } from "./engine";

/** Raw entity as returned by the native OpenMed bridge. */
export type OpenMedEntity = { label: string; start: number; end: number; score: number };

const LABEL_CATEGORY: Record<string, FindingCategory> = {
  first_name: "name", last_name: "name", user_name: "name",
  street_address: "address", city: "address", postcode: "address", state: "address",
  email: "email",
  phone_number: "phone", fax_number: "phone",
  ssn: "ssn",
  date: "date", date_of_birth: "date",
  medical_record_number: "record", customer_id: "record", unique_id: "record", health_plan_beneficiary_number: "record",
};

/** Any PII label without a specific category is still redacted, under "record". */
export function categoryFor(label: string): FindingCategory {
  return LABEL_CATEGORY[label] ?? "record";
}

/**
 * Maps OpenMed entities to review findings. Every entity is included and pre-selected for redaction;
 * the reviewer can still change it. Out-of-range or empty spans are dropped, never guessed.
 */
export function entitiesToFindings(input: string, entities: OpenMedEntity[]): Finding[] {
  const findings: Finding[] = [];
  entities.forEach((entity, index) => {
    const { start, end, score, label } = entity;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > input.length || end <= start) return;
    findings.push({
      id: `openmed-${index}`,
      category: categoryFor(label),
      value: input.slice(start, end),
      start,
      end,
      confidence: score >= 0.9 ? "high" : "review",
      redact: true,
    });
  });
  return findings.sort((a, b) => a.start - b.start);
}
