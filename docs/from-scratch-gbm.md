# From-scratch histogram gradient boosting

LeanML includes a NumPy-only implementation of histogram-based gradient boosting in
`apps/engine/src/leanml_engine/models/hist_gbm.py`. It is the same family of algorithm as
XGBoost, LightGBM, and scikit-learn's `HistGradientBoosting*`, written from scratch instead of
wrapping a library.

## Why

The rest of the engine delegates estimators to scikit-learn. This model exists to demonstrate the
actual algorithm — objective functions, gradients and Hessians, feature binning, histogram-based
split search, and regularized leaf values — and to make those decisions measurable against
established implementations.

## Design

- **Quantile binning.** Each continuous feature is mapped to at most `max_bins` buckets using
  quantile edges fitted on the training split. Fewer unique values than bins are used directly.
- **Histogram split finding.** For every candidate node and feature, gradient/Hessian sums are
  accumulated per bin with `np.bincount`, then prefix sums evaluate every threshold in `O(bins)`.
- **Second-order (Newton) leaves.** Leaf values are `-G / (H + λ)`; split gain is the standard
  `0.5 * (G_L²/(H_L+λ) + G_R²/(H_R+λ) - G²/(H+λ)) - γ`.
- **Regularization and constraints.** L2 leaf regularization (`l2_regularization`), minimum gain to
  split (`min_gain_to_split`), `min_samples_leaf`, `max_depth`, per-split feature subsampling
  (`max_features`), and a seeded RNG for determinism.
- **Objectives.** Binary log-loss, multiclass softmax (one tree per class per round), and
  squared-error regression.
- **Feature importance.** Accumulated split gain per feature, normalized to sum to 1.

Missing values are handled upstream by LeanML's preprocessing pipeline (median/most-frequent
imputation), which keeps the core implementation focused and matches how the app builds pipelines.

### Intentionally out of scope (for now)

- Native missing-value routing inside the tree.
- Native categorical splits (LeanML one-hot encodes upstream).
- Early stopping and leaf-wise (LightGBM-style) growth.
- Performance tuning (Numba/Cython); this is a readable reference implementation.

## Results

Small, offline, reproducible benchmark on built-in scikit-learn datasets (70/30 split, 100
iterations, depth 3, learning rate 0.1, `min_samples_leaf=10`, seed 0). `scratch` is this
implementation; `sklearn` is `HistGradientBoosting*`. XGBoost/LightGBM are included automatically
when installed.

| dataset | task | model | score | fit (s) | predict (s) |
| --- | --- | --- | ---: | ---: | ---: |
| iris | classification | scratch | 0.9333 | 1.089 | 0.0574 |
| iris | classification | sklearn | 0.9778 | 0.884 | 0.0266 |
| breast_cancer | classification | scratch | 0.9532 | 2.475 | 0.0041 |
| breast_cancer | classification | sklearn | 0.9649 | 0.161 | 0.0019 |
| wine | classification | scratch | 0.9815 | 0.823 | 0.0340 |
| wine | classification | sklearn | 1.0000 | 0.871 | 0.0384 |
| diabetes | regression | scratch | 0.2922 | 0.772 | 0.0053 |
| diabetes | regression | sklearn | 0.2928 | 0.378 | 0.0138 |

Interpretation:

- Accuracy/R² is within a few points of scikit-learn's optimized implementation on these datasets,
  which validates the algorithm and math.
- It is slower in wall-clock time, as expected for pure Python/NumPy versus a compiled Cython/C++
  backend. The gap is compute, not correctness.
- Reproduce with:

```powershell
uv run --project apps/engine python scripts/benchmark_hist_gbm.py `
  --out docs/from-scratch-gbm-results.md
```

## Ablations

Sweeping one hyperparameter at a time from the baseline (`max_iter=100`, `max_depth=3`,
`learning_rate=0.1`, `min_samples_leaf=10`, `max_bins=64`, `max_features=1.0`, seed 0) across
`breast_cancer` (accuracy) and `diabetes` (R²), with `tracemalloc` peak memory during `fit`:

| dataset | task | parameter | value | score | fit (s) | peak mem (MB) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| breast_cancer | classification | `max_bins` | 8 | 0.9415 | 8.378 | 0.56 |
| breast_cancer | classification | `max_bins` | 16 | 0.9415 | 5.861 | 0.50 |
| breast_cancer | classification | `max_bins` | 32 | 0.9474 | 4.898 | 0.55 |
| breast_cancer | classification | `max_bins` | 64 | 0.9591 | 5.157 | 0.52 |
| breast_cancer | classification | `max_bins` | 128 | 0.9649 | 7.276 | 0.58 |
| breast_cancer | classification | `max_depth` | 1 | 0.9357 | 0.965 | 0.52 |
| breast_cancer | classification | `max_depth` | 2 | 0.9474 | 2.878 | 0.55 |
| breast_cancer | classification | `max_depth` | 3 | 0.9532 | 5.509 | 0.66 |
| breast_cancer | classification | `max_depth` | 5 | 0.9532 | 11.964 | 0.73 |
| breast_cancer | classification | `max_depth` | 8 | 0.9357 | 19.323 | 0.96 |
| breast_cancer | classification | `learning_rate` | 0.01 | 0.9415 | 4.805 | 0.63 |
| breast_cancer | classification | `learning_rate` | 0.05 | 0.9591 | 5.009 | 0.63 |
| breast_cancer | classification | `learning_rate` | 0.1 | 0.9532 | 4.882 | 0.67 |
| breast_cancer | classification | `learning_rate` | 0.2 | 0.9415 | 4.871 | 0.62 |
| breast_cancer | classification | `learning_rate` | 0.5 | 0.9474 | 4.728 | 0.66 |
| breast_cancer | classification | `max_features` | 0.25 | 0.9532 | 1.687 | 0.61 |
| breast_cancer | classification | `max_features` | 0.5 | 0.9591 | 2.349 | 0.66 |
| breast_cancer | classification | `max_features` | 0.75 | 0.9591 | 3.989 | 0.64 |
| breast_cancer | classification | `max_features` | 1.0 | 0.9532 | 5.345 | 0.64 |
| diabetes | regression | `max_bins` | 8 | 0.3329 | 1.586 | 0.43 |
| diabetes | regression | `max_bins` | 16 | 0.3077 | 1.607 | 0.38 |
| diabetes | regression | `max_bins` | 32 | 0.2789 | 1.842 | 0.43 |
| diabetes | regression | `max_bins` | 64 | 0.2789 | 1.408 | 0.39 |
| diabetes | regression | `max_bins` | 128 | 0.2929 | 1.608 | 0.42 |
| diabetes | regression | `max_depth` | 1 | 0.3574 | 0.239 | 0.34 |
| diabetes | regression | `max_depth` | 2 | 0.3420 | 0.696 | 0.38 |
| diabetes | regression | `max_depth` | 3 | 0.2922 | 1.703 | 0.48 |
| diabetes | regression | `max_depth` | 5 | 0.2551 | 3.618 | 0.53 |
| diabetes | regression | `max_depth` | 8 | 0.1719 | 5.288 | 0.66 |
| diabetes | regression | `learning_rate` | 0.01 | 0.3428 | 1.786 | 0.46 |
| diabetes | regression | `learning_rate` | 0.05 | 0.3305 | 1.411 | 0.44 |
| diabetes | regression | `learning_rate` | 0.1 | 0.2922 | 1.348 | 0.47 |
| diabetes | regression | `learning_rate` | 0.2 | 0.2192 | 1.393 | 0.42 |
| diabetes | regression | `learning_rate` | 0.5 | 0.1310 | 1.579 | 0.45 |
| diabetes | regression | `max_features` | 0.25 | 0.3127 | 0.685 | 0.44 |
| diabetes | regression | `max_features` | 0.5 | 0.3139 | 0.905 | 0.45 |
| diabetes | regression | `max_features` | 0.75 | 0.2927 | 1.399 | 0.47 |
| diabetes | regression | `max_features` | 1.0 | 0.2922 | 1.642 | 0.43 |

Key takeaways:

- **Bin resolution (`max_bins`):** Increasing bins from 8 to 128 on `breast_cancer` improves accuracy from `0.9415` to `0.9649` (matching `sklearn`), while peak memory stays under 0.6 MB.
- **Depth and shrinkage (`max_depth`, `learning_rate`):** On the small noisy `diabetes` regression split, shallow trees (`max_depth=1`, R² `0.3574`) and smaller steps (`learning_rate=0.01`, R² `0.3428`) generalize significantly better than `max_depth=8` (`0.1719`) or `learning_rate=0.5` (`0.1310`).
- **Feature subsampling (`max_features`):** Sampling 50% of features cuts fit time roughly in half on both datasets while improving held-out score (`0.9591` vs `0.9532` on `breast_cancer`, `0.3139` vs `0.2922` on `diabetes`).

Reproduce with:

```powershell
uv run --project apps/engine python scripts/benchmark_hist_gbm.py --ablations
```

## Testing

`apps/engine/tests/unit/test_hist_gbm.py` covers:

- binary and multiclass classification beating the majority-class baseline,
- probability validity (rows sum to 1),
- regression learning a signal (R² threshold),
- determinism for a fixed seed,
- normalized feature importances,
- `clone`/`get_params`/`set_params` round-trips,
- end-to-end use inside LeanML's preprocessing pipeline (numeric + categorical + missing),
- end-to-end training through `train_from_frame`.

## Next steps

- Add native missing-value routing and categorical splits.
- Add early stopping (internal validation split) and leaf-wise growth.
- Optimize the histogram loop (Numba or Cython) and re-benchmark.
- Extend the benchmark to OpenML tasks.
