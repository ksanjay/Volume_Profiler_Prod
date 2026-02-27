import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import type { VolumeProfileResult } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Search,
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  Shield,
  Target,
  Zap,
  BarChart3,
  ChevronRight,
} from "lucide-react";
import { VolumeProfileChart } from "@/components/volume-profile-chart";
import { CandlestickChart } from "@/components/candlestick-chart";

function PulseIndicator({ result }: { result: VolumeProfileResult }) {
  const diff = ((result.currentPrice - result.poc) / result.poc) * 100;
  const isPositive = diff >= 0;

  return (
    <div className="flex items-center gap-4 flex-wrap" data-testid="pulse-indicator">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground text-xs uppercase tracking-wider">Current</span>
        <span className="text-2xl font-bold tabular-nums" data-testid="text-current-price">
          ${result.currentPrice.toFixed(2)}
        </span>
      </div>
      <div className="flex items-center gap-1">
        {isPositive ? (
          <TrendingUp className="w-4 h-4 text-emerald-400" />
        ) : (
          <TrendingDown className="w-4 h-4 text-red-400" />
        )}
        <span
          className={`text-sm font-medium tabular-nums ${isPositive ? "text-emerald-400" : "text-red-400"}`}
          data-testid="text-price-diff"
        >
          {isPositive ? "+" : ""}{diff.toFixed(2)}% vs POC
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground text-xs uppercase tracking-wider">POC</span>
        <span className="text-lg font-semibold text-red-400 tabular-nums" data-testid="text-poc-value">
          ${result.poc.toFixed(2)}
        </span>
      </div>
    </div>
  );
}

function SignalBadge({ signal }: { signal: VolumeProfileResult["recommendation"]["signal"] }) {
  const config = {
    ACCUMULATE: { color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", icon: TrendingUp },
    DISTRIBUTE: { color: "bg-amber-500/20 text-amber-400 border-amber-500/30", icon: TrendingDown },
    HOLD: { color: "bg-blue-500/20 text-blue-400 border-blue-500/30", icon: Minus },
    CAUTION: { color: "bg-red-500/20 text-red-400 border-red-500/30", icon: AlertTriangle },
  };
  const c = config[signal];
  const Icon = c.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-widest border ${c.color}`}
      data-testid="badge-signal"
    >
      <Icon className="w-3 h-3" />
      {signal}
    </span>
  );
}

function MetricCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: any;
  accent?: string;
}) {
  return (
    <Card className="p-4 bg-card border-card-border">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
          <p className={`text-xl font-bold tabular-nums ${accent || ""}`}>{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
        <div className="p-2 rounded-md bg-muted/50">
          <Icon className="w-4 h-4 text-muted-foreground" />
        </div>
      </div>
    </Card>
  );
}

function NarrativePanel({ result }: { result: VolumeProfileResult }) {
  return (
    <Card className="p-6 bg-card border-card-border" data-testid="panel-narrative">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            <h3 className="text-sm font-bold uppercase tracking-widest">Institutional Narrative</h3>
          </div>
          <SignalBadge signal={result.recommendation.signal} />
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground" data-testid="text-narrative">
          {result.narrative}
        </p>

        <div className="space-y-4 pt-2 border-t border-border">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 p-1.5 rounded-md bg-emerald-500/10">
              <Target className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1">Entry Zone</p>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-entry">
                {result.recommendation.entry}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-0.5 p-1.5 rounded-md bg-red-500/10">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-red-400 mb-1">Risk Management</p>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-risk">
                {result.recommendation.risk}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-0.5 p-1.5 rounded-md bg-blue-500/10">
              <Zap className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-400 mb-1">Summary</p>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-summary">
                {result.recommendation.summary}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function ValueAreaBar({ result }: { result: VolumeProfileResult }) {
  const range = result.bars.length > 0
    ? Math.max(...result.bars.map(b => b.high)) - Math.min(...result.bars.map(b => b.low))
    : 1;
  const minPrice = result.bars.length > 0 ? Math.min(...result.bars.map(b => b.low)) : 0;

  const valPos = ((result.val - minPrice) / range) * 100;
  const vahPos = ((result.vah - minPrice) / range) * 100;
  const pocPos = ((result.poc - minPrice) / range) * 100;
  const currentPos = ((result.currentPrice - minPrice) / range) * 100;

  return (
    <Card className="p-4 bg-card border-card-border" data-testid="value-area-bar">
      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3">Value Area Map</p>
      <div className="relative h-8 rounded bg-muted/30 overflow-visible">
        <div
          className="absolute h-full rounded bg-blue-500/20 border border-blue-500/30"
          style={{ left: `${Math.max(0, valPos)}%`, width: `${Math.max(1, vahPos - valPos)}%` }}
        />
        <div
          className="absolute top-0 h-full w-0.5 bg-red-500"
          style={{ left: `${Math.min(100, Math.max(0, pocPos))}%` }}
          title={`POC: $${result.poc.toFixed(2)}`}
        />
        <div
          className="absolute top-0 h-full w-0.5 bg-emerald-400"
          style={{ left: `${Math.min(100, Math.max(0, currentPos))}%` }}
          title={`Current: $${result.currentPrice.toFixed(2)}`}
        />
      </div>
      <div className="flex justify-between mt-2 text-xs text-muted-foreground tabular-nums">
        <span>VAL ${result.val.toFixed(2)}</span>
        <span className="text-red-400">POC ${result.poc.toFixed(2)}</span>
        <span>VAH ${result.vah.toFixed(2)}</span>
      </div>
    </Card>
  );
}

function LVNList({ lvns }: { lvns: VolumeProfileResult["lvns"] }) {
  if (lvns.length === 0) return null;
  return (
    <Card className="p-4 bg-card border-card-border" data-testid="lvn-list">
      <div className="flex items-center gap-2 mb-3">
        <Zap className="w-4 h-4 text-amber-400" />
        <p className="text-xs font-bold uppercase tracking-wider">Liquidity Gaps (LVN)</p>
      </div>
      <div className="space-y-2">
        {lvns.map((lvn, i) => (
          <div
            key={i}
            className="flex items-center justify-between py-1.5 px-3 rounded bg-amber-500/5 border border-amber-500/10"
          >
            <span className="text-xs text-muted-foreground">Zone {i + 1}</span>
            <span className="text-xs tabular-nums text-amber-400">
              ${lvn.low.toFixed(2)} — ${lvn.high.toFixed(2)}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 p-6" data-testid="loading-skeleton">
      <div className="flex items-center gap-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-6 w-28" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-md" />
        ))}
      </div>
      <Skeleton className="h-[400px] rounded-md" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-48 rounded-md lg:col-span-2" />
        <Skeleton className="h-48 rounded-md" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [inputValue, setInputValue] = useState("");
  const [activeTicker, setActiveTicker] = useState<string | null>(null);

  const { data: result, isLoading, error, isFetching } = useQuery<VolumeProfileResult>({
    queryKey: ["/api/analyze", activeTicker],
    enabled: !!activeTicker,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const handleSearch = () => {
    const ticker = inputValue.trim().toUpperCase();
    if (ticker) {
      setActiveTicker(ticker);
      queryClient.invalidateQueries({ queryKey: ["/api/analyze", ticker] });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  const quickTickers = ["AAPL", "MSFT", "TSLA", "NVDA", "AMZN", "META"];

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full bg-muted/40 border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-1.5 text-center">
          <p className="text-xs text-muted-foreground tracking-wide" data-testid="text-tagline">
            Made with &lt;3 by Sanjay
          </p>
        </div>
      </div>
      <header className="border-b border-border sticky top-0 z-50 bg-background/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-md bg-primary/10">
                <BarChart3 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold uppercase tracking-widest">Liquidity Protocol</h1>
                <p className="text-xs text-muted-foreground">Institutional Intent Analysis</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Enter ticker..."
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value.toUpperCase())}
                  onKeyDown={handleKeyDown}
                  className="pl-9 w-48 bg-muted/50 border-border text-sm uppercase"
                  data-testid="input-ticker"
                />
              </div>
              <Button
                onClick={handleSearch}
                disabled={!inputValue.trim() || isFetching}
                data-testid="button-analyze"
              >
                {isFetching ? (
                  <Activity className="w-4 h-4 animate-pulse" />
                ) : (
                  <>
                    Analyze
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span className="text-xs text-muted-foreground mr-1">Quick:</span>
            {quickTickers.map((t) => (
              <button
                key={t}
                onClick={() => {
                  setInputValue(t);
                  setActiveTicker(t);
                  queryClient.invalidateQueries({ queryKey: ["/api/analyze", t] });
                }}
                className="text-xs px-2 py-1 rounded bg-muted/50 text-muted-foreground hover-elevate transition-colors"
                data-testid={`button-quick-${t}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {!activeTicker && !isLoading && (
          <div className="flex flex-col items-center justify-center py-32 text-center" data-testid="empty-state">
            <div className="p-4 rounded-full bg-muted/30 mb-6">
              <BarChart3 className="w-10 h-10 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-bold uppercase tracking-widest mb-2">
              Institutional Liquidity Scanner
            </h2>
            <p className="text-sm text-muted-foreground max-w-md leading-relaxed mb-6">
              Enter a stock ticker to reveal the hidden institutional landscape.
              Identify Value Areas, Points of Control, and Liquidity Gaps that
              drive price action.
            </p>
            <div className="flex items-center gap-3 flex-wrap justify-center">
              {quickTickers.slice(0, 3).map((t) => (
                <Button
                  key={t}
                  variant="secondary"
                  onClick={() => {
                    setInputValue(t);
                    setActiveTicker(t);
                  }}
                  data-testid={`button-start-${t}`}
                >
                  Analyze {t}
                </Button>
              ))}
            </div>
          </div>
        )}

        {isLoading && <LoadingSkeleton />}

        {error && (
          <Card className="p-6 bg-card border-red-500/20 mt-6" data-testid="error-card">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold text-red-400 mb-1">Analysis Failed</p>
                <p className="text-xs text-muted-foreground">
                  {(error as Error).message || "Unable to fetch data. Try a different ticker or try again later."}
                </p>
              </div>
            </div>
          </Card>
        )}

        {result && !isLoading && (
          <div className="space-y-6" data-testid="analysis-results">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold uppercase tracking-wider" data-testid="text-ticker">
                  {result.ticker}
                </h2>
                <Badge variant="secondary" className="text-xs">
                  {result.periodDays}D
                </Badge>
                <Badge variant="outline" className="text-xs text-muted-foreground">
                  {result.dataSource}
                </Badge>
              </div>
              <PulseIndicator result={result} />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <MetricCard
                label="Point of Control"
                value={`$${result.poc.toFixed(2)}`}
                sub="Magnetic Level"
                icon={Target}
                accent="text-red-400"
              />
              <MetricCard
                label="Value Area High"
                value={`$${result.vah.toFixed(2)}`}
                sub="Upper Fortress"
                icon={TrendingUp}
                accent="text-blue-400"
              />
              <MetricCard
                label="Value Area Low"
                value={`$${result.val.toFixed(2)}`}
                sub="Lower Fortress"
                icon={TrendingDown}
                accent="text-blue-400"
              />
              <MetricCard
                label="Liquidity Gaps"
                value={`${result.lvns.length}`}
                sub="Vacuum Zones"
                icon={Zap}
                accent="text-amber-400"
              />
            </div>

            <ValueAreaBar result={result} />

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <Card className="p-4 bg-card border-card-border">
                  <div className="flex items-center gap-2 mb-4">
                    <Activity className="w-4 h-4 text-primary" />
                    <h3 className="text-xs font-bold uppercase tracking-widest">Price Action</h3>
                  </div>
                  <CandlestickChart
                    bars={result.bars}
                    poc={result.poc}
                    vah={result.vah}
                    val={result.val}
                  />
                </Card>
              </div>
              <div className="lg:col-span-2">
                <Card className="p-4 bg-card border-card-border h-full">
                  <div className="flex items-center gap-2 mb-4">
                    <BarChart3 className="w-4 h-4 text-primary" />
                    <h3 className="text-xs font-bold uppercase tracking-widest">Volume Profile</h3>
                  </div>
                  <VolumeProfileChart bins={result.bins} poc={result.poc} />
                </Card>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <NarrativePanel result={result} />
              </div>
              <div className="space-y-4">
                <LVNList lvns={result.lvns} />
                <Card className="p-4 bg-card border-card-border" data-testid="panel-stats">
                  <p className="text-xs font-bold uppercase tracking-wider mb-3">Profile Statistics</p>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Total Volume</span>
                      <span className="tabular-nums">{(result.totalVolume / 1e6).toFixed(1)}M</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">VA Volume</span>
                      <span className="tabular-nums">{(result.valueAreaVolume / 1e6).toFixed(1)}M</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">VA Range</span>
                      <span className="tabular-nums">
                        ${(result.vah - result.val).toFixed(2)} ({((result.vah - result.val) / result.poc * 100).toFixed(1)}%)
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Position</span>
                      <span className={`tabular-nums ${
                        result.priceInValueArea ? "text-blue-400" : "text-amber-400"
                      }`}>
                        {result.priceInValueArea ? "In Value Area" : "Outside VA"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Price vs POC</span>
                      <span className="tabular-nums">{result.priceVsPoc}</span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
