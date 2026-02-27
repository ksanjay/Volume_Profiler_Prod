import { useMemo, useRef, useState } from "react";
import type { OHLCVBar } from "@shared/schema";

interface CandlestickChartProps {
  bars: OHLCVBar[];
  poc: number;
  vah: number;
  val: number;
}

export function CandlestickChart({ bars, poc, vah, val }: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    bar: OHLCVBar;
  } | null>(null);

  const width = 700;
  const height = 340;
  const padding = { top: 15, right: 10, bottom: 30, left: 60 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const { minPrice, maxPrice, candleWidth, priceToY, indexToX, yTicks } = useMemo(() => {
    const allPrices = bars.flatMap((b) => [b.high, b.low, poc, vah, val]);
    const min = Math.min(...allPrices);
    const max = Math.max(...allPrices);
    const range = max - min;
    const minP = min - range * 0.02;
    const maxP = max + range * 0.02;
    const priceRange = maxP - minP;

    const cw = Math.max(2, (chartW / bars.length) * 0.7);
    const gap = chartW / bars.length;

    const priceToY = (p: number) => padding.top + chartH - ((p - minP) / priceRange) * chartH;
    const indexToX = (i: number) => padding.left + gap * i + gap / 2;

    const tickCount = 6;
    const tickStep = priceRange / tickCount;
    const yTicks = Array.from({ length: tickCount + 1 }, (_, i) => minP + i * tickStep);

    return { minPrice: minP, maxPrice: maxP, candleWidth: cw, priceToY, indexToX, yTicks };
  }, [bars, poc, vah, val, chartW, chartH]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * width;
    const gap = chartW / bars.length;
    const idx = Math.floor((mx - padding.left) / gap);
    if (idx >= 0 && idx < bars.length) {
      setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, bar: bars[idx] });
    } else {
      setTooltip(null);
    }
  };

  const xLabelInterval = Math.max(1, Math.floor(bars.length / 8));

  return (
    <div className="relative w-full" ref={containerRef} data-testid="chart-candlestick">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTooltip(null)}
        style={{ maxHeight: "350px" }}
      >
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              y1={priceToY(tick)}
              x2={width - padding.right}
              y2={priceToY(tick)}
              stroke="hsl(220, 15%, 14%)"
              strokeWidth={0.5}
            />
            <text
              x={padding.left - 8}
              y={priceToY(tick) + 3}
              textAnchor="end"
              fill="hsl(220, 10%, 55%)"
              fontSize={9}
              fontFamily="var(--font-mono)"
            >
              ${tick.toFixed(0)}
            </text>
          </g>
        ))}

        <rect
          x={padding.left}
          y={priceToY(vah)}
          width={chartW}
          height={Math.abs(priceToY(val) - priceToY(vah))}
          fill="hsl(210, 50%, 40%)"
          opacity={0.08}
        />

        <line
          x1={padding.left}
          y1={priceToY(vah)}
          x2={width - padding.right}
          y2={priceToY(vah)}
          stroke="hsl(210, 60%, 50%)"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.6}
        />
        <text
          x={width - padding.right + 2}
          y={priceToY(vah) + 3}
          fill="hsl(210, 60%, 50%)"
          fontSize={8}
          fontFamily="var(--font-mono)"
        >
          VAH
        </text>

        <line
          x1={padding.left}
          y1={priceToY(val)}
          x2={width - padding.right}
          y2={priceToY(val)}
          stroke="hsl(210, 60%, 50%)"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.6}
        />
        <text
          x={width - padding.right + 2}
          y={priceToY(val) + 3}
          fill="hsl(210, 60%, 50%)"
          fontSize={8}
          fontFamily="var(--font-mono)"
        >
          VAL
        </text>

        <line
          x1={padding.left}
          y1={priceToY(poc)}
          x2={width - padding.right}
          y2={priceToY(poc)}
          stroke="#f87171"
          strokeWidth={2}
          strokeDasharray="8 4"
        />
        <text
          x={width - padding.right + 2}
          y={priceToY(poc) + 3}
          fill="#f87171"
          fontSize={9}
          fontWeight="bold"
          fontFamily="var(--font-mono)"
        >
          POC
        </text>

        {bars.map((bar, i) => {
          const x = indexToX(i);
          const isUp = bar.close >= bar.open;
          const bodyTop = priceToY(Math.max(bar.open, bar.close));
          const bodyBot = priceToY(Math.min(bar.open, bar.close));
          const wickTop = priceToY(bar.high);
          const wickBot = priceToY(bar.low);
          const bodyH = Math.max(1, bodyBot - bodyTop);

          return (
            <g key={i}>
              <line
                x1={x}
                y1={wickTop}
                x2={x}
                y2={wickBot}
                stroke={isUp ? "#34d399" : "#f87171"}
                strokeWidth={1}
              />
              <rect
                x={x - candleWidth / 2}
                y={bodyTop}
                width={candleWidth}
                height={bodyH}
                fill={isUp ? "transparent" : "#f87171"}
                stroke={isUp ? "#34d399" : "#f87171"}
                strokeWidth={1}
              />
            </g>
          );
        })}

        {bars.map((bar, i) => {
          if (i % xLabelInterval !== 0) return null;
          const x = indexToX(i);
          const label = new Date(bar.date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          });
          return (
            <text
              key={i}
              x={x}
              y={height - 8}
              textAnchor="middle"
              fill="hsl(220, 10%, 55%)"
              fontSize={9}
              fontFamily="var(--font-mono)"
            >
              {label}
            </text>
          );
        })}
      </svg>

      {tooltip && (
        <div
          className="absolute pointer-events-none bg-card border border-border rounded-md p-3 text-xs z-50"
          style={{
            left: Math.min(tooltip.x + 12, (containerRef.current?.offsetWidth || 500) - 180),
            top: tooltip.y - 10,
          }}
        >
          <p className="font-bold text-muted-foreground mb-1">
            {new Date(tooltip.bar.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
            <span className="text-muted-foreground">O</span>
            <span className="tabular-nums text-right">${tooltip.bar.open.toFixed(2)}</span>
            <span className="text-muted-foreground">H</span>
            <span className="tabular-nums text-right">${tooltip.bar.high.toFixed(2)}</span>
            <span className="text-muted-foreground">L</span>
            <span className="tabular-nums text-right">${tooltip.bar.low.toFixed(2)}</span>
            <span className="text-muted-foreground">C</span>
            <span
              className={`tabular-nums text-right ${tooltip.bar.close >= tooltip.bar.open ? "text-emerald-400" : "text-red-400"}`}
            >
              ${tooltip.bar.close.toFixed(2)}
            </span>
            <span className="text-muted-foreground">Vol</span>
            <span className="tabular-nums text-right">
              {(tooltip.bar.volume / 1e6).toFixed(1)}M
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
