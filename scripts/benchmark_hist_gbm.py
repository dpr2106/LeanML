"""Benchmark the from-scratch histogram gradient boosting against reference libraries.

Runs on small, built-in sklearn datasets so it is fully offline and reproducible:

    uv run --project apps/engine python scripts/benchmark_hist_gbm.py

XGBoost and LightGBM are included automatically when installed; otherwise they are
skipped. Pass ``--out docs/from-scratch-gbm-results.md`` to write a markdown table.
"""

from __future__ import annotations

import argparse
import time
import tracemalloc
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from leanml_engine.models.hist_gbm import (
    HistGradientBoostingClassifier as ScratchClassifier,
)
from leanml_engine.models.hist_gbm import (
    HistGradientBoostingRegressor as ScratchRegressor,
)
from sklearn.datasets import load_breast_cancer, load_diabetes, load_iris, load_wine
from sklearn.ensemble import (
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
)
from sklearn.metrics import accuracy_score, r2_score
from sklearn.model_selection import train_test_split


@dataclass
class Result:
    dataset: str
    task: str
    model: str
    score: float
    fit_seconds: float
    predict_seconds: float


PARAMS: dict[str, Any] = {
    "max_iter": 100,
    "max_depth": 3,
    "learning_rate": 0.1,
    "min_samples_leaf": 10,
    "random_state": 0,
}


def optional_models(task: str) -> list[tuple[str, Callable[[], Any]]]:
    models: list[tuple[str, Callable[[], Any]]] = []
    try:
        import xgboost  # type: ignore[import-not-found]

        if task == "classification":
            models.append(
                (
                    "xgboost",
                    lambda: xgboost.XGBClassifier(
                        n_estimators=100, max_depth=3, learning_rate=0.1, verbosity=0
                    ),
                )
            )
        else:
            models.append(
                (
                    "xgboost",
                    lambda: xgboost.XGBRegressor(
                        n_estimators=100, max_depth=3, learning_rate=0.1, verbosity=0
                    ),
                )
            )
    except ImportError:
        pass
    try:
        import lightgbm  # type: ignore[import-not-found]

        if task == "classification":
            models.append(
                (
                    "lightgbm",
                    lambda: lightgbm.LGBMClassifier(
                        n_estimators=100, max_depth=3, learning_rate=0.1, verbose=-1
                    ),
                )
            )
        else:
            models.append(
                (
                    "lightgbm",
                    lambda: lightgbm.LGBMRegressor(
                        n_estimators=100, max_depth=3, learning_rate=0.1, verbose=-1
                    ),
                )
            )
    except ImportError:
        pass
    return models


def evaluate(
    name: str,
    task: str,
    x_train: Any,
    x_test: Any,
    y_train: Any,
    y_test: Any,
    label: str,
    build: Callable[[], Any],
) -> Result:
    model = build()
    started = time.perf_counter()
    model.fit(x_train, y_train)
    fit_seconds = time.perf_counter() - started
    started = time.perf_counter()
    predictions = model.predict(x_test)
    predict_seconds = time.perf_counter() - started
    score = (
        accuracy_score(y_test, predictions)
        if task == "classification"
        else r2_score(y_test, predictions)
    )
    return Result(name, task, label, float(score), fit_seconds, predict_seconds)


def classification_case(name: str, loader: Callable[[], Any]) -> list[Result]:
    data = loader()
    x_train, x_test, y_train, y_test = train_test_split(
        data.data, data.target, test_size=0.3, random_state=0, stratify=data.target
    )
    cases: list[tuple[str, Callable[[], Any]]] = [
        ("scratch", lambda: ScratchClassifier(**PARAMS)),
        ("sklearn", lambda: HistGradientBoostingClassifier(**PARAMS)),
    ]
    cases.extend(optional_models("classification"))
    return [
        evaluate(name, "classification", x_train, x_test, y_train, y_test, label, build)
        for label, build in cases
    ]


def regression_case(name: str, loader: Callable[[], Any]) -> list[Result]:
    data = loader()
    x_train, x_test, y_train, y_test = train_test_split(
        data.data, data.target, test_size=0.3, random_state=0
    )
    cases: list[tuple[str, Callable[[], Any]]] = [
        ("scratch", lambda: ScratchRegressor(**PARAMS)),
        ("sklearn", lambda: HistGradientBoostingRegressor(**PARAMS)),
    ]
    cases.extend(optional_models("regression"))
    return [
        evaluate(name, "regression", x_train, x_test, y_train, y_test, label, build)
        for label, build in cases
    ]


@dataclass
class AblationResult:
    dataset: str
    task: str
    parameter: str
    value: Any
    score: float
    fit_seconds: float
    peak_mb: float


ABLATION_SWEEPS: list[tuple[str, list[Any]]] = [
    ("max_bins", [8, 16, 32, 64, 128]),
    ("max_depth", [1, 2, 3, 5, 8]),
    ("learning_rate", [0.01, 0.05, 0.1, 0.2, 0.5]),
    ("max_features", [0.25, 0.5, 0.75, 1.0]),
]


def evaluate_ablation(
    dataset: str,
    task: str,
    x_train: Any,
    x_test: Any,
    y_train: Any,
    y_test: Any,
    parameter: str,
    value: Any,
) -> AblationResult:
    kwargs = {**PARAMS, parameter: value}
    model = (
        ScratchClassifier(**kwargs)
        if task == "classification"
        else ScratchRegressor(**kwargs)
    )
    tracemalloc.start()
    started = time.perf_counter()
    model.fit(x_train, y_train)
    fit_seconds = time.perf_counter() - started
    _, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    predictions = model.predict(x_test)
    score = (
        accuracy_score(y_test, predictions)
        if task == "classification"
        else r2_score(y_test, predictions)
    )
    return AblationResult(
        dataset=dataset,
        task=task,
        parameter=parameter,
        value=value,
        score=float(score),
        fit_seconds=fit_seconds,
        peak_mb=peak_bytes / (1024.0 * 1024.0),
    )


def run_ablations() -> list[AblationResult]:
    bc = load_breast_cancer()
    bc_x_tr, bc_x_te, bc_y_tr, bc_y_te = train_test_split(
        bc.data, bc.target, test_size=0.3, random_state=0, stratify=bc.target
    )
    diab = load_diabetes()
    diab_x_tr, diab_x_te, diab_y_tr, diab_y_te = train_test_split(
        diab.data, diab.target, test_size=0.3, random_state=0
    )
    datasets = [
        ("breast_cancer", "classification", bc_x_tr, bc_x_te, bc_y_tr, bc_y_te),
        ("diabetes", "regression", diab_x_tr, diab_x_te, diab_y_tr, diab_y_te),
    ]
    results: list[AblationResult] = []
    for dataset, task, x_tr, x_te, y_tr, y_te in datasets:
        for parameter, values in ABLATION_SWEEPS:
            for value in values:
                results.append(
                    evaluate_ablation(dataset, task, x_tr, x_te, y_tr, y_te, parameter, value)
                )
    return results


def ablations_to_markdown(results: list[AblationResult]) -> str:
    lines = [
        "| dataset | task | parameter | value | score | fit (s) | peak mem (MB) |",
        "| --- | --- | --- | ---: | ---: | ---: | ---: |",
    ]
    for r in results:
        lines.append(
            f"| {r.dataset} | {r.task} | `{r.parameter}` | {r.value} | "
            f"{r.score:.4f} | {r.fit_seconds:.3f} | {r.peak_mb:.2f} |"
        )
    return "\n".join(lines)


def to_markdown(results: list[Result]) -> str:
    lines = [
        "| dataset | task | model | score | fit (s) | predict (s) |",
        "| --- | --- | --- | ---: | ---: | ---: |",
    ]
    for result in results:
        lines.append(
            f"| {result.dataset} | {result.task} | {result.model} | "
            f"{result.score:.4f} | {result.fit_seconds:.3f} | {result.predict_seconds:.4f} |"
        )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument(
        "--ablations",
        action="store_true",
        help="Run hyperparameter ablation sweeps on breast_cancer and diabetes.",
    )
    args = parser.parse_args()

    if args.ablations:
        table = ablations_to_markdown(run_ablations())
    else:
        results: list[Result] = []
        results.extend(classification_case("iris", load_iris))
        results.extend(classification_case("breast_cancer", load_breast_cancer))
        results.extend(classification_case("wine", load_wine))
        results.extend(regression_case("diabetes", load_diabetes))
        table = to_markdown(results)

    print(table)
    if args.out is not None:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(table + "\n", encoding="utf-8")
        print(f"\nwrote {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
