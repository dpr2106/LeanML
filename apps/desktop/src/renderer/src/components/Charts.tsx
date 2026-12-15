import type { JSX } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'

export interface CurvePoint {
  x: number
  y: number
}

export interface ResidualBinPoint {
  label: string
  range: string
  count: number
}

export function InteractiveCurveChart({
  points,
  diagonal = true,
  xLabel,
  yLabel,
  summary,
  accent = 'var(--accent)'
}: {
  points: CurvePoint[]
  diagonal?: boolean
  xLabel: string
  yLabel: string
  summary?: string
  accent?: string
}): JSX.Element {
  return (
    <div
      className="rechart-box"
      role="img"
      aria-label={summary ?? `${yLabel} vs ${xLabel}`}
    >
      <ResponsiveContainer width="100%" height={190}>
        <AreaChart data={points} margin={{ top: 8, right: 10, left: -18, bottom: 2 }}>
          <defs>
            <linearGradient id="leanmlCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={accent} stopOpacity={0.26} />
              <stop offset="95%" stopColor={accent} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="x"
            type="number"
            domain={[0, 1]}
            tickCount={5}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border-strong)' }}
            tickLine={false}
            tickFormatter={(v: number) => v.toFixed(2)}
          />
          <YAxis
            type="number"
            domain={[0, 1]}
            tickCount={5}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border-strong)' }}
            tickLine={false}
            tickFormatter={(v: number) => v.toFixed(2)}
          />
          <Tooltip
            contentStyle={{
              background: 'var(--surface-strong)',
              border: '1px solid var(--border-strong)',
              borderRadius: '6px',
              fontSize: '12px',
              fontFamily: 'var(--mono)',
              color: 'var(--text)'
            }}
            formatter={(value) => [Number(value).toFixed(3), yLabel]}
            labelFormatter={(label) => `${xLabel}: ${Number(label).toFixed(3)}`}
          />
          {diagonal && (
            <ReferenceLine
              segment={[
                { x: 0, y: 0 },
                { x: 1, y: 1 }
              ]}
              stroke="var(--muted)"
              strokeDasharray="4 4"
              strokeOpacity={0.65}
            />
          )}
          <Area
            type="monotone"
            dataKey="y"
            stroke={accent}
            strokeWidth={2}
            fill="url(#leanmlCurveFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
      <div className="rechart-axis-labels">
        <span>{yLabel}</span>
        <span>{xLabel}</span>
      </div>
    </div>
  )
}

export function ResidualHistogramChart({
  bins
}: {
  bins: ResidualBinPoint[]
}): JSX.Element {
  return (
    <div className="rechart-box" role="img" aria-label="Residual histogram">
      <ResponsiveContainer width="100%" height={150}>
        <BarChart data={bins} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--muted)', fontSize: 10 }}
            axisLine={{ stroke: 'var(--border-strong)' }}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: 'var(--muted)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              background: 'var(--surface-strong)',
              border: '1px solid var(--border-strong)',
              borderRadius: '6px',
              fontSize: '12px',
              fontFamily: 'var(--mono)',
              color: 'var(--text)'
            }}
            formatter={(value) => [String(value), 'rows']}
            labelFormatter={(_label, payload) =>
              payload?.[0]?.payload?.range
                ? `Residual: ${String(payload[0].payload.range)}`
                : 'Residual'
            }
          />
          <Bar
            dataKey="count"
            fill="var(--accent)"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
