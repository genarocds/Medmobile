export type FindingCategory = "email" | "phone" | "ssn" | "date" | "record" | "condition" | "medication" | "dosage";

export type Finding = {
  id: string;
  category: FindingCategory;
  value: string;
  start: number;
  end: number;
  confidence: "high" | "review";
};

export type ProcessingResult = {
  findings: Finding[];
  redactedText: string;
  piiCount: number;
  clinicalCount: number;
  engine: "local-rules";
};

type Pattern = {
  category: FindingCategory;
  expression: RegExp;
  capture?: number;
};

const PII_PATTERNS: Pattern[] = [
  { category: "email", expression: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { category: "ssn", expression: /\b\d{3}-\d{2}-\d{4}\b/g },
  { category: "record", expression: /\b(?:MRN|medical record(?: number)?)\s*[:#-]?\s*[A-Z0-9-]{5,}\b/gi },
  { category: "date", expression: /\b(?:DOB|date of birth)\s*[:#-]?\s*(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/gi },
  { category: "phone", expression: /(?:^|[^0-9])((?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4})(?!\d)/g, capture: 1 },
];

const CLINICAL_TERMS: Array<{ category: "condition" | "medication" | "dosage"; terms: string[] }> = [
  { category: "condition", terms: ["diabetes", "hypertension", "asthma", "cancer", "leukemia", "diabetes mellitus", "hipertensión", "asma", "cáncer", "leucemia"] },
  { category: "medication", terms: ["metformin", "insulin", "lisinopril", "atorvastatin", "imatinib", "metformina", "insulina"] },
  { category: "dosage", terms: ["mg", "mcg", "ml", "mL", "units", "unidades"] },
];

const LABELS: Record<FindingCategory, string> = {
  email: "EMAIL",
  phone: "PHONE",
  ssn: "SSN",
  date: "DATE OF BIRTH",
  record: "RECORD ID",
  condition: "CONDITION",
  medication: "MEDICATION",
  dosage: "DOSAGE",
};

function makeFinding(category: FindingCategory, value: string, start: number, end: number, index: number): Finding {
  return { id: `${category}-${start}-${index}`, category, value, start, end, confidence: category === "condition" || category === "medication" ? "review" : "high" };
}

/**
 * A conservative, transparent local demonstration engine.
 * This is NOT OpenMed, a clinical NLP system, or a validated de-identification tool.
 */
export function analyzeLocally(input: string): ProcessingResult {
  const candidates: Finding[] = [];
  let sequence = 0;

  for (const pattern of PII_PATTERNS) {
    pattern.expression.lastIndex = 0;
    for (const match of input.matchAll(pattern.expression)) {
      if (match.index === undefined) continue;
      const value = pattern.capture ? match[pattern.capture] : match[0];
      const start = match.index + (pattern.capture ? match[0].indexOf(value) : 0);
      candidates.push(makeFinding(pattern.category, value, start, start + value.length, sequence++));
    }
  }

  for (const group of CLINICAL_TERMS) {
    for (const term of group.terms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const expression = new RegExp(`\\b${escaped}\\b`, "gi");
      for (const match of input.matchAll(expression)) {
        if (match.index === undefined) continue;
        candidates.push(makeFinding(group.category, match[0], match.index, match.index + match[0].length, sequence++));
      }
    }
  }

  // Prefer explicit PII patterns when two findings overlap.
  const priority: Record<FindingCategory, number> = { email: 1, ssn: 1, record: 1, date: 1, phone: 1, condition: 2, medication: 2, dosage: 3 };
  const ordered = candidates.sort((a, b) => a.start - b.start || priority[a.category] - priority[b.category] || (b.end - b.start) - (a.end - a.start));
  const findings: Finding[] = [];
  for (const item of ordered) {
    const previous = findings[findings.length - 1];
    if (previous && item.start < previous.end) continue;
    findings.push(item);
  }

  const pii = findings.filter((item) => ["email", "phone", "ssn", "date", "record"].includes(item.category));
  let redactedText = input;
  for (const item of [...pii].sort((a, b) => b.start - a.start)) {
    redactedText = redactedText.slice(0, item.start) + `[${LABELS[item.category]}]` + redactedText.slice(item.end);
  }

  return {
    findings,
    redactedText,
    piiCount: pii.length,
    clinicalCount: findings.length - pii.length,
    engine: "local-rules",
  };
}
