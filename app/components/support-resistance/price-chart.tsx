"use client";

import {
  AreaSeries,
  ColorType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";

import { CHART_RANGES } from "@/lib/stocks/chart-ranges";
import type { ChartRangeId, StockChartSeries } from "@/lib/stocks/types";

type PriceChartProps = {
  symbol: string;
  assetKind?: "stock" | "fund";
};

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? `คำขอล้มเหลว (${response.status})`);
  }
  return body;
}

function toSeriesData(points: StockChartSeries["points"]) {
  return points.map((p) => ({
    time: (typeof p.time === "number" ? p.time : p.time) as Time,
    value: p.value,
  }));
}

export function PriceChart({ symbol, assetKind = "stock" }: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Area"> | null>(null);

  const [range, setRange] = useState<ChartRangeId>(
    assetKind === "fund" ? "1M" : "1D",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoverPrice, setHoverPrice] = useState<number | null>(null);
  const [hoverTime, setHoverTime] = useState<string | null>(null);
  const [changeFromStart, setChangeFromStart] = useState<{
    amount: number;
    percent: number;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#a1a1aa",
        fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
        attributionLogo: false,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(63, 63, 70, 0.35)" },
      },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: { top: 0.12, bottom: 0.08 },
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        horzLine: { visible: false, labelVisible: false },
        vertLine: {
          color: "rgba(161, 161, 170, 0.45)",
          width: 1,
          style: 2,
          labelVisible: false,
        },
      },
      handleScroll: false,
      handleScale: false,
    });

    const series = chart.addSeries(AreaSeries, {
      lineColor: "#34d399",
      topColor: "rgba(52, 211, 153, 0.35)",
      bottomColor: "rgba(52, 211, 153, 0.02)",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerRadius: 4,
    });

    chartRef.current = chart;
    seriesRef.current = series;

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData.size) {
        setHoverPrice(null);
        setHoverTime(null);
        return;
      }
      const point = param.seriesData.get(series) as { value?: number } | undefined;
      if (point?.value == null) {
        setHoverPrice(null);
        setHoverTime(null);
        return;
      }
      setHoverPrice(point.value);

      if (typeof param.time === "string") {
        setHoverTime(param.time);
      } else if (typeof param.time === "number") {
        setHoverTime(
          new Intl.DateTimeFormat("th-TH", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(new Date(param.time * 1000)),
        );
      } else {
        setHoverTime(null);
      }
    });

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setHoverPrice(null);
      setHoverTime(null);
      try {
        const endpoint =
          assetKind === "fund" ? "/api/funds/chart" : "/api/stocks/chart";
        const data = await readJson<StockChartSeries>(
          await fetch(
            `${endpoint}?symbol=${encodeURIComponent(symbol)}&range=${range}`,
          ),
        );
        if (cancelled || !seriesRef.current || !chartRef.current) return;

        const seriesData = toSeriesData(data.points);
        const first = seriesData[0]?.value;
        const last = seriesData[seriesData.length - 1]?.value;
        const up = first != null && last != null ? last >= first : true;

        seriesRef.current.applyOptions({
          lineColor: up ? "#34d399" : "#fb7185",
          topColor: up ? "rgba(52, 211, 153, 0.35)" : "rgba(251, 113, 133, 0.35)",
          bottomColor: up ? "rgba(52, 211, 153, 0.02)" : "rgba(251, 113, 133, 0.02)",
        });
        seriesRef.current.setData(seriesData);
        chartRef.current.timeScale().fitContent();

        if (first != null && last != null && first !== 0) {
          setChangeFromStart({
            amount: last - first,
            percent: ((last - first) / first) * 100,
          });
        } else {
          setChangeFromStart(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "โหลดกราฟไม่สำเร็จ");
          setChangeFromStart(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [symbol, range, assetKind]);

  const displayPrice = hoverPrice;
  const up = (changeFromStart?.amount ?? 0) >= 0;

  return (
    <div className="rounded border border-zinc-800 bg-zinc-900/60">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-zinc-200">
            {assetKind === "fund" ? "กราฟ NAV" : "กราฟราคา"}
          </h2>
          <div className="mt-1 flex flex-wrap items-baseline gap-2">
            {displayPrice != null ? (
              <span className="font-mono text-lg text-zinc-50">
                {displayPrice.toFixed(2)}
              </span>
            ) : changeFromStart ? (
              <span className={`font-mono text-sm ${up ? "text-emerald-400" : "text-rose-400"}`}>
                {up ? "+" : ""}
                {changeFromStart.amount.toFixed(2)} ({up ? "+" : ""}
                {changeFromStart.percent.toFixed(2)}%) ในช่วงนี้
              </span>
            ) : (
              <span className="text-sm text-zinc-500">
                {loading ? "กำลังโหลด…" : "—"}
              </span>
            )}
            {hoverTime ? (
              <span className="text-xs text-zinc-500">{hoverTime}</span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {CHART_RANGES.map((item) => {
            const active = item.id === range;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`rounded px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? "bg-zinc-100 font-medium text-zinc-900"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative px-2 pb-2 pt-1">
        <div ref={containerRef} className="h-64 w-full sm:h-72" />
        {loading ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-zinc-950/40 text-sm text-zinc-400">
            กำลังโหลดกราฟ…
          </div>
        ) : null}
        {error ? (
          <div className="absolute inset-x-4 top-4 rounded border border-red-500/40 bg-red-950/80 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        ) : null}
      </div>
    </div>
  );
}
