import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DatasetProfile } from '../../../shared/types'
import { GuidedColumnPicker, GuidedPlan } from './GuidedTrain'

function profile(overrides: Partial<DatasetProfile> = {}): DatasetProfile {
  return {
    rows: 150,
    columnCount: 3,
    columns: [
      {
        name: 'sepal_length',
        dtype: 'float64',
        numeric: true,
        missing: 0,
        unique: 35,
        inferredTask: null
      },
      {
        name: 'species',
        dtype: 'object',
        numeric: false,
        missing: 0,
        unique: 3,
        inferredTask: 'classification'
      },
      {
        name: 'petal_width_mm',
        dtype: 'float64',
        numeric: true,
        missing: 0,
        unique: 120,
        inferredTask: 'regression'
      }
    ],
    suggestedTarget: 'species',
    inferredTaskByTarget: { species: 'classification', petal_width_mm: 'regression' },
    missingCells: 0,
    numericColumns: 2,
    categoricalColumns: 1,
    parquetPath: 'cache/iris.parquet',
    ...overrides
  }
}

afterEach(() => {
  cleanup()
})

describe('GuidedColumnPicker', () => {
  it('renders one chip per column and marks the suggested target', () => {
    render(
      <GuidedColumnPicker profile={profile()} target="species" running={false} onPick={vi.fn()} />
    )

    expect(screen.getByRole('button', { name: /species/i })).toBeInTheDocument()
    expect(screen.getByText('suggested')).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(3)
  })

  it('reports the clicked column as the new target', () => {
    const onPick = vi.fn()
    render(
      <GuidedColumnPicker profile={profile()} target="species" running={false} onPick={onPick} />
    )

    fireEvent.click(screen.getByRole('button', { name: /petal_width_mm/i }))

    expect(onPick).toHaveBeenCalledWith('petal_width_mm')
  })

  it('marks the current target with aria-pressed', () => {
    render(
      <GuidedColumnPicker profile={profile()} target="species" running={false} onPick={vi.fn()} />
    )

    expect(screen.getByRole('button', { name: /species/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByRole('button', { name: /sepal_length/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
  })

  it('disables the chips while training', () => {
    render(
      <GuidedColumnPicker profile={profile()} target="species" running onPick={vi.fn()} />
    )

    for (const chip of screen.getAllByRole('button')) {
      expect(chip).toBeDisabled()
    }
  })
})

describe('GuidedPlan', () => {
  const base = {
    target: 'species',
    detectedTask: 'classification' as const,
    task: 'auto' as const,
    onTaskChange: vi.fn(),
    effectiveTask: 'classification' as const,
    modelLabel: 'Gradient Boosting',
    includedCount: 2,
    testSize: 0.2,
    rowCount: 150,
    running: false
  }

  it('summarises the target, model and hold-out split', () => {
    render(<GuidedPlan {...base} />)

    expect(screen.getByText('species')).toBeInTheDocument()
    expect(screen.getByText('Gradient Boosting')).toBeInTheDocument()
    expect(screen.getByText('20% (30 rows)')).toBeInTheDocument()
    expect(screen.getByText(/Detected from the column: classification/)).toBeInTheDocument()
  })

  it('surfaces advanced settings that still apply', () => {
    render(<GuidedPlan {...base} extras={['3-fold CV', 'balanced class weights']} />)

    expect(
      screen.getByText(/Also applied from advanced settings: 3-fold CV · balanced class weights/)
    ).toBeInTheDocument()
  })

  it('changes the task through the segmented control', () => {
    const onTaskChange = vi.fn()
    render(<GuidedPlan {...base} onTaskChange={onTaskChange} />)

    fireEvent.click(screen.getByRole('tab', { name: 'Regress' }))

    expect(onTaskChange).toHaveBeenCalledWith('regression')
  })

  it('prompts for a dataset when no target is selected', () => {
    render(<GuidedPlan {...base} target="" rowCount={0} />)

    expect(screen.getByText(/Load a dataset above/)).toBeInTheDocument()
  })
})
