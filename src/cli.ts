#!/usr/bin/env node
/**
 * longtail CLI — Long Tail hackathon entry.
 * Discovers and scores long-tail Solana-ecosystem tokens using CoinGecko API.
 *
 * Commands:
 *   report [--pages N] [--top N]   Generate a markdown + JSON report in ./reports
 *   top   [--pages N] [--top N]    Print top tokens to stdout
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fetchSolanaLongTail, fetchTrending } from "./coingecko.js";
import { score, type ScoredToken } from "./score.js";

function arg(name: string, def: number): number {
  const i = process.argv.indexOf(name);
  return i > 0 ? Number(process.argv[i + 1]) || def : def;
}

async function run(): Promise<void> {
  const pages = arg("--pages", 3);
  const top = arg("--top", 15);
  const command = process.argv[2] ?? "report";

  console.error(`[longtail] fetching Solana-ecosystem long tail (${pages} pages)…`);
  const tokens = await fetchSolanaLongTail(pages);
  console.error(`[longtail] ${tokens.length} tokens fetched, scoring…`);
  const scored = score(tokens);

  let trending = new Set<string>();
  try {
    trending = new Set(await fetchTrending());
    console.error(`[longtail] ${trending.size} trending ids cross-checked`);
  } catch (e) {
    console.error("[longtail] trending fetch skipped:", (e as Error).message);
  }

  const topTokens = scored.filter(t => t.longTailScore > 0).slice(0, top);
  for (const t of topTokens) t.reasons.push(trending.has(t.id) ? "🔥 currently trending on CoinGecko" : "");

  if (command === "top") {
    for (const t of topTokens) {
      console.log(
        `${t.symbol.padEnd(8)} score=${String(t.longTailScore).padStart(5)}  mcap=$${fmt(t.marketCap)}  vol24h=$${fmt(t.volume24h)}  ${t.reasons.filter(Boolean).join("; ")}`
      );
    }
    return;
  }

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  mkdirSync("reports", { recursive: true });
  writeFileSync(`reports/longtail-${stamp}.json`, JSON.stringify({
    generatedAt: now.toISOString(),
    source: "CoinGecko public API (category: solana-ecosystem)",
    scanned: tokens.length,
    methodology: "score.ts — turnover anomaly (robust z via MAD), ATL recovery, ATH headroom, supply unlock, micro-cap bonus",
    top: topTokens,
  }, null, 2));

  const md = renderMarkdown(now, tokens.length, topTokens);
  writeFileSync(`reports/longtail-${stamp}.md`, md);
  writeFileSync("reports/latest.md", md);
  console.log(md);
}

function fmt(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toFixed(2);
}

function renderMarkdown(now: Date, scanned: number, top: ScoredToken[]): string {
  const lines = [
    `# Long Tail Report — Solana ecosystem (CoinGecko data)`,
    ``,
    `Generated: ${now.toISOString()} · Scanned: ${scanned} tokens`,
    ``,
    `| # | Token | Price | Mkt Cap | Vol 24h | Turnover | Score | Signals |`,
    `|---|-------|-------|---------|---------|----------|-------|---------|`,
  ];
  top.forEach((t, i) => {
    lines.push(
      `| ${i + 1} | **${t.name}** (${t.symbol.toUpperCase()}) | ${t.price ? "$" + t.price.toPrecision(6) : "—"} | $${fmt(t.marketCap)} | $${fmt(t.volume24h)} | ${t.turnoverRatio ? (t.turnoverRatio * 100).toFixed(1) + "%" : "—"} | ${t.longTailScore} | ${t.reasons.filter(Boolean).join("; ")} |`
    );
  });
  return lines.join("\n") + "\n";
}

run().catch(e => { console.error("[longtail] fatal:", e.message); process.exit(1); });
