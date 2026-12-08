# Medmobile

Mobile integration research for running [OpenMed](https://github.com/maziyarpanahi/openmed) in iPhone and Android apps: on-device clinical NLP (medical entity extraction and PII de-identification), with inference performed locally after required model and tokenizer artifacts are available.

> **Important — v4.0 support status:** Do not interpret the presence of a Swift or Android API as a production support claim. The upstream [OpenMedKit Support Matrix](https://openmed.life/docs/openmedkit-support-matrix/) marks iOS MLX/CoreML runtime combinations as **experimental** at the v4.0 freeze. Android has **zero supported runtime cells**; its listed Android inference paths are experimental. The matrix also says no cell has real-device qualification or signed release evidence yet. Re-check this matrix before every release.

- Upstream project: https://github.com/maziyarpanahi/openmed
- Docs site: https://openmed.life/docs/
- Snapshot: based on the OpenMed 4.0.0 docs and repository README, reviewed 2026-12-08.

## Contents

| File | What it covers |
| --- | --- |
| [README.md](README.md) | What OpenMed is, what it can do, which mobile path to investigate |
| [IPHONE.md](IPHONE.md) | iOS / iPadOS: OpenMedKit (Swift), MLX and CoreML, code, demos, gotchas |
| [ANDROID.md](ANDROID.md) | Android: OpenMedKit (Kotlin), ONNX Runtime Mobile, Gradle setup, code, gotchas |
| [SAFETY.md](SAFETY.md) | Clinical, privacy and licensing limits to resolve before shipping |

Read [SAFETY.md](SAFETY.md) before building anything that touches real patient data.

## What OpenMed is

OpenMed is a local-first toolkit for healthcare NLP. It runs model inference on hardware you control.
The core idea: **inference can happen on-device**; models are downloaded once (or bundled), and patient text need not be sent to a remote inference API by the SDK. This does not remove your app's responsibility for downloads, telemetry, backups, crash reporting, OCR, analytics, or other data flows.

Main capabilities listed in the docs:

- **Clinical NER**: extract entities (conditions, medications, dosages, and so on) from clinical text.
- **PII detection and de-identification**: detect identifiers and remove or transform them. Five methods:
  `mask`, `remove`, `replace`, `hash`, `shift_dates`. Reversible via `reidentify()` where supported.
- **Model catalog**: 2,200+ medical models on the Hugging Face Hub, in formats for Python, MLX (Apple), CoreML (Apple), ONNX / ONNX Runtime Mobile (Android), and browser ONNX/WebGPU.
- **Multilingual PII**: 42 language codes are listed in the docs (for example `en`, `de`, `fr`, `es`, `ja`, `zh`, `hi`, `ar`). Coverage varies by language and some are marked experimental, so test each language you ship.
- **Structured and multimodal intake** (mostly Python/service side): OCR, PDF, DOCX, DICOM, HL7 v2, FHIR, CDA/C-CDA.
- **Policy profiles, audit reports and release gates** (Python/service side).

## Which mobile path to investigate

| Target | Path described in these notes | v4.0 support status |
| --- | --- | --- |
| iPhone / iPad | OpenMedKit (Swift) with MLX | Experimental; real-device qualification is not established by the support matrix |
| iPhone / iPad | OpenMedKit (Swift) with CoreML | Experimental; simulator build evidence does not establish clinical or production qualification |
| Android | OpenMedKit (Kotlin) with ONNX Runtime Mobile | Experimental; no Android runtime cell is marked supported at the v4.0 freeze |
| Mac-side prep / conversion | Python `openmed` package | Separate preparation/reference workflow; not a mobile app |
| Web or hybrid app | ONNX/WebGPU or Transformers.js bundles | Experimental and outside the depth of these notes |
| Cross-platform RN app | React Native bridge | Experimental and outside the depth of these notes |

## Quick decision

1. Need an iPhone/iPad prototype? → [IPHONE.md](IPHONE.md); treat the iOS runtime path as experimental and validate on the actual target device.
2. Need an Android prototype? → [ANDROID.md](ANDROID.md); treat runtime inference as experimental and test the exact ABI/device/model combination.
3. Shipping to real patients or clinicians? → [SAFETY.md](SAFETY.md) first, plus qualified privacy, security, clinical, and regulatory review.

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

Use synthetic test notes to check a model's behavior before you touch a mobile build.

## Where the mobile specifics come from

Each platform file lists the exact sources it was built from. The main ones:

- OpenMed docs: https://openmed.life/docs/
- OpenMedKit v4.0 support matrix: https://openmed.life/docs/openmedkit-support-matrix/
- Repository README and `android/README.md`: https://github.com/maziyarpanahi/openmed
- Swift package manifest: `Package.swift` in the repo root

## Version note

These notes describe OpenMed 4.0.0. Pin the SDK and model/tokenizer revisions in an application.
Do not assume an Android JitPack coordinate, model artifact, or platform/runtime combination is production-ready merely because an installation example exists; verify the release tag and the current support matrix first.
