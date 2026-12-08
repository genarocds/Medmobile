/** Hard limits applied before and during extraction. Exceeding any of them fails closed. */
export const LIMITS = {
  /** Largest file accepted from the picker, in bytes. */
  maxFileBytes: 10 * 1024 * 1024,
  /** Largest total size of XML parts read out of a DOCX archive, in bytes. */
  maxDocxUncompressedBytes: 30 * 1024 * 1024,
  /** Most pages read from a PDF. */
  maxPdfPages: 200,
  /** Most characters returned for one document. */
  maxTextChars: 1_000_000,
} as const;
