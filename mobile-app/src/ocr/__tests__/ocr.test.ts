import assert from "node:assert/strict";
import { test } from "node:test";
import { createNativeEngine, normalizeOcrLines, OCR_LIMITS, OcrError, recognizeImage } from "../index";
import type { OcrEngine, OcrErrorCode } from "../index";

const engine = (lines: string[] | Error, supported = true): OcrEngine => ({
  isSupported: () => supported,
  recognize: async () => {
    if (lines instanceof Error) throw lines;
    return lines;
  },
});

async function codeOf(run: () => Promise<unknown>): Promise<OcrErrorCode | "no_error"> {
  try {
    await run();
    return "no_error";
  } catch (error) {
    assert.ok(error instanceof OcrError);
    return error.code;
  }
}

test("normalizes lines: trims, drops blanks, collapses spaces, composes accents", () => {
  const decomposed = "Jose\u0301  \u00d1andu\u0301"; // "José Ñandú" with a combining accent and a double space
  assert.equal(normalizeOcrLines(["  Paciente:\u00a0Ana ", "", "   ", decomposed]), "Paciente: Ana\nJos\u00e9 \u00d1and\u00fa");
});

test("returns text from the engine", async () => {
  assert.equal(await recognizeImage(engine(["Line one", "Line two"]), "file:///x.jpg"), "Line one\nLine two");
});

test("empty or whitespace-only recognition is reported as no_text", async () => {
  assert.equal(await codeOf(() => recognizeImage(engine(["", "  "]), "file:///x.jpg")), "no_text");
  assert.equal(await codeOf(() => recognizeImage(engine([]), "file:///x.jpg")), "no_text");
});

test("unsupported engine fails closed as unavailable and never calls recognize", async () => {
  let called = false;
  const e: OcrEngine = { isSupported: () => false, recognize: async () => { called = true; return ["x"]; } };
  assert.equal(await codeOf(() => recognizeImage(e, "file:///x.jpg")), "unavailable");
  assert.equal(called, false);
});

test("engine errors become a content-free failed code", async () => {
  const error = new Error("boom: /private/path/patient-john-doe.jpg");
  try {
    await recognizeImage(engine(error), "file:///x.jpg");
    assert.fail("should throw");
  } catch (caught) {
    assert.ok(caught instanceof OcrError);
    assert.equal(caught.code, "failed");
    assert.doesNotMatch(caught.message, /john|private/i);
  }
});

test("oversized images are refused before recognition", async () => {
  let called = false;
  const e: OcrEngine = { isSupported: () => true, recognize: async () => { called = true; return ["x"]; } };
  assert.equal(await codeOf(() => recognizeImage(e, "file:///x.jpg", { sizeBytes: OCR_LIMITS.maxImageBytes + 1 })), "too_large");
  assert.equal(called, false);
});

test("oversized text is refused, not truncated", async () => {
  assert.equal(await codeOf(() => recognizeImage(engine(["a".repeat(OCR_LIMITS.maxTextChars + 1)]), "file:///x.jpg")), "too_large");
});

test("cleanup runs once on success, on failure, and when cleanup itself throws", async () => {
  let runs = 0;
  const cleanup = () => { runs++; };
  await recognizeImage(engine(["ok"]), "u", { cleanup });
  await codeOf(() => recognizeImage(engine(new Error("x")), "u", { cleanup }));
  await codeOf(() => recognizeImage(engine(["x"], false), "u", { cleanup }));
  assert.equal(runs, 3);
  const text = await recognizeImage(engine(["fine"]), "u", { cleanup: () => { throw new Error("cleanup failed"); } });
  assert.equal(text, "fine");
});

test("native engine: a missing native module means unavailable, not a crash", async () => {
  const missing = createNativeEngine(() => { throw new Error("Cannot find native module"); });
  assert.equal(missing.isSupported(), false);
  assert.equal(await codeOf(() => recognizeImage(missing, "file:///x.jpg")), "unavailable");
});

test("native engine: delegates to the module and loads it only once", async () => {
  let loads = 0;
  const native = createNativeEngine(() => {
    loads++;
    return { isSupported: true, extractTextFromImage: async (uri: string) => [`read ${uri}`] };
  });
  assert.equal(await recognizeImage(native, "file:///a.jpg"), "read file:///a.jpg");
  assert.equal(await recognizeImage(native, "file:///b.jpg"), "read file:///b.jpg");
  assert.equal(loads, 1);
});
