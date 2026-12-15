import { BadgeCheck, Layers, Sparkles, Target } from "lucide-react";
import type { JSX } from "react";

import type { DatasetProfile, InferredTask, Task } from "../../../shared/types";

const TASK_LABELS: Array<{ value: Task; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "classification", label: "Classify" },
  { value: "regression", label: "Regress" },
];

function taskWord(task: InferredTask | null): string {
  return task === "regression" ? "regression" : "classification";
}

export function GuidedColumnPicker({
  profile,
  target,
  running,
  onPick,
}: {
  profile: DatasetProfile;
  target: string;
  running: boolean;
  onPick: (name: string) => void;
}): JSX.Element {
  const suggested = profile.suggestedTarget;
  return (
    <div className="guided-picker">
      <div className="guided-head">
        <h3>
          <Target size={15} /> What do you want to predict?
        </h3>
        <span className="badge">{profile.columnCount} columns</span>
      </div>
      <p className="hint">
        Pick the column you want the model to predict. Every other column
        becomes a feature automatically — no configuration needed.
      </p>
      <div
        className="guided-chips"
        role="group"
        aria-label="Choose the target column"
      >
        {profile.columns.map((column) => {
          const selected = column.name === target;
          const candidate = column.inferredTask !== null;
          return (
            <button
              key={column.name}
              type="button"
              className={`guided-chip${selected ? " is-selected" : ""}${
                candidate ? " is-candidate" : ""
              }`}
              aria-pressed={selected}
              disabled={running}
              onClick={() => onPick(column.name)}
              title={
                candidate
                  ? `Looks like a ${taskWord(column.inferredTask)} target`
                  : "Not a typical target column"
              }
            >
              <span className={`type-dot ${column.numeric ? "num" : "cat"}`} />
              <span className="guided-chip-name">{column.name}</span>
              {column.name === suggested && (
                <span className="guided-chip-tag">suggested</span>
              )}
              {selected && column.inferredTask && (
                <span className="guided-chip-task">
                  {taskWord(column.inferredTask)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {target ? (
        <p className="guided-foot">
          <BadgeCheck size={13} /> Target set to <strong>{target}</strong> —
          press <strong>Train model</strong> below.
        </p>
      ) : (
        <p className="guided-foot muted">
          <Sparkles size={13} /> Click a column above to choose your target.
        </p>
      )}
    </div>
  );
}

export function GuidedPlan({
  target,
  detectedTask,
  task,
  onTaskChange,
  effectiveTask,
  modelLabel,
  includedCount,
  testSize,
  rowCount,
  extras = [],
  running,
}: {
  target: string;
  detectedTask: InferredTask | null;
  task: Task;
  onTaskChange: (task: Task) => void;
  effectiveTask: InferredTask;
  modelLabel: string;
  includedCount: number;
  testSize: number;
  rowCount: number;
  extras?: string[];
  running: boolean;
}): JSX.Element {
  const testRows = Math.max(1, Math.round(rowCount * testSize));
  return (
    <div className="guided-plan">
      <div className="guided-plan-head">
        <h3>
          <Layers size={15} /> Ready to train
        </h3>
        {target && (
          <span className="head-chip">
            <BadgeCheck size={13} /> {effectiveTask}
          </span>
        )}
      </div>

      {!target || rowCount === 0 ? (
        <p className="guided-foot muted">
          <Sparkles size={13} /> Load a dataset above to see the training plan.
        </p>
      ) : (
        <>
          <div className="guided-plan-grid">
            <div className="guided-plan-item">
              <span className="guided-plan-label">Target</span>
              <strong>{target}</strong>
            </div>
            <div className="guided-plan-item">
              <span className="guided-plan-label">Model</span>
              <strong>{modelLabel}</strong>
            </div>
            <div className="guided-plan-item">
              <span className="guided-plan-label">Features</span>
              <strong>{includedCount}</strong>
            </div>
            <div className="guided-plan-item">
              <span className="guided-plan-label">Hold-out</span>
              <strong>
                {Math.round(testSize * 100)}% ({testRows}{" "}
                {testRows === 1 ? "row" : "rows"})
              </strong>
            </div>
          </div>

          {extras.length > 0 && (
            <p className="guided-extra">
              Also applied from advanced settings: {extras.join(" · ")}
            </p>
          )}

          <div className="guided-task">
            <span className="field-label">Task</span>
            <div className="segmented" role="tablist" aria-label="Task">
              {TASK_LABELS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={task === option.value}
                  className={`segment${task === option.value ? " is-active" : ""}`}
                  onClick={() => onTaskChange(option.value)}
                  disabled={running}
                >
                  <span className="segment-label">{option.label}</span>
                </button>
              ))}
            </div>
            <span className="field-hint">
              {task === "auto"
                ? detectedTask
                  ? `Detected from the column: ${detectedTask}`
                  : "Will infer the task from the target column"
                : `Forced to ${task} — Auto is recommended`}
            </span>
          </div>
        </>
      )}

      <p className="guided-note">
        <Sparkles size={13} /> Sensible defaults are chosen for you. Switch to{" "}
        <strong>Advanced mode</strong> for splits, cross-validation, tuning and
        column overrides.
      </p>
    </div>
  );
}
