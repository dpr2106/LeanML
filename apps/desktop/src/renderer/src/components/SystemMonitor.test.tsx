import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SystemMonitor } from './SystemMonitor'

const originalLeanml = window.leanml

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  window.leanml = originalLeanml
})

describe('SystemMonitor', () => {
  it('shows CPU, RAM, and that the GPU is not used', async () => {
    window.leanml = {
      systemStats: vi.fn().mockResolvedValue({
        cpuPercent: 23.4,
        cpuCount: 8,
        memoryUsedBytes: 8.5 * 1024 ** 3,
        memoryTotalBytes: 16 * 1024 ** 3,
        gpuActive: false
      })
    } as unknown as typeof window.leanml

    render(<SystemMonitor />)

    expect(await screen.findByText('CPU')).toBeInTheDocument()
    expect(screen.getByText('23%')).toBeInTheDocument()
    expect(screen.getByText('8.5 GB')).toBeInTheDocument()
    expect(screen.getByText('/ 16.0 GB')).toBeInTheDocument()
    expect(screen.getByText('GPU')).toBeInTheDocument()
    expect(screen.getByText('off')).toBeInTheDocument()
  })

  it('renders nothing when the API is unavailable', () => {
    window.leanml = undefined as unknown as typeof window.leanml
    const { container } = render(<SystemMonitor />)
    expect(container).toBeEmptyDOMElement()
  })
})
