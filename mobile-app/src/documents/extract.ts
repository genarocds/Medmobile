import * as FileSystem from "expo-file-system/legacy";
import { extractDocxTextFromBytes } from "./docx";

export const MAX_IMPORT_BYTES = 15 * 1024 * 1024;

export type ImportedDocumentKind = "txt" | "pdf" | "docx" | "image";

export class DocumentImportError extends Error {
  constructor(
    message: string,
    public readonly code: "too-large" | "unsupported" | "native-build-required" | "scanned-pdf" | "ocr-failed" | "invalid-file",
  ) {
    super(message);
    this.name = "DocumentImportError";
  }
}

function decodeBase64(input: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = input.replace(/[^A-Za-z0-9+/]/g, "");
  const output = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let offset = 0;
  for (const char of clean) {
    const value = alphabet.indexOf(char);
    if (value < 0) continue;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output[offset++] = (buffer >> bits) & 0xff;
    }
  }
  return output.slice(0, offset);
}

export function getDocumentKind(name: string, mimeType?: string | null): ImportedDocumentKind {
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "txt" || mimeType === "text/plain") return "txt";
  if (extension === "pdf" || mimeType === "application/pdf") return "pdf";
  if (extension === "docx" || mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return "docx";
  if (["png", "jpg", "jpeg", "webp", "heic"].includes(extension || "") || mimeType?.startsWith("image/")) return "image";
  throw new DocumentImportError("Choose a TXT, PDF, DOCX, or image file.", "unsupported");
}

export async function extractDocumentText(
  uri: string,
  name: string,
  mimeType?: string | null,
  runImageOcr = false,
): Promise<{ text: string; kind: ImportedDocumentKind; note?: string }> {
  const kind = getDocumentKind(name, mimeType);
  const info = await FileSystem.getInfoAsync(uri);
  if (info.exists && typeof info.size === "number" && info.size > MAX_IMPORT_BYTES) {
    throw new DocumentImportError("This file is larger than the 15 MB import limit.", "too-large");
  }

  if (kind === "txt") {
    const text = await FileSystem.readAsStringAsync(uri);
    if (!text.trim()) throw new DocumentImportError("This text file is empty.", "invalid-file");
    return { text, kind };
  }

  if (kind === "docx") {
    const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
    return { text: extractDocxTextFromBytes(decodeBase64(base64)), kind };
  }

  if (kind === "pdf") {
    let pdfModule: typeof import("expo-pdf-text-extract");
    try {
      pdfModule = await import("expo-pdf-text-extract");
    } catch {
      throw new DocumentImportError("PDF text extraction requires a Medmobile development build. Expo Go does not include the native PDF module.", "native-build-required");
    }
    if (!pdfModule.isAvailable()) {
      throw new DocumentImportError("PDF text extraction requires a Medmobile development build. Expo Go does not include the native PDF module.", "native-build-required");
    }
    const text = await pdfModule.extractText(uri);
    if (!text.trim()) {
      throw new DocumentImportError("No selectable text was found. This PDF may be a scanned image. Import page images for optional on-device OCR; no network OCR was attempted.", "scanned-pdf");
    }
    return { text, kind };
  }

  if (!runImageOcr) {
    throw new DocumentImportError("On-device OCR must be explicitly confirmed before processing this image.", "ocr-failed");
  }
  try {
    const ocrModule = await import("expo-mlkit-ocr");
    const result = await ocrModule.recognizeText(uri);
    if (!result.text.trim()) throw new Error("No text recognized.");
    return { text: result.text, kind, note: "Text recognized on this device. Review the extracted text for OCR mistakes." };
  } catch {
    throw new DocumentImportError("On-device OCR could not read this image. Try a clearer, well-lit image.", "ocr-failed");
  }
}
