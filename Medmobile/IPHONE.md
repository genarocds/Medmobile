# OpenMed on iPhone (OpenMedKit, Swift)

Source: OpenMed docs "OpenMedKit (Swift Package)", "CoreML Export", and the repository README
(https://openmed.life/docs/swift-openmedkit/ and https://openmed.life/docs/coreml-export/).
Code below is taken from those docs. It has not been compiled in this project yet.

> **Support qualification:** The upstream [v4.0 OpenMedKit Support Matrix](https://openmed.life/docs/openmedkit-support-matrix/) lists iOS MLX and CoreML runtime cells as **experimental**, not supported. It reports no real-device qualification or signed release evidence at the v4.0 freeze. The only supported Swift runtime cell shown there is MLX on Apple Silicon macOS. Treat the iPhone instructions below as prototype/integration guidance, not a production compatibility guarantee. Re-check the matrix and test on the exact iPhone/iOS/model combination before release.

## 1. Requirements

| Item | Requirement |
| --- | --- |
| iOS | 17+ (also macOS 14+, watchOS 10+, visionOS 1+) |
| Xcode | 26.4+ (Swift 6.3 toolchain). Required even for CoreML-only apps, because SwiftPM resolves the full graph. |
| MLX backend | Real iPhone or iPad only, or an Apple Silicon Mac; iOS MLX remains experimental in the v4.0 support matrix. |
| CoreML backend | Works on a real device and the iOS Simulator; iOS CoreML remains experimental in the v4.0 support matrix. |
| Watch / Vision Pro | CoreML only, INT8 "Nano" artifacts, `PlatformModel` API; verify the corresponding experimental status and device limits. |

The iOS Simulator is not a valid target for MLX. Use CoreML if you need the Simulator. A successful simulator build is not evidence of real-device runtime qualification.

## 2. Backend choice

| Backend | When to use | Model delivery |
| --- | --- | --- |
| **MLX** | Prototype on a real iPhone/iPad; download models at runtime | `OpenMedModelStore.downloadMLXModel(repoID:)` into the app cache |
| **CoreML** | Prototype with Simulator support or a fully bundled model | Ship `.mlpackage`/`.mlmodelc` + `id2label.json` + tokenizer files in the app bundle |

Supported MLX model families include `bert`, `distilbert`, `roberta`, `xlm-roberta`, `electra`,
`deberta-v2` (GLiNER-family is experimental), `openai-privacy-filter`, and DeepGrove `maple` causal LMs
(large, multi-GB, needs recent hardware). ModernBERT, Longformer, EuroBERT and Qwen3 are not yet
listed as supported on Swift MLX.

## 3. Install

**Xcode**

1. Open your app project.
2. `File > Add Package Dependencies...`
3. Enter `https://github.com/maziyarpanahi/openmed`
4. Add the **OpenMedKit** product to your app target.

**Swift Package Manager**

```swift
dependencies: [
    .package(url: "https://github.com/maziyarpanahi/openmed.git", from: "4.0.0"),
],
targets: [
    .target(
        name: "YourApp",
        dependencies: [
            .product(name: "OpenMedKit", package: "openmed"),
        ]
    )
]
```

Privacy manifests (`PrivacyInfo.xcprivacy`) are bundled. They declare no tracking and no collected
data types. OpenMedKit declares a few required-reason APIs (boot time, disk space, file timestamps, user
defaults). Check that your app's own privacy manifest is consistent with these.

Note: `swift/OpenMedKit/Package.swift` in the repo is a mirror used by CI. Consumers should add the
repository URL so the root `Package.swift` is used.

## 4. Option A: MLX, download the model at runtime

```swift
import OpenMedKit

// Download (or reuse cache) an MLX model from the Hugging Face repo
let modelDirectory = try await OpenMedModelStore.downloadMLXModel(
    repoID: "OpenMed/OpenMed-PII-ClinicalE5-Small-33M-v1-mlx"
)

let openmed = try OpenMed(
    backend: .mlx(modelDirectoryURL: modelDirectory)
)

let entities = try openmed.extractPII(
    "Patient John Doe, DOB 1990-05-15, SSN 123-45-6789"
)
```

Show download progress:

```swift
let download = OpenMedModelStore.startMLXModelDownload(
    repoID: "OpenMed/OpenMed-PII-FastClinical-Small-82M-v1-mlx"
)
Task {
    for await event in download.progress {
        // fileName is repository-relative, e.g. "weights.safetensors"
        print(event.fileName, event.bytesDone, event.bytesTotal ?? -1,
              event.filesDone, event.filesTotal)
    }
}
// Wire a Cancel button to download.cancel()
let modelDirectory = try await download.value
```

Pin a revision for reproducibility:

```swift
let modelDirectory = try await OpenMedModelStore.downloadMLXModel(
    repoID: "OpenMed/OpenMed-PII-FastClinical-Small-82M-v1-mlx",
    revision: "main"   // prefer a specific commit SHA in production
)
```

Find models in the bundled catalog:

```swift
let catalog = try OpenMedModelCatalog.bundled()
let candidates = catalog.filter(format: "mlx-fp", maxParamCount: 50_000_000, language: "de")
if let entry = candidates.first {
    let dir = try await OpenMedModelStore.downloadMLXModel(entry: entry)
}
```

Manage the cache:

```swift
for model in try OpenMedModelStore.listCachedModels() {
    print(model.repoID, model.revision, model.state, model.sizeBytes)
}
let bytes = try OpenMedModelStore.totalCacheSizeBytes()
try OpenMedModelStore.deleteModel(repoID: "OpenMed/OpenMed-PII-FastClinical-Small-82M-v1-mlx",
                                  revision: "main")
```

## 5. Option B: CoreML, bundled model

Convert on a Mac (Python side), then add the outputs to your Xcode project:

```bash
python -m openmed.coreml.convert \
  --model OpenMed/OpenMed-PII-SuperClinical-Small-44M-v1 \
  --output ./OpenMedPIISmall.mlpackage \
  --precision float16 \
  --compute-units cpuAndNeuralEngine \
  --quantize int8
```

This writes `OpenMedPIISmall.mlpackage`, `OpenMedPIISmall_id2label.json`, and optionally an INT8
variant with its own label sidecar. Use `--qualify` to require the on-Mac qualification run
(otherwise the manifest records `not_run`). `--compute-units` can be `all`, `cpuAndNeuralEngine` or `cpuOnly`.

Use it in Swift:

```swift
import OpenMedKit

let modelURL = Bundle.main.url(forResource: "OpenMedPII", withExtension: "mlmodelc")!
let labelsURL = Bundle.main.url(forResource: "id2label", withExtension: "json")!
let tokenizerURL = Bundle.main.url(forResource: "TokenizerAssets", withExtension: nil)!

let openmed = try OpenMed(
    backend: .coreML(
        modelURL: modelURL,
        id2labelURL: labelsURL,
        tokenizerFolderURL: tokenizerURL
    )
)

let entities = try openmed.extractPII("Patient John Doe, SSN 123-45-6789")
```

Downloading a CoreML model from the Hub:

```swift
let model = try await OpenMedModelStore.downloadCoreMLModel(repoID: "OpenMed/<name>-coreml")
let openmed = try OpenMed(backend: model.backend)
```

If you load the tokenizer from the network, pin it so the files cannot change silently:

```swift
let pin = try OpenMedTokenizerPin(
    repositoryID: "OpenMed/OpenMed-PII-ClinicalE5-Small-33M-v1",
    revision: "<40-character commit SHA>",
    files: [
        .init(name: "tokenizer.json", sha256: "<sha256>"),
        .init(name: "tokenizer_config.json", sha256: "<sha256>"),
    ]
)
let openmed = try await OpenMed.load(
    backend: .coreML(
        modelURL: modelURL,
        id2labelURL: labelsURL,
        tokenizerName: "OpenMed/OpenMed-PII-ClinicalE5-Small-33M-v1"
    ),
    allowNetworkAccess: true,
    tokenizerPin: pin
)
```

Manual CoreML (no OpenMedKit) is possible: `MLModel(contentsOf:)` with `input_ids` and
`attention_mask` as `int32` `MLMultiArray`s, reading `logits`. OpenMedKit is simpler for most apps.

## 6. Production runtime: cancellation and background

`OpenMedRuntime` wraps a backend with cancellation and optional background time:

```swift
let runtime = OpenMedRuntime(
    backend: .mlx(modelDirectoryURL: modelDirectory),
    // iOS apps opt in to background time; the default never requests it.
    backgroundExecution: OpenMedUIApplicationBackgroundExecution(application: .shared)
)

let task = Task { try await runtime.deidentify(note, policy: Policy.defaultName) }
// task.cancel() throws OpenMedRuntimeError.cancelled and returns no partial output
do {
    let entities = try await runtime.extractPII(note)
} catch let error as OpenMedRuntimeError {
    // Use error.reasonCode and error.retryGuidance. They never contain text, spans or paths.
}
await runtime.shutdown()
```

## 7. Other iPhone features in the kit

- **App Intents**: an on-device "Redact Text" action for Shortcuts/Siri via `OpenMedIntents`.
  Point it at a cached MLX model with `OpenMedIntentsConfiguration.redactor = .cachedMLXModel(repoID:)`.
- **Keychain secrets**: `OpenMedKeychainSecretProvider` stores caller-supplied keys (for example, a hash key
  for pseudonymization). The caller generates the key; the provider never does.
- **Date shifting**: `OpenMedDateShift.stableOffset(patientKey:secret:maxDays:)` and `shift(isoDate:byDays:)`
  for consistent per-patient date offsets.
- **Receipts / reports**: `OpenMedReceiptVerifier` checks HMAC-signed de-identification reports with a key you hold.
- **Vision-language**: `OpenMedVisionLanguageModel.load(modelID:)` and `generate(_:imageURL:maxTokens:)`
  for reading an image (for example, a medication label). Treat output as unverified.
- **Maple** (`OpenMedMaple`): a large generative model for de-identification, relation extraction and
  grounded Q&A. Requires the full model directory (config, tokenizer and three weight shards).
- **OpenMed Scan demo**: an iPhone example in the repo (`swift/`). It scans a note, de-identifies it and
  extracts signals, all with MLX on-device. Good starting point for a UI.

## 8. Build and test checklist

1. Xcode 26.4+ installed; target iOS 17+.
2. Add the package; the build resolves `mlx-swift` 0.32.3 (large).
3. Run on a real iPhone for MLX. Use CoreML for Simulator tests.
4. Test with synthetic notes only (no real PHI in test data, screenshots, or logs).
5. Confirm the first-run model download size and show progress; test offline mode after caching.
6. Check cache deletion and storage use in Settings.
7. Test cancellation mid-run and app backgrounding.
8. Run a Release build; confirm no PHI is logged.
9. Record device, OS, model revision, runtime, latency, memory use, and test results; do not claim support based on compilation alone.

## 9. Gotchas

- MLX does not run in the Simulator.
- Maple models are multi-GB; do not bundle them in the App Store binary.
- `OpenMed` throws; wrap calls in `do/catch`.
- Model licenses differ per model. Check the artifact license doc before you ship a model.
- Downloads fetch from the Hugging Face Hub. Model acquisition is a network step; inference is local.
  Make that clear to users and to your privacy review.
