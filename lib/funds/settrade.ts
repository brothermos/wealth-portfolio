import { SEED_FUNDS } from "./watchlist";

export type FundPreviewItem = {
  symbol: string;
  title: string;
  name: string;
  amcName: string;
  nav: number;
  changePercent: number;
  currency: string;
  asOfDate: string;
};

export class FundDataError extends Error {
  constructor(
    message: string,
    readonly status: number = 502,
  ) {
    super(message);
    this.name = "FundDataError";
  }
}

type SettradeOverviewInfo = {
  symbol?: string;
  name?: string;
  amcName?: string;
  navPerUnit?: number;
  date?: string;
  currency?: string;
};

type SettradeQuote = {
  date?: string;
  navPerUnit?: number;
};

function extractNuxt(html: string): unknown {
  const match = html.match(/window\.__NUXT__\s*=([\s\S]*?)<\/script>/);
  if (!match?.[1]) {
    throw new FundDataError("ไม่พบข้อมูลกองทุนจาก Settrade", 502);
  }
  try {
    return Function(`"use strict"; return (${match[1].replace(/;$/, "")})`)();
  } catch {
    throw new FundDataError("แปลงข้อมูลกองทุนไม่สำเร็จ", 502);
  }
}

async function fetchFundFromSettrade(
  symbol: string,
  title: string,
): Promise<FundPreviewItem | null> {
  const response = await fetch(
    `https://www.settrade.com/th/mutualfund/quote/${encodeURIComponent(symbol)}/overview`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; WealthStocks/0.1; +https://github.com/brothermos/wealth-portfolio)",
        Accept: "text/html",
      },
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (!response.ok) {
    throw new FundDataError(`ดึงข้อมูล ${symbol} ไม่สำเร็จ (${response.status})`, 502);
  }

  const html = await response.text();
  const nuxt = extractNuxt(html) as {
    state?: {
      mutualfund?: {
        overviewInfo?: SettradeOverviewInfo;
        quotationChart?: { quotations?: SettradeQuote[] };
      };
    };
  };

  const info = nuxt.state?.mutualfund?.overviewInfo;
  const quotes = nuxt.state?.mutualfund?.quotationChart?.quotations ?? [];
  const last = quotes[quotes.length - 1];
  const prev = quotes[quotes.length - 2];
  const nav = info?.navPerUnit ?? last?.navPerUnit;

  if (typeof nav !== "number" || Number.isNaN(nav)) {
    return null;
  }

  const prevNav = prev?.navPerUnit;
  const changePercent =
    typeof prevNav === "number" && prevNav !== 0
      ? ((nav - prevNav) / prevNav) * 100
      : 0;

  return {
    symbol: info?.symbol ?? symbol,
    title,
    name: info?.name ?? title,
    amcName: info?.amcName ?? "",
    nav,
    changePercent,
    currency: info?.currency ?? "THB",
    asOfDate: (info?.date ?? last?.date ?? new Date().toISOString()).slice(0, 10),
  };
}

export async function fetchFundPreview(): Promise<FundPreviewItem[]> {
  const results = await Promise.all(
    SEED_FUNDS.map(async (fund) => {
      try {
        return await fetchFundFromSettrade(fund.symbol, fund.title);
      } catch {
        return null;
      }
    }),
  );

  const items = results.filter((item): item is FundPreviewItem => item != null);
  if (items.length === 0) {
    throw new FundDataError("ไม่พบข้อมูลกองทุนสำหรับ preview", 502);
  }
  return items;
}
