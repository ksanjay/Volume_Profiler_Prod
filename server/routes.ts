import type { Express } from "express";
import { createServer, type Server } from "http";
import { tickerSchema, type OHLCVBar, type VolumeProfileBin, type VolumeProfileResult } from "@shared/schema";

async function fetchFMP(ticker: string): Promise<OHLCVBar[]> {
  const key = process.env.FMP_API_KEY;
  if (!key) throw new Error("FMP key not configured");
  const url = `https://financialmodelingprep.com/api/v3/historical-price-full/${ticker}?timeseries=90&apikey=${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`FMP error: ${res.status}`);
  const data = await res.json();
  if (!data.historical || !Array.isArray(data.historical) || data.historical.length === 0) {
    throw new Error("FMP returned no data");
  }
  return data.historical.map((d: any) => ({
    date: d.date,
    open: d.open,
    high: d.high,
    low: d.low,
    close: d.close,
    volume: d.volume,
  }));
}

async function fetchFinnhub(ticker: string): Promise<OHLCVBar[]> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) throw new Error("Finnhub key not configured");
  const to = Math.floor(Date.now() / 1000);
  const from = to - 90 * 24 * 60 * 60;
  const url = `https://finnhub.io/api/v1/stock/candle?symbol=${ticker}&resolution=D&from=${from}&to=${to}&token=${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Finnhub error: ${res.status}`);
  const data = await res.json();
  if (data.s !== "ok" || !data.c) throw new Error("Finnhub returned no data");
  const bars: OHLCVBar[] = [];
  for (let i = 0; i < data.c.length; i++) {
    const d = new Date(data.t[i] * 1000);
    bars.push({
      date: d.toISOString().split("T")[0],
      open: data.o[i],
      high: data.h[i],
      low: data.l[i],
      close: data.c[i],
      volume: data.v[i],
    });
  }
  return bars;
}

async function fetchAlphaVantage(ticker: string): Promise<OHLCVBar[]> {
  const key = process.env.ALPHAVANTAGE_API_KEY;
  if (!key) throw new Error("AlphaVantage key not configured");
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${ticker}&outputsize=compact&apikey=${key}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`AlphaVantage error: ${res.status}`);
  const data = await res.json();
  const ts = data["Time Series (Daily)"];
  if (!ts) throw new Error("AlphaVantage returned no data");
  const entries = Object.entries(ts).slice(0, 90);
  return entries.map(([date, d]: [string, any]) => ({
    date,
    open: parseFloat(d["1. open"]),
    high: parseFloat(d["2. high"]),
    low: parseFloat(d["3. low"]),
    close: parseFloat(d["4. close"]),
    volume: parseInt(d["5. volume"]),
  }));
}

async function fetchMarketStack(ticker: string): Promise<OHLCVBar[]> {
  const key = process.env.MARKETSTACK_API_KEY;
  if (!key) throw new Error("MarketStack key not configured");
  const url = `https://api.marketstack.com/v1/eod?access_key=${key}&symbols=${ticker}&limit=90`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MarketStack error: ${res.status}`);
  const data = await res.json();
  if (!data.data || data.data.length === 0) throw new Error("MarketStack returned no data");
  return data.data.map((d: any) => ({
    date: d.date.split("T")[0],
    open: d.open,
    high: d.high,
    low: d.low,
    close: d.close,
    volume: d.volume,
  }));
}

async function fetchOHLCV(ticker: string): Promise<{ bars: OHLCVBar[]; source: string }> {
  const providers: { name: string; fn: (t: string) => Promise<OHLCVBar[]> }[] = [
    { name: "Financial Modeling Prep", fn: fetchFMP },
    { name: "Finnhub", fn: fetchFinnhub },
    { name: "Alpha Vantage", fn: fetchAlphaVantage },
    { name: "MarketStack", fn: fetchMarketStack },
  ];

  const errors: string[] = [];
  for (const provider of providers) {
    try {
      const bars = await provider.fn(ticker);
      if (bars.length > 0) {
        return { bars, source: provider.name };
      }
    } catch (err: any) {
      errors.push(`${provider.name}: ${err.message}`);
    }
  }
  throw new Error(`All data providers failed:\n${errors.join("\n")}`);
}

function computeVolumeProfile(bars: OHLCVBar[], numBins: number = 50): {
  bins: VolumeProfileBin[];
  poc: number;
  vah: number;
  val: number;
  totalVolume: number;
  valueAreaVolume: number;
  lvns: { low: number; high: number }[];
} {
  const allHighs = bars.map(b => b.high);
  const allLows = bars.map(b => b.low);
  let priceHigh = Math.max(...allHighs);
  let priceLow = Math.min(...allLows);
  if (priceHigh - priceLow < 0.01) {
    const mid = (priceHigh + priceLow) / 2;
    priceHigh = mid + 0.5;
    priceLow = mid - 0.5;
  }
  const binSize = (priceHigh - priceLow) / numBins;

  const volumeAtPrice: number[] = new Array(numBins).fill(0);

  for (const bar of bars) {
    const barHigh = bar.high;
    const barLow = bar.low;
    const barRange = barHigh - barLow || 0.01;
    const startBin = Math.max(0, Math.floor((barLow - priceLow) / binSize));
    const endBin = Math.min(numBins - 1, Math.floor((barHigh - priceLow) / binSize));

    for (let i = startBin; i <= endBin; i++) {
      const binLow = priceLow + i * binSize;
      const binHigh = binLow + binSize;
      const overlap = Math.min(barHigh, binHigh) - Math.max(barLow, binLow);
      const fraction = Math.max(0, overlap / barRange);
      volumeAtPrice[i] += bar.volume * fraction;
    }
  }

  const totalVolume = volumeAtPrice.reduce((a, b) => a + b, 0);
  const pocIndex = volumeAtPrice.indexOf(Math.max(...volumeAtPrice));
  const poc = priceLow + (pocIndex + 0.5) * binSize;

  const targetVolume = totalVolume * 0.7;
  let vaVolume = volumeAtPrice[pocIndex];
  let vaLowIndex = pocIndex;
  let vaHighIndex = pocIndex;

  while (vaVolume < targetVolume && (vaLowIndex > 0 || vaHighIndex < numBins - 1)) {
    const expandUp = vaHighIndex < numBins - 1 ? volumeAtPrice[vaHighIndex + 1] : 0;
    const expandDown = vaLowIndex > 0 ? volumeAtPrice[vaLowIndex - 1] : 0;

    if (expandUp >= expandDown && vaHighIndex < numBins - 1) {
      vaHighIndex++;
      vaVolume += volumeAtPrice[vaHighIndex];
    } else if (vaLowIndex > 0) {
      vaLowIndex--;
      vaVolume += volumeAtPrice[vaLowIndex];
    } else {
      vaHighIndex++;
      vaVolume += volumeAtPrice[vaHighIndex];
    }
  }

  const vah = priceLow + (vaHighIndex + 1) * binSize;
  const val = priceLow + vaLowIndex * binSize;

  const avgVolume = totalVolume / numBins;
  const lvnThreshold = avgVolume * 0.3;
  const lvns: { low: number; high: number }[] = [];
  let inLVN = false;
  let lvnStart = 0;

  for (let i = 0; i < numBins; i++) {
    if (volumeAtPrice[i] < lvnThreshold) {
      if (!inLVN) {
        inLVN = true;
        lvnStart = priceLow + i * binSize;
      }
    } else {
      if (inLVN) {
        lvns.push({ low: lvnStart, high: priceLow + i * binSize });
        inLVN = false;
      }
    }
  }
  if (inLVN) {
    lvns.push({ low: lvnStart, high: priceHigh });
  }

  const bins: VolumeProfileBin[] = volumeAtPrice.map((vol, i) => {
    const level = priceLow + (i + 0.5) * binSize;
    return {
      priceLevel: Math.round(level * 100) / 100,
      volume: Math.round(vol),
      percentage: totalVolume > 0 ? (vol / totalVolume) * 100 : 0,
      isVAH: i === vaHighIndex,
      isVAL: i === vaLowIndex,
      isPOC: i === pocIndex,
      isLVN: vol < lvnThreshold,
    };
  });

  return {
    bins,
    poc: Math.round(poc * 100) / 100,
    vah: Math.round(vah * 100) / 100,
    val: Math.round(val * 100) / 100,
    totalVolume: Math.round(totalVolume),
    valueAreaVolume: Math.round(vaVolume),
    lvns: lvns.map(l => ({
      low: Math.round(l.low * 100) / 100,
      high: Math.round(l.high * 100) / 100,
    })),
  };
}

function generateNarrative(
  ticker: string,
  currentPrice: number,
  poc: number,
  vah: number,
  val: number,
  lvns: { low: number; high: number }[],
  priceInValueArea: boolean,
  priceVsPoc: "ABOVE" | "BELOW" | "AT"
): { narrative: string; recommendation: VolumeProfileResult["recommendation"] } {
  const pocDist = ((currentPrice - poc) / poc * 100).toFixed(1);
  const inLVN = lvns.some(l => currentPrice >= l.low && currentPrice <= l.high);

  let narrative = "";
  let signal: VolumeProfileResult["recommendation"]["signal"] = "HOLD";
  let entry = "";
  let risk = "";
  let summary = "";

  if (priceInValueArea) {
    if (priceVsPoc === "AT") {
      narrative = `${ticker} is trading at the Point of Control ($${poc.toFixed(2)}), the most heavily traded price level. This is the magnetic center — the institutional "comfort zone" where the highest volume of transactions occurred. Price at this level signals equilibrium between buyers and sellers. Expect price to oscillate around this level unless a catalyst breaks it out.`;
      signal = "HOLD";
      entry = `Current price is at the institutional fortress ($${poc.toFixed(2)}). Wait for a breakout above VAH ($${vah.toFixed(2)}) or breakdown below VAL ($${val.toFixed(2)}) for directional entries.`;
      risk = `Place stops outside the Value Area boundaries. Above VAH ($${vah.toFixed(2)}) for shorts, below VAL ($${val.toFixed(2)}) for longs.`;
      summary = "Price is at equilibrium. This is a waiting game — let institutions show their hand.";
    } else if (priceVsPoc === "ABOVE") {
      narrative = `${ticker} is trading above the Point of Control ($${poc.toFixed(2)}) but within the Value Area. Price is ${pocDist}% above the institutional magnetic level. Buyers are showing strength, pushing price toward the upper boundary (VAH: $${vah.toFixed(2)}). The POC below acts as a gravitational floor — if momentum stalls, expect a reversion toward $${poc.toFixed(2)}.`;
      signal = "ACCUMULATE";
      entry = `Zone-based entry at the Fortress Edge: accumulate near VAH ($${vah.toFixed(2)}) breakout confirmation, or on pullbacks to POC ($${poc.toFixed(2)}).`;
      risk = `Stop-loss below VAL ($${val.toFixed(2)}) — this is where institutional defense disappears. A break below signals distribution.`;
      summary = "Bullish positioning within the value area. Institutions are accumulating above the POC.";
    } else {
      narrative = `${ticker} is trading below the Point of Control ($${poc.toFixed(2)}) but still within the Value Area. Price is ${Math.abs(parseFloat(pocDist))}% below the institutional magnetic level. Sellers have temporary control, pushing price toward VAL ($${val.toFixed(2)}). However, the POC above at $${poc.toFixed(2)} acts as a magnet — expect price to be pulled back up unless heavy selling volume overwhelms buyers.`;
      signal = "ACCUMULATE";
      entry = `Zone-based entry at the Fortress Edge: accumulate near VAL ($${val.toFixed(2)}) if support holds, targeting a reversion to POC ($${poc.toFixed(2)}).`;
      risk = `Stop-loss below VAL ($${val.toFixed(2)}) — in the Liquidity Vacuum below, institutional defense is absent. Use tight stops.`;
      summary = "Potential accumulation zone. Price is discounted within the value area.";
    }
  } else if (inLVN) {
    narrative = `ALERT: ${ticker} is currently in a Liquidity Gap — a price zone with significantly lower-than-average volume. This is a "vacuum" where price tends to teleport rapidly. ${priceVsPoc === "ABOVE" ? `Price is above the Value Area. The nearest fortress is the POC at $${poc.toFixed(2)}. Expect rapid movement either back toward VAH ($${vah.toFixed(2)}) or continuation higher if momentum sustains.` : `Price is below the Value Area. The nearest fortress is the POC at $${poc.toFixed(2)}. Expect rapid movement either back toward VAL ($${val.toFixed(2)}) or continuation lower into deeper liquidity gaps.`}`;
    signal = "CAUTION";
    entry = `Avoid new entries in liquidity gaps. Wait for price to return to the Value Area ($${val.toFixed(2)} - $${vah.toFixed(2)}) or establish new volume at current levels.`;
    risk = `Liquidity Vacuums are high-risk zones where stops can be easily triggered. Widen stops significantly or reduce position size.`;
    summary = "Price is in a no-man's land. Institutional presence is minimal — expect volatile, unpredictable moves.";
  } else {
    if (priceVsPoc === "ABOVE") {
      narrative = `${ticker} is trading above the Value Area High ($${vah.toFixed(2)}), ${pocDist}% above the POC ($${poc.toFixed(2)}). Price has broken out of the institutional comfort zone. This signals either a momentum breakout driven by new institutional interest, or an overextension that will snap back to the Value Area. Volume confirmation is key — if volume is expanding, the breakout is legitimate.`;
      signal = "DISTRIBUTE";
      entry = `If holding longs, consider scaling out at current levels. For new entries, wait for a retest of VAH ($${vah.toFixed(2)}) as support.`;
      risk = `Stop-loss at POC ($${poc.toFixed(2)}) for swing positions. A retracement below VAH signals a failed breakout.`;
      summary = "Price is extended above the value area. Proceed with caution — either a breakout or a trap.";
    } else {
      narrative = `${ticker} is trading below the Value Area Low ($${val.toFixed(2)}), ${Math.abs(parseFloat(pocDist))}% below the POC ($${poc.toFixed(2)}). Price has broken down from the institutional comfort zone. This signals distribution — institutions may be exiting positions. Watch for capitulation volume or a reversal back into the Value Area for a potential bottom.`;
      signal = "CAUTION";
      entry = `Wait for price to reclaim VAL ($${val.toFixed(2)}) before considering long entries. A failed breakdown back into the value area is a strong buy signal.`;
      risk = `Stop-loss below the nearest LVN zone. In breakdown territory, use wider stops as volatility expands.`;
      summary = "Distribution phase. Price is below institutional support — wait for stabilization.";
    }
  }

  return { narrative, recommendation: { signal, entry, risk, summary } };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/analyze/:ticker", async (req, res) => {
    try {
      const parsed = tickerSchema.safeParse({ ticker: req.params.ticker });
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid ticker symbol" });
      }

      const { ticker } = parsed.data;
      const { bars, source } = await fetchOHLCV(ticker);

      if (bars.length < 5) {
        return res.status(404).json({ error: "Insufficient data for analysis" });
      }

      const sortedBars = [...bars].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      const currentPrice = sortedBars[sortedBars.length - 1].close;

      const { bins, poc, vah, val, totalVolume, valueAreaVolume, lvns } = computeVolumeProfile(sortedBars);

      const pocThreshold = (vah - val) * 0.02;
      const priceVsPoc: "ABOVE" | "BELOW" | "AT" =
        Math.abs(currentPrice - poc) < pocThreshold ? "AT" :
        currentPrice > poc ? "ABOVE" : "BELOW";

      const priceInValueArea = currentPrice >= val && currentPrice <= vah;

      const { narrative, recommendation } = generateNarrative(
        ticker, currentPrice, poc, vah, val, lvns, priceInValueArea, priceVsPoc
      );

      const result: VolumeProfileResult = {
        ticker,
        currentPrice: Math.round(currentPrice * 100) / 100,
        poc,
        vah,
        val,
        valueAreaVolume,
        totalVolume,
        bins,
        lvns,
        bars: sortedBars,
        narrative,
        recommendation,
        priceVsPoc,
        priceInValueArea,
        dataSource: source,
        periodDays: sortedBars.length,
      };

      res.json(result);
    } catch (err: any) {
      console.error("Analysis error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return httpServer;
}
