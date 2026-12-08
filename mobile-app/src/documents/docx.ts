import { strFromU8, unzipSync } from "fflate";
import { DocumentError } from "./errors";
import { LIMITS } from "./limits";

const BODY = "word/document.xml";
const EXTRA_PART = /^word\/(?:header\d*|footer\d*|footnotes|endnotes)\.xml$/;
const COMMENTS = "word/comments.xml";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[name] ?? whole;
  });
}

/** Pull visible text from WordprocessingML. Paragraphs become lines; cells and tabs become tabs. */
export function wordXmlToText(xml: string): string {
  const pieces: string[] = [];
  const token = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\s*\/>|<w:br(?:\s[^>]*)?\/>|<w:cr\s*\/>|<\/w:tc>|<\/w:tr>|<\/w:p>/g;
  const dropLast = (value: string) => {
    if (pieces[pieces.length - 1] === value) pieces.pop();
  };
  for (const match of xml.matchAll(token)) {
    const whole = match[0];
    if (match[1] !== undefined) pieces.push(decodeEntities(match[1]));
    else if (whole === "</w:p>") pieces.push("\n");
    else if (whole === "</w:tc>") {
      // A cell ends with its last paragraph's newline; separate cells with one tab instead.
      dropLast("\n");
      pieces.push("\t");
    } else if (whole === "</w:tr>") {
      dropLast("\t");
      pieces.push("\n");
    } else if (whole.startsWith("<w:tab")) pieces.push("\t");
    else pieces.push("\n");
  }
  return pieces.join("").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export type DocxResult = { text: string; warnings: DocxWarning[] };
export type DocxWarning = "comments_not_extracted" | "tracked_deletions_present";

export function extractDocx(bytes: Uint8Array): DocxResult {
  let total = 0;
  let oversized = false;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => {
        const wanted = file.name === BODY || file.name === COMMENTS || EXTRA_PART.test(file.name);
        if (!wanted) return false;
        total += file.originalSize;
        if (total > LIMITS.maxDocxUncompressedBytes) {
          oversized = true;
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new DocumentError("corrupt");
  }
  if (oversized) throw new DocumentError("too_large");
  if (!files[BODY]) throw new DocumentError("unsupported_format");

  const bodyXml = strFromU8(files[BODY]);
  const sections = [wordXmlToText(bodyXml)];
  for (const name of Object.keys(files).filter((n) => EXTRA_PART.test(n)).sort()) {
    const extra = wordXmlToText(strFromU8(files[name]));
    if (extra) sections.push(extra);
  }

  const warnings: DocxWarning[] = [];
  if (files[COMMENTS]) warnings.push("comments_not_extracted");
  if (/<w:del\s/.test(bodyXml)) warnings.push("tracked_deletions_present");

  return { text: sections.filter(Boolean).join("\n\n"), warnings };
}
