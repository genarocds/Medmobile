# Medmobile mobile app

Cross-platform iOS and Android application built with Expo / React Native.

## MVP included

- English / Spanish interface toggle.
- Home dashboard and document workspace.
- Import TXT and DOCX files locally; extract selectable text from PDFs in a native development build.
- Run explicitly confirmed on-device OCR for imported image files (Apple Vision / Google ML Kit through the native module).
- Analyze extracted text locally with a transparent demonstration rules engine.
- Review each finding and choose whether it is included in the redacted text export.
- Enforce a 15 MB import limit and reject unsupported or unreadable files.
- Detect a limited set of labelled names and addresses, emails, phones, SSNs, dates of birth, and record IDs, plus selected English/Spanish clinical terms.
- Preview and share a redacted text file.
- Keep the current document in app memory only; no account or cloud upload is configured.

## Important safety boundary

The current processor is a **rule-based prototype**, not OpenMed, not a validated de-identification product, and not a diagnostic system. It will miss identifiers and clinical concepts. Do not use it with real patient information or for clinical decisions. The UI labels this limitation. The OpenMed integration is deliberately isolated until the iOS and Android runtime combinations are qualified on real devices.

PDF extraction requires a native development build; it is unavailable in Expo Go. Scanned PDFs with no embedded text are detected and are not sent to a server. OCR currently applies to an image selected by the user, after a separate confirmation; automatic PDF-page rasterization is not included. OCR and PDF native modules have not yet been qualified on physical iOS and Android devices. Encrypted persistent storage, user accounts, sync, and production OpenMed inference remain future work.

## Run locally

Requirements: Node.js LTS (use the version required by the current Expo SDK), npm, and Expo Go or native iOS / Android development tooling.

```bash
cd mobile-app
npm install
npx expo install --check
npm run typecheck
npm test
npx expo start
```

Scan the QR code with Expo Go, or press `a` / `i` when the matching native toolchain is available.

## Project structure

- `App.tsx` — MVP screens, navigation, import/export, language toggle.
- `src/processing/engine.ts` — isolated local demonstration processor and redaction review decisions.
- `src/documents/extract.ts` — local TXT/PDF/DOCX/image import pipeline.
- `src/documents/docx.ts` — bounded DOCX text extraction.
- `app.json` — iOS and Android app identity and Expo configuration.

## OpenMed integration plan

1. Keep the TypeScript app independent of the inference implementation.
2. Define a stable request/result contract and adapter boundary.
3. Implement Swift and Kotlin native modules only after pinning a released OpenMed version and its model artifacts.
4. Run device-level accuracy, parity, memory, latency, offline, and privacy tests for every supported device/runtime/model combination.
5. Do not advertise clinical or production support until those gates pass.
