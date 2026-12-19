import { useEffect, useRef, type JSX } from 'react'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  color: string
}

const TONES = ['255, 46, 76', '255, 212, 38', '0, 210, 122', '255, 122, 0'] as const
const LINK_DISTANCE = 132
const LINK_DISTANCE_SQ = LINK_DISTANCE * LINK_DISTANCE
const CURSOR_DISTANCE = 185
const PUSH_RADIUS = 112
const MIN_FRAME_MS = 50
const IDLE_COAST_MS = 2800

export default function ParticleField(): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointer = { x: -9999, y: -9999, active: false }
    let width = 0
    let height = 0
    let particles: Particle[] = []
    let frame = 0
    let running = false
    let lastDraw = 0
    let activeUntil = 0

    const spawn = (): Particle => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: 1.0 + Math.random() * 1.4,
      color: TONES[Math.floor(Math.random() * TONES.length)] ?? TONES[0]
    })

    const resize = (): void => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.max(1, Math.floor(width))
      canvas.height = Math.max(1, Math.floor(height))
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(1, 0, 0, 1, 0, 0)
      const count = Math.round(Math.min(36, Math.max(18, (width * height) / 48000)))
      particles = Array.from({ length: count }, spawn)
    }

    const drawLinks = (): void => {
      context.lineWidth = 0.7
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i]
        if (!a) {
          continue
        }
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j]
          if (!b) {
            continue
          }
          const dx = a.x - b.x
          const dy = a.y - b.y
          const distSq = dx * dx + dy * dy
          if (distSq < LINK_DISTANCE_SQ) {
            const alpha = (1 - Math.sqrt(distSq) / LINK_DISTANCE) * 0.22
            context.strokeStyle = `rgba(17, 18, 22, ${alpha * 0.45})`
            context.beginPath()
            context.moveTo(a.x, a.y)
            context.lineTo(b.x, b.y)
            context.stroke()
          }
        }
      }
    }

    const draw = (): void => {
      context.clearRect(0, 0, width, height)

      if (pointer.active) {
        const halo = context.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          180
        )
        halo.addColorStop(0, 'rgba(255, 212, 38, 0.24)')
        halo.addColorStop(0.42, 'rgba(0, 210, 122, 0.1)')
        halo.addColorStop(1, 'rgba(255, 46, 76, 0)')
        context.fillStyle = halo
        context.beginPath()
        context.arc(pointer.x, pointer.y, 180, 0, Math.PI * 2)
        context.fill()
      }

      drawLinks()

      if (pointer.active) {
        for (const p of particles) {
          const dist = Math.hypot(p.x - pointer.x, p.y - pointer.y)
          if (dist < CURSOR_DISTANCE && dist > 0.001) {
            const alpha = (1 - dist / CURSOR_DISTANCE) * 0.45
            context.strokeStyle = `rgba(214, 27, 57, ${alpha})`
            context.lineWidth = 0.7
            context.beginPath()
            context.moveTo(p.x, p.y)
            context.lineTo(pointer.x, pointer.y)
            context.stroke()
          }
        }
      }

      for (const p of particles) {
        context.fillStyle = `rgba(${p.color}, 0.85)`
        context.beginPath()
        context.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        context.fill()
      }

      if (pointer.active) {
        context.fillStyle = 'rgba(214, 27, 57, 0.9)'
        context.beginPath()
        context.arc(pointer.x, pointer.y, 2.4, 0, Math.PI * 2)
        context.fill()
      }
    }

    const stopLoop = (): void => {
      running = false
      cancelAnimationFrame(frame)
    }

    const step = (now: number): void => {
      if (!running || document.hidden || !document.hasFocus() || now > activeUntil) {
        stopLoop()
        return
      }
      if (now - lastDraw < MIN_FRAME_MS) {
        frame = requestAnimationFrame(step)
        return
      }
      lastDraw = now

      for (const p of particles) {
        if (pointer.active) {
          const dx = p.x - pointer.x
          const dy = p.y - pointer.y
          const dist = Math.hypot(dx, dy)
          if (dist < PUSH_RADIUS && dist > 0.001) {
            const force = ((PUSH_RADIUS - dist) / PUSH_RADIUS) * 0.06
            p.vx += (dx / dist) * force
            p.vy += (dy / dist) * force
          }
        }
        p.vx = p.vx * 0.999 + (Math.random() - 0.5) * 0.006
        p.vy = p.vy * 0.999 + (Math.random() - 0.5) * 0.006
        p.x += p.vx
        p.y += p.vy
        if (p.x < -20) {
          p.x = width + 20
        } else if (p.x > width + 20) {
          p.x = -20
        }
        if (p.y < -20) {
          p.y = height + 20
        } else if (p.y > height + 20) {
          p.y = -20
        }
      }
      draw()
      frame = requestAnimationFrame(step)
    }

    const wakeLoop = (durationMs = IDLE_COAST_MS): void => {
      if (reduceMotion || document.hidden || !document.hasFocus()) {
        return
      }
      activeUntil = Math.max(activeUntil, performance.now() + durationMs)
      if (!running) {
        running = true
        lastDraw = 0
        frame = requestAnimationFrame(step)
      }
    }

    const onMove = (event: PointerEvent): void => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.active = true
      wakeLoop()
    }
    const onLeave = (): void => {
      pointer.active = false
      draw()
    }
    const onBlur = (): void => {
      pointer.active = false
      stopLoop()
      draw()
    }
    const onFocus = (): void => {
      wakeLoop(1200)
    }
    const onVisibility = (): void => {
      if (document.hidden) {
        stopLoop()
      } else {
        wakeLoop(1200)
      }
    }

    resize()
    draw()
    window.addEventListener('resize', resize)

    if (!reduceMotion) {
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerleave', onLeave)
      window.addEventListener('blur', onBlur)
      window.addEventListener('focus', onFocus)
      document.addEventListener('visibilitychange', onVisibility)
      wakeLoop(1500)
    }

    return () => {
      stopLoop()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return <canvas ref={canvasRef} className="particle-field" aria-hidden="true" />
}
