# Medmobile roadmap

## MVP 0.2 — mobile workflow and document processing

- [x] Cross-platform Expo / React Native project
- [x] English and Spanish interface
- [x] Home, workspace, history, and settings views
- [x] TXT, DOCX, and selectable-text PDF import with file/format limits
- [x] Camera and photo-library OCR with explicit per-use disclosure and temporary-image cleanup
- [x] Per-finding redaction review and before/after text preview
- [x] Automated document, OCR, and redaction regression tests
- [x] Local rules preview clearly separated from OpenMed
- [x] Safety messaging and CI type/dependency checks

## Document Processing 1.0 (in progress)

Goal: a reliable path from a real file to a reviewed, redacted copy, all on the device.

1. [x] PDF and DOCX import: byte-level format detection, 10 MB file limit, DOCX expansion limit, 200-page PDF limit, specific errors for encrypted, corrupt, empty and scanned files
2. [~] OCR for scanned documents and photographs
   - [x] Photos from the camera or library, read on the device (Apple Vision on iPhone, Google ML Kit on Android), with a per-use disclosure and the temporary image deleted after reading
   - [ ] Scanned PDFs. The page renderer evaluated (`react-native-pdf-thumbnail`) never upscales, so pages render near 72 dpi, too low for reliable OCR. Needs a renderer that can output 200–300 dpi, or extraction of the scan's embedded images
   - [ ] Spanish and other languages: Apple Vision is used with its defaults and has not been set to Spanish yet
   - [ ] Decide whether Android should bundle the ML Kit model instead of relying on Google Play services
3. [ ] Document preview and editable extracted text
4. [ ] More comprehensive PII detection and redaction (tests for every pattern, overlaps, false positives, Unicode)
5. [ ] Encrypted local storage with a user-controlled retention policy

Steps 1 and 2 (photos) are covered by automated tests with a fake OCR engine and synthetic files, and the Android and iOS JS bundles build. The native OCR engines have **not** been run on a physical iPhone or Android device yet, and OCR accuracy has not been measured. PDF reading uses pdf.js through `unpdf`; confirm it loads and performs acceptably on real devices before relying on it.

## Next — reliable document handling

- [x] Add regression tests for representative PII patterns, false positives, and Unicode text
- [x] Add PDF and DOCX extraction with file-size and format validation (see Document Processing 1.0)
- [x] Add explicitly confirmed on-device OCR for photos; scanned-PDF page OCR remains open
- [x] Add editable finding decisions and before/after text comparison
- [ ] Add encrypted at-rest document storage and a user-controlled retention policy
- [ ] Add accessibility review and full Spanish-language QA

## OpenMed integration gate

- [ ] Pin OpenMed release, model revision, tokenizer assets, checksums, and license
- [ ] Implement Swift and Kotlin adapters behind the processing contract
- [ ] Validate iOS runtime combinations on physical devices
- [ ] Validate Android runtime combinations on physical devices
- [ ] Measure recall, precision, parity, latency, memory, battery, and offline behavior
- [ ] Keep the demo rules engine visibly labelled; never silently present it as OpenMed

## Multi-user and cloud (later phase)

- [ ] Define tenant, user, role, and audit model
- [ ] Design end-to-end data-flow and threat model before enabling sync
- [ ] Add authentication and explicit organization enrollment
- [ ] Add consent, retention, export, and deletion controls
- [ ] Complete legal, privacy, security, clinical, and regulatory review before real-patient deployment

## Release rule

A successful app build is not proof of clinical safety or supported OpenMed inference. Do not use real patient data until the applicable privacy/security review and device-specific runtime qualification are complete.
