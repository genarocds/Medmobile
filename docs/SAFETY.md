# Safety, privacy and licensing

Read this before you connect OpenMed to real patient data or ship it to clinicians.
The points below come from the OpenMed docs and repository. They are not legal advice.

## Runtime qualification status

The upstream [OpenMedKit v4.0 Support Matrix](https://openmed.life/docs/openmedkit-support-matrix/) marks Android as experimental-only with no supported runtime cells. iOS MLX and CoreML runtime combinations are also listed as experimental; the matrix reports no real-device qualification or signed release evidence at freeze. Do not treat a successful build, synthetic test, or demo as proof of production readiness. Re-check the matrix and collect device-specific evidence before release.

## Clinical use

- OpenMed's docs describe its output as **non-diagnostic**. Clinical or medication outputs need human review.
- The Android parity docs say that passing structural checks is not evidence of clinical validity.
  The Swift docs say the same about the verification guards. Do not treat a passing test as a clinical claim.
- Bind a non-diagnostic notice and an explicit reviewer confirmation to any output a clinician could act on.
- Do not let a model output trigger an automatic clinical action.

## De-identification is not a guarantee

- PII detection can miss identifiers and can flag non-identifiers. Measure recall on your own data.
- The C-CDA docs state that default rules are "not a guarantee of complete de-identification".
- Some languages are marked experimental. Test each language you ship.
- Test with synthetic notes. The OpenMed repo says its parity fixtures are synthetic and PHI-free, and you should do
  the same.

## Privacy of the app

- Inference runs on the device. **Model download is a network step.** Downloads go to the Hugging Face Hub.
  Say so in your privacy policy and data-flow notes.
- Do not log raw note text, spans, or de-identified text in analytics or crash reports.
  OpenMed's error types are designed to avoid this. Keep your own logging to the same standard.
- Store keys (for example, a pseudonymization key) in the Keychain (iOS) or Android Keystore. Never ship them in the app.
- Apple privacy manifests in OpenMedKit declare no tracking and no collected data. Your app's manifest is your responsibility.
- Android core declares no `INTERNET` permission. Keep it that way if you want a no-network build.

## Regulation

- HIPAA, GDPR, and local rules apply to your app and your operations. OpenMed does not make an app compliant.
- Get a privacy and security review before any production use with real patient data.

## Licensing

- The OpenMed SDK is **Apache-2.0**.
- Each **model** has its own license and terms. Check each model card on the Hugging Face Hub, and the
  OpenMed "Export Toolchains, Artifact Licenses and Redistribution" doc
  (https://openmed.life/docs/security/export-redistribution/).
- Some model families are gated or experimental. Confirm you may redistribute a model inside your app.
- ML Kit (Android OCR module) brings Google's terms. Review them.

## Supply chain

- Pin versions: a Swift `from: "4.0.0"` or a Gradle `v4.0.0` tag, plus a commit SHA for models and tokenizers.
- Use the tokenizer pin option on iOS. Use the Gradle lockfile and verification metadata on Android.
- Do not rely on a model or library tag you have not verified exists.

## Quick pre-release list

- [ ] Clinical and reviewer notice shown where outputs appear
- [ ] Tested with synthetic notes, not real PHI
- [ ] No PHI in logs, analytics or crash reports
- [ ] Keys in Keychain / Keystore
- [ ] Model licenses checked and redistribution allowed
- [ ] Privacy policy describes the model download
- [ ] Privacy and security review completed
- [ ] Offline behavior tested after model cache
