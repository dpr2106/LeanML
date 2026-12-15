# Architecture Decisions

*Why LeanML is built this way — for future maintainers and interviewers.*

---

## 1. Electron + Python Sidecar (Not Tauri, Not Pure Python GUI, Not Web)

**Decision:** Electron (React/TypeScript) for UI + Python (`leanml_engine`) as a sidecar process over stdio JSON-RPC.

**Why:**

| Alternative | Why Not |
|-------------|---------|
| **Tauri (Rust + WebView)** | Rust ML ecosystem is immature; would need to rewrite sklearn/numpy/pandas logic or bridge to Python anyway |
| **Pure Python GUI (PyQt, Dear PyGui, Streamlit)** | Distribution is painful (no single `.exe`), UI iteration slower, no React ecosystem |
| **Web app (local server)** | Port conflicts, firewall prompts, browser cache issues, "where's my data?" confusion |

**Trade-off accepted:** ~188 MB installer (Electron + PyInstaller `onedir`). Acceptable for a desktop ML tool.

---

## 2. JSON-RPC over stdio (Not HTTP, Not gRPC)

**Decision:** Line-delimited JSON over stdin/stdout between Electron main and Python engine.

**Why:**

- **Zero config** — no ports, no TLS, no firewall, no localhost binding
- **Debuggable** — `console.log` the stream, see exact requests/responses
- **Language-agnostic** — engine could be Rust/Go later without changing UI
- **Process isolation** — crash in Python doesn't kill Electron; hard cancel = kill process tree
- **Simpler than gRPC** — no protobuf, no codegen, no HTTP/2 framing

**Protocol:** Each message = one JSON line. Request: `{jsonrpc, id, method, params}`. Response: `{jsonrpc, id, result|error}`. Notifications: no `id`.

---

## 3. Worker Processes for Training/Prediction (Not Threads)

**Decision:** Python engine spawns a fresh subprocess for each training/prediction job.

**Why:**

| Approach | Problem |
|----------|---------|
| **Threading** | Python GIL blocks CPU parallelism; sklearn releases GIL but not fully; memory leaks accumulate |
| **asyncio** | CPU-bound work blocks event loop; no true parallelism |
| **Multiprocessing (current)** | ✅ True parallelism, ✅ crash isolation, ✅ hard cancel via `taskkill /T` (Windows) / `kill -9 -pgid` (Unix) |

**Cost:** ~200ms spawn overhead per job. Acceptable for training (seconds to minutes).

---

## 4. JSON Schema Contracts (Not Hand-written Types, Not Pydantic-only)

**Decision:** JSON Schema (`packages/contracts/schemas/v1/*.schema.json`) → generated TypeScript (`packages/contracts/generated/v1.ts`) + Python validation.

**Why:**

| Approach | Problem |
|----------|---------|
| **Hand-written TS interfaces** | Drift guaranteed; no validation at runtime |
| **Pydantic models only** | Python-centric; TS consumer must mirror manually |
| **OpenAPI** | Overkill for local IPC; designed for HTTP |

**Current flow:**
1. Edit `.schema.json` (source of truth)
2. `pnpm generate:contracts` → `v1.ts` + Python `contracts.py`
3. CI runs `pnpm check:contracts` — fails if generated ≠ committed
4. `additionalProperties: false` everywhere — catches new fields early

---

## 5. PyInstaller `onedir` Mode (Not `onefile`)

**Decision:** `--onedir` (directory bundle) not `--onefile` (single executable).

**Why:**

| Mode | Startup | Native Deps | Size |
|------|---------|-------------|------|
| `onefile` | Slow (unpacks to temp each run) | Fragile (dlopen from temp) | Smaller |
| `onedir` (current) | **Fast** (no unpack) | **Reliable** (DLLs beside exe) | ~241 MB |

**Trade-off accepted:** 241 MB engine bundle. Desktop ML apps are expected to be large.

---

## 6. Parquet Cache for CSV (Not In-Memory, Not SQLite)

**Decision:** Stream CSV → chunked Parquet (pyarrow) on disk; all profiling/preview/training reads Parquet.

**Why:**

- **Bounded memory** — never loads full CSV; processes 32 MB chunks
- **Type promotion** — `int` → `float`, `int` → `nullable` handled once at ingest
- **Fast preview** — read 12 rows from Parquet, not CSV re-parse
- **Reproducible** — same Parquet = same profile = same training

---

## 7. Column Overrides in Bundle (Not Re-inferred at Predict)

**Decision:** Per-column `rename`, `type` (`numeric`/`categorical`/`ignore`), `drop` are persisted in the model bundle (`manifest.json`) and re-applied at prediction time.

**Why:** Prevents "schema drift" — user renames a column in training, new CSV has old name, prediction would fail silently or error confusingly.

---

## 8. SHA-256 Manifest Verification (Not Trust-on-Load)

**Decision:** `load_bundle` verifies every file's SHA-256 against `manifest.json` before deserializing.

**Why:** Model bundles are portable files users copy/share. Tampered/corrupted bundle = silent wrong predictions. Verification fails fast with clear error.

---

## 9. Determinism by Default

**Decision:** All randomness seeded (`seed` param → train/test split, CV folds, tuning, model init). Same data + same seed = same model.

**Why:** Reproducibility is a feature. Debugging non-deterministic failures is a nightmare.

---

## 10. No Network at Runtime (Verified)

**Decision:** App works 100% offline. CI runs `verify_packaged.mjs` — launches packaged app, intercepts all network requests, fails if any `http(s)`/`ws(s)` seen.

**Why:** Core thesis: "runs on a laptop with no internet." Verification makes it a guarantee, not a claim.

---

## 11. From-Scratch GBM as Learning Artifact (Not Production Default)

**Decision:** NumPy Histogram GBM (`scratch_hist_gradient_boosting_*`) is selectable but **not** the guided default. Guided mode uses sklearn's `hist_gradient_boosting_*`.

**Why:**

- Scratch GBM = portfolio piece (shows algorithm understanding)
- sklearn GBM = battle-tested, handles edge cases, faster on small data
- Users get reliable results; curious devs can inspect/benchmark the scratch version

---

## 12. Advanced Mode Hidden by Default (Not Everything Visible)

**Decision:** `showAdvanced: false` default. Simple Mode (planned) will be the default flow.

**Why:** Target user = non-technical person with a CSV. Showing CV folds, calibration, column overrides on first load = cognitive overload. Progressive disclosure.

---

## Quick Reference: Key Files

| Concern | File |
|---------|------|
| IPC Bridge | `apps/desktop/src/main/engine.ts`, `apps/desktop/src/preload/index.ts` |
| JSON-RPC Types | `apps/desktop/src/shared/types.ts` |
| Contracts (Schema) | `packages/contracts/schemas/v1/*.schema.json` |
| Contracts (Generated TS) | `packages/contracts/generated/v1.ts` |
| Engine Entrypoint | `apps/engine/src/leanml_engine/__main__.py` |
| Training Pipeline | `apps/engine/src/leanml_engine/training/pipeline.py` |
| Model Registry | `apps/engine/src/leanml_engine/models/registry.py` |
| Scratch GBM | `apps/engine/src/leanml_engine/models/hist_gbm.py` |
| Parquet Ingest | `apps/engine/src/leanml_engine/data/parquet.py` |
| Bundle I/O | `apps/engine/src/leanml_engine/storage/bundle.py` |
| Main UI | `apps/desktop/src/renderer/src/App.tsx` |
| Styles | `apps/desktop/src/renderer/src/styles.css` |