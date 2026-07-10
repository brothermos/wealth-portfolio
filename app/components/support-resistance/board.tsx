"use client";

import { useEffect, useState } from "react";

import type { StockQuote, SupportResistanceLevels } from "@/lib/stocks/types";
import { SEED_WATCHLIST } from "@/lib/stocks/watchlist";

import { FundPreview } from "./fund-preview";
import { LevelsPanel } from "./levels-panel";
import { MarketPreview } from "./market-preview";
import { PortfolioPreview } from "./portfolio-preview";
import { PriceChart } from "./price-chart";
import { PriceContext } from "./price-context";
import { QuoteStrip } from "./quote-strip";
import { SymbolPicker } from "./symbol-picker";

const POLL_MS = 15_000;

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? `คำขอล้มเหลว (${response.status})`);
  }
  return body;
}

export function SupportResistanceBoard() {
  const [symbol, setSymbol] = useState<string>(SEED_WATCHLIST[0]);
  const [quote, setQuote] = useState<StockQuote | null>(null);
  const [levels, setLevels] = useState<SupportResistanceLevels | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [levelsLoading, setLevelsLoading] = useState(true);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [polling, setPolling] = useState(true);

  function handleSymbolChange(next: string) {
    if (next === symbol) return;
    setSymbol(next);
    setQuote(null);
    setLevels(null);
    setQuoteLoading(true);
    setLevelsLoading(true);
    setQuoteError(null);
    setLevelsError(null);
  }

  useEffect(() => {
    let cancelled = false;

    async function loadLevels() {
      try {
        const data = await readJson<SupportResistanceLevels>(
          await fetch(
            `/api/stocks/levels?symbol=${encodeURIComponent(symbol)}`,
          ),
        );
        if (!cancelled) {
          setLevels(data);
          setLevelsError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setLevels(null);
          setLevelsError(
            error instanceof Error
              ? error.message
              : "โหลดแนวรับแนวต้านไม่สำเร็จ",
          );
        }
      } finally {
        if (!cancelled) setLevelsLoading(false);
      }
    }

    void loadLevels();
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function loadQuote() {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        setPolling(false);
        return;
      }

      setPolling(true);
      try {
        const data = await readJson<StockQuote>(
          await fetch(`/api/stocks/quote?symbol=${encodeURIComponent(symbol)}`),
        );
        if (!cancelled) {
          setQuote(data);
          setQuoteError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setQuoteError(
            error instanceof Error ? error.message : "โหลดราคาไม่สำเร็จ",
          );
        }
      } finally {
        if (!cancelled) setQuoteLoading(false);
      }
    }

    function startPolling() {
      void loadQuote();
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        void loadQuote();
      }, POLL_MS);
    }

    function onVisibility() {
      if (document.visibilityState === "visible") {
        startPolling();
      } else {
        setPolling(false);
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
      }
    }

    startPolling();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [symbol]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-1">
        <p className="font-mono text-xs tracking-[0.2em] text-emerald-500/80 uppercase">
          Wealth Stocks
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
          แนวรับ · แนวต้าน
        </h1>
        <p className="max-w-xl text-sm text-zinc-400">
          ระดับ Pivot แบบคลาสสิกจากแท่งเทียนรายวันก่อนหน้า พร้อมราคาหุ้นสหรัฐฯ
          อัปเดตทุก 15 วินาที
        </p>
      </header>

      <MarketPreview />

      <FundPreview />

      <PortfolioPreview
        selectedSymbol={symbol}
        onSelectSymbol={handleSymbolChange}
      />

      <SymbolPicker onSymbolChange={handleSymbolChange} />

      <QuoteStrip
        quote={quote}
        loading={quoteLoading}
        polling={polling}
        error={quoteError}
      />

      <PriceChart symbol={symbol} />

      <div className="grid gap-6 lg:grid-cols-2">
        <LevelsPanel
          data={levels}
          quote={quote}
          loading={levelsLoading}
          error={levelsError}
        />
        <PriceContext data={levels} quote={quote} />
      </div>
    </div>
  );
}
