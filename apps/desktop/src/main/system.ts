import { cpus, freemem, totalmem } from 'node:os'

import type { SystemStats } from '../shared/types'

interface CpuTotals {
  idle: number
  total: number
}

function readCpuTotals(): CpuTotals {
  let idle = 0
  let total = 0
  for (const core of cpus()) {
    const { user, nice, sys, irq, idle: coreIdle } = core.times
    idle += coreIdle
    total += user + nice + sys + irq + coreIdle
  }
  return { idle, total }
}

let previous = readCpuTotals()

export function sampleSystemStats(): SystemStats {
  const current = readCpuTotals()
  const idleDelta = current.idle - previous.idle
  const totalDelta = current.total - previous.total
  previous = current

  const cpuPercent =
    totalDelta > 0 ? Math.min(100, Math.max(0, (1 - idleDelta / totalDelta) * 100)) : 0
  const memoryTotalBytes = totalmem()

  return {
    cpuPercent: Math.round(cpuPercent * 10) / 10,
    cpuCount: cpus().length,
    memoryUsedBytes: Math.max(0, memoryTotalBytes - freemem()),
    memoryTotalBytes,
    gpuActive: false
  }
}
