import { requireNativeModule } from "expo-modules-core";

type NativeOpenMed = { analyze(modelDirectory: string, text: string): Promise<string> };

let native: NativeOpenMed | null = null;
try {
  native = requireNativeModule<NativeOpenMed>("OpenMedAndroid");
} catch {
  native = null; // Expo Go or iOS: the module is absent.
}

export const isOpenMedAvailable = native !== null;

/** Returns raw OpenMed entities as JSON text. Throws when unavailable (fail closed). */
export async function analyzeRaw(modelDirectory: string, text: string): Promise<string> {
  if (!native) throw new Error("OpenMed Android module is not available in this build");
  return native.analyze(modelDirectory, text);
}
