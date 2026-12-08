import test from "node:test";
import assert from "node:assert/strict";
import { zipSync } from "fflate";
import { extractDocxTextFromBytes } from "./docx";

function makeDocx(xml: string): Uint8Array {
  return zipSync({ "word/document.xml": new TextEncoder().encode(xml) });
}

test("extracts paragraph text from a minimal DOCX archive", () => {
  const bytes = makeDocx('<w:document xmlns:w="urn:w"><w:body><w:p><w:r><w:t>Patient record</w:t></w:r></w:p><w:p><w:r><w:t>Second paragraph</w:t></w:r></w:p></w:body></w:document>');
  assert.equal(extractDocxTextFromBytes(bytes), "Patient record\nSecond paragraph");
});

test("rejects invalid and empty archives", () => {
  assert.throws(() => extractDocxTextFromBytes(new Uint8Array()), /empty/i);
  assert.throws(() => extractDocxTextFromBytes(new Uint8Array([1, 2, 3])), /invalid|corrupted/i);
});

test("rejects a DOCX archive without the document body", () => {
  const bytes = zipSync({ "word/styles.xml": new TextEncoder().encode("<styles/>") });
  assert.throws(() => extractDocxTextFromBytes(bytes), /document body/i);
});
