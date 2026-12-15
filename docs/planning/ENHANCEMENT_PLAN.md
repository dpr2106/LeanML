# LeanML Enhancement Plan

**Created:** 2026-12-14  
**Status:** Phase 1 & Phase 2 complete (1.1, 1.2, 2.1 shipped)

---

## Phase 1: Core Product Features (Highest Portfolio Impact)

### ✅ Task 1.1: Guided Simple Mode — Core Flow
**Files:** `apps/desktop/src/renderer/src/App.tsx`, `styles.css`, new `components/GuidedTrain.tsx`  
**Description:** Upload CSV → clickable column chips → click target → confirm task → Train button → reuse Result view  
**Acceptance:** CSV to trained model in 2 clicks (pick target → Train), task auto-inferred, override allowed, advanced toggle works  
**Estimated:** 2-3 hours  
**Completed:** 2026-12-15 — shipped as conditional rendering inside the single train view (no forked advanced copy). Column chips picker (`GuidedColumnPicker`) + training plan (`GuidedPlan`), `simpleMode` persisted, topbar toggle, 8 RTL tests. Also fixed: the recommended model is now the one actually trained instead of always `logistic_regression`.

### ✅ Task 1.2: Architecture Decisions Doc — **DONE**
**Files:** New `docs/architecture-decisions.md`  
**Description:** Document why: Electron+Python sidecar, JSON-RPC over stdio, worker processes, JSON Schema contracts, PyInstaller onedir  
**Acceptance:** 300-500 words, clear technical reasoning, links to relevant code  
**Estimated:** 30 minutes  
**Completed:** 2026-12-14 — Created comprehensive doc with 12 decisions + key file reference table

---

## Phase 2: Technical Depth (GBM Portfolio Signal)

### ✅ Task 2.1: GBM Ablation Benchmarks — **DONE**
**Files:** `scripts/benchmark_hist_gbm.py`, `docs/from-scratch-gbm.md`  
**Description:** Add `--ablations` flag sweeping max_bins, max_depth, learning_rate, max_features on 2 datasets; output markdown table  
**Acceptance:** One command reproduces table; table committed to docs with accuracy/fit-time/peak-memory  
**Estimated:** 1-2 hours  
**Completed:** 2026-12-15 — Added `--ablations` with `tracemalloc` peak memory tracking and committed the 38-run ablation table + takeaways to `docs/from-scratch-gbm.md`.

---

## Phase 3: UI Polish (Quick Visual Wins)

### ⏳ Task 3.1: Inline Column Controls
**Files:** `App.tsx`, `FeaturePane.tsx`, `styles.css`  
**Description:** Per-column rename/type/ignore dropdowns directly in feature pane (not just advanced panel)  
**Acceptance:** Works in both simple/advanced mode; persists in bundle; reapplied on predict  
**Estimated:** 4-6 hours

### ⏳ Task 3.2: Single Error Surface
**Files:** `App.tsx`, `PredictPanel.tsx`, `HistoryPanel.tsx`, `styles.css`  
**Description:** Consolidate all `.error` blocks into one global `aria-live` region; toasts for non-blocking errors  
**Acceptance:** No duplicate error UI; screen-reader friendly; consistent styling  
**Estimated:** 3-4 hours

### ⏳ Task 3.3: Keyboard Navigation + Copy-to-Clipboard
**Files:** `App.tsx`, `ResultPanel.tsx`, `PredictPanel.tsx`, `styles.css`  
**Description:** Tab/Enter/Esc everywhere; copy buttons on metrics, bundle path, prediction preview  
**Acceptance:** Full keyboard flow; copy works; visible focus states  
**Estimated:** 4-6 hours

### ⏳ Task 3.4: Loading Skeletons + Dark Mode
**Files:** `App.tsx`, `styles.css`  
**Description:** Skeleton loaders for profile/training; CSS variable dark mode toggle (persisted)  
**Acceptance:** No layout shift; dark mode persists reload; respects system preference  
**Estimated:** 3-4 hours

---

## Phase 4: Build/Release Hardening

### ⏳ Task 4.1: Auto-Versioning
**Files:** New `scripts/version.mjs`, `.github/workflows/release.yml`  
**Description:** Git tag → updates `package.json`, `pyproject.toml`, `apps/desktop/package.json`  
**Acceptance:** `npm version patch` equivalent via script; CI uses it on release  
**Estimated:** 3-4 hours

### ⏳ Task 4.2: E2E Tests (Playwright)
**Files:** New `apps/desktop/e2e/`, `playwright.config.ts`  
**Description:** Upload CSV → train → predict → export; run in CI  
**Acceptance:** Passes locally and in CI; covers happy path + cancel  
**Estimated:** 1-2 days

---

## Phase 5: Optional Providers (Stretch — Only If Time)

### ⏳ Task 5.1: LightGBM Provider
**Files:** `apps/engine/src/leanml_engine/models/registry.py`, new `lightgbm_provider.py`, `pyproject.toml`  
**Estimated:** 1 week

### ⏳ Task 5.2: XGBoost Provider
**Estimated:** 1 week

### ⏳ Task 5.3: Torch CPU MLP Provider (V2)
**Estimated:** 1-2 weeks

---

## Execution Order

```
[x] 1.1 Simple Mode Core Flow
[x] 1.2 Architecture Decisions Doc
[ ] 2.1 GBM Ablations
[ ] 3.1 Inline Column Controls
[ ] 3.2 Single Error Surface
[ ] 3.3 Keyboard Nav + Copy
[ ] 3.4 Skeletons + Dark Mode
[ ] 4.1 Auto-Versioning
[ ] 4.2 E2E Tests
[ ] 5.1 LightGBM (stretch)
[ ] 5.2 XGBoost (stretch)
[ ] 5.3 Torch MLP (stretch)
```

---

## Progress Log

| Task | Started | Completed | Notes |
|------|---------|-----------|-------|
| 1.1 | 2026-12-14 | 2026-12-15 | Guided chips + plan card, single view, recommended-model default fix |
| 1.2 | 2026-12-14 | 2026-12-14 | 12 ADRs + key-file table |
| 2.1 | | | |
| 3.1 | | | |
| 3.2 | | | |
| 3.3 | | | |
| 3.4 | | | |
| 4.1 | | | |
| 4.2 | | | |

---

## How to Use

1. Work on **one task at a time** (top to bottom)
2. After each task: run verification commands, update Progress Log, commit
3. Push when a phase is complete
4. Skip stretch tasks (5.x) unless you have extra time
