/**
 * Long-tail scoring engine.
 * Finds Solana-ecosystem tokens that are small-cap but show disproportionate
 * activity — the classic "long tail" signals:
 *   - volume/market-cap ratio far above the category median (turnover anomaly)
 *   - price far above ATL while still far below ATH (recovery + headroom)
 *   - circulating supply mostly unlocked (low dilution risk)
 */
import type { MarketCoin } from "./coingecko.js";

export interface ScoredToken {
  id: string;
  symbol: string;
  name: string;
  price: number | null;
  marketCap: number | null;
  volume24h: number | null;
  turnoverRatio: number | null;   // volume / market cap
  turnoverZ: number;              // vs category median (robust z, in MADs)
  atlRecovery: number | null;     // price / ATL
  athHeadroom: number | null;     // (ATH - price) / ATH
  supplyUnlocked: number | null;  // circulating / total
  longTailScore: number;
  reasons: string[];
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function score(tokens: MarketCoin[]): ScoredToken[] {
  const ratios = tokens
    .map(t => (t.market_cap && t.total_volume && t.market_cap > 0 ? t.total_volume / t.market_cap : null))
    .filter((x): x is number => x !== null && Number.isFinite(x));
  const med = median(ratios);
  const devs = ratios.map(r => Math.abs(r - med));
  const mad = median(devs) || 1e-9;

  return tokens
    .filter(t => t.market_cap && t.market_cap > 0)
    .map(t => {
      const reasons: string[] = [];
      const turnover = t.market_cap && t.total_volume ? t.total_volume / t.market_cap : null;
      const turnoverZ = turnover ? (turnover - med) / (1.4826 * mad) : 0;
      const atlRecovery = t.current_price && t.atl ? t.current_price / t.atl : null;
      const athHeadroom =
        t.ath && t.current_price && t.ath > 0 ? (t.ath - t.current_price) / t.ath : null;
      const supplyUnlocked =
        t.total_supply && t.circulating_supply
          ? Math.min(t.circulating_supply / t.total_supply, 1)
          : null;

      let score = 0;
      if (turnoverZ > 2) { score += Math.min(turnoverZ, 6); reasons.push(`turnover ${turnoverZ.toFixed(1)} MADs above category median`); }
      if (atlRecovery && atlRecovery > 1.5) { score += Math.min(Math.log10(atlRecovery) * 2, 3); reasons.push(`recovered ${(atlRecovery).toFixed(1)}x off ATL`); }
      if (athHeadroom !== null && athHeadroom > 0.7) { score += 1.5; reasons.push(`${(athHeadroom * 100).toFixed(0)}% below ATH (headroom)`); }
      if (supplyUnlocked !== null && supplyUnlocked > 0.8) { score += 1; reasons.push(`${(supplyUnlocked * 100).toFixed(0)}% supply unlocked`); }
      if ((t.market_cap ?? Infinity) < 5_000_000) { score += 1; reasons.push("micro-cap (<$5M)"); }

      return {
        id: t.id, symbol: t.symbol, name: t.name,
        price: t.current_price, marketCap: t.market_cap, volume24h: t.total_volume,
        turnoverRatio: turnover, turnoverZ, atlRecovery, athHeadroom, supplyUnlocked,
        longTailScore: Number(score.toFixed(2)),
        reasons,
      };
    })
    .sort((a, b) => b.longTailScore - a.longTailScore || b.turnoverZ - a.turnoverZ);
}
