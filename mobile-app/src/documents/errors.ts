/**
 * Stable, content-free failure codes for document import.
 * Messages never contain file contents, file names, or extracted text.
 */
export type DocumentErrorCode =
  | "too_large"
  | "unsupported_format"
  | "corrupt"
  | "encrypted"
  | "empty"
  | "no_text"
  | "extractor_unavailable";

export class DocumentError extends Error {
  readonly code: DocumentErrorCode;

  constructor(code: DocumentErrorCode) {
    super(code);
    this.name = "DocumentError";
    this.code = code;
  }
}
