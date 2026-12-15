import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { GuidedResultSummary } from './GuidedResultSummary'

afterEach(() => {
  cleanup()
})

describe('GuidedResultSummary', () => {
  it('explains a regression result in plain words with top drivers', () => {
    render(
      <GuidedResultSummary
        task="regression"
        target="median_house_value"
        metrics={{ r2: 0.823, mae: 32456, rmse: 48106, mape: 0.184 }}
        drivers={[
          { feature: 'median_income', importance: 0.6 },
          { feature: 'longitude', importance: 0.55 },
          { feature: 'ocean_proximity', importance: 0.13 },
          { feature: 'population', importance: 0.1 }
        ]}
        detailsOpen={false}
        onToggleDetails={vi.fn()}
      />
    )

    expect(screen.getByText(/explains about/i)).toBeInTheDocument()
    expect(screen.getAllByText('82%').length).toBeGreaterThan(0)
    expect(screen.getAllByText('32,456').length).toBeGreaterThan(0)
    expect(screen.getAllByText('18.4%').length).toBeGreaterThan(0)
    expect(screen.getByText('Good fit')).toBeInTheDocument()
    expect(screen.getByText('median_income')).toBeInTheDocument()
    expect(screen.getByText('longitude')).toBeInTheDocument()
    expect(screen.queryByText('population')).not.toBeInTheDocument()
    expect(screen.getByText('What this means')).toBeInTheDocument()
    expect(screen.getByText(/use it for rough estimates/i)).toBeInTheDocument()
    expect(screen.getByText(/patterns, not causes/i)).toBeInTheDocument()
    expect(screen.getByText(/an average miss is about 32,456/i)).toBeInTheDocument()
    expect(screen.getByText(/only knows the data it was trained on/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /show technical details/i })).toBeInTheDocument()
  })

  it('warns when the regression fit is weak', () => {
    render(
      <GuidedResultSummary
        task="regression"
        target="price"
        metrics={{ r2: 0.12, mae: 500, rmse: 700 }}
        drivers={[]}
        detailsOpen={false}
        onToggleDetails={vi.fn()}
      />
    )

    expect(screen.getByText(/that is weak/i)).toBeInTheDocument()
    expect(screen.getByText('Not useful')).toBeInTheDocument()
  })

  it('explains a classification result and toggles technical details', () => {
    const onToggle = vi.fn()
    render(
      <GuidedResultSummary
        task="classification"
        target="species"
        metrics={{ accuracy: 0.95, f1Macro: 0.94, balancedAccuracy: 0.95, rocAuc: 0.99 }}
        drivers={[]}
        detailsOpen={false}
        onToggleDetails={onToggle}
      />
    )

    expect(screen.getByText(/predicts/i)).toBeInTheDocument()
    expect(screen.getAllByText('95.0%').length).toBeGreaterThan(0)
    expect(screen.getByText('Excellent')).toBeInTheDocument()
    expect(screen.getByText(/good enough to help flag/i)).toBeInTheDocument()
    expect(screen.getByText(/roughly 5.0% of predictions will be wrong/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /show technical details/i }))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('cautions when classification is close to guessing', () => {
    render(
      <GuidedResultSummary
        task="classification"
        target="result"
        metrics={{ accuracy: 0.5, rocAuc: 0.5 }}
        drivers={[]}
        detailsOpen
        onToggleDetails={vi.fn()}
      />
    )

    expect(screen.getAllByText(/close to guessing/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/coin flip/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /hide technical details/i })).toBeInTheDocument()
  })
})
