import { extractDocx } from "./docx";
import type { DocxWarning } from "./docx";
import { DocumentError } from "./errors";
import { detectFormat } from "./format";
import type { DocumentFormat } from "./format";
import { LIMITS } from "./limits";
import { extractPdf } from "./pdf";

export { DocumentError } from "./errors";
export type { DocumentErrorCode } from "./errors";
export { LIMITS } from "./limits";
export { base64ToBytes } from "./base64";
export type { DocumentFormat } from "./format";

export type ImportWarning = DocxWarning;

export type ImportedDocument = {
  format: DocumentFormat;
  text: string;
  pages?: number;
  warnings: ImportWarning[];
};

function decodeText(bytes: Uint8Array): string {
  // Strip a UTF-8 byte order mark if present; replace invalid sequences instead of failing.
  const view = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? bytes.subarray(3) : bytes;
  return new TextDecoder("utf-8").decode(view);
}

/**
 * Turn picked file bytes into plain text. Every failure is a DocumentError with a stable code.
 * Nothing here writes to disk, logs, or sends data anywhere.
 */
export async function importDocument(bytes: Uint8Array, fileName: string): Promise<ImportedDocument> {
  const format = detectFormat(bytes, fileName);

  let text: string;
  let pages: number | undefined;
  let warnings: ImportWarning[] = [];

  if (format === "txt") {
    text = decodeText(bytes);
  } else if (format === "docx") {
    const result = extractDocx(bytes);
    text = result.text;
    warnings = result.warnings;
  } else {
    const result = await extractPdf(bytes);
    text = result.text;
    pages = result.pages;
  }

  if (!text.trim()) throw new DocumentError("empty");
  if (text.length > LIMITS.maxTextChars) throw new DocumentError("too_large");
  return { format, text, pages, warnings };
}
