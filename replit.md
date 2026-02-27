# Liquidity Protocol — Institutional Intent Analysis

## Overview
A web application for analyzing institutional liquidity distribution in stocks using Volume Profile Theory. Users input a stock ticker and receive analysis of Value Areas, Points of Control (POC), and Liquidity Gaps (LVN).

## Architecture
- **Frontend**: React + TypeScript + Tailwind CSS + Recharts
- **Backend**: Express.js API routes
- **No database** — this is a real-time analysis tool, no data persistence needed
- **Data sources**: Tiered API fallback (FMP → Finnhub → Alpha Vantage → MarketStack)

## Key Files
- `client/src/pages/dashboard.tsx` — Main dashboard with ticker search, metrics, charts, and narrative
- `client/src/components/candlestick-chart.tsx` — Custom SVG candlestick chart with POC/VA overlays
- `client/src/components/volume-profile-chart.tsx` — Horizontal volume profile using Recharts
- `server/routes.ts` — API routes with OHLCV fetching, volume profile computation, and narrative generation
- `shared/schema.ts` — Shared TypeScript types and Zod schemas

## Theme
- Dark mode terminal aesthetic with JetBrains Mono typography
- Color palette: Deep navy background, blue/grey value areas, neon red POC, emerald/red candles

## API Keys (Environment Variables)
- FMP_API_KEY
- FINNHUB_API_KEY
- ALPHAVANTAGE_API_KEY
- MARKETSTACK_API_KEY

## Core Logic
1. Volume Profile: Distributes bar volume across price bins based on price overlap
2. POC: Bin with highest volume
3. Value Area: 70% of total volume expanding from POC
4. LVN: Bins with < 30% of average volume
5. Narrative Engine: Generates plain-English analysis based on price position relative to POC/VA/LVN
