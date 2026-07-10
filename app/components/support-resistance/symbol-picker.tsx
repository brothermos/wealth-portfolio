"use client";

import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import type { StockSearchResult } from "@/lib/stocks/types";
import { SEED_WATCHLIST } from "@/lib/stocks/watchlist";

type SymbolPickerProps = {
  symbol: string;
  onSymbolChange: (symbol: string) => void;
};

async function readSearch(query: string): Promise<StockSearchResult[]> {
  const response = await fetch(
    `/api/stocks/search?q=${encodeURIComponent(query)}`,
  );
  const body = (await response.json()) as {
    results?: StockSearchResult[];
    error?: string;
  };
  if (!response.ok) {
    throw new Error(body.error ?? `คำขอล้มเหลว (${response.status})`);
  }
  return body.results ?? [];
}

export function SymbolPicker({ symbol, onSymbolChange }: SymbolPickerProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState("");
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const query = draft.trim();

  useEffect(() => {
    if (query.length < 1) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      void readSearch(query)
        .then((items) => {
          if (cancelled) return;
          setResults(items);
          setError(null);
          setOpen(true);
          setActiveIndex(items.length > 0 ? 0 : -1);
        })
        .catch((err) => {
          if (cancelled) return;
          setResults([]);
          setError(err instanceof Error ? err.message : "ค้นหาไม่สำเร็จ");
          setOpen(true);
          setActiveIndex(-1);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  function clearSearchUi() {
    setResults([]);
    setOpen(false);
    setActiveIndex(-1);
    setError(null);
    setLoading(false);
  }

  function selectSymbol(next: string) {
    onSymbolChange(next.toUpperCase());
    setDraft("");
    clearSearchUi();
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    if (value.trim().length < 1) {
      clearSearchUi();
      return;
    }
    setOpen(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activeIndex >= 0 && results[activeIndex]) {
      selectSymbol(results[activeIndex].symbol);
      return;
    }
    const next = draft.trim().toUpperCase();
    if (!next) return;
    selectSymbol(next);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open || results.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {SEED_WATCHLIST.map((item) => {
          const active = item === symbol;
          return (
            <button
              key={item}
              type="button"
              onClick={() => selectSymbol(item)}
              className={`rounded px-3 py-1.5 font-mono text-sm tracking-wide transition-colors ${
                active
                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50"
                  : "bg-zinc-800/80 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100"
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <div ref={rootRef} className="relative">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            value={draft}
            onChange={(event) => handleDraftChange(event.target.value)}
            onFocus={() => {
              if (query.length > 0) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="ค้นหาชื่อบริษัทหรือตัวย่อ เช่น Apple, AAPL"
            aria-label="ค้นหาหุ้น"
            aria-autocomplete="list"
            aria-controls={listId}
            aria-expanded={open}
            role="combobox"
            className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-emerald-500/60"
          />
          <button
            type="submit"
            className="rounded bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-white"
          >
            ไป
          </button>
        </form>

        {open && query.length > 0 ? (
          <div
            id={listId}
            role="listbox"
            className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded border border-zinc-700 bg-zinc-900 shadow-xl"
          >
            {loading ? (
              <p className="px-3 py-3 text-sm text-zinc-500">กำลังค้นหา…</p>
            ) : error ? (
              <p className="px-3 py-3 text-sm text-red-300">{error}</p>
            ) : results.length === 0 ? (
              <p className="px-3 py-3 text-sm text-zinc-500">ไม่พบผลลัพธ์</p>
            ) : (
              <ul>
                {results.map((item, index) => {
                  const active = index === activeIndex;
                  return (
                    <li key={`${item.symbol}-${item.exchange}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => selectSymbol(item.symbol)}
                        className={`flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left transition-colors ${
                          active ? "bg-zinc-800" : "hover:bg-zinc-800/70"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block font-mono text-sm text-zinc-100">
                            {item.symbol}
                          </span>
                          <span className="block truncate text-xs text-zinc-400">
                            {item.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-right text-[11px] text-zinc-500">
                          <span className="block">{item.exchange}</span>
                          <span className="block">{item.type}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
