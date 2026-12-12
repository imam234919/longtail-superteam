import { test } from "node:test";
import assert from "node:assert/strict";
import { score } from "../src/score.js";
import type { MarketCoin } from "../src/coingecko.js";

function coin(over: Partial<MarketCoin>): MarketCoin {
  return {
    id: "t", symbol: "t", name: "T", current_price: 1, market_cap: 1_000_000,
    total_volume: 100_000, price_change_percentage_24h: 0,
    circulating_supply: 1_000_000, total_supply: 1_000_000, atl: 0.5, ath: 10,
    ...over,
  };
}

test("high-turnover micro-cap ranks first", () => {
  const baselines = [2, 3, 4, 5, 6, 7].map(i =>
    coin({ id: `base${i}`, symbol: `b${i}`, name: `B${i}`, market_cap: i * 1_000_000, total_volume: 20_000 })
  );
  const hot = coin({ id: "hot", symbol: "hot", name: "Hot", market_cap: 900_000, total_volume: 900_000, total_supply: 1_000_000 });
  const sleepy = coin({ id: "sleep", symbol: "sleep", name: "Sleep", market_cap: 1_000_000, total_volume: 1_000 });
  const dead = coin({ id: "dead", symbol: "dead", name: "Dead", market_cap: 0, total_volume: 0 });
  const out = score([...baselines, sleepy, hot, dead]);
  assert.equal(out[0].id, "hot");
  assert.ok(out[0].longTailScore > out[1].longTailScore);
  assert.ok(out.every(t => t.id !== "dead"), "zero-cap tokens are excluded");
});

test("score includes reasons and is sorted desc", () => {
  const out = score([
    coin({ id: "a", market_cap: 100_000, total_volume: 500_000 }),
    coin({ id: "b" }),
    coin({ id: "c", market_cap: 2_000_000, total_volume: 3_000_000, total_supply: 4_000_000 }),
  ]);
  assert.ok(out.length === 3);
  for (let i = 1; i < out.length; i++) assert.ok(out[i - 1].longTailScore >= out[i].longTailScore);
  assert.ok(out[0].reasons.length > 0);
});
