// Generates SYNTHETIC test documents for device testing. All names, numbers and
// addresses are invented. Never put real patient information in these files.
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { makeDocx, makePdf, paragraph, documentXml } from "../src/documents/__tests__/fixtures";

const out = join(__dirname, "..", "test-docs");
mkdirSync(out, { recursive: true });

export const NOTE_LINES = [
  "SYNTHETIC TEST NOTE - NOT A REAL PATIENT",
  "Patient: Maria Example",
  "DOB: 02/14/1980",
  "MRN: MRN-12345678",
  "Phone: (787) 555-0142",
  "Email: maria.example@example.test",
  "SSN: 123-45-6789",
  "Address: 12 Calle Sol, San Juan",
  "History: hypertension; medication: lisinopril 10 mg daily.",
];

writeFileSync(join(out, "synthetic-note.txt"), NOTE_LINES.join("\n") + "\n");
writeFileSync(join(out, "synthetic-note.pdf"), makePdf(NOTE_LINES));
writeFileSync(join(out, "synthetic-note.docx"), makeDocx({
  "word/document.xml": documentXml(NOTE_LINES.map(paragraph).join("")),
}));
// Spanish variant for the ES labels
const ES = ["NOTA SINTÉTICA DE PRUEBA", "Nombre del paciente: José Pérez", "Fecha de nacimiento: 03/09/1975",
  "Dirección: Calle Luna 5, Ponce", "Teléfono: (787) 555-0199"];
writeFileSync(join(out, "synthetic-note-es.txt"), ES.join("\n") + "\n");
console.log("wrote", out);
