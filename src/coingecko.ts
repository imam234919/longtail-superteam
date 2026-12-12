/**
 * CoinGecko API client (public endpoints, no key required; honors
 * COINGECKO_API_KEY / x-cg-demo-api-key when present for higher rate limits).
 */
const BASE = process.env.COINGECKO_BASE_URL ?? "https://api.coingecko.com/api/v3";

function headers(): Record<string, string> {
  const h: Record<string, string> = { Accept: "application/json" };
  const key = process.env.COINGECKO_API_KEY;
  if (key) h["x-cg-demo-api-key"] = key;
  return h;
}

async function get<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) {
    if (res.status === 429) throw new Error("CoinGecko rate limit hit (429) — retry with backoff");
    throw new Error(`CoinGecko ${path} failed: ${res.status} ${await res.text().then(t => t.slice(0, 200))}`);
  }
  return (await res.json()) as T;
}

export interface MarketCoin {
  id: string;
  symbol: string;
  name: string;
  current_price: number | null;
  market_cap: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
  circulating_supply: number | null;
  total_supply: number | null;
  atl: number | null;
  ath: number | null;
}

/** Long-tail discovery: Solana-ecosystem tokens ranked by market cap, paginated. */
export async function fetchSolanaLongTail(pages = 3, perPage = 250): Promise<MarketCoin[]> {
  const out: MarketCoin[] = [];
  for (let p = 1; p <= pages; p++) {
    const chunk = await get<MarketCoin[]>("/coins/markets", {
      vs_currency: "usd",
      category: "solana-ecosystem",
      order: "market_cap_asc", // long tail first: smallest caps up front
      per_page: perPage,
      page: p,
      price_change_percentage: "24h",
    });
    if (chunk.length === 0) break;
    out.push(...chunk);
    if (p < pages) await sleep(1200); // be polite to the free tier
  }
  return out;
}

export interface OHLCPoint { t: number; o: number; h: number; l: number; c: number }

/** 7-day OHLC for volatility / structure scoring. */
export async function fetchOHLC(coinId: string, days = 7): Promise<OHLCPoint[]> {
  const raw = await get<Array<[number, number, number, number, number]>>(
    `/coins/${encodeURIComponent(coinId)}/ohlc`,
    { vs_currency: "usd", days }
  );
  return raw.map(([t, o, h, l, c]) => ({ t, o, h, l, c }));
}

/** Trending coins — cross-check whether a long-tail token is gaining mindshare. */
export async function fetchTrending(): Promise<string[]> {
  const d = await get<{ coins: Array<{ item: { id: string } }> }>("/search/trending");
  return d.coins.map(c => c.item.id);
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }
