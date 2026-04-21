// ─── Primitives ──────────────────────────────────────────────────────────────

export type OptionType = "call" | "put"
export type OptionSide = "long" | "short"
export type OptionStyle = "american" | "european"

// ─── Core option contract ────────────────────────────────────────────────────

export type OptionLeg = {
  type: OptionType
  side: OptionSide
  strike: number
  expiration: Date
  premium: number
  /** Number of contracts (positive integer) */
  quantity: number
  /** Underlying spot price at time of entry */
  underlyingPrice: number
  greeks?: Greeks
}

// ─── Greeks ──────────────────────────────────────────────────────────────────

export type Greeks = {
  delta: number
  gamma: number
  theta: number
  vega: number
  rho: number
}

// ─── P&L snapshot ────────────────────────────────────────────────────────────

export type PnLPoint = {
  /** Underlying price at expiration */
  underlyingPrice: number
  /** Net profit / loss in dollars */
  pnl: number
}

// ─── Strategy ────────────────────────────────────────────────────────────────

export type StrategyCategory =
  | "single-leg"
  | "vertical-spread"
  | "horizontal-spread"
  | "diagonal-spread"
  | "volatility"
  | "income"
  | "complex"

export type Strategy = {
  id: string
  name: string
  category: StrategyCategory
  description: string
  /** Ordered legs that define the strategy */
  legs: Omit<OptionLeg, "strike" | "expiration" | "premium" | "underlyingPrice" | "quantity">[]
  /** Market outlook tags */
  outlook: ("bullish" | "bearish" | "neutral" | "volatile" | "calm")[]
  maxProfit: "unlimited" | "limited"
  maxLoss: "unlimited" | "limited"
}

// ─── Strategy list ───────────────────────────────────────────────────────────

export const STRATEGIES: Strategy[] = [
  // Single-leg
  {
    id: "long-call",
    name: "Long Call",
    category: "single-leg",
    description: "Buy a call option. Profits when the underlying rises above the strike + premium paid.",
    legs: [{ type: "call", side: "long" }],
    outlook: ["bullish", "volatile"],
    maxProfit: "unlimited",
    maxLoss: "limited",
  },
  {
    id: "long-put",
    name: "Long Put",
    category: "single-leg",
    description: "Buy a put option. Profits when the underlying falls below the strike - premium paid.",
    legs: [{ type: "put", side: "long" }],
    outlook: ["bearish", "volatile"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "short-call",
    name: "Short Call (Naked)",
    category: "single-leg",
    description: "Sell a call without owning the underlying. Collects premium; loss is unlimited if price rises.",
    legs: [{ type: "call", side: "short" }],
    outlook: ["bearish", "neutral"],
    maxProfit: "limited",
    maxLoss: "unlimited",
  },
  {
    id: "short-put",
    name: "Short Put (Naked)",
    category: "single-leg",
    description: "Sell a put without a short position. Collects premium; obligated to buy at strike if assigned.",
    legs: [{ type: "put", side: "short" }],
    outlook: ["bullish", "neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "covered-call",
    name: "Covered Call",
    category: "income",
    description: "Own shares and sell a call against them. Generates income; caps upside above the strike.",
    legs: [{ type: "call", side: "short" }],
    outlook: ["neutral", "bullish"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "protective-put",
    name: "Protective Put",
    category: "single-leg",
    description: "Own shares and buy a put as downside insurance.",
    legs: [{ type: "put", side: "long" }],
    outlook: ["bullish"],
    maxProfit: "unlimited",
    maxLoss: "limited",
  },

  // Vertical spreads
  {
    id: "bull-call-spread",
    name: "Bull Call Spread",
    category: "vertical-spread",
    description: "Buy a lower-strike call and sell a higher-strike call. Limited risk/reward bullish play.",
    legs: [
      { type: "call", side: "long" },
      { type: "call", side: "short" },
    ],
    outlook: ["bullish"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "bear-put-spread",
    name: "Bear Put Spread",
    category: "vertical-spread",
    description: "Buy a higher-strike put and sell a lower-strike put. Limited risk/reward bearish play.",
    legs: [
      { type: "put", side: "long" },
      { type: "put", side: "short" },
    ],
    outlook: ["bearish"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "bull-put-spread",
    name: "Bull Put Spread",
    category: "vertical-spread",
    description: "Sell a higher-strike put and buy a lower-strike put. Credit spread; profits if price stays above short strike.",
    legs: [
      { type: "put", side: "short" },
      { type: "put", side: "long" },
    ],
    outlook: ["bullish", "neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "bear-call-spread",
    name: "Bear Call Spread",
    category: "vertical-spread",
    description: "Sell a lower-strike call and buy a higher-strike call. Credit spread; profits if price stays below short strike.",
    legs: [
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["bearish", "neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },

  // Volatility strategies
  {
    id: "long-straddle",
    name: "Long Straddle",
    category: "volatility",
    description: "Buy a call and put at the same strike and expiration. Profits from large moves in either direction.",
    legs: [
      { type: "call", side: "long" },
      { type: "put", side: "long" },
    ],
    outlook: ["volatile"],
    maxProfit: "unlimited",
    maxLoss: "limited",
  },
  {
    id: "short-straddle",
    name: "Short Straddle",
    category: "volatility",
    description: "Sell a call and put at the same strike and expiration. Profits if price stays near the strike.",
    legs: [
      { type: "call", side: "short" },
      { type: "put", side: "short" },
    ],
    outlook: ["neutral", "calm"],
    maxProfit: "limited",
    maxLoss: "unlimited",
  },
  {
    id: "long-strangle",
    name: "Long Strangle",
    category: "volatility",
    description: "Buy an OTM call and OTM put. Cheaper than a straddle; needs a larger move to profit.",
    legs: [
      { type: "call", side: "long" },
      { type: "put", side: "long" },
    ],
    outlook: ["volatile"],
    maxProfit: "unlimited",
    maxLoss: "limited",
  },
  {
    id: "short-strangle",
    name: "Short Strangle",
    category: "volatility",
    description: "Sell an OTM call and OTM put. Wider profit zone than a short straddle; still has unlimited risk.",
    legs: [
      { type: "call", side: "short" },
      { type: "put", side: "short" },
    ],
    outlook: ["neutral", "calm"],
    maxProfit: "limited",
    maxLoss: "unlimited",
  },

  // Complex / multi-leg
  {
    id: "iron-condor",
    name: "Iron Condor",
    category: "complex",
    description: "Combine a bull put spread and a bear call spread. Profits when price stays within a range.",
    legs: [
      { type: "put", side: "long" },
      { type: "put", side: "short" },
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["neutral", "calm"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "iron-butterfly",
    name: "Iron Butterfly",
    category: "complex",
    description: "Sell an ATM straddle and buy OTM wings. Higher credit than an iron condor with a narrower profit zone.",
    legs: [
      { type: "put", side: "long" },
      { type: "put", side: "short" },
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["neutral", "calm"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "long-butterfly",
    name: "Long Butterfly",
    category: "complex",
    description: "Buy one low-strike call, sell two ATM calls, buy one high-strike call. Profits from low volatility near the middle strike.",
    legs: [
      { type: "call", side: "long" },
      { type: "call", side: "short" },
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["neutral", "calm"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "calendar-spread",
    name: "Calendar Spread",
    category: "horizontal-spread",
    description: "Sell a near-term option and buy a longer-dated option at the same strike. Profits from time decay and stable price.",
    legs: [
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["neutral", "calm"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "diagonal-spread",
    name: "Diagonal Spread",
    category: "diagonal-spread",
    description: "Sell a near-term option and buy a longer-dated option at a different strike. Combines time decay and directional exposure.",
    legs: [
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["bullish", "neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "risk-reversal",
    name: "Risk Reversal",
    category: "single-leg",
    description: "Sell an OTM put and buy an OTM call (or vice versa). Simulates a leveraged directional position.",
    legs: [
      { type: "put", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["bullish"],
    maxProfit: "unlimited",
    maxLoss: "limited",
  },
  {
    id: "collar",
    name: "Collar",
    category: "income",
    description: "Own shares, buy a protective put, and sell a covered call. Caps both upside and downside.",
    legs: [
      { type: "put", side: "long" },
      { type: "call", side: "short" },
    ],
    outlook: ["neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "cash-secured-put",
    name: "Cash-Secured Put",
    category: "income",
    description: "Sell a put with enough cash reserved to buy the shares at the strike if assigned.",
    legs: [{ type: "put", side: "short" }],
    outlook: ["bullish", "neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "ratio-call-spread",
    name: "Ratio Call Spread",
    category: "complex",
    description: "Buy one call and sell two higher-strike calls. Benefits from modest upside; naked short above upper strike.",
    legs: [
      { type: "call", side: "long" },
      { type: "call", side: "short" },
      { type: "call", side: "short" },
    ],
    outlook: ["bullish"],
    maxProfit: "limited",
    maxLoss: "unlimited",
  },
  {
    id: "ratio-put-spread",
    name: "Ratio Put Spread",
    category: "complex",
    description: "Buy one put and sell two lower-strike puts. Benefits from modest downside; naked short below lower strike.",
    legs: [
      { type: "put", side: "long" },
      { type: "put", side: "short" },
      { type: "put", side: "short" },
    ],
    outlook: ["bearish"],
    maxProfit: "limited",
    maxLoss: "unlimited",
  },
  {
    id: "jade-lizard",
    name: "Jade Lizard",
    category: "complex",
    description: "Sell an OTM put and sell an OTM call spread. Constructed so the total credit exceeds the width of the call spread, eliminating upside risk.",
    legs: [
      { type: "put", side: "short" },
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["bullish", "neutral"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
  {
    id: "broken-wing-butterfly",
    name: "Broken Wing Butterfly",
    category: "complex",
    description: "A butterfly where the wings are unequal distances from the body. Can be structured for zero or negative cost, skewing risk to one side.",
    legs: [
      { type: "call", side: "long" },
      { type: "call", side: "short" },
      { type: "call", side: "short" },
      { type: "call", side: "long" },
    ],
    outlook: ["neutral", "bullish"],
    maxProfit: "limited",
    maxLoss: "limited",
  },
]
