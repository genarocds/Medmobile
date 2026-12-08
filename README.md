# Medmobile

A cross-platform mobile app prototype for working with health documents on iPhone and Android, with OpenMed integration research and safety notes.

**Start here:** [Mobile app MVP](mobile-app/README.md) · [OpenMed integration guide](Medmobile/README.md) · [iPhone guide](Medmobile/IPHONE.md) · [Android guide](Medmobile/ANDROID.md) · [Safety checklist](Medmobile/SAFETY.md)

## Mobile app MVP

The Expo / React Native application lives in `mobile-app/`. The first preview includes English and Spanish UI, a document workspace, plain-text import, local demonstration analysis, redaction preview, and sharing of a redacted text file. See the app README for setup instructions and current limitations.

**Important:** the current text processor is a small rule-based demonstration, not OpenMed and not a validated de-identification or clinical tool. Do not use it with real patient information or for care decisions. PDF/DOCX processing, OCR, accounts, persistent encrypted storage, cloud sync, and qualified OpenMed native inference are not implemented yet.

## OpenMed runtime status

Before integrating OpenMed 4.0, read the upstream [OpenMedKit Support Matrix](https://openmed.life/docs/openmedkit-support-matrix/): iOS runtime paths are experimental at the v4.0 freeze, and Android currently has no supported runtime cells (its listed paths are experimental). Do not claim production support until exact model/runtime/device combinations pass real-device qualification.

## Repository note

The root-level `index.html` is an unrelated legacy **Hyperbros** browser game. It has intentionally been preserved and is not used by the Medmobile app.
