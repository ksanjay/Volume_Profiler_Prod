import { z } from "zod";

export const tickerSchema = z.object({
  ticker: z.string().min(1).max(10).transform(v => v.toUpperCase()),
});

export type TickerInput = z.infer<typeof tickerSchema>;

export interface OHLCVBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface VolumeProfileBin {
  priceLevel: number;
  volume: number;
  percentage: number;
  isVAH: boolean;
  isVAL: boolean;
  isPOC: boolean;
  isLVN: boolean;
}

export interface VolumeProfileResult {
  ticker: string;
  currentPrice: number;
  poc: number;
  vah: number;
  val: number;
  valueAreaVolume: number;
  totalVolume: number;
  bins: VolumeProfileBin[];
  lvns: { low: number; high: number }[];
  bars: OHLCVBar[];
  narrative: string;
  recommendation: {
    signal: "ACCUMULATE" | "DISTRIBUTE" | "HOLD" | "CAUTION";
    entry: string;
    risk: string;
    summary: string;
  };
  priceVsPoc: "ABOVE" | "BELOW" | "AT";
  priceInValueArea: boolean;
  dataSource: string;
  periodDays: number;
}

export const users = {
  $inferSelect: {} as { id: string; username: string; password: string },
};

export type InsertUser = { username: string; password: string };
export type User = typeof users.$inferSelect;
