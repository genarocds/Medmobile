/**
 * On-device OCR boundary. The app talks to an OcrEngine; the native engine is loaded lazily so the app still
 * runs (without OCR) where the native module is missing, for example in Expo Go. Failures are content-free codes.
 * No image or text is logged, uploaded or stored by this module.
 */
export type OcrErrorCode = "unavailable" | "no_text" | "failed" | "too_large";

export class OcrError extends Error {
  readonly code: OcrErrorCode;
  constructor(code: OcrErrorCode) {
    super(code);
    this.name = "OcrError";
    this.code = code;
  }
}

export interface OcrEngine {
  isSupported(): boolean;
  /** Returns recognized text blocks or lines in reading order, as the platform reports them. */
  recognize(uri: string): Promise<string[]>;
}

export const OCR_LIMITS = {
  /** Largest image accepted, in bytes. Larger photos should be resized by the picker first. */
  maxImageBytes: 25 * 1024 * 1024,
  /** Most characters kept from one image. */
  maxTextChars: 200_000,
} as const;

/** Collapse engine output into clean text: trim lines, drop empties, normalize Unicode and spacing. */
export function normalizeOcrLines(lines: readonly string[]): string {
  return lines
    .map((line) => line.normalize("NFC").replace(/[ \t ]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

export type OcrOptions = {
  /** Reported size of the image in bytes, if the picker knows it. Checked before any recognition. */
  sizeBytes?: number | null;
  /** Called exactly once when finished, success or failure, so the caller can delete temporary image copies. */
  cleanup?: () => void | Promise<void>;
};

export async function recognizeImage(engine: OcrEngine, uri: string, options: OcrOptions = {}): Promise<string> {
  try {
    if (!engine.isSupported()) throw new OcrError("unavailable");
    if (typeof options.sizeBytes === "number" && options.sizeBytes > OCR_LIMITS.maxImageBytes) throw new OcrError("too_large");

    let lines: string[];
    try {
      lines = await engine.recognize(uri);
    } catch {
      throw new OcrError("failed");
    }

    const text = normalizeOcrLines(lines);
    if (!text) throw new OcrError("no_text");
    if (text.length > OCR_LIMITS.maxTextChars) throw new OcrError("too_large");
    return text;
  } finally {
    try {
      await options.cleanup?.();
    } catch {
      // Cleanup is best effort; never let it hide the real result or error.
    }
  }
}

type NativeExtractor = {
  isSupported: boolean;
  extractTextFromImage: (uri: string) => Promise<string[]>;
};

/** Apple Vision on iPhone, Google ML Kit on Android, through expo-text-extractor. Loaded on first use. */
export function createNativeEngine(load: () => NativeExtractor = () => require("expo-text-extractor") as NativeExtractor): OcrEngine {
  let module: NativeExtractor | null | undefined;
  const get = (): NativeExtractor | null => {
    if (module === undefined) {
      try {
        module = load();
      } catch {
        module = null;
      }
    }
    return module;
  };
  return {
    isSupported: () => get()?.isSupported === true,
    recognize: async (uri) => {
      const native = get();
      if (!native) throw new OcrError("unavailable");
      return native.extractTextFromImage(uri);
    },
  };
}
