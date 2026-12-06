"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { RotateCcw, ShieldAlert } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { DashboardData, GlobalFilters, Mehsul } from "@/types/dashboard";
import { formatAZN, formatNumber } from "@/lib/utils";
import {
  cleanQty,
  cleanSku,
  parseDateAny,
  trimText,
} from "@/lib/cleaning-methods";
import {
  CleaningMethodsFooter,
  type CleaningDemoItem,
} from "./CleaningMethodsFooter";

const RETURNS_CLEANING_DEMOS: CleaningDemoItem[] = [
  {
    id: "rt-json",
    title: "1. Nested JSON Strukturunun Açılması (Flatten + trim + cleanSku)",
    column: "Qaytarmalar.json",
    code: `function flattenReturn(q) {
  return {
    sifaris_no: q.sifaris.no.trim(),
    setir: Number(q.sifaris.setir),
    mehsul_kodu: cleanSku(q.mehsul.kod),
    sebeb: q.sebeb.trim(),
  };
}`,
    samples: [
      '{"sifaris":{"no":" TM-0000008 ","setir":1},"mehsul":{"kod":"tm-112"},"sebeb":" Rəng fərqlidir "}',
      '{"sifaris":{"no":"TM-0001024","setir":2},"mehsul":{"kod":"TM0045"},"sebeb":"Batareya şişib"}',
    ],
    run: (v) => {
      try {
        const q = JSON.parse(v);
        return JSON.stringify({
          sifaris_no: trimText(q?.sifaris?.no),
          setir: Number(q?.sifaris?.setir ?? 1),
          mehsul_kodu: cleanSku(q?.mehsul?.kod),
          sebeb: trimText(q?.sebeb),
        });
      } catch {
        return "Etibarlı JSON daxil edin";
      }
    },
  },
  {
    id: "rt-iso",
    title: "2. ISO Tarix Saatından Günün Ayrılması (split('T')[0])",
    column: "tarix",
    code: `function parseIsoDate(val) {
  const s = String(val).trim();
  return s.includes("T") ? s.split("T")[0] : s.slice(0, 10);
}`,
    samples: [
      "2024-01-07T10:00:00",
      " 2025-05-14T18:45:12 ",
      "45292",
    ],
    run: (v) => JSON.stringify(parseDateAny(v)),
  },
  {
    id: "rt-qty",
    title: "3. Mətn & Mənfi Miqdarların Təmizlənməsi (replace + trim + filter)",
    column: "Miqdar",
    code: `function cleanQty(val) {
  const s = String(val).trim().toLowerCase().replace(/ədəd/g, "").trim();
  const num = Math.round(Number(s));
  return num > 0 ? num : null; // mənfi sətir çıxarılır
}`,
    samples: ["1 ədəd", " 2.0 ", "-1", "-3", "3 ədəd"],
    run: (v) => {
      const q = cleanQty(v);
      return q === null ? "null (xətalı sətir silindi)" : String(q);
    },
  },
  {
    id: "rt-reason",
    title: "4. Qaytarma Səbəblərinin Təmizlənməsi (trim + replace)",
    column: "sebeb",
    code: `function trimText(val) {
  return String(val ?? "").trim().replace(/\\s+/g, " ");
}`,
    samples: ["  Rəng   fərqlidir ", "Batareya şişib  ", " Ölçü uyğun gəlmədi"],
    run: (v) => JSON.stringify(trimText(v)),
  },
];

const reasonChartConfig: ChartConfig = {
  say: { label: "Qaytarma Sayı", color: "var(--chart-5)" },
};

export function ReturnsTab({
  data,
  filters,
}: {
  data: DashboardData;
  filters: GlobalFilters;
}) {
  const productMap = React.useMemo(() => {
    const m = new Map<string, Mehsul>();
    for (const p of data.mehsullar) m.set(p.mehsul_kodu, p);
    return m;
  }, [data.mehsullar]);

  const reasonSeries = React.useMemo(() => {
    const map = new Map<string, { sebeb: string; say: number; mebleg: number }>();
    for (const r of data.return_reasons) {
      if (filters.year !== "all" && String(r.il) !== filters.year) continue;
      if (filters.channel !== "all" && r.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
        continue;
      if (filters.category !== "all" && r.kateqoriya !== filters.category)
        continue;
      const cur = map.get(r.sebeb) || { sebeb: r.sebeb, say: 0, mebleg: 0 };
      cur.say += r.say;
      cur.mebleg += r.mebleg;
      map.set(r.sebeb, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.say - a.say);
  }, [data.return_reasons, filters]);

  const branchReturns = React.useMemo(() => {
    const map = new Map<
      string,
      { name: string; kanal: string; sold: number; ret: number; refund: number }
    >();
    for (const f of data.filiallar) {
      if (filters.channel !== "all" && f.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && f.filial_kodu !== filters.branch)
        continue;
      map.set(f.filial_kodu, {
        name: f.filial_adi,
        kanal: f.kanal,
        sold: 0,
        ret: 0,
        refund: 0,
      });
    }
    for (const r of data.monthly_cube) {
      if (filters.year !== "all" && String(r.il) !== filters.year) continue;
      if (filters.channel !== "all" && r.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
        continue;
      if (filters.category !== "all" && r.kateqoriya !== filters.category)
        continue;
      const b = map.get(r.filial_kodu);
      if (b) {
        b.sold += r.miqdar;
        b.ret += r.qaytarma_sayi;
        b.refund += r.qaytarma_meblegi;
      }
    }
    return Array.from(map.values())
      .filter((b) => b.sold > 0)
      .map((b) => ({
        ...b,
        rate: (b.ret / b.sold) * 100,
      }))
      .sort((a, b) => b.rate - a.rate);
  }, [data.filiallar, data.monthly_cube, filters]);

  const channelRates = React.useMemo(() => {
    let onlSold = 0;
    let onlRet = 0;
    let fizSold = 0;
    let fizRet = 0;
    for (const r of data.monthly_cube) {
      if (filters.year !== "all" && String(r.il) !== filters.year) continue;
      if (filters.category !== "all" && r.kateqoriya !== filters.category)
        continue;
      if (r.kanal === "Onlayn") {
        onlSold += r.miqdar;
        onlRet += r.qaytarma_sayi;
      } else {
        fizSold += r.miqdar;
        fizRet += r.qaytarma_sayi;
      }
    }
    const onlRate = onlSold > 0 ? (onlRet / onlSold) * 100 : 0;
    const fizRate = fizSold > 0 ? (fizRet / fizSold) * 100 : 0;
    return {
      onlRate,
      fizRate,
      ratio: fizRate > 0 ? onlRate / fizRate : 0,
    };
  }, [data.monthly_cube, filters.year, filters.category]);

  const topReturnedProducts = React.useMemo(() => {
    const agg = new Map<
      string,
      { mehsul: Mehsul; sold: number; ret: number; refund: number }
    >();
    for (const r of data.drilldown_cube) {
      if (filters.year !== "all" && String(r.il) !== filters.year) continue;
      if (filters.channel !== "all" && r.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
        continue;
      const p = productMap.get(r.mehsul_kodu);
      if (!p) continue;
      if (filters.category !== "all" && p.kateqoriya !== filters.category)
        continue;

      const cur = agg.get(p.mehsul_kodu) || {
        mehsul: p,
        sold: 0,
        ret: 0,
        refund: 0,
      };
      cur.sold += r.miqdar;
      cur.ret += r.qaytarma_sayi;
      cur.refund += r.qaytarma_meblegi;
      agg.set(p.mehsul_kodu, cur);
    }
    return Array.from(agg.values())
      .filter((x) => x.ret > 0)
      .map((x) => ({
        ...x,
        rate: x.sold > 0 ? (x.ret / x.sold) * 100 : 0,
      }))
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 15);
  }, [data.drilldown_cube, productMap, filters]);

  const batteryCount =
    reasonSeries.find((r) => r.sebeb === "Batareya şişib")?.say ?? 0;

  return (
    <div className="flex flex-col gap-5">
      {batteryCount > 0 && (
        <Card className="border-border bg-muted/40 py-4">
          <CardContent className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-foreground shrink-0 mt-0.5" />
            <div className="text-sm text-muted-foreground">
              <span className="font-semibold">
                Keyfiyyət və Təhlükəsizlik Xəbərdarlığı:{" "}
              </span>
              Seçilmiş filtr üzrə{" "}
              <strong>{batteryCount} ədəd “Batareya şişib”</strong> qaytarma
              qeydə alınıb. Onlayn kanalda qaytarma faizi (
              {channelRates.onlRate.toFixed(2)}%) fiziki mağazalardan (
              {channelRates.fizRate.toFixed(2)}%){" "}
              <strong>{channelRates.ratio.toFixed(1)} dəfə yüksəkdir</strong>.
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-primary" />
              Qaytarma Səbəblərinin Bölgüsü (CRM JSON)
            </CardTitle>
            <CardDescription>
              Geyimdə ölçü/rəng uyğunsuzluğu, elektronikada isə texniki nasazlıqlar liderdir
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={reasonChartConfig} className="h-[310px]">
              <BarChart
                data={reasonSeries}
                layout="vertical"
                margin={{ left: 10, right: 18 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="sebeb"
                  tickLine={false}
                  axisLine={false}
                  width={138}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => `${formatNumber(val)} ədəd`}
                    />
                  }
                />
                <Bar
                  dataKey="say"
                  fill="var(--color-say)"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Filiallar və Kanal üzrə Qaytarma Faizi
            </CardTitle>
            <CardDescription>
              Onlayn kanalda qaytarma riski açıq fərqlə liderdir
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {branchReturns.map((b) => (
              <div key={b.name} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{b.name}</span>
                    {b.kanal === "Onlayn" && (
                      <Badge variant="destructive" className="text-[10px]">
                        {channelRates.ratio > 0
                          ? `${channelRates.ratio.toFixed(1)}x yüksək`
                          : "Onlayn"}
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {b.rate.toFixed(2)}% ({formatNumber(b.ret)} ədəd)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.kanal === "Onlayn" ? "bg-foreground" : "bg-muted-foreground"
                    }`}
                    style={{ width: `${Math.min(b.rate * 10, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Top 15 Most Returned Products */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Ən Çox Qaytarılan Top-15 Məhsul
          </CardTitle>
          <CardDescription>
            Qaytarma faizi yüksək olan SKU-lar və onların əsas qaytarma səbəbi
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kod</TableHead>
                <TableHead>Məhsul adı</TableHead>
                <TableHead>Kateqoriya</TableHead>
                <TableHead className="text-right">Satılan</TableHead>
                <TableHead className="text-right">Qaytarılan</TableHead>
                <TableHead className="text-right">Qaytarma %</TableHead>
                <TableHead className="text-right">Geri Ödəniş</TableHead>
                <TableHead>Əsas Səbəb</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topReturnedProducts.map((row) => (
                <TableRow key={row.mehsul.mehsul_kodu}>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {row.mehsul.mehsul_kodu}
                  </TableCell>
                  <TableCell className="font-medium">
                    {row.mehsul.mehsul_adi}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {row.mehsul.kateqoriya}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatNumber(row.sold)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    {formatNumber(row.ret)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={row.rate >= 7 ? "destructive" : "warning"}
                    >
                      {row.rate.toFixed(1)}%
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatAZN(row.refund)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.mehsul.esas_qaytarma_sebebi}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CleaningMethodsFooter
        pageTitle="Qaytarmalar"
        items={RETURNS_CLEANING_DEMOS}
      />
    </div>
  );
}
