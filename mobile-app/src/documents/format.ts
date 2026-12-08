import { DocumentError } from "./errors";
import { LIMITS } from "./limits";

export type DocumentFormat = "txt" | "pdf" | "docx";

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((value, index) => bytes[offset + index] === value);

/**
 * Decide the format from the file's bytes, not its name or reported MIME type.
 * The name is used only to tell plain text from unknown binary data.
 */
export function detectFormat(bytes: Uint8Array, fileName: string): DocumentFormat {
  if (bytes.length === 0) throw new DocumentError("empty");
  if (bytes.length > LIMITS.maxFileBytes) throw new DocumentError("too_large");

  // %PDF- may follow a few bytes of junk, but must appear in the first 1 KiB.
  const head = bytes.subarray(0, Math.min(bytes.length, 1024));
  for (let i = 0; i + 5 <= head.length; i++) {
    if (startsWith(head, [0x25, 0x50, 0x44, 0x46, 0x2d], i)) return "pdf";
  }

  // ZIP local file header: could be DOCX, XLSX, PPTX, or any archive. The DOCX reader checks the contents.
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return "docx";

  // OLE compound file: legacy .doc, or a password-protected Office file.
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) throw new DocumentError("encrypted");

  // Plain text must be a .txt name and contain no NUL bytes.
  if (/\.txt$/i.test(fileName) && !bytes.subarray(0, Math.min(bytes.length, 4096)).includes(0)) return "txt";

  throw new DocumentError("unsupported_format");
}
