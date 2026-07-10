"use client";

import { marketStateLabel } from "@/lib/stocks/labels";
import type { StockQuote } from "@/lib/stocks/types";

type QuoteStripProps = {
  quote: StockQuote | null;
  loading: boolean;
  polling: boolean;
  error: string | null;
};

function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatTime(iso: string) {
  return new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function QuoteStrip({
  quote,
  loading,
  polling,
  error,
}: QuoteStripProps) {
  if (error && !quote) {
    return (
      <div className="rounded border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-300">
        {error}
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="rounded border border-zinc-800 bg-zinc-900/60 px-4 py-6 text-sm text-zinc-500">
        {loading ? "กำลังโหลดราคา…" : "เลือกตัวย่อหุ้น"}
      </div>
    );
  }

  const up = quote.change >= 0;

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 rounded border border-zinc-800 bg-zinc-900/60 px-4 py-4">
      <div>
        <p className="text-xs tracking-wide text-zinc-500">
          <span className="font-mono uppercase">{quote.symbol}</span>
          {" · "}
          {marketStateLabel(quote.marketState)}
        </p>
        <p className="mt-1 font-mono text-3xl font-semibold tracking-tight text-zinc-50">
          {formatPrice(quote.price, quote.currency)}
        </p>
        <p
          className={`mt-1 font-mono text-sm ${up ? "text-emerald-400" : "text-rose-400"}`}
        >
          {up ? "+" : ""}
          {quote.change.toFixed(2)} ({up ? "+" : ""}
          {quote.changePercent.toFixed(2)}%)
        </p>
      </div>

      <div className="flex flex-col items-end gap-1 text-right text-xs text-zinc-500">
        <span className="inline-flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              polling ? "animate-pulse bg-emerald-400" : "bg-zinc-600"
            }`}
          />
          {polling ? "สด · อัปเดตทุก 15 วินาที" : "หยุดชั่วคราว"}
        </span>
        <span>อัปเดตล่าสุด {formatTime(quote.updatedAt)}</span>
        {error ? <span className="text-amber-400">{error}</span> : null}
      </div>
    </div>
  );
}
