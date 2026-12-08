import { unzipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";

const MAX_DOCX_BYTES = 15 * 1024 * 1024;
const MAX_XML_BYTES = 40 * 1024 * 1024;

function collectWordText(node: unknown, key = ""): string {
  if (typeof node === "string" || typeof node === "number") {
    return key === "w:t" || key === "#text" ? String(node) : "";
  }
  if (Array.isArray(node)) return node.map((item) => collectWordText(item)).join("");
  if (!node || typeof node !== "object") return "";

  let output = "";
  for (const [childKey, value] of Object.entries(node as Record<string, unknown>)) {
    if (childKey === "w:t") {
      output += typeof value === "string" ? value : collectWordText(value, childKey);
    } else if (childKey === "w:p") {
      output += collectWordText(value) + "\n";
    } else {
      output += collectWordText(value, childKey);
    }
  }
  return output;
}

/**
 * Extracts plain text from the main document part of a DOCX archive.
 * No document is uploaded or written to persistent storage.
 */
export function extractDocxTextFromBytes(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) throw new Error("The DOCX file is empty.");
  if (bytes.byteLength > MAX_DOCX_BYTES) throw new Error("The DOCX file exceeds the 15 MB import limit.");

  let archive: Record<string, Uint8Array>;
  try {
    archive = unzipSync(bytes);
  } catch {
    throw new Error("The DOCX archive is invalid or corrupted.");
  }

  const documentXml = archive["word/document.xml"];
  if (!documentXml) throw new Error("The DOCX file does not contain a Word document body.");
  if (documentXml.byteLength > MAX_XML_BYTES) throw new Error("The DOCX document expands beyond the safe extraction limit.");

  const xml = new TextDecoder().decode(documentXml);
  const parsed = new XMLParser({
    ignoreAttributes: true,
    preserveOrder: false,
    trimValues: false,
    processEntities: false,
  }).parse(xml);

  const text = collectWordText(parsed).replace(/[ \t]+\n/g, "\n").trim();
  if (!text) throw new Error("No readable text was found in this DOCX document.");
  return text;
}
