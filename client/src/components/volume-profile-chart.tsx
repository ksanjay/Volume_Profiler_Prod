import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import type { VolumeProfileBin } from "@shared/schema";

interface VolumeProfileChartProps {
  bins: VolumeProfileBin[];
  poc: number;
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.[0]) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-card border border-border rounded-md p-3 text-xs space-y-1">
      <p className="font-bold tabular-nums">${d.priceLevel.toFixed(2)}</p>
      <div className="space-y-0.5">
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Volume</span>
          <span className="tabular-nums">{(d.volume / 1e6).toFixed(2)}M</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Share</span>
          <span className="tabular-nums">{d.percentage.toFixed(1)}%</span>
        </div>
        {d.isPOC && <p className="text-red-400 font-bold">Point of Control</p>}
        {d.isVAH && <p className="text-blue-400 font-bold">Value Area High</p>}
        {d.isVAL && <p className="text-blue-400 font-bold">Value Area Low</p>}
        {d.isLVN && <p className="text-amber-400 font-bold">Liquidity Gap</p>}
      </div>
    </div>
  );
}

export function VolumeProfileChart({ bins, poc }: VolumeProfileChartProps) {
  const sortedBins = useMemo(() => {
    return [...bins].sort((a, b) => a.priceLevel - b.priceLevel);
  }, [bins]);

  const getBarColor = (bin: VolumeProfileBin) => {
    if (bin.isPOC) return "#f87171";
    if (bin.isLVN) return "rgba(245, 158, 11, 0.3)";
    if (bin.isVAH || bin.isVAL) return "hsl(210, 60%, 50%)";
    const isInVA = !bin.isLVN && bin.percentage > 0;
    if (isInVA) return "hsl(210, 40%, 35%)";
    return "hsl(220, 10%, 20%)";
  };

  return (
    <div className="w-full h-[350px]" data-testid="chart-volume-profile">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={sortedBins}
          layout="vertical"
          margin={{ top: 10, right: 10, bottom: 0, left: 0 }}
        >
          <XAxis
            type="number"
            tick={{ fill: "hsl(220, 10%, 55%)", fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: "hsl(220, 15%, 18%)" }}
            tickFormatter={(v) => `${(v / 1e6).toFixed(0)}M`}
          />
          <YAxis
            type="category"
            dataKey="priceLevel"
            tick={{ fill: "hsl(220, 10%, 55%)", fontSize: 9 }}
            tickLine={false}
            axisLine={{ stroke: "hsl(220, 15%, 18%)" }}
            width={55}
            tickFormatter={(v) => `$${Number(v).toFixed(0)}`}
            interval={Math.floor(sortedBins.length / 8)}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
          <Bar dataKey="volume" radius={[0, 2, 2, 0]}>
            {sortedBins.map((bin, i) => (
              <Cell key={i} fill={getBarColor(bin)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
