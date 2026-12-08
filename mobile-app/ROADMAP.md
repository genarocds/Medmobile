# Medmobile roadmap

## MVP 0.1 — mobile workflow scaffold

- [x] Cross-platform Expo / React Native project
- [x] English and Spanish interface
- [x] Home, workspace, history, and settings views
- [x] Plain-text import and redacted-text sharing
- [x] Local rules preview clearly separated from OpenMed
- [x] Safety messaging and CI type/dependency checks

## Next — reliable document handling

- [x] Add regression tests for common PII patterns, false positives, and Unicode text
- [x] Add DOCX extraction and PDF text extraction adapter with file-size and format validation
- [x] Add explicit opt-in, on-device OCR for imported image files; scanned-PDF page rasterization remains open
- [x] Add per-finding redaction review controls and before/after text preview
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
