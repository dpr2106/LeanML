import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import type { JSX } from 'react'

import type { InferredTask } from '../../../shared/types'
import { asNumber, pct } from '../lib/format'

type Json = Record<string, unknown>

interface Driver {
  feature: string
  importance: number
}

function formatNumber(value: unknown): string {
  const numeric = asNumber(value)
  if (numeric === null) {
    return '—'
  }
  const abs = Math.abs(numeric)
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2
  return numeric.toLocaleString('en-US', { maximumFractionDigits: digits })
}

function regressionVerdict(r2: number | null): { label: string; tone: string } | null {
  if (r2 === null) {
    return null
  }
  if (r2 >= 0.85) {
    return { label: 'Great fit', tone: 'good' }
  }
  if (r2 >= 0.7) {
    return { label: 'Good fit', tone: 'good' }
  }
  if (r2 >= 0.5) {
    return { label: 'Okay fit', tone: 'ok' }
  }
  if (r2 >= 0.25) {
    return { label: 'Weak fit', tone: 'warn' }
  }
  return { label: 'Not useful', tone: 'bad' }
}

function classificationVerdict(accuracy: number | null): { label: string; tone: string } | null {
  if (accuracy === null) {
    return null
  }
  if (accuracy >= 0.9) {
    return { label: 'Excellent', tone: 'good' }
  }
  if (accuracy >= 0.8) {
    return { label: 'Strong', tone: 'good' }
  }
  if (accuracy >= 0.68) {
    return { label: 'Decent', tone: 'ok' }
  }
  if (accuracy >= 0.55) {
    return { label: 'Weak', tone: 'warn' }
  }
  return { label: 'Close to guessing', tone: 'bad' }
}

function aucWord(auc: number): string {
  if (auc >= 0.9) {
    return 'excellent'
  }
  if (auc >= 0.8) {
    return 'strong'
  }
  if (auc >= 0.7) {
    return 'decent'
  }
  if (auc >= 0.6) {
    return 'weak'
  }
  return 'barely better than a coin flip'
}

function regressionUseLine(r2: number | null): string {
  if (r2 === null) {
    return 'Try training again to get a reliable read on this model.'
  }
  if (r2 >= 0.7) {
    return 'Use it for rough estimates — not exact values.'
  }
  if (r2 >= 0.5) {
    return 'Useful as a rough guide, but expect noticeable misses.'
  }
  return 'Not reliable enough to act on yet — try more informative columns or more rows.'
}

function classificationUseLine(accuracy: number | null): string {
  if (accuracy === null) {
    return 'Try training again to get a reliable read on this model.'
  }
  if (accuracy >= 0.8) {
    return 'Good enough to help flag or prioritise likely cases — keep a human check for final decisions.'
  }
  if (accuracy >= 0.68) {
    return 'Useful as a first pass, but review its predictions before acting.'
  }
  return 'Not reliable enough to act on yet — try more informative columns or more rows.'
}

export function GuidedResultSummary({
  task,
  target,
  metrics,
  drivers,
  detailsOpen,
  onToggleDetails
}: {
  task: InferredTask
  target: string
  metrics: Json
  drivers: Driver[]
  detailsOpen: boolean
  onToggleDetails: () => void
}): JSX.Element {
  const isRegression = task === 'regression'
  const r2 = asNumber(metrics['r2'])
  const mae = asNumber(metrics['mae'])
  const rmse = asNumber(metrics['rmse'])
  const mape = asNumber(metrics['mape'])
  const accuracy = asNumber(metrics['accuracy'])
  const f1Macro = asNumber(metrics['f1Macro'])
  const balancedAccuracy = asNumber(metrics['balancedAccuracy'])
  const rocAuc = asNumber(metrics['rocAuc'])

  const verdict = isRegression ? regressionVerdict(r2) : classificationVerdict(accuracy)
  const topDrivers = drivers.slice(0, 3)
  const useLine = isRegression ? regressionUseLine(r2) : classificationUseLine(accuracy)
  const notes: string[] = [
    `It finds patterns, not causes — these columns are linked to ${target}, not proven to cause it.`
  ]
  if (isRegression) {
    if (mae !== null) {
      notes.push(
        `An average miss is about ${formatNumber(mae)}${
          mape !== null ? ` (~${pct(mape)})` : ''
        } — individual predictions can be further off.`
      )
    }
  } else if (accuracy !== null) {
    notes.push(
      `It gets ${pct(accuracy)} right — roughly ${pct(1 - accuracy)} of predictions will be wrong.`
    )
  }
  notes.push(
    'It only knows the data it was trained on — results on very different data may be worse.'
  )

  return (
    <div className="guided-result">
      <div className="gr-head">
        <h3>
          <Sparkles size={15} /> In plain words
        </h3>
        {verdict && <span className={`gr-verdict is-${verdict.tone}`}>{verdict.label}</span>}
      </div>

      {isRegression ? (
        <>
          <p className="gr-sentence">
            On unseen rows, the model explains about{' '}
            <strong>{r2 === null ? '—' : `${Math.round(r2 * 100)}%`}</strong> of why{' '}
            <strong>{target}</strong> varies.
            {mae !== null && (
              <>
                {' '}
                A typical prediction is off by about <strong>{formatNumber(mae)}</strong>
                {mape !== null ? ` (roughly ${pct(mape)} on average)` : ''}.
              </>
            )}
          </p>
          {(r2 !== null && r2 < 0.3) && (
            <p className="gr-caution">
              That is weak — the columns you gave it barely explain {target}. Be careful trusting
              these predictions.
            </p>
          )}
          <div className="gr-tiles">
            {r2 !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Explained</span>
                <strong className="gr-tile-value">{Math.round(r2 * 100)}%</strong>
                <span className="gr-tile-hint">of the variation (R²)</span>
              </div>
            )}
            {mae !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Typical error</span>
                <strong className="gr-tile-value">{formatNumber(mae)}</strong>
                <span className="gr-tile-hint">average miss (MAE)</span>
              </div>
            )}
            {rmse !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Big misses</span>
                <strong className="gr-tile-value">{formatNumber(rmse)}</strong>
                <span className="gr-tile-hint">penalises large errors (RMSE)</span>
              </div>
            )}
            {mape !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Average % off</span>
                <strong className="gr-tile-value">{pct(mape)}</strong>
                <span className="gr-tile-hint">relative error (MAPE)</span>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="gr-sentence">
            On unseen rows, the model predicts <strong>{target}</strong> correctly{' '}
            <strong>{accuracy === null ? '—' : pct(accuracy)}</strong> of the time.
            {rocAuc !== null && (
              <>
                {' '}
                Its ability to tell classes apart is{' '}
                <strong>{aucWord(rocAuc)}</strong> (ROC AUC {rocAuc.toFixed(2)} — 0.5 is a coin
                flip, 1.0 is perfect).
              </>
            )}
          </p>
          {(accuracy !== null && accuracy < 0.55) && (
            <p className="gr-caution">
              This is close to guessing — check the columns and whether {target} has enough
              examples per class.
            </p>
          )}
          <div className="gr-tiles">
            {accuracy !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Correct</span>
                <strong className="gr-tile-value">{pct(accuracy)}</strong>
                <span className="gr-tile-hint">accuracy on held-out rows</span>
              </div>
            )}
            {f1Macro !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">F1 score</span>
                <strong className="gr-tile-value">{pct(f1Macro)}</strong>
                <span className="gr-tile-hint">balances precision &amp; recall</span>
              </div>
            )}
            {balancedAccuracy !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Balanced acc.</span>
                <strong className="gr-tile-value">{pct(balancedAccuracy)}</strong>
                <span className="gr-tile-hint">fairer when classes are unequal</span>
              </div>
            )}
            {rocAuc !== null && (
              <div className="gr-tile">
                <span className="gr-tile-label">Class separation</span>
                <strong className="gr-tile-value">{rocAuc.toFixed(2)}</strong>
                <span className="gr-tile-hint">ROC AUC (0.5 = coin flip)</span>
              </div>
            )}
          </div>
        </>
      )}

      {topDrivers.length > 0 && (
        <div className="gr-drivers">
          <span className="gr-drivers-title">What the model relies on most</span>
          <div className="gr-driver-list">
            {topDrivers.map((driver, index) => (
              <span className="gr-driver" key={driver.feature}>
                <span className="gr-driver-rank">{index + 1}</span>
                {driver.feature}
              </span>
            ))}
          </div>
          <span className="gr-drivers-hint">
            Shuffling these columns hurts the score the most — they are the main signals.
          </span>
        </div>
      )}

      <div className="gr-meaning">
        <span className="gr-meaning-title">What this means</span>
        <p className="gr-meaning-use">{useLine}</p>
        <ul className="gr-meaning-list">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>

      <div className="gr-actions">
        <span className="gr-footnote">
          These are held-out test results — the model never saw these rows while training.
        </span>
        <button
          type="button"
          className="btn btn-ghost"
          aria-expanded={detailsOpen}
          onClick={onToggleDetails}
        >
          {detailsOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          {detailsOpen ? 'Hide technical details' : 'Show technical details'}
        </button>
      </div>
    </div>
  )
}
