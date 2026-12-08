# Processing adapter boundary

The current `engine.ts` is a local rules-based preview only. It is intentionally separate from UI code so a future OpenMed adapter can replace it without changing the document workflow.

A production adapter must expose a typed analysis request/result contract, report the exact model and runtime revision, support cancellation, avoid logging source text, and fail closed when the runtime or model is unavailable. Never silently fall back from OpenMed to heuristic rules while presenting the result as AI analysis.
