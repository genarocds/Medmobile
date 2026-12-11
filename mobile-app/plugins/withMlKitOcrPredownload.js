// Ask Google Play services to download the ML Kit text-recognition model when the app is installed,
// so the first scan does not wait on (or fail without) a network connection. Android only.
const { withAndroidManifest } = require("expo/config-plugins");

const NAME = "com.google.mlkit.vision.DEPENDENCIES";
// expo-dev-launcher declares the same name with value "barcode_ui". Keep its value and add ours,
// and tell the manifest merger to replace the library's value instead of failing on the conflict.
const TOOLS_NS = "http://schemas.android.com/tools";
const WANTED = ["ocr", "barcode_ui"];

module.exports = function withMlKitOcrPredownload(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const application = manifest.application?.[0];
    if (!application) return modConfig;
    manifest.$ = manifest.$ ?? {};
    manifest.$["xmlns:tools"] = TOOLS_NS;
    application["meta-data"] = application["meta-data"] ?? [];
    const existing = application["meta-data"].find((item) => item.$["android:name"] === NAME);
    if (existing) {
      const values = new Set(String(existing.$["android:value"]).split(",").map((v) => v.trim()).filter(Boolean));
      WANTED.forEach((v) => values.add(v));
      existing.$["android:value"] = [...values].join(",");
      existing.$["tools:replace"] = "android:value";
    } else {
      application["meta-data"].push({
        $: { "android:name": NAME, "android:value": WANTED.join(","), "tools:replace": "android:value" },
      });
    }
    return modConfig;
  });
};
