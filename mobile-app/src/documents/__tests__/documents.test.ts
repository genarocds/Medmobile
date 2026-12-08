import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { base64ToBytes, DocumentError, importDocument, LIMITS } from "../index";
import type { DocumentErrorCode } from "../index";
import { wordXmlToText } from "../docx";
import { documentXml, makeDocx, makePdf, paragraph } from "./fixtures";

async function codeOf(run: () => Promise<unknown>): Promise<DocumentErrorCode | "no_error"> {
  try {
    await run();
    return "no_error";
  } catch (error) {
    assert.ok(error instanceof DocumentError, "expected a DocumentError");
    return error.code;
  }
}

test("base64 decoding round-trips and rejects invalid input", () => {
  assert.deepEqual([...(base64ToBytes("SGVsbG8=") ?? [])], [72, 101, 108, 108, 111]);
  assert.deepEqual([...(base64ToBytes("SGk") ?? [])], [72, 105]);
  assert.equal(base64ToBytes("not*base64"), null);
  assert.equal(base64ToBytes("A"), null);
});

test("plain text: decodes UTF-8, strips BOM, keeps accents", async () => {
  const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...strToU8("Paciente: José Ñandú")]);
  const result = await importDocument(bytes, "nota.txt");
  assert.equal(result.format, "txt");
  assert.equal(result.text, "Paciente: José Ñandú");
});

test("rejects empty, whitespace-only, unknown and NUL-bearing files", async () => {
  assert.equal(await codeOf(() => importDocument(new Uint8Array(0), "a.txt")), "empty");
  assert.equal(await codeOf(() => importDocument(strToU8("  \n "), "a.txt")), "empty");
  assert.equal(await codeOf(() => importDocument(strToU8("hello"), "a.rtf")), "unsupported_format");
  assert.equal(await codeOf(() => importDocument(new Uint8Array([65, 0, 66]), "a.txt")), "unsupported_format");
});

test("format is decided by content, not by file name", async () => {
  const pdfNamedTxt = await importDocument(makePdf(["Hello"]), "note.txt");
  assert.equal(pdfNamedTxt.format, "pdf");
  const docxNamedPdf = await importDocument(makeDocx({ "word/document.xml": documentXml(paragraph("Hi")) }), "x.pdf");
  assert.equal(docxNamedPdf.format, "docx");
});

test("rejects files over the size limit before parsing", async () => {
  const big = new Uint8Array(LIMITS.maxFileBytes + 1).fill(65);
  assert.equal(await codeOf(() => importDocument(big, "big.txt")), "too_large");
});

test("legacy or password-protected Office files are refused as encrypted", async () => {
  const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]);
  assert.equal(await codeOf(() => importDocument(ole, "a.docx")), "encrypted");
});

test("DOCX: paragraphs, entities, tabs, table cells and breaks", async () => {
  const xml = documentXml(
    paragraph("Name: Ana &amp; Co &lt;test&gt;") +
      "<w:p><w:r><w:t>A</w:t><w:tab/><w:t>B</w:t><w:br/><w:t>C</w:t></w:r></w:p>" +
      "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>y</w:t></w:r></w:p></w:tc></w:tr></w:tbl>" +
      paragraph("Unicode &#233; &#x1F600;"),
  );
  const result = await importDocument(makeDocx({ "word/document.xml": xml }), "a.docx");
  assert.equal(result.format, "docx");
  assert.match(result.text, /Name: Ana & Co <test>/);
  assert.match(result.text, /A\tB\nC/);
  assert.match(result.text, /\nx\ty\n/);
  assert.match(result.text, /é 😀/);
});

test("DOCX: headers, footers and footnotes are included; comments are flagged, not read", async () => {
  const bytes = makeDocx({
    "word/document.xml": documentXml(paragraph("Body text")),
    "word/header1.xml": documentXml(paragraph("Header with MRN-12345678")),
    "word/footer1.xml": documentXml(paragraph("Footer line")),
    "word/comments.xml": documentXml(paragraph("Secret comment")),
  });
  const result = await importDocument(bytes, "a.docx");
  assert.match(result.text, /Body text/);
  assert.match(result.text, /Header with MRN-12345678/);
  assert.match(result.text, /Footer line/);
  assert.doesNotMatch(result.text, /Secret comment/);
  assert.deepEqual(result.warnings, ["comments_not_extracted"]);
});

test("DOCX: tracked deletions are not shown but are flagged", async () => {
  const xml = documentXml('<w:p><w:del w:id="1"><w:r><w:delText>old</w:delText></w:r></w:del><w:r><w:t>new</w:t></w:r></w:p>');
  const result = await importDocument(makeDocx({ "word/document.xml": xml }), "a.docx");
  assert.equal(result.text, "new");
  assert.deepEqual(result.warnings, ["tracked_deletions_present"]);
});

test("DOCX: other ZIP files and corrupt archives are rejected", async () => {
  const xlsx = zipSync({ "xl/workbook.xml": strToU8("<x/>") });
  assert.equal(await codeOf(() => importDocument(xlsx, "a.docx")), "unsupported_format");
  const corrupt = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(await codeOf(() => importDocument(corrupt, "a.docx")), "corrupt");
});

test("DOCX: a small archive that expands past the limit is rejected", async () => {
  const filler = "a".repeat(LIMITS.maxDocxUncompressedBytes + 1024);
  const bomb = makeDocx({ "word/document.xml": documentXml(`<w:p><w:r><w:t>${filler}</w:t></w:r></w:p>`) });
  assert.ok(bomb.length < LIMITS.maxFileBytes, "fixture must pass the file-size gate");
  assert.equal(await codeOf(() => importDocument(bomb, "a.docx")), "too_large");
});

test("wordXmlToText ignores unknown entities safely", () => {
  assert.equal(wordXmlToText("<w:p><w:r><w:t>a &unknown; b &#0; c</w:t></w:r></w:p>"), "a &unknown; b  c");
});

test("PDF: extracts the text layer from every page", async () => {
  const result = await importDocument(makePdf(["Patient: Test Person", "Follow-up in 30 days"], { pages: 2 }), "a.pdf");
  assert.equal(result.format, "pdf");
  assert.equal(result.pages, 2);
  assert.match(result.text, /Patient: Test Person/);
  assert.match(result.text, /Follow-up in 30 days/);
});

test("PDF: a page with no text layer (scan-like) asks for OCR instead of returning empty text", async () => {
  assert.equal(await codeOf(() => importDocument(makePdf([]), "scan.pdf")), "no_text");
});

test("PDF: truncated or garbage PDFs are reported as corrupt", async () => {
  assert.equal(await codeOf(() => importDocument(strToU8("%PDF-1.4\nnot really a pdf"), "a.pdf")), "corrupt");
});

test("PDF: over the page limit is rejected", async () => {
  const many = makePdf(["x"], { pages: LIMITS.maxPdfPages + 1 });
  assert.equal(await codeOf(() => importDocument(many, "a.pdf")), "too_large");
});

test("errors never carry file content or names", async () => {
  try {
    await importDocument(strToU8("SECRET-NAME-123"), "SECRET-FILE.rtf");
    assert.fail("should throw");
  } catch (error) {
    assert.ok(error instanceof DocumentError);
    assert.doesNotMatch(String(error.message) + String(error.stack ?? "").split("\n")[0], /SECRET/);
  }
});
