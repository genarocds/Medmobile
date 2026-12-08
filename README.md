# Medmobile

Mobile guide for running **OpenMed** on iPhone and Android: on-device clinical NLP
(medical entity extraction and PII de-identification) without sending patient text to a cloud service.

- Upstream project: https://github.com/maziyarpanahi/openmed (Apache-2.0 SDK)
- Docs site: https://openmed.life/docs/
- Snapshot: based on the OpenMed 4.0.0 docs and repository README, read on 2026-12-07.

## Contents

| File | What it covers |
| --- | --- |
| [README.md](README.md) | What OpenMed is, what it can do, which mobile path to pick |
| [IPHONE.md](IPHONE.md) | iOS / iPadOS: OpenMedKit (Swift), MLX and CoreML, code, demos, gotchas |
| [ANDROID.md](ANDROID.md) | Android: OpenMedKit (Kotlin), ONNX Runtime Mobile, Gradle setup, code, gotchas |
| [SAFETY.md](SAFETY.md) | Clinical, privacy and licensing limits you must handle before shipping |

Read [SAFETY.md](SAFETY.md) before building anything that touches real patient data.

## What OpenMed is

OpenMed is a local-first toolkit for healthcare NLP. It runs medical models on hardware you control.
The core idea: **model inference happens on the device**; models are downloaded once (or bundled), and
patient text is not sent to a remote API by the SDK.

Main capabilities listed in the docs:

- **Clinical NER**: extract entities (conditions, medications, dosages, and so on) from clinical text.
- **PII detection and de-identification**: detect identifiers and remove or transform them. Five methods:
  `mask`, `remove`, `replace`, `hash`, `shift_dates`. Reversible via `reidentify()` where supported.
- **Model catalog**: 2,200+ medical models on the Hugging Face Hub, in formats for Python, MLX (Apple),
  CoreML (Apple), ONNX / ONNX Runtime Mobile (Android), and browser ONNX/WebGPU.
- **Multilingual PII**: 42 language codes are listed in the docs (for example `en`, `de`, `fr`, `es`, `ja`, `zh`, `hi`, `ar`).
  Coverage varies by language and some are marked experimental, so test each language you ship.
- **Structured and multimodal intake** (mostly Python/service side): OCR, PDF, DOCX, DICOM, HL7 v2, FHIR, CDA/C-CDA.
- **Policy profiles, audit reports and release gates** (Python/service side).

## Which mobile path to use

| You are building | Use | Notes |
| --- | --- | --- |
| iPhone / iPad app | **OpenMedKit (Swift)** with **MLX** | Real device only. Best for modern iOS 17+ apps. |
| iPhone / iPad app, no MLX | **OpenMedKit (Swift)** with **CoreML** | Bundle a `.mlpackage`/`.mlmodelc`. Works in the Simulator. |
| Android app | **OpenMedKit Android (Kotlin)** with **ONNX Runtime Mobile** | Model is an app-local directory. No network needed for inference. |
| Mac-side prep / conversion | Python `openmed` package | Used to download, convert and qualify models. |
| Web or hybrid app | ONNX/WebGPU or Transformers.js bundles | Not covered in depth here. |
| Cross-platform RN app | React Native bridge | Mentioned in docs; not covered in depth here. |

## Quick decision

1. Need an iPhone app that runs on a real device with a modern model? → [IPHONE.md](IPHONE.md), MLX path.
2. Need an iPhone app that must also run in the Simulator, or must be fully bundled? → [IPHONE.md](IPHONE.md), CoreML path.
3. Need an Android app? → [ANDROID.md](ANDROID.md).
4. Shipping to real patients or clinicians? → [SAFETY.md](SAFETY.md) first.

## Prepare models on a computer (both platforms)

Models are prepared with the Python package on a laptop, then shipped with (or downloaded into) the app.

```bash
# Python 3.11+
uv venv --python 3.11
source .venv/bin/activate
uv pip install "openmed[hf]"

# Warm the Hugging Face cache for a model (verifies every file against Hub metadata)
openmed models pull disease_detection_superclinical
```

Python quick check from the docs:

```python
from openmed import analyze_text, deidentify

result = analyze_text(
    "Patient started on imatinib for chronic myeloid leukemia.",
    model_name="disease_detection_superclinical",
    confidence_threshold=0.55,
)
for entity in result.entities:
    print(entity.label, entity.text, entity.confidence)

print(deidentify("Patient John Doe, DOB 01/15/1970", method="mask").deidentified_text)
# Patient [first_name] [last_name], DOB [date]
```

Use this to check a model's behavior on your own **synthetic** test notes before you touch a mobile build.

## Where the mobile specifics come from

Each platform file lists the exact sources it was built from. The main ones:

- OpenMed docs: https://openmed.life/docs/ (Quick Start, OpenMedKit Swift, CoreML Export, Android ONNX Export, Android Span Parity)
- Repository README and `android/README.md`: https://github.com/maziyarpanahi/openmed
- Swift package manifest: `Package.swift` in the repo root (SwiftPM URL below)

## Version note

The docs describe **OpenMed 4.0.0** (migration guide: https://openmed.life/docs/migration/3.3-to-4.0/).
Pin the version in your app. The Android JitPack coordinate `v4.0.0` may not be published yet on every
channel; check the tag exists before you depend on it.
