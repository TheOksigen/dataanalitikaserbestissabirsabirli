"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Percent,
  ShoppingCart,
  Globe,
  RotateCcw,
  Package,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { DashboardData, GlobalFilters } from "@/types/dashboard";
import { formatAZN, formatNumber, formatPct } from "@/lib/utils";
import {
  cleanDelivery,
  mapBranch,
  mapPayment,
  parseDiscount,
} from "@/lib/cleaning-methods";
import {
  CleaningMethodsFooter,
  type CleaningDemoItem,
} from "./CleaningMethodsFooter";

const OVERVIEW_CLEANING_DEMOS: CleaningDemoItem[] = [
  {
    id: "ov-branch",
    title: "1. Filial Adlarının Standartlaşdırılması (trim + toLowerCase)",
    column: "Filial",
    code: `function mapBranch(val) {
  const s = String(val).trim().toLowerCase();
  if (s === "website") return { filial_kodu: "F00", alt_kanal: "Website" };
  if (s.includes("gənclik") || s.includes("genclik")) return { filial_kodu: "F01", alt_kanal: "Fiziki" };
  if (s.includes("28")) return { filial_kodu: "F02", alt_kanal: "Fiziki" };
  if (s.includes("gəncə") || s.includes("gence")) return { filial_kodu: "F03", alt_kanal: "Fiziki" };
  return { filial_kodu: "F00", alt_kanal: "Digər Onlayn" };
}`,
    samples: ["  28 Mall ", "GƏNCLİK MALL", "Genclik Mall", "Website"],
    run: (v) => JSON.stringify(mapBranch(v)),
  },
  {
    id: "ov-payment",
    title: "2. Ödəniş Üsullarının Qruplaşdırılması (trim + toLowerCase + includes)",
    column: "Ödəniş",
    code: `function mapPayment(val) {
  const s = String(val).trim().toLowerCase();
  if (s.includes("6")) return "Taksit 6 ay";
  if (s.includes("12")) return "Taksit 12 ay";
  if (s.includes("nağd") || s.includes("nagd")) return "Nağd";
  return "Kart";
}`,
    samples: ["  KART ", "taksit 6", "Hissə-hissə 12 ay", "nagd"],
    run: (v) => JSON.stringify(mapPayment(v)),
  },
  {
    id: "ov-discount",
    title: "3. Endirim Faizinin Normallaşdırılması (trim + endsWith + Number)",
    column: "Endirim",
    code: `function parseDiscount(val) {
  const s = String(val).trim().toLowerCase();
  if (["", "yoxdur", "0", "0%"].includes(s)) return 0;
  if (s.endsWith("%")) return Number((parseFloat(s.slice(0, -1)) / 100).toFixed(4));
  const num = parseFloat(s);
  return num > 1 ? num / 100 : num;
}`,
    samples: ["yoxdur", "10%", "15", "0.05", ""],
    run: (v) => String(parseDiscount(v)),
  },
  {
    id: "ov-delivery",
    title: "4. Boş Çatdırılma Dəyərlərinin Doldurulması (trim + fallback)",
    column: "Çatdırılma",
    code: `function cleanDelivery(val) {
  const s = String(val ?? "").trim();
  return s || "Mağazada satış";
}`,
    samples: ["", "   ", "Kuryer", " Mağazadan götür "],
    run: (v) => JSON.stringify(cleanDelivery(v)),
  },
];

const monthlyChartConfig: ChartConfig = {
  satis2024: { label: "2024 Xalis Satış", color: "var(--chart-3)" },
  satis2025: { label: "2025 Xalis Satış", color: "var(--chart-1)" },
  menfeet: { label: "Mənfəət", color: "var(--chart-2)" },
};

const branchChartConfig: ChartConfig = {
  xalis_satis: { label: "Xalis Satış", color: "var(--chart-1)" },
  menfeet: { label: "Mənfəət", color: "var(--chart-2)" },
};

export function OverviewTab({
  data,
  filters,
}: {
  data: DashboardData;
  filters: GlobalFilters;
}) {
  const filtered = React.useMemo(() => {
    return data.monthly_cube.filter((r) => {
      if (filters.year !== "all" && String(r.il) !== filters.year) return false;
      if (filters.channel !== "all" && r.kanal !== filters.channel) return false;
      if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
        return false;
      if (filters.category !== "all" && r.kateqoriya !== filters.category)
        return false;
      return true;
    });
  }, [data.monthly_cube, filters]);

  // Base filtered without year for YoY calculations
  const baseNoYear = React.useMemo(() => {
    return data.monthly_cube.filter((r) => {
      if (filters.channel !== "all" && r.kanal !== filters.channel) return false;
      if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
        return false;
      if (filters.category !== "all" && r.kateqoriya !== filters.category)
        return false;
      return true;
    });
  }, [data.monthly_cube, filters.channel, filters.branch, filters.category]);

  // Unique order count (uses order_cube when all categories are selected so multi-category orders aren't double-counted)
  const uniqueOrderCount = React.useMemo(() => {
    if (filters.category === "all" && data.order_cube?.length) {
      let total = 0;
      for (const r of data.order_cube) {
        if (filters.year !== "all" && String(r.il) !== filters.year) continue;
        if (filters.channel !== "all" && r.kanal !== filters.channel) continue;
        if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
          continue;
        total += r.sifaris_sayi;
      }
      return total;
    }
    return filtered.reduce((acc, r) => acc + r.sifaris_sayi, 0);
  }, [data.order_cube, filtered, filters]);

  const kpis = React.useMemo(() => {
    let xalis = 0;
    let umumi = 0;
    let menfeet = 0;
    let miqdar = 0;
    let qaytarma = 0;
    let onlayn = 0;

    for (const r of filtered) {
      xalis += r.xalis_satis;
      umumi += r.umumi_satis;
      menfeet += r.menfeet;
      miqdar += r.miqdar;
      qaytarma += r.qaytarma_sayi;
      if (r.kanal === "Onlayn") onlayn += r.xalis_satis;
    }

    const s24Rows = baseNoYear.filter((r) => r.il === 2024);
    const s25Rows = baseNoYear.filter((r) => r.il === 2025);

    const s24 = s24Rows.reduce((a, b) => a + b.xalis_satis, 0);
    const s25 = s25Rows.reduce((a, b) => a + b.xalis_satis, 0);
    const p24 = s24Rows.reduce((a, b) => a + b.menfeet, 0);
    const p25 = s25Rows.reduce((a, b) => a + b.menfeet, 0);

    const onl24 = s24Rows
      .filter((r) => r.kanal === "Onlayn")
      .reduce((a, b) => a + b.xalis_satis, 0);
    const onl25 = s25Rows
      .filter((r) => r.kanal === "Onlayn")
      .reduce((a, b) => a + b.xalis_satis, 0);

    return {
      xalis,
      umumi,
      menfeet,
      marja: xalis > 0 ? (menfeet / xalis) * 100 : 0,
      aov: uniqueOrderCount > 0 ? xalis / uniqueOrderCount : 0,
      onlaynPay: xalis > 0 ? (onlayn / xalis) * 100 : 0,
      onlayn24: s24 > 0 ? (onl24 / s24) * 100 : 0,
      onlayn25: s25 > 0 ? (onl25 / s25) * 100 : 0,
      qaytarmaFaiz: miqdar > 0 ? (qaytarma / miqdar) * 100 : 0,
      miqdar,
      sifaris: uniqueOrderCount,
      yoySales: s24 > 0 ? ((s25 - s24) / s24) * 100 : null,
      yoyProfit: p24 > 0 ? ((p25 - p24) / p24) * 100 : null,
    };
  }, [filtered, baseNoYear, uniqueOrderCount]);

  // Monthly 2024 vs 2025 chart data
  const monthlySeries = React.useMemo(() => {
    const months = [
      "Yan", "Fev", "Mar", "Apr", "May", "İyn",
      "İyl", "Avq", "Sen", "Okt", "Noy", "Dek",
    ];
    return months.map((ay, idx) => {
      const ayNo = idx + 1;
      const rows = baseNoYear.filter((r) => r.ay_no === ayNo);
      const satis2024 = rows
        .filter((r) => r.il === 2024)
        .reduce((a, b) => a + b.xalis_satis, 0);
      const satis2025 = rows
        .filter((r) => r.il === 2025)
        .reduce((a, b) => a + b.xalis_satis, 0);
      const menfeet = filtered
        .filter((r) => r.ay_no === ayNo)
        .reduce((a, b) => a + b.menfeet, 0);
      return {
        ay,
        satis2024: Math.round(satis2024),
        satis2025: Math.round(satis2025),
        menfeet: Math.round(menfeet),
      };
    });
  }, [baseNoYear, filtered]);

  // Branch performance
  const branchSeries = React.useMemo(() => {
    const map = new Map<
      string,
      { name: string; xalis_satis: number; menfeet: number; marja: number }
    >();
    for (const f of data.filiallar) {
      map.set(f.filial_kodu, {
        name: f.filial_adi,
        xalis_satis: 0,
        menfeet: 0,
        marja: 0,
      });
    }
    for (const r of filtered) {
      const b = map.get(r.filial_kodu);
      if (b) {
        b.xalis_satis += r.xalis_satis;
        b.menfeet += r.menfeet;
      }
    }
    return Array.from(map.values())
      .filter((b) => b.xalis_satis > 0)
      .map((b) => ({
        ...b,
        xalis_satis: Math.round(b.xalis_satis),
        menfeet: Math.round(b.menfeet),
        marja: b.xalis_satis > 0 ? (b.menfeet / b.xalis_satis) * 100 : 0,
      }))
      .sort((a, b) => b.xalis_satis - a.xalis_satis);
  }, [data.filiallar, filtered]);

  // Payment breakdown (respects all 4 filters)
  const paymentSummary = React.useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const p of data.payments) {
      if (filters.year !== "all" && String(p.il) !== filters.year) continue;
      if (filters.channel !== "all" && p.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && p.filial_kodu !== filters.branch)
        continue;
      if (filters.category !== "all" && p.kateqoriya !== filters.category)
        continue;
      map.set(p.odenis, (map.get(p.odenis) || 0) + p.xalis_satis);
      total += p.xalis_satis;
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        share: total > 0 ? (value / total) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [data.payments, filters]);

  // Delivery breakdown (respects all 4 filters)
  const deliverySummary = React.useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const d of data.deliveries) {
      if (filters.year !== "all" && String(d.il) !== filters.year) continue;
      if (filters.channel !== "all" && d.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && d.filial_kodu !== filters.branch)
        continue;
      if (filters.category !== "all" && d.kateqoriya !== filters.category)
        continue;
      map.set(d.catdirilma, (map.get(d.catdirilma) || 0) + d.xalis_satis);
      total += d.xalis_satis;
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        value,
        share: total > 0 ? (value / total) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [data.deliveries, filters]);

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Xalis Satış
            </CardDescription>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatAZN(kpis.xalis, true)}
            </div>
            {kpis.yoySales !== null && (
              <div className="mt-1 flex items-center gap-1 text-xs">
                <Badge
                  variant={kpis.yoySales >= 0 ? "success" : "destructive"}
                  className="text-[11px] px-1.5"
                >
                  {kpis.yoySales >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {formatPct(kpis.yoySales, true)} YoY
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Xalis Mənfəət
            </CardDescription>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatAZN(kpis.menfeet, true)}
            </div>
            {kpis.yoyProfit !== null && (
              <div className="mt-1 flex items-center gap-1 text-xs">
                <Badge
                  variant={kpis.yoyProfit >= 0 ? "success" : "destructive"}
                  className="text-[11px] px-1.5"
                >
                  {formatPct(kpis.yoyProfit, true)} YoY
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Mənfəət Marjası
            </CardDescription>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatPct(kpis.marja)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Endirimdən sonra xalis
            </p>
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Orta Səbət (AOV)
            </CardDescription>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatAZN(kpis.aov)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatNumber(kpis.sifaris)} sifariş
            </p>
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Onlayn Payı
            </CardDescription>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatPct(kpis.onlaynPay)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              2024: {formatPct(kpis.onlayn24)} → 2025: {formatPct(kpis.onlayn25)}
            </p>
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Qaytarma Faizi
            </CardDescription>
            <RotateCcw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {kpis.qaytarmaFaiz.toFixed(2)}%
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatNumber(kpis.miqdar)} ədəd satışdan
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Aylıq Xalis Satış Dinamikası (2024 vs 2025)
            </CardTitle>
            <CardDescription>
              Noyabr (Black Friday / 11.11) və Dekabr (Yeni il) pikləri aydın görünür
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={monthlyChartConfig} className="h-[300px]">
              <AreaChart data={monthlySeries} margin={{ left: 6, right: 12 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="ay"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) =>
                    v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}M`
                      : `${(v / 1_000).toFixed(0)}K`
                  }
                  width={48}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => formatAZN(val)}
                    />
                  }
                />
                {(filters.year === "all" || filters.year === "2024") && (
                  <Area
                    type="monotone"
                    dataKey="satis2024"
                    stroke="var(--color-satis2024)"
                    fill="var(--color-satis2024)"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                )}
                {(filters.year === "all" || filters.year === "2025") && (
                  <Area
                    type="monotone"
                    dataKey="satis2025"
                    stroke="var(--color-satis2025)"
                    fill="var(--color-satis2025)"
                    fillOpacity={0.18}
                    strokeWidth={2.5}
                  />
                )}
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Filiallar üzrə Satış və Mənfəət
            </CardTitle>
            <CardDescription>
              Sumqayıt Park 01.04.2025 tarixində açılıb (yalnız 9 aylıq data)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={branchChartConfig} className="h-[300px]">
              <BarChart
                data={branchSeries}
                layout="vertical"
                margin={{ left: 10, right: 14 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) =>
                    v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}M`
                      : `${(v / 1_000).toFixed(0)}K`
                  }
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  width={112}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => formatAZN(val)}
                    />
                  }
                />
                <Bar
                  dataKey="xalis_satis"
                  fill="var(--color-xalis_satis)"
                  radius={[0, 4, 4, 0]}
                  barSize={14}
                />
                <Bar
                  dataKey="menfeet"
                  fill="var(--color-menfeet)"
                  radius={[0, 4, 4, 0]}
                  barSize={14}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Breakdown Row */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Ödəniş Üsulları Bölgüsü
            </CardTitle>
            <CardDescription>
              {data.etl_audit.raw_payment_variants} fərqli xam yazılış 4 standart kateqoriyaya salınıb
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {paymentSummary.map((item) => (
              <div key={item.name} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-muted-foreground font-mono text-xs">
                    {formatAZN(item.value, true)} ({formatPct(item.share)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.min(item.share, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              Çatdırılma Kanalları
            </CardTitle>
            <CardDescription>
              Boş dəyərlər fiziki mağaza satışı kimi təsnif edilib
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {deliverySummary.map((item) => (
              <div key={item.name} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{item.name}</span>
                  <span className="text-muted-foreground font-mono text-xs">
                    {formatAZN(item.value, true)} ({formatPct(item.share)})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-foreground/65 transition-all"
                    style={{ width: `${Math.min(item.share, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <CleaningMethodsFooter pageTitle="İcmal" items={OVERVIEW_CLEANING_DEMOS} />
    </div>
  );
}
