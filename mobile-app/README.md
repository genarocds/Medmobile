# Medmobile mobile app

Cross-platform iOS and Android application built with Expo / React Native.

## MVP included

- English / Spanish interface toggle.
- Home dashboard and document workspace.
- Import .txt, .pdf (text layer) and .docx files from the device, with size, format and expansion limits.
- Analyze text locally with a transparent demonstration rules engine.
- Detect a small set of common identifiers (email, phone, SSN, date of birth, record ID).
- Preview and share a redacted text file.
- Keep the current document in app memory only; no account or cloud upload is configured.

## Important safety boundary

The current processor is a **rule-based prototype**, not OpenMed, not a validated de-identification product, and not a diagnostic system. It will miss identifiers and clinical concepts. Do not use it with real patient information or for clinical decisions. The UI labels this limitation. The OpenMed integration is deliberately isolated until the iOS and Android runtime combinations are qualified on real devices.

## Document import

- Format is detected from the file's bytes, not its name. Supported: plain text, PDF with a text layer, DOCX.
- Limits: 10 MB per file, 30 MB of expanded DOCX XML, 200 PDF pages, 1,000,000 characters of text. Anything over a limit is refused, never truncated.
- DOCX: body, headers, footers, footnotes and endnotes are read. Comments and tracked deletions are **not** read; the app warns when a file has them, because they can hold personal information.
- Refused with a specific message: password-protected or legacy Office files, damaged files, empty files, unknown formats, and scanned PDFs with no text layer (these need OCR, which is not built yet).
- Import runs on the device. Errors never include file names or contents.
- PDF reading uses pdf.js via `unpdf`. It is tested in Node and bundles for Android and iOS, but has not been run on physical devices.

Run the import tests with `npm test`.

Image OCR, encrypted persistent storage, user accounts, sync, and production OpenMed inference are planned follow-up work and are not implemented.

## Run locally

Requirements: Node.js LTS (use the version required by the current Expo SDK), npm, and Expo Go or native iOS / Android development tooling.

```bash
cd mobile-app
npm install
npx expo install --check
npm run typecheck
npx expo start
```

Scan the QR code with Expo Go, or press `a` / `i` when the matching native toolchain is available.

## Project structure

- `App.tsx` — MVP screens, navigation, import/export, language toggle.
- `src/documents/` — file validation and text extraction (txt, PDF, DOCX) with tests.
- `src/processing/engine.ts` — isolated local demonstration processor.
- `app.json` — iOS and Android app identity and Expo configuration.

## OpenMed integration plan

1. Keep the TypeScript app independent of the inference implementation.
2. Define a stable request/result contract and adapter boundary.
3. Implement Swift and Kotlin native modules only after pinning a released OpenMed version and its model artifacts.
4. Run device-level accuracy, parity, memory, latency, offline, and privacy tests for every supported device/runtime/model combination.
5. Do not advertise clinical or production support until those gates pass.
