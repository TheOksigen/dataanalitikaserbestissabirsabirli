"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles, Globe, AlertTriangle } from "lucide-react";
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
import type { DashboardData, GlobalFilters } from "@/types/dashboard";
import { formatAZN, formatPct } from "@/lib/utils";
import {
  mapBranch,
  parseDateAny,
  parseDiscount,
  splitCategoryPath,
} from "@/lib/cleaning-methods";
import {
  CleaningMethodsFooter,
  type CleaningDemoItem,
} from "./CleaningMethodsFooter";

const CAMPAIGNS_CLEANING_DEMOS: CleaningDemoItem[] = [
  {
    id: "cp-date",
    title: "1. Excel Serial & Müxtəlif Tarixlərin Çevrilməsi (trim + Date.UTC)",
    column: "Başlama / Bitmə",
    code: `function parseDateAny(val) {
  const s = String(val).trim();
  if (/^\\d+$/.test(s)) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
    return dt.toISOString().slice(0, 10);
  }
  return s.includes("T") ? s.split("T")[0] : s;
}`,
    samples: ["45621", "45366", "01.03.2019", "2024-11-29"],
    run: (v) => JSON.stringify(parseDateAny(v)),
  },
  {
    id: "cp-scope",
    title: "2. Kampaniya Əhatə Dairəsinin Ayrılması (split + trim)",
    column: "Əhatə",
    code: `function matchScope(ehate) {
  const parts = String(ehate).trim().split(">").map((p) => p.trim());
  return { kateqoriya: parts[0], alt_kateqoriya: parts[1] ?? "Hamısı" };
}`,
    samples: ["Geyim > Uşaq", "Elektronika", "Hamısı"],
    run: (v) => {
      const res = splitCategoryPath(v);
      return JSON.stringify({
        kateqoriya: res.kateqoriya,
        alt_kateqoriya: v.includes(">") ? res.alt_kateqoriya : "Hamısı",
      });
    },
  },
  {
    id: "cp-online",
    title: "3. Onlayn Alt-Kanalların Təsnifatı (trim + toLowerCase)",
    column: "Filial (Onlayn)",
    code: `function mapOnlineSubchannel(val) {
  const s = String(val).trim().toLowerCase();
  if (s === "website") return "Website";
  if (s === "mobil tətbiq") return "Mobil tətbiq";
  if (s === "onlayn" || s === "online") return "Digər Onlayn";
  return "Fiziki";
}`,
    samples: ["Website", "Mobil tətbiq", " onlayn ", "Online"],
    run: (v) => JSON.stringify(mapBranch(v).alt_kanal),
  },
  {
    id: "cp-disc",
    title: "4. Kampaniya Endirim Faizinin Rəqəmə Çevrilməsi (trim + replace)",
    column: "Endirim",
    code: `function parseCampaignDiscount(val) {
  const s = String(val).trim().replace("%", "");
  return Number((parseFloat(s) / 100).toFixed(2));
}`,
    samples: ["30%", "25%", "20%", "15%"],
    run: (v) => String(parseDiscount(v)),
  },
];

const campaignChartConfig: ChartConfig = {
  gunluk_artim_faizi: {
    label: "Gündəlik Satış Artımı (%)",
    color: "var(--chart-1)",
  },
  marja_faizi: { label: "Mənfəət Marjası (%)", color: "var(--chart-4)" },
};

const onlineChartConfig: ChartConfig = {
  onlayn2024: { label: "2024 Onlayn Payı (%)", color: "var(--chart-3)" },
  onlayn2025: { label: "2025 Onlayn Payı (%)", color: "var(--chart-1)" },
};

export function CampaignsOnlineTab({
  data,
  filters,
}: {
  data: DashboardData;
  filters: GlobalFilters;
}) {
  const hasSubFilter =
    filters.channel !== "all" ||
    filters.branch !== "all" ||
    filters.category !== "all";

  // Campaigns filtered by year, channel, branch, and category
  const campaigns = React.useMemo(() => {
    const breakByCamp = new Map<
      string,
      { xalis_satis: number; menfeet: number; miqdar: number }
    >();
    if (hasSubFilter && data.campaign_breakdown?.length) {
      for (const b of data.campaign_breakdown) {
        if (filters.year !== "all" && String(b.il) !== filters.year) continue;
        if (filters.channel !== "all" && b.kanal !== filters.channel) continue;
        if (filters.branch !== "all" && b.filial_kodu !== filters.branch)
          continue;
        if (filters.category !== "all" && b.kateqoriya !== filters.category)
          continue;
        const cur = breakByCamp.get(b.kampaniya_id) || {
          xalis_satis: 0,
          menfeet: 0,
          miqdar: 0,
        };
        cur.xalis_satis += b.xalis_satis;
        cur.menfeet += b.menfeet;
        cur.miqdar += b.miqdar;
        breakByCamp.set(b.kampaniya_id, cur);
      }
    }

    return data.campaigns
      .filter((c) => {
        if (filters.year !== "all" && String(c.il) !== filters.year)
          return false;
        if (filters.category !== "all") {
          const scopeCat = c.ehate.split(">")[0].trim();
          if (c.ehate !== "Hamısı" && scopeCat !== filters.category)
            return false;
        }
        return true;
      })
      .map((c) => {
        if (!hasSubFilter || !data.campaign_breakdown?.length) return c;
        const b = breakByCamp.get(c.kampaniya_id);
        const xalis = b ? b.xalis_satis : 0;
        const menfeet = b ? b.menfeet : 0;
        const marja = xalis > 0 ? (menfeet / xalis) * 100 : 0;
        return {
          ...c,
          xalis_satis: xalis,
          menfeet,
          marja_faizi: Number(marja.toFixed(1)),
          miqdar: b ? b.miqdar : 0,
        };
      })
      .filter((c) => !hasSubFilter || c.xalis_satis > 0);
  }, [data.campaigns, data.campaign_breakdown, filters, hasSubFilter]);

  const campaignChartData = React.useMemo(() => {
    return campaigns.map((c) => ({
      name: `${c.kampaniya_adi} (${String(c.il).slice(2)})`,
      gunluk_artim_faizi: c.gunluk_artim_faizi,
      marja_faizi: c.marja_faizi,
    }));
  }, [campaigns]);

  // Monthly online share 2024 vs 2025 (respects year & category filters)
  const onlineShareTrend = React.useMemo(() => {
    const months = [
      "Yan", "Fev", "Mar", "Apr", "May", "İyn",
      "İyl", "Avq", "Sen", "Okt", "Noy", "Dek",
    ];
    return months.map((ay, idx) => {
      const ayNo = idx + 1;
      const calcShare = (yr: number) => {
        const rows = data.monthly_cube.filter((r) => {
          if (r.il !== yr || r.ay_no !== ayNo) return false;
          if (filters.category !== "all" && r.kateqoriya !== filters.category)
            return false;
          return true;
        });
        const tot = rows.reduce((a, b) => a + b.xalis_satis, 0);
        const onl = rows
          .filter((r) => r.kanal === "Onlayn")
          .reduce((a, b) => a + b.xalis_satis, 0);
        return tot > 0 ? Number(((onl / tot) * 100).toFixed(1)) : 0;
      };
      return {
        ay,
        onlayn2024: calcShare(2024),
        onlayn2025: calcShare(2025),
      };
    });
  }, [data.monthly_cube, filters.category]);

  const onlineTotals = React.useMemo(() => {
    const calcYear = (yr: number) => {
      const rows = data.monthly_cube.filter(
        (r) =>
          r.il === yr &&
          (filters.category === "all" || r.kateqoriya === filters.category)
      );
      const tot = rows.reduce((a, b) => a + b.xalis_satis, 0);
      const onl = rows
        .filter((r) => r.kanal === "Onlayn")
        .reduce((a, b) => a + b.xalis_satis, 0);
      return { tot, onl, share: tot > 0 ? (onl / tot) * 100 : 0 };
    };
    const y24 = calcYear(2024);
    const y25 = calcYear(2025);
    const yoy = y24.onl > 0 ? ((y25.onl - y24.onl) / y24.onl) * 100 : 0;
    return { s24: y24.share, s25: y25.share, yoy };
  }, [data.monthly_cube, filters.category]);

  // Sub-channel totals (respects year & category filters)
  const subChannelTotals = React.useMemo(() => {
    const map = new Map<string, { sales24: number; sales25: number }>();
    for (const r of data.online_subchannels) {
      if (filters.category !== "all" && r.kateqoriya !== filters.category)
        continue;
      const cur = map.get(r.alt_kanal) || { sales24: 0, sales25: 0 };
      if (r.il === 2024) cur.sales24 += r.xalis_satis;
      else cur.sales25 += r.xalis_satis;
      map.set(r.alt_kanal, cur);
    }
    return Array.from(map.entries()).map(([name, v]) => ({
      name,
      displaySales: filters.year === "2024" ? v.sales24 : v.sales25,
      yearLabel: filters.year === "2024" ? "2024" : "2025",
      yoy: v.sales24 > 0 ? ((v.sales25 - v.sales24) / v.sales24) * 100 : 0,
    }));
  }, [data.online_subchannels, filters.year, filters.category]);

  return (
    <div className="flex flex-col gap-5">
      {/* Margin Trap Callout */}
      <Card className="border-border bg-muted/40 py-4">
        <CardContent className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-foreground shrink-0 mt-0.5" />
          <div className="text-sm">
            <span className="font-semibold text-foreground">
              Kampaniya Effektivliyi Rəyi — “Mənfəət Tələsi”:{" "}
            </span>
            <span className="text-muted-foreground">
              <strong>Black Friday (30%)</strong> günlük satışı{" "}
              <strong>+224%</strong> artırsa da, mənfəət marjasını{" "}
              <strong>1.5%–2.3%</strong>-ə endirir;{" "}
              <strong>11.11 (25%, Elektronika)</strong> isə marjanı{" "}
              <strong>1.2%–3.2%</strong>-ə salır. Ən effektiv kampaniyalar{" "}
              <strong>Məktəbə qayıdış (+339–346% artım, 44.2% marja)</strong>{" "}
              və <strong>Yeni il (+43–60% artım, 23.8% marja)</strong> olub.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Kampaniyalar: Gündəlik Artım vs. Mənfəət Marjası
            </CardTitle>
            <CardDescription>
              Hər kampaniya öz əhatə dairəsinin adi gün ortalaması ilə müqayisə edilib
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={campaignChartConfig} className="h-[310px]">
              <BarChart
                data={campaignChartData}
                margin={{ left: 6, right: 12, bottom: 20 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-22}
                  textAnchor="end"
                  height={58}
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                  width={46}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => `${val.toFixed(1)}%`}
                    />
                  }
                />
                <Bar
                  dataKey="gunluk_artim_faizi"
                  fill="var(--color-gunluk_artim_faizi)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="marja_faizi"
                  fill="var(--color-marja_faizi)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              Onlayn Satış Payının Aylıq Artımı
            </CardTitle>
            <CardDescription>
              Onlayn kanal 2024-də {formatPct(onlineTotals.s24)}-dən 2025-də{" "}
              {formatPct(onlineTotals.s25)}-ə yüksəlib (
              {formatPct(onlineTotals.yoy, true)} YoY)
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <ChartContainer config={onlineChartConfig} className="h-[205px]">
              <LineChart data={onlineShareTrend} margin={{ left: 0, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="ay" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  domain={["auto", "auto"]}
                  tickFormatter={(v) => `${v}%`}
                  width={38}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => `${val.toFixed(1)}%`}
                    />
                  }
                />
                {(filters.year === "all" || filters.year === "2024") && (
                  <Line
                    type="monotone"
                    dataKey="onlayn2024"
                    stroke="var(--color-onlayn2024)"
                    strokeWidth={2}
                    dot={false}
                  />
                )}
                {(filters.year === "all" || filters.year === "2025") && (
                  <Line
                    type="monotone"
                    dataKey="onlayn2025"
                    stroke="var(--color-onlayn2025)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                )}
              </LineChart>
            </ChartContainer>

            <div className="grid grid-cols-3 gap-2 pt-1 border-t">
              {subChannelTotals.map((sc) => (
                <div key={sc.name} className="rounded-lg bg-muted/50 p-2.5">
                  <div className="text-[11px] text-muted-foreground font-medium">
                    {sc.name} ({sc.yearLabel})
                  </div>
                  <div className="text-sm font-bold mt-0.5">
                    {formatAZN(sc.displaySales, true)}
                  </div>
                  <div className="text-[11px] text-muted-foreground font-medium">
                    {formatPct(sc.yoy, true)} YoY
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Full Campaign Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Bütün Kampaniyaların Detallı Effektivlik Cədvəli (2024–2025)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>İl</TableHead>
                <TableHead>Kampaniya</TableHead>
                <TableHead>Əhatə</TableHead>
                <TableHead className="text-right">Endirim</TableHead>
                <TableHead className="text-right">Gün</TableHead>
                <TableHead className="text-right">Xalis Satış</TableHead>
                <TableHead className="text-right">Mənfəət</TableHead>
                <TableHead className="text-right">Marja</TableHead>
                <TableHead className="text-right">Gündəlik Artım</TableHead>
                <TableHead>Qiymət</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => {
                const verdict =
                  c.marja_faizi < 5
                    ? { label: "Marja itkisi", variant: "destructive" as const }
                    : c.gunluk_artim_faizi >= 40
                    ? { label: "Yüksək ROI", variant: "success" as const }
                    : { label: "Sabit", variant: "secondary" as const };
                return (
                  <TableRow key={c.kampaniya_id}>
                    <TableCell className="font-mono text-xs">{c.il}</TableCell>
                    <TableCell className="font-medium">
                      {c.kampaniya_adi}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.ehate}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {Math.round(c.endirim_faizi * 100)}%
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {c.gun_sayi}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatAZN(c.xalis_satis)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatAZN(c.menfeet)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {c.marja_faizi.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-foreground">
                      {formatPct(c.gunluk_artim_faizi, true)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={verdict.variant}>{verdict.label}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CleaningMethodsFooter
        pageTitle="Kampaniyalar & Onlayn"
        items={CAMPAIGNS_CLEANING_DEMOS}
      />
    </div>
  );
}
