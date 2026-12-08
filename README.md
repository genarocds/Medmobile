# Medmobile

Documentation and technical evaluation notes for integrating [OpenMed](https://github.com/maziyarpanahi/openmed) into iPhone and Android applications.

**Start here:** [Medmobile guide](Medmobile/README.md) · [iPhone guide](Medmobile/IPHONE.md) · [Android guide](Medmobile/ANDROID.md) · [Safety checklist](Medmobile/SAFETY.md)

## Important repository note

The root-level `index.html` is an unrelated legacy **Hyperbros** browser game. It is not the Medmobile application and is not used by the OpenMed guides. The mobile documentation lives in the `Medmobile/` directory. The game has intentionally not been deleted or moved.

## Project status

These files are implementation research and integration guidance, not a finished mobile app. The example Swift and Kotlin snippets have not been compiled in this repository. Before building against OpenMed 4.0, read the upstream [OpenMedKit Support Matrix](https://openmed.life/docs/openmedkit-support-matrix/): iOS runtime paths are experimental at the v4.0 freeze, and Android currently has no supported runtime cells (its listed paths are experimental).

OpenMed processes text locally after required model/tokenizer artifacts are available. Model acquisition can still require network access. Do not use real patient data until the privacy, clinical, licensing, and runtime qualification work in [SAFETY.md](Medmobile/SAFETY.md) is complete.
