"use client";

import { useEffect, useState } from "react";

import type { PortfolioPreviewItem } from "@/lib/stocks/types";
import { SEED_WATCHLIST } from "@/lib/stocks/watchlist";

import { StockLogo } from "./stock-logo";

const POLL_MS = 30_000;

type PortfolioPreviewProps = {
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
};

function formatPrice(price: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

export function PortfolioPreview({
  selectedSymbol,
  onSelectSymbol,
}: PortfolioPreviewProps) {
  const [items, setItems] = useState<PortfolioPreviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function load() {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      try {
        const response = await fetch("/api/stocks/portfolio-preview");
        const body = (await response.json()) as {
          items?: PortfolioPreviewItem[];
          error?: string;
        };
        if (!response.ok) {
          throw new Error(body.error ?? `คำขอล้มเหลว (${response.status})`);
        }
        if (!cancelled) {
          setItems(body.items ?? []);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "โหลดพอร์ตไม่สำเร็จ");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    function start() {
      void load();
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        void load();
      }, POLL_MS);
    }

    function onVisibility() {
      if (document.visibilityState === "visible") start();
      else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <section className="flex flex-col gap-2 ">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium text-zinc-200">พอร์ตตัวอย่าง</h2>
        <p className="text-xs text-zinc-500">
          {items.length > 0
            ? `${items.length} ตัว`
            : `${SEED_WATCHLIST.length} ตัว`}{" "}
          · คลิกเพื่อดูแนวรับแนวต้าน
        </p>
      </div>

      {error && items.length === 0 ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-950/30 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      ) : loading && items.length === 0 ? (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-[92px] w-[132px] shrink-0 animate-pulse rounded-2xl bg-zinc-800/80"
            />
          ))}
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto py-2 px-0.5">
          {items.map((item) => {
            const up = item.changePercent >= 0;
            const active = item.symbol === selectedSymbol;
            return (
              <button
                key={item.symbol}
                type="button"
                onClick={() => onSelectSymbol(item.symbol)}
                className={`flex min-w-[120px] shrink-0 flex-col gap-1.5 rounded-2xl px-4 py-3 text-left transition-colors ${
                  active
                    ? "bg-emerald-500/15 ring-1 ring-emerald-500/50"
                    : "bg-zinc-800/90 hover:bg-zinc-800"
                }`}
              >
                <span className="flex items-center gap-2">
                  <StockLogo symbol={item.symbol} size={20} />
                  <span className="font-mono text-sm font-semibold text-zinc-50">
                    {item.symbol}
                  </span>
                </span>
                <span
                  className={`flex items-center gap-1.5 text-base font-semibold ${
                    up ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  <span aria-hidden>{up ? "↗" : "↘"}</span>
                  <span>
                    {Math.abs(item.changePercent).toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                    %
                  </span>
                </span>
                <span className="text-sm text-zinc-300">
                  {formatPrice(item.price, item.currency)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
