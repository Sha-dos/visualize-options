import type { OptionLeg, PnLPoint } from "./types"

/** P&L of a single leg at expiration for a given underlying price. */
function legPnlAtExpiry(leg: OptionLeg, underlyingAtExpiry: number): number {
  const { type, side, strike, premium, quantity } = leg
  const multiplier = 100 * quantity
  let intrinsic = 0

  if (type === "call") {
    intrinsic = Math.max(underlyingAtExpiry - strike, 0)
  } else {
    intrinsic = Math.max(strike - underlyingAtExpiry, 0)
  }

  const perSharePnl =
    side === "long" ? intrinsic - premium : premium - intrinsic
  return perSharePnl * multiplier
}

/** Compute P&L curve across a price range centered on the underlying. */
export function computePnlCurve(
  legs: OptionLeg[],
  underlyingPrice: number,
  points = 200,
  rangePercent = 0.4,
): PnLPoint[] {
  const lo = underlyingPrice * (1 - rangePercent)
  const hi = underlyingPrice * (1 + rangePercent)
  const step = (hi - lo) / (points - 1)

  return Array.from({ length: points }, (_, i) => {
    const price = lo + i * step
    const pnl = legs.reduce((sum, leg) => sum + legPnlAtExpiry(leg, price), 0)
    return { underlyingPrice: price, pnl }
  })
}

export type PnlStats = {
  maxProfit: number | null // null = unlimited
  maxLoss: number | null   // null = unlimited
  breakEvens: number[]
  netPremium: number       // positive = credit, negative = debit
}

function evalPnl(legs: OptionLeg[], price: number): number {
  return legs.reduce((sum, leg) => sum + legPnlAtExpiry(leg, price), 0)
}

/** Derive key stats from a computed P&L curve. */
export function computePnlStats(curve: PnLPoint[], legs: OptionLeg[]): PnlStats {
  const maxStrike = Math.max(...legs.map((l) => l.strike))

  // Include theoretical extremes: price→0 (put max loss) and price far above strikes (call max profit).
  // This gives the true limited max values, not the chart-edge approximation.
  const extremePnls = [evalPnl(legs, 0), evalPnl(legs, maxStrike * 4)]
  const pnls = [...curve.map((p) => p.pnl), ...extremePnls]
  const maxProfit = Math.max(...pnls)
  const maxLoss = Math.min(...pnls)

  // Break-evens: sign changes between consecutive points
  const breakEvens: number[] = []
  for (let i = 1; i < curve.length; i++) {
    const prev = curve[i - 1]
    const curr = curve[i]
    if ((prev.pnl < 0 && curr.pnl >= 0) || (prev.pnl >= 0 && curr.pnl < 0)) {
      // Linear interpolation
      const t = Math.abs(prev.pnl) / (Math.abs(prev.pnl) + Math.abs(curr.pnl))
      breakEvens.push(prev.underlyingPrice + t * (curr.underlyingPrice - prev.underlyingPrice))
    }
  }

  const netPremium = legs.reduce((sum, leg) => {
    const credit = leg.side === "short" ? leg.premium : -leg.premium
    return sum + credit * 100 * leg.quantity
  }, 0)

  return { maxProfit, maxLoss, breakEvens, netPremium }
}
