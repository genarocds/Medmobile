// Ask Google Play services to download the ML Kit text-recognition model when the app is installed,
// so the first scan does not wait on (or fail without) a network connection. Android only.
const { withAndroidManifest } = require("expo/config-plugins");

const NAME = "com.google.mlkit.vision.DEPENDENCIES";

module.exports = function withMlKitOcrPredownload(config) {
  return withAndroidManifest(config, (modConfig) => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (!application) return modConfig;
    application["meta-data"] = application["meta-data"] ?? [];
    const existing = application["meta-data"].find((item) => item.$["android:name"] === NAME);
    if (existing) {
      const values = new Set(String(existing.$["android:value"]).split(",").map((v) => v.trim()).filter(Boolean));
      values.add("ocr");
      existing.$["android:value"] = [...values].join(",");
    } else {
      application["meta-data"].push({ $: { "android:name": NAME, "android:value": "ocr" } });
    }
    return modConfig;
  });
};
