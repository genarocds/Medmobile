# Medmobile roadmap

## MVP 0.1 — mobile workflow scaffold

- [x] Cross-platform Expo / React Native project
- [x] English and Spanish interface
- [x] Home, workspace, history, and settings views
- [x] Plain-text import and redacted-text sharing
- [x] Local rules preview clearly separated from OpenMed
- [x] Safety messaging and CI type/dependency checks

## Document Processing 1.0 (in progress)

Goal: a reliable path from a real file to a reviewed, redacted copy, all on the device.

1. [x] PDF and DOCX import: byte-level format detection, 10 MB file limit, DOCX expansion limit, 200-page PDF limit, specific errors for encrypted, corrupt, empty and scanned files
2. [ ] OCR for scanned documents and photographs (explicit opt-in, clear local/network disclosure)
3. [ ] Document preview and editable extracted text
4. [ ] More comprehensive PII detection and redaction (tests for every pattern, overlaps, false positives, Unicode)
5. [ ] Encrypted local storage with a user-controlled retention policy

Step 1 is covered by automated tests on synthetic files and the Android and iOS JS bundles build. It has **not** been run on a physical iPhone or Android device yet. PDF reading uses pdf.js through `unpdf`; confirm it loads and performs acceptably on real devices before relying on it.

## Next — reliable document handling

- [ ] Add tests for every PII pattern, overlaps, false positives, and Unicode text
- [x] Add PDF and DOCX extraction with file-size and format validation (see Document Processing 1.0)
- [ ] Add OCR as an explicit opt-in step with clear local/network processing disclosure
- [ ] Add editable findings, manual exclusions, and before/after comparison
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
