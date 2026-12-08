import { DocumentError } from "./errors";
import { LIMITS } from "./limits";

export type PdfResult = { text: string; pages: number };

type PdfTextItem = { str?: string; hasEOL?: boolean };

/**
 * Extract the text layer of a PDF with pdf.js. Scanned pages have no text layer and are not read here;
 * they need the OCR step. If pdf.js cannot load in the current runtime this fails closed.
 */
export async function extractPdf(bytes: Uint8Array): Promise<PdfResult> {
  let unpdf: typeof import("unpdf");
  try {
    unpdf = await import("unpdf");
  } catch {
    throw new DocumentError("extractor_unavailable");
  }

  let doc: Awaited<ReturnType<typeof unpdf.getDocumentProxy>>;
  try {
    // pdf.js transfers the buffer to its parser, so give it a copy and keep the caller's bytes intact.
    doc = await unpdf.getDocumentProxy(bytes.slice(), { verbosity: 0 });
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    if (name === "PasswordException") throw new DocumentError("encrypted");
    if (name === "InvalidPDFException" || name === "FormatError" || name === "MissingPDFException") {
      throw new DocumentError("corrupt");
    }
    throw new DocumentError("corrupt");
  }

  try {
    if (doc.numPages > LIMITS.maxPdfPages) throw new DocumentError("too_large");
    const pages: string[] = [];
    let length = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      let line = "";
      for (const item of content.items as PdfTextItem[]) {
        if (typeof item.str !== "string") continue;
        line += item.str;
        if (item.hasEOL) line += "\n";
      }
      const text = line.replace(/[ \t]+\n/g, "\n").trim();
      length += text.length;
      if (length > LIMITS.maxTextChars) throw new DocumentError("too_large");
      pages.push(text);
      page.cleanup();
    }
    const text = pages.join("\n\n").trim();
    if (!text) throw new DocumentError("no_text");
    return { text, pages: doc.numPages };
  } finally {
    await doc.loadingTask.destroy();
  }
}
