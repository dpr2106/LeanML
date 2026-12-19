import { Cpu, Gpu, MemoryStick } from 'lucide-react'
import { useEffect, useState, type JSX } from 'react'

import type { SystemStats } from '../../../shared/types'

const HISTORY = 12
const POLL_MS = 2500

function gigabytes(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`
}

export function SystemMonitor(): JSX.Element | null {
  const [stats, setStats] = useState<SystemStats | null>(null)
  const [history, setHistory] = useState<number[]>([])

  useEffect(() => {
    const api = window.leanml
    if (!api?.systemStats) {
      return
    }
    let active = true
    const sample = async (): Promise<void> => {
      if (document.hidden) {
        return
      }
      try {
        const next = await api.systemStats()
        if (!active) {
          return
        }
        setStats(next)
        const clamped = Math.min(100, Math.max(0, next.cpuPercent))
        setHistory((previous) => [...previous.slice(-(HISTORY - 1)), clamped])
      } catch {
        // A missed sample is harmless; keep the last values on screen.
      }
    }
    void sample()
    const timer = window.setInterval(() => void sample(), POLL_MS)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  if (!stats) {
    if (!window.leanml?.systemStats) {
      return null
    }
    return (
      <div className="sys-pill sys-hud" role="status" aria-label="System usage">
        System…
      </div>
    )
  }

  const cpu = Math.round(stats.cpuPercent)
  const cpuTone = cpu >= 80 ? 'hot' : cpu >= 50 ? 'busy' : 'idle'

  return (
    <div className="sys-pill sys-hud" role="status" aria-label="System usage">
      <span
        className="sys-metric sys-cpu"
        title={`System-wide CPU usage across ${stats.cpuCount} logical cores`}
      >
        <Cpu size={18} />
        <span className="sys-key">CPU</span>
        <strong className="sys-value" data-tone={cpuTone}>
          {cpu}%
        </strong>
        <span className="sys-bars" aria-hidden="true">
          {history.map((value, index) => (
            <span key={index} style={{ height: `${Math.max(8, value)}%` }} />
          ))}
        </span>
      </span>
      <span className="sys-sep" aria-hidden="true" />
      <span className="sys-metric sys-ram" title="Memory used by the whole machine">
        <MemoryStick size={18} />
        <span className="sys-key">RAM</span>
        <strong className="sys-value">{gigabytes(stats.memoryUsedBytes)}</strong>
        <span className="sys-total">/ {gigabytes(stats.memoryTotalBytes)}</span>
      </span>
      <span className="sys-sep" aria-hidden="true" />
      <span
        className={`sys-metric sys-gpu${stats.gpuActive ? ' is-active' : ''}`}
        title="Not used — LeanML's training engine is CPU-only (no CUDA or GPU libraries are loaded)."
      >
        <Gpu size={18} />
        <span className="sys-key">GPU</span>
        <strong className="sys-value">{stats.gpuActive ? 'active' : 'off'}</strong>
      </span>
    </div>
  )
}
