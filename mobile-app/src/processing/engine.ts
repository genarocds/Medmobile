export type FindingCategory = "name" | "address" | "email" | "phone" | "ssn" | "date" | "record" | "condition" | "medication" | "dosage";

export type Finding = {
  id: string;
  category: FindingCategory;
  value: string;
  start: number;
  end: number;
  confidence: "high" | "review";
  /** Whether this finding is included in the redacted export. Reviewers can change this. */
  redact: boolean;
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

// Case-insensitive label match without the `i` flag, so the captured name must
// still start with a real capital letter (`Name: pain in knee` is not a name).
const ci = (word: string): string =>
  [...word].map((c) => `[${c.toUpperCase()}${c.toLowerCase()}]`).join("");
// A name word: capital letter first. Horizontal whitespace only, so a name
// never runs onto the next line (`Maria Example\nDOB: ...`).
const NAME_WORD = "[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-öø-ÿ'’-]+";

const PII_PATTERNS: Pattern[] = [
  { category: "email", expression: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { category: "ssn", expression: /\b\d{3}-\d{2}-\d{4}\b/g },
  { category: "record", expression: /\b(?:MRN|medical record(?: number)?|número de expediente|numero de expediente)\s*[:#-]?\s*([A-Z0-9-]{5,})/gi, capture: 1 },
  { category: "date", expression: /\b(?:DOB|date of birth|fecha de nacimiento)\s*[:#-]?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/gi, capture: 1 },
  { category: "phone", expression: /(?:^|[^0-9])((?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4})(?!\d)/g, capture: 1 },
  { category: "name", expression: new RegExp(
    `\\b(?:${ci("patient")}(?:[ \\t]+${ci("name")})?|${ci("name")}|${ci("nombre")}(?:[ \\t]+${ci("de")}l?[ \\t]+${ci("paciente")})?|${ci("paciente")})[ \\t]*[:#-][ \\t]*(${NAME_WORD}(?:[ \\t]+${NAME_WORD}){0,3})`,
    "gu",
  ), capture: 1 },
  { category: "address", expression: /\b(?:address|dirección|direccion|street address)\s*[:#-]\s*([^\r\n]{5,100})/giu, capture: 1 },
];

const CLINICAL_TERMS: Array<{ category: "condition" | "medication" | "dosage"; terms: string[] }> = [
  { category: "condition", terms: [
    "diabetes mellitus", "diabetes", "hypertension", "hipertensión", "hipertension",
    "asthma", "asma", "cancer", "cáncer", "leukemia", "leucemia", "heart failure",
    "insuficiencia cardíaca", "insuficiencia cardiaca", "chronic kidney disease",
    "enfermedad renal crónica", "enfermedad renal cronica", "copd", "epoc",
  ] },
  { category: "medication", terms: [
    "metformin", "metformina", "insulin", "insulina", "lisinopril", "atorvastatin",
    "imatinib", "losartan", "amlodipine", "omeprazole", "ibuprofen", "acetaminophen",
    "paracetamol", "amoxicillin", "warfarin", "apixaban",
  ] },
  { category: "dosage", terms: ["mg", "mcg", "ml", "units", "unidades", "milligrams", "miligramos"] },
];

const LABELS: Record<FindingCategory, string> = {
  name: "NAME",
  address: "ADDRESS",
  email: "EMAIL",
  phone: "PHONE",
  ssn: "SSN",
  date: "DATE OF BIRTH",
  record: "RECORD ID",
  condition: "CONDITION",
  medication: "MEDICATION",
  dosage: "DOSAGE",
};

const PII_CATEGORIES: FindingCategory[] = ["name", "address", "email", "phone", "ssn", "date", "record"];

function makeFinding(category: FindingCategory, value: string, start: number, end: number, index: number): Finding {
  const pii = PII_CATEGORIES.includes(category);
  return {
    id: `${category}-${start}-${index}`,
    category,
    value,
    start,
    end,
    confidence: pii ? "high" : "review",
    redact: pii,
  };
}

export function applyRedactions(input: string, findings: Finding[]): string {
  let output = input;
  const selected = findings
    .filter((item) => item.redact && item.start >= 0 && item.end > item.start && item.end <= input.length)
    .sort((a, b) => b.start - a.start);

  for (const item of selected) {
    output = output.slice(0, item.start) + `[${LABELS[item.category]}]` + output.slice(item.end);
  }
  return output;
}

/**
 * A conservative, transparent local demonstration engine.
 * This is NOT OpenMed, a clinical NLP system, or a validated de-identification tool.
 * Automatic detections are suggestions; a human must review every finding and export.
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
      // ASCII boundaries are deliberate: accented Spanish letters inside a term remain valid.
      const expression = new RegExp(`(^|[^A-Za-z0-9_])(${escaped})(?=$|[^A-Za-z0-9_])`, "gi");
      for (const match of input.matchAll(expression)) {
        if (match.index === undefined) continue;
        const value = match[2];
        const start = match.index + match[1].length;
        candidates.push(makeFinding(group.category, value, start, start + value.length, sequence++));
      }
    }
  }

  // Prefer explicit identifiers over clinical suggestions; for equal starts prefer the longest span.
  const priority: Record<FindingCategory, number> = {
    name: 1, address: 1, email: 1, ssn: 1, record: 1, date: 1, phone: 1,
    condition: 2, medication: 2, dosage: 3,
  };
  const ordered = candidates.sort((a, b) =>
    a.start - b.start || priority[a.category] - priority[b.category] || (b.end - b.start) - (a.end - a.start),
  );
  const findings: Finding[] = [];
  for (const item of ordered) {
    const previous = findings[findings.length - 1];
    if (previous && item.start < previous.end) continue;
    findings.push(item);
  }

  const piiCount = findings.filter((item) => PII_CATEGORIES.includes(item.category)).length;
  return {
    findings,
    redactedText: applyRedactions(input, findings),
    piiCount,
    clinicalCount: findings.length - piiCount,
    engine: "local-rules",
  };
}
