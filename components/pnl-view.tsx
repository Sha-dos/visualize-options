"use client"

import { useMemo, useState } from "react"
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { computePnlCurve, computePnlStats } from "@/lib/pnl"
import { STRATEGIES, type OptionLeg, type Strategy } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type LegGreeks = {
  delta: number
  gamma: number
  theta: number
  vega: number
  rho: number
}

type LegConfig = {
  strike: number
  premium: number
  quantity: number
  greeks?: LegGreeks
}

function fmt(n: number, decimals = 2) {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function fmtDollar(n: number) {
  const abs = Math.abs(n)
  const sign = n >= 0 ? "+" : "-"
  return `${sign}$${fmt(abs)}`
}

const CATEGORY_LABELS: Record<string, string> = {
  "single-leg": "Single Leg",
  "vertical-spread": "Vertical Spread",
  "horizontal-spread": "Horizontal Spread",
  "diagonal-spread": "Diagonal Spread",
  volatility: "Volatility",
  income: "Income",
  complex: "Complex",
}

function groupStrategies() {
  const groups: Record<string, Strategy[]> = {}
  for (const s of STRATEGIES) {
    if (!groups[s.category]) groups[s.category] = []
    groups[s.category].push(s)
  }
  return groups
}

type LegDefault = { offset: number; premium: number }

// Per-strategy defaults: offset is signed relative to underlying (+ = above, - = below).
// Put legs use negative offsets so strikes default below the underlying (OTM for puts).
const STRATEGY_LEG_DEFAULTS: Record<string, LegDefault[]> = {
  "long-call":         [{ offset:  0.05, premium: 5.0 }],
  "long-put":          [{ offset: -0.05, premium: 5.0 }],
  "short-call":        [{ offset:  0.05, premium: 5.0 }],
  "short-put":         [{ offset: -0.05, premium: 5.0 }],
  "covered-call":      [{ offset:  0.05, premium: 3.0 }],
  "protective-put":    [{ offset: -0.05, premium: 3.0 }],
  // Vertical spreads — buy the leg closest to ATM, sell the farther OTM leg
  "bull-call-spread":  [{ offset:  0.02, premium: 5.0 }, { offset:  0.07, premium: 2.5 }],
  "bear-put-spread":   [{ offset: -0.02, premium: 5.0 }, { offset: -0.07, premium: 2.5 }],
  "bull-put-spread":   [{ offset: -0.02, premium: 5.0 }, { offset: -0.07, premium: 2.5 }],
  "bear-call-spread":  [{ offset:  0.02, premium: 5.0 }, { offset:  0.07, premium: 2.5 }],
  // Straddles — both legs at same ATM strike
  "long-straddle":     [{ offset:  0.00, premium: 5.0 }, { offset:  0.00, premium: 5.0 }],
  "short-straddle":    [{ offset:  0.00, premium: 5.0 }, { offset:  0.00, premium: 5.0 }],
  // Strangles — symmetric OTM call and put
  "long-strangle":     [{ offset:  0.05, premium: 3.0 }, { offset: -0.05, premium: 3.0 }],
  "short-strangle":    [{ offset:  0.05, premium: 3.0 }, { offset: -0.05, premium: 3.0 }],
  // Iron condor [long put, short put, short call, long call] — wings outside, body inside
  "iron-condor":       [{ offset: -0.10, premium: 1.5 }, { offset: -0.05, premium: 3.0 }, { offset:  0.05, premium: 3.0 }, { offset:  0.10, premium: 1.5 }],
  // Iron butterfly [long put, short put, short call, long call] — body ATM, wings OTM
  "iron-butterfly":    [{ offset: -0.10, premium: 1.5 }, { offset:  0.00, premium: 7.0 }, { offset:  0.00, premium: 7.0 }, { offset:  0.10, premium: 1.5 }],
  // Long butterfly [long call, short call, short call, long call] — equal wings around ATM body
  "long-butterfly":    [{ offset: -0.05, premium: 3.0 }, { offset:  0.00, premium: 5.0 }, { offset:  0.00, premium: 5.0 }, { offset:  0.05, premium: 3.0 }],
  // Calendar/diagonal — short near-term, long far-term (same/different strike)
  "calendar-spread":   [{ offset:  0.02, premium: 3.0 }, { offset:  0.02, premium: 5.0 }],
  "diagonal-spread":   [{ offset:  0.05, premium: 3.0 }, { offset:  0.02, premium: 5.0 }],
  // Synthetic / combo strategies
  "risk-reversal":     [{ offset: -0.05, premium: 3.0 }, { offset:  0.05, premium: 3.0 }],
  "collar":            [{ offset: -0.05, premium: 3.0 }, { offset:  0.05, premium: 3.0 }],
  "cash-secured-put":  [{ offset: -0.05, premium: 5.0 }],
  // Ratio spreads — buy 1, sell 2 at same higher/lower strike
  "ratio-call-spread": [{ offset:  0.02, premium: 6.0 }, { offset:  0.07, premium: 3.0 }, { offset:  0.07, premium: 3.0 }],
  "ratio-put-spread":  [{ offset: -0.02, premium: 6.0 }, { offset: -0.07, premium: 3.0 }, { offset: -0.07, premium: 3.0 }],
  "jade-lizard":       [{ offset: -0.05, premium: 4.0 }, { offset:  0.05, premium: 3.0 }, { offset:  0.08, premium: 1.5 }],
  "broken-wing-butterfly": [{ offset: -0.05, premium: 3.0 }, { offset:  0.00, premium: 5.0 }, { offset:  0.00, premium: 5.0 }, { offset:  0.08, premium: 2.0 }],
}

function defaultLegs(strategy: Strategy, underlying: number): LegConfig[] {
  const defs = STRATEGY_LEG_DEFAULTS[strategy.id]
  return strategy.legs.map((_, i) => {
    const def = defs?.[i]
    return {
      strike: Math.round(underlying * (1 + (def?.offset ?? 0.05 * (i + 1)))),
      premium: def?.premium ?? 0.5,
      quantity: 1,
    }
  })
}

function PnlTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: { payload: { underlyingPrice: number; pnl: number } }[]
}) {
  if (!active || !payload?.length) return null
  const { underlyingPrice, pnl } = payload[0].payload
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-xs shadow-md">
      <div className="text-muted-foreground">Price: ${fmt(underlyingPrice)}</div>
      <div className={cn("font-semibold", pnl >= 0 ? "text-emerald-500" : "text-red-500")}>
        P&L: {fmtDollar(pnl)}
      </div>
    </div>
  )
}

const GREEK_FIELDS: { key: keyof LegGreeks; label: string; step: number }[] = [
  { key: "delta", label: "Δ Delta", step: 0.001 },
  { key: "gamma", label: "Γ Gamma", step: 0.001 },
  { key: "theta", label: "Θ Theta", step: 0.01 },
  { key: "vega", label: "ν Vega", step: 0.001 },
  { key: "rho", label: "ρ Rho", step: 0.001 },
]

function LegRow({
  index,
  leg,
  config,
  onChange,
}: {
  index: number
  leg: Strategy["legs"][number]
  config: LegConfig
  onChange: (c: LegConfig) => void
}) {
  const [showGreeks, setShowGreeks] = useState(false)

  function updateGreek(key: keyof LegGreeks, value: number) {
    const prev = config.greeks ?? { delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 }
    onChange({ ...config, greeks: { ...prev, [key]: value } })
  }

  return (
    <div className="space-y-2 rounded-lg border bg-card p-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Leg {index + 1}</span>
        <Badge
          variant={leg.side === "long" ? "default" : "secondary"}
          className="text-[10px] px-1.5 py-0 capitalize"
        >
          {leg.side} {leg.type}
        </Badge>
        <button
          type="button"
          onClick={() => setShowGreeks((v) => !v)}
          className="ml-auto text-[10px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          {showGreeks ? "Hide Greeks" : "Add Greeks"}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px]">Strike</Label>
          <Input
            type="number"
            value={config.strike}
            min={1}
            step={1}
            onChange={(e) => onChange({ ...config, strike: Number(e.target.value) })}
            className="h-7 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Premium</Label>
          <Input
            type="number"
            value={config.premium}
            min={0.01}
            step={0.01}
            onChange={(e) => onChange({ ...config, premium: Number(e.target.value) })}
            className="h-7 text-xs"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Qty</Label>
          <Input
            type="number"
            value={config.quantity}
            min={1}
            step={1}
            onChange={(e) => onChange({ ...config, quantity: Math.max(1, Number(e.target.value)) })}
            className="h-7 text-xs"
          />
        </div>
      </div>
      {showGreeks && (
        <div className="grid grid-cols-5 gap-1.5 border-t pt-2">
          {GREEK_FIELDS.map(({ key, label, step }) => (
            <div key={key} className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">{label}</Label>
              <Input
                type="number"
                value={config.greeks?.[key] ?? 0}
                step={step}
                onChange={(e) => updateGreek(key, Number(e.target.value))}
                className="h-7 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function computeNetGreeks(
  strategyLegs: Strategy["legs"],
  configs: LegConfig[],
): LegGreeks | null {
  const hasAny = configs.some((c) => c.greeks)
  if (!hasAny) return null
  const net: LegGreeks = { delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 }
  for (let i = 0; i < strategyLegs.length; i++) {
    const g = configs[i]?.greeks
    if (!g) continue
    const sign = strategyLegs[i].side === "long" ? 1 : -1
    const qty = configs[i]?.quantity ?? 1
    net.delta += g.delta * sign * qty
    net.gamma += g.gamma * sign * qty
    net.theta += g.theta * sign * qty
    net.vega += g.vega * sign * qty
    net.rho += g.rho * sign * qty
  }
  return net
}

export function PnlView() {
  const [strategyId, setStrategyId] = useState<string>("long-call")
  const [underlying, setUnderlying] = useState<number>(450)
  const [legConfigs, setLegConfigs] = useState<LegConfig[]>(() => {
    const s = STRATEGIES.find((s) => s.id === "long-call")!
    return defaultLegs(s, 450)
  })

  const strategy = STRATEGIES.find((s) => s.id === strategyId)!

  function handleStrategyChange(id: string) {
    setStrategyId(id)
    const s = STRATEGIES.find((s) => s.id === id)!
    setLegConfigs(defaultLegs(s, underlying))
  }

  function handleUnderlyingChange(val: number) {
    setUnderlying(val)
    const s = STRATEGIES.find((s) => s.id === strategyId)!
    setLegConfigs(defaultLegs(s, val))
  }

  function updateLeg(i: number, c: LegConfig) {
    setLegConfigs((prev) => prev.map((l, idx) => (idx === i ? c : l)))
  }

  const legs: OptionLeg[] = strategy.legs.map((leg, i) => ({
    type: leg.type,
    side: leg.side,
    strike: legConfigs[i]?.strike ?? underlying,
    premium: legConfigs[i]?.premium ?? 2,
    quantity: legConfigs[i]?.quantity ?? 1,
    expiration: new Date(),
    underlyingPrice: underlying,
  }))

  const curve = useMemo(() => computePnlCurve(legs, underlying), [legs, underlying])
  const stats = useMemo(() => computePnlStats(curve, legs), [curve, legs])
  const netGreeks = useMemo(() => computeNetGreeks(strategy.legs, legConfigs), [strategy.legs, legConfigs])

  const groups = useMemo(() => groupStrategies(), [])

  return (
    <div className="flex h-svh flex-col">
      {/* Header */}
      <header className="flex items-center gap-3 border-b px-6 py-3">
        <h1 className="text-sm font-semibold">Options P&L Visualizer</h1>
        <span className="ml-auto text-xs text-muted-foreground">Press d to toggle dark mode</span>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4">
          <div className="space-y-1.5">
            <Label className="text-xs">Strategy</Label>
            <Select value={strategyId} onValueChange={handleStrategyChange}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(groups).map(([cat, strats]) => (
                  <div key={cat}>
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {CATEGORY_LABELS[cat] ?? cat}
                    </div>
                    {strats.map((s) => (
                      <SelectItem key={s.id} value={s.id} className="text-xs">
                        {s.name}
                      </SelectItem>
                    ))}
                  </div>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {strategy.description}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Underlying Price</Label>
            <Input
              type="number"
              value={underlying}
              min={1}
              step={1}
              onChange={(e) => handleUnderlyingChange(Number(e.target.value))}
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs">Legs</Label>
            {strategy.legs.map((leg, i) => (
              <LegRow
                key={i}
                index={i}
                leg={leg}
                config={legConfigs[i] ?? { strike: underlying, premium: 2, quantity: 1 }}
                onChange={(c) => updateLeg(i, c)}
              />
            ))}
          </div>
        </aside>

        {/* Chart area */}
        <main className="flex min-w-0 flex-1 flex-col gap-4 p-6">
          {/* Stats row */}
          <div className="grid grid-cols-4 gap-3">
            <StatCard
              label="Max Profit"
              value={strategy.maxProfit === "unlimited" ? "Unlimited" : fmtDollar(stats.maxProfit ?? 0)}
              positive
            />
            <StatCard
              label="Max Loss"
              value={strategy.maxLoss === "unlimited" ? "Unlimited" : fmtDollar(stats.maxLoss ?? 0)}
              positive={false}
            />
            <StatCard
              label="Break-even"
              value={
                stats.breakEvens.length === 0
                  ? "—"
                  : stats.breakEvens.map((b) => `$${fmt(b)}`).join(" / ")
              }
            />
            <StatCard
              label={stats.netPremium >= 0 ? "Net Credit" : "Net Debit"}
              value={`$${fmt(Math.abs(stats.netPremium))}`}
              positive={stats.netPremium >= 0}
            />
          </div>

          {/* Net Greeks */}
          {netGreeks && (
            <div className="grid grid-cols-5 gap-3">
              {GREEK_FIELDS.map(({ key, label }) => (
                <Card key={key} className="px-4 py-3">
                  <div className="text-[11px] text-muted-foreground">{label}</div>
                  <div
                    className={cn(
                      "mt-0.5 text-sm font-semibold tabular-nums",
                      netGreeks[key] > 0
                        ? "text-emerald-500"
                        : netGreeks[key] < 0
                          ? "text-red-500"
                          : "text-foreground",
                    )}
                  >
                    {netGreeks[key] >= 0 ? "+" : ""}{netGreeks[key].toFixed(4)}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Chart */}
          <Card className="flex-1 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={curve}
                margin={{ top: 8, right: 16, bottom: 8, left: 16 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  className="text-border"
                  opacity={0.4}
                />
                <XAxis
                  dataKey="underlyingPrice"
                  tickFormatter={(v) => `$${Math.round(v)}`}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={40}
                />
                <YAxis
                  tickFormatter={(v) => `$${Math.round(v)}`}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip content={<PnlTooltip />} />

                {/* Profit fill (above zero) */}
                <Area
                  type="monotone"
                  dataKey="pnl"
                  stroke="none"
                  fill="#10b981"
                  fillOpacity={0.15}
                  activeDot={false}
                  // clip to positive
                  baseValue={0}
                />

                {/* Loss fill (below zero) */}
                <Area
                  type="monotone"
                  dataKey="pnl"
                  stroke="none"
                  fill="#ef4444"
                  fillOpacity={0.15}
                  activeDot={false}
                  baseValue={0}
                />

                {/* Zero baseline */}
                <ReferenceLine y={0} stroke="currentColor" className="text-border" strokeWidth={1.5} />

                {/* Current underlying price */}
                <ReferenceLine
                  x={underlying}
                  stroke="currentColor"
                  className="text-muted-foreground"
                  strokeDasharray="4 3"
                  strokeWidth={1.5}
                  label={{
                    value: "Spot",
                    position: "top",
                    fontSize: 10,
                    fill: "currentColor",
                  }}
                />

                {/* Break-even lines */}
                {stats.breakEvens.map((be, i) => (
                  <ReferenceLine
                    key={i}
                    x={be}
                    stroke="#f59e0b"
                    strokeDasharray="3 3"
                    strokeWidth={1}
                    label={{
                      value: `BE`,
                      position: "top",
                      fontSize: 10,
                      fill: "#f59e0b",
                    }}
                  />
                ))}

                {/* P&L line */}
                <Line
                  type="monotone"
                  dataKey="pnl"
                  dot={false}
                  activeDot={{ r: 3 }}
                  stroke="currentColor"
                  strokeWidth={2}
                  className="text-foreground"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </Card>
        </main>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  positive,
}: {
  label: string
  value: string
  positive?: boolean
}) {
  return (
    <Card className="px-4 py-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div
        className={cn(
          "mt-0.5 text-sm font-semibold tabular-nums",
          positive && "text-emerald-500",
          !positive && "text-red-500",
        )}
      >
        {value}
      </div>
    </Card>
  )
}
