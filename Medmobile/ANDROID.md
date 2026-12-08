# OpenMed on Android (OpenMedKit, Kotlin)

Source: `android/README.md` in the OpenMed repo, the OpenMed docs "Android ONNX Export" and
"Android Span Parity Protocol" (https://openmed.life/docs/export-onnx-android/ and
https://openmed.life/docs/android-parity/). Code below comes from those sources. It has not been compiled in
this project. Kotlin method names beyond `fromDirectory` and `analyzeText` are listed in the repo
README but their exact signatures should be checked against the released AAR.

> **Support qualification:** The upstream [v4.0 OpenMedKit Support Matrix](https://openmed.life/docs/openmedkit-support-matrix/) marks Android as **experimental-only** and lists zero supported Android runtime cells. It also states that the Android CI lane at freeze does not execute ONNX Runtime on an Android device/emulator. Treat this guide as prototype/build research, not a production compatibility guarantee. Verify the current matrix, exact AAR/tag, ABI, device, model, and runtime before release.

## 1. Requirements

| Component | Requirement |
| --- | --- |
| Device | Android 8.0+ (`minSdk` 26) |
| Consumer app | Kotlin 1.9+ (the AAR uses Kotlin 2.0 metadata and `kotlin-stdlib` 2.0) |
| Library build (to build OpenMed itself) | JDK 17, Android Gradle Plugin 8.7.3, Gradle 8.11.1, Kotlin 2.0.21 |
| Android SDK | Platform 35 (`compileSdk 35`) |
| NDK (only when building the library) | 28.2.13676358 (r28c) |
| Page size | 16 KB-page devices: see the gotcha in section 6 |

## 2. Install

In the app's `settings.gradle.kts`:

```kotlin
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven {
            url = uri("https://jitpack.io")
            content { includeGroup("com.github.maziyarpanahi") }
        }
    }
}
```

In the app module's `build.gradle.kts`:

```kotlin
dependencies {
    implementation("com.github.maziyarpanahi:openmed:v4.0.0")

    // Optional OCR for scanned documents (ML Kit Text Recognition).
    // Adds Google ML Kit terms, Play services components, and network permissions to your app.
    // implementation("com.github.maziyarpanahi:openmed-mlkit:v4.0.0")
}
```

Notes:

- JitPack resolves immutable release tags. Public consumers need no GitHub credentials.
- The docs say the `v4.0.0` tag was not yet published at the time they were written. Confirm the tag exists on
  JitPack before you depend on it. Otherwise, build from a pinned commit (intentionally, for testing).
- The **core** artifact has no network permission and no ML Kit dependency. Keep it that way if you need a
  no-network build. The OCR module is separate on purpose.

## 3. Get a model onto the phone

Android inference reads an **app-local model directory**. The documented runtime is intended to avoid network
requests during inference. Model conversion, acquisition, integrity checks, and app-side download handling are
separate trust/network steps.

Convert on a computer with the Python package:

```bash
python -m pip install --upgrade "openmed[onnx,hf]"

.venv/bin/python -m openmed.onnx.convert \
  --model dslim/bert-base-NER \
  --output dist/example-android-onnx \
  --profile android
```

Output folder:

```
dist/example-android-onnx/
  model.onnx                                  fp32 graph
  model_fp16.onnx                             fp16 weights, same input/output types
  model_int8.onnx                             dynamic INT8 (ARM CPU)
  model.ort                                   ORT Mobile format
  model.required_operators_and_types.config   for a minimal ORT build
  config.json
  id2label.json
  openmed-onnx.json                           metadata (opset, providers, operators)
```

Useful flags:

- `--eval-suite <fixtures.json>`: writes `recall_delta.json` comparing INT8 with the fp32 parent. An over-budget
  INT8 export is marked `certified: false`. Use it before you choose INT8.

Pre-built Android-ready models are also on the Hub with the `-onnx-android` suffix, for example
`OpenMed/OpenMed-PII-ClinicalE5-Small-33M-v1-onnx-android`. Check their `models.jsonl`/model-card metadata:
`formats`, `nnapi_compatible`, `min_sdk`, `execution_providers`, `tokenizer_assets`.

## 4. Use it in Kotlin

```kotlin
import com.openmed.openmedkit.OpenMedKit   // confirm the package name against the released AAR

val model = OpenMedKit.fromDirectory(modelDirectory)     // modelDirectory: File/Path to the app-local folder
val entities = model.analyzeText("Patient Alice Nguyen was seen in cardiology.")
```

The repository README and the demos also refer to these operations. Verify the exact signatures in the AAR:

- `extractPii` and `extractPiiChunked` for PII spans (chunking for long notes)
- `deidentify` for redacted output

Run inference off the main thread (coroutines on `Dispatchers.Default` or `Dispatchers.IO`). Model load and
ONNX sessions are not cheap.

## 5. Shipping hygiene

**Release builds (R8 / ProGuard).** The AAR includes consumer rules for ONNX Runtime and DJL bindings.
You do not need extra keep rules. The repo has a `consumer-r8-smoke` app that checks this.

**Duplicate `libc++_shared.so`.** If another dependency ships its own copy, the build fails with
`2 files found with path 'lib/arm64-v8a/libc++_shared.so'`. Keep one copy:

```kotlin
android {
    packaging {
        jniLibs {
            pickFirsts += "**/libc++_shared.so"
        }
    }
}
```

Keep the copy from the newest NDK. OpenMedKit's copy is from r28c.

**Desktop JNI files.** DJL ships Linux/macOS/Windows native files that Android never loads. They add about
9.6 MB to every APK. Exclude them:

```kotlin
android {
    packaging {
        resources {
            excludes += listOf(
                "native/lib/**",
                "com/sun/jna/*/*jnidispatch*",
            )
        }
    }
}
```

**Permissions.** The core library declares no `INTERNET` permission. The consumer-R8 smoke gate fails if one
is merged in. Your app may add its own permissions. Keep the core free of them if you want a no-network build.

## 6. Gotchas

- **16 KB page-size devices.** The DJL tokenizer native library (`libdjl_tokenizer.so`, from
  `ai.djl.android:tokenizer-native` 0.33.0) is linked with 4 KB alignment. On 16 KB-page devices it cannot load
  until upstream ships an aligned build (tracked upstream as deepjavalibrary/djl#3815). On current v4.0 guidance,
  test on 16 KB emulator images and check release notes before shipping.
- **`libc++_shared.so` load failure.** `dlopen failed: library "libc++_shared.so" not found` means the copy was
  stripped or is missing for that ABI. Check the packaging rules above.
- **Demo apps.** `OpenMedScanDemo` uses CameraX and the optional ML Kit OCR module. `OpenMedMapleDemo` is an
  offline clinical studio that runs in synthetic preview mode without weights; it can load a pinned, checksummed
  ONNX Runtime Mobile bundle. Both are good references for UI.
- **Kotlin version.** Consumers older than Kotlin 1.9 will not build the AAR.
- **Support status.** A passing JVM test, build, or demo preview is not evidence that inference works on a target Android phone. Record actual device/emulator runtime evidence for every ABI and model you intend to ship.

## 7. Build the OpenMed Android library yourself (optional)

```bash
cd android
./gradlew test                                          # unit tests
./gradlew :openmedkit:verifyAndroidBudgets --continue   # size and init budgets
./gradlew :openmedkit:verifyDependencyBoundary          # no ML Kit or network in core
```

The build uses dependency locks (`gradle.lockfile`) and checksums (`gradle/verification-metadata.xml`).
A dependency change without regenerating both fails the build.

## 8. Android checklist

1. Pick a model with `-onnx-android` (or convert one with `--profile android`).
2. Confirm the JitPack release tag exists and pin the exact dependency version.
3. Copy model files to app storage; verify the directory and integrity checks.
4. Add the `pickFirsts` and `excludes` rules only if the dependency graph requires them; verify the selected native library.
5. Test on actual target devices, offline after model acquisition, and on a 16 KB-page image if applicable.
6. Test with synthetic notes; confirm no PHI reaches logs or analytics.
7. Run the release build with R8; confirm inference still works.
8. Capture runtime, ABI, model revision, latency, memory, and parity evidence. Do not claim production support from compilation alone.
