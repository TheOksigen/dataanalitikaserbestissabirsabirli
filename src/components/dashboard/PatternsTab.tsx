"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ListTree,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import type {
  DailySeriesRow,
  DashboardData,
  GlobalFilters,
} from "@/types/dashboard";
import { formatAZN, formatNumber, formatPct } from "@/lib/utils";
import {
  CleaningMethodsFooter,
  type CleaningDemoItem,
} from "./CleaningMethodsFooter";

const PATTERN_CLEANING_DEMOS: CleaningDemoItem[] = [
  {
    id: "pt-iso",
    title: "1. Tarix Sətrindən İl, Ay və Gün Çıxarışı (trim + split)",
    column: "Tarix",
    code: `function parseIsoParts(tarix) {
  const [il, ay, gun] = String(tarix).trim().split("-");
  return { il: Number(il), ay_no: Number(ay), ay_gun: \`\${ay}-\${gun}\` };
}`,
    samples: [" 2025-11-29 ", "2024-12-01", "2025-07-01"],
    run: (v) => {
      const [il, ay, gun] = String(v).trim().split("-");
      return JSON.stringify({
        il: Number(il),
        ay_no: Number(ay),
        ay_gun: `${ay}-${gun}`,
      });
    },
  },
  {
    id: "pt-weekday",
    title: "2. Həftəgünü və Həftəsonu Təsnifatı (Date.UTC + getUTCDay)",
    column: "dim_tarix",
    code: `function getWeekdayType(tarix) {
  const dt = new Date(String(tarix).trim() + "T00:00:00Z");
  const d = dt.getUTCDay(); // 0 = Bazar, 6 = Şənbə
  return d === 0 || d === 6 ? "Həftəsonu" : "Həftəiçi";
}`,
    samples: ["2025-03-08", "2024-03-08", "2025-11-26", "2025-11-29"],
    run: (v) => {
      const dt = new Date(String(v).trim() + "T00:00:00Z");
      const d = dt.getUTCDay();
      const names = ["Bazar", "B.e", "Ç.a", "Çər", "C.a", "Cümə", "Şənbə"];
      return JSON.stringify({
        gun: names[d] || "—",
        tip: d === 0 || d === 6 ? "Həftəsonu" : "Həftəiçi",
      });
    },
  },
  {
    id: "pt-retlag",
    title: "3. Gecikmiş Qaytarma Ayının Tapılması (slice)",
    column: "qaytarma_tarixi",
    code: `function getReturnMonth(qaytarmaTarixi) {
  const ym = String(qaytarmaTarixi).trim().slice(0, 7);
  return { qaytarma_ayi: ym, ay_no: Number(ym.slice(5, 7)) };
}`,
    samples: ["2025-12-04", "2025-09-18", "2024-12-12"],
    run: (v) => {
      const ym = String(v).trim().slice(0, 7);
      return JSON.stringify({ qaytarma_ayi: ym, ay_no: Number(ym.slice(5, 7)) });
    },
  },
  {
    id: "pt-window",
    title: "4. Bayram Pəncərəsinin Yoxlanması (slice + range)",
    column: "ay-gün",
    code: `function getHolidayTag(tarix) {
  const md = String(tarix).trim().slice(5, 10);
  if (md >= "03-15" && md <= "03-26") return "Novruz";
  if (md >= "07-01" && md <= "07-20") return "Yay Endirimi";
  if (md >= "11-24" && md <= "12-01") return "Black Friday";
  return "Adi gün";
}`,
    samples: ["2025-11-26", "2025-07-10", "2024-03-20", "2024-02-21"],
    run: (v) => {
      const md = String(v).trim().slice(5, 10);
      if (md >= "03-15" && md <= "03-26") return "Novruz";
      if (md >= "07-01" && md <= "07-20") return "Yay Endirimi";
      if (md >= "11-24" && md <= "12-01") return "Black Friday";
      return "Adi gün";
    },
  },
];

const dailyChartConfig: ChartConfig = {
  satis2024: { label: "2024 Gündəlik Satış", color: "var(--chart-3)" },
  satis2025: { label: "2025 Gündəlik Satış", color: "var(--chart-1)" },
};

const holidayDiffConfig: ChartConfig = {
  diff2024: { label: "2024 Sapma (%)", color: "var(--chart-3)" },
  diff2025: { label: "2025 Sapma (%)", color: "var(--chart-1)" },
};

const bfChartConfig: ChartConfig = {
  xalis_satis: { label: "Gündəlik Satış (₼)", color: "var(--chart-1)" },
  marja: { label: "Marja (%)", color: "var(--chart-2)" },
};

const weekdayChartConfig: ChartConfig = {
  avg2024: { label: "2024 Orta Gün", color: "var(--chart-3)" },
  avg2025: { label: "2025 Orta Gün", color: "var(--chart-1)" },
};

const returnLagChartConfig: ChartConfig = {
  xalis_satis: { label: "Aylıq Satış", color: "var(--chart-3)" },
  qaytarma_sayi: { label: "Qaytarılan Ədəd (Tarixə görə)", color: "var(--chart-1)" },
};

type PeriodRangeKey = "all" | "q1" | "q2" | "q3" | "q4" | "nov";

interface HolidaySpec {
  id: string;
  label: string;
  shortLabel: string;
  periodLabel: string;
  match24: (r: DailySeriesRow) => boolean;
  match25: (r: DailySeriesRow) => boolean;
  note: string;
}

const HOLIDAY_SPECS: HolidaySpec[] = [
  {
    id: "newyear-after",
    label: "Yeni il sonrası (01–05 Yan)",
    shortLabel: "01–05 Yan",
    periodLabel: "01–05 Yan",
    match24: (r) => r.tarix >= "2024-01-01" && r.tarix <= "2024-01-05",
    match25: (r) => r.tarix >= "2025-01-01" && r.tarix <= "2025-01-05",
    note: "Bayramdan sonra tələbat soyuyur; endirim olmadığı üçün marja ~30% zirvəsindədir.",
  },
  {
    id: "valentine",
    label: "14 Fevral (Sevgililər)",
    shortLabel: "14 Fev",
    periodLabel: "14 Fev",
    match24: (r) => r.tarix === "2024-02-14",
    match25: (r) => r.tarix === "2025-02-14",
    note: "Kampaniya açılmadığı üçün satış il ortasından ~20% aşağı qalıb.",
  },
  {
    id: "march8",
    label: "8 Mart (Qadınlar günü)",
    shortLabel: "8 Mar",
    periodLabel: "08 Mar",
    match24: (r) => r.tarix === "2024-03-08",
    match25: (r) => r.tarix === "2025-03-08",
    note: "2024-də Cümə (-23.0%), 2025-də Şənbə gününə düşdüyü üçün +11.5% sıçrayıb.",
  },
  {
    id: "novruz",
    label: "Novruz (15–26 Mar)",
    shortLabel: "Novruz",
    periodLabel: "15–26 Mar",
    match24: (r) => r.tarix >= "2024-03-15" && r.tarix <= "2024-03-26",
    match25: (r) => r.tarix >= "2025-03-15" && r.tarix <= "2025-03-26",
    note: "15%-lik kampaniya ilə hər iki ildə +14%–15% stabil artım.",
  },
  {
    id: "may",
    label: "May bayramları (09 & 28 May)",
    shortLabel: "09 & 28 May",
    periodLabel: "09, 28 May",
    match24: (r) => r.tarix === "2024-05-09" || r.tarix === "2024-05-28",
    match25: (r) => r.tarix === "2025-05-09" || r.tarix === "2025-05-28",
    note: "Kampaniyasız rəsmi tətillərdə müştəri aktivliyi -27% / -33.5% düşür.",
  },
  {
    id: "june",
    label: "İyun tətilləri (15–26 İyn)",
    shortLabel: "15–26 İyn",
    periodLabel: "15–26 İyn",
    match24: (r) => r.tarix >= "2024-06-15" && r.tarix <= "2024-06-26",
    match25: (r) => r.tarix >= "2025-06-15" && r.tarix <= "2025-06-26",
    note: "Yay tətili başlanğıcında yüngül (-5% / -7%) passivlik.",
  },
  {
    id: "july",
    label: "İyul Yay endirimi (01–20 İyl)",
    shortLabel: "Yay End.",
    periodLabel: "01–20 İyl",
    match24: (r) => r.tarix >= "2024-07-01" && r.tarix <= "2024-07-20",
    match25: (r) => r.tarix >= "2025-07-01" && r.tarix <= "2025-07-20",
    note: "2024-də yox idi (-7.9%); 2025-də açılan Yay endirimi +29.4% (aylıq +48.7% YoY) verib.",
  },
  {
    id: "b2s",
    label: "Məktəbə qayıdış (19 Avq–15 Sen)",
    shortLabel: "Məktəb",
    periodLabel: "19 Avq–15 Sen",
    match24: (r) => r.tarix >= "2024-08-19" && r.tarix <= "2024-09-15",
    match25: (r) => r.tarix >= "2025-08-19" && r.tarix <= "2025-09-15",
    note: "Ümumi mağazada +2–8% görünsə də, Uşaq Geyimində +339%–345% sıçrayış yaradır.",
  },
  {
    id: "nov8",
    label: "8 Noyabr (Zəfər Günü)",
    shortLabel: "8 Noy",
    periodLabel: "08 Noy",
    match24: (r) => r.tarix === "2024-11-08",
    match25: (r) => r.tarix === "2025-11-08",
    note: "2025-də Şənbə gününə düşdüyü üçün bayram + həftəsonu piki (+21.7%) birləşib.",
  },
  {
    id: "nov11",
    label: "11.11 (11 Noyabr)",
    shortLabel: "11.11",
    periodLabel: "11 Noy",
    match24: (r) => r.tarix === "2024-11-11",
    match25: (r) => r.tarix === "2025-11-11",
    note: "Satış ~2× artsa da, Elektronika marjası 1.2%–3.3% səviyyəsinə enir.",
  },
  {
    id: "bf",
    label: "Black Friday həftəsi",
    shortLabel: "Black Fri",
    periodLabel: "24 Noy–01 Dek",
    match24: (r) => r.tarix >= "2024-11-25" && r.tarix <= "2024-12-01",
    match25: (r) => r.tarix >= "2025-11-24" && r.tarix <= "2025-11-30",
    note: "Rekord dövriyyə, lakin 24 & 26 Noy 2025-də mənfi marja (-0.2%, -0.9%) və təqvim sürüşməsi.",
  },
  {
    id: "newyear-eve",
    label: "Yeni il ərəfəsi (20–31 Dek)",
    shortLabel: "20–31 Dek",
    periodLabel: "20–31 Dek",
    match24: (r) => r.tarix >= "2024-12-20" && r.tarix <= "2024-12-31",
    match25: (r) => r.tarix >= "2025-12-20" && r.tarix <= "2025-12-31",
    note: "10% endirimlə həm +30%–47% artım, həm ~24% sağlam marja qorunur.",
  },
];

interface TimelineMilestone {
  id: string;
  short: string;
  dateRange: string;
  tag: string;
  variant: "default" | "secondary" | "destructive" | "warning" | "success";
  title: string;
  description: string;
  rangeFilter: PeriodRangeKey;
  metrics: { label: string; value: string; sub: string; highlight?: "danger" | "success" | "warn" }[];
  insight: string;
}

function summarizeDays(rows: DailySeriesRow[], annualAvg: number) {
  if (!rows.length) {
    return { avg: 0, diffPct: 0, marja: 0, total: 0, elMarja: 0 };
  }
  const total = rows.reduce((a, b) => a + b.xalis_satis, 0);
  const profit = rows.reduce((a, b) => a + b.menfeet, 0);
  const elSales = rows.reduce((a, b) => a + b.el_xalis_satis, 0);
  const elProfit = rows.reduce((a, b) => a + b.el_menfeet, 0);
  const avg = total / rows.length;
  const diffPct = annualAvg > 0 ? ((avg / annualAvg) - 1) * 100 : 0;
  const marja = total > 0 ? (profit / total) * 100 : 0;
  const elMarja = elSales > 0 ? (elProfit / elSales) * 100 : 0;
  return { avg, diffPct, marja, total, elMarja };
}

export function PatternsTab({
  data,
  filters,
}: {
  data: DashboardData;
  filters: GlobalFilters;
}) {
  const [timelineIdx, setTimelineIdx] = React.useState(0);
  const [showAllTimeline, setShowAllTimeline] = React.useState(false);
  const [rangeKey, setRangeKey] = React.useState<PeriodRangeKey>("all");

  const daily = data.daily_series ?? [];

  // Annual baselines from daily_series
  const baselines = React.useMemo(() => {
    const y24 = daily.filter((r) => r.il === 2024);
    const y25 = daily.filter((r) => r.il === 2025);
    const avg24 =
      y24.length > 0
        ? y24.reduce((a, b) => a + b.xalis_satis, 0) / y24.length
        : 0;
    const avg25 =
      y25.length > 0
        ? y25.reduce((a, b) => a + b.xalis_satis, 0) / y25.length
        : 0;

    const top25 = y25.slice().sort((a, b) => b.xalis_satis - a.xalis_satis)[0];
    const top24 = y24.slice().sort((a, b) => b.xalis_satis - a.xalis_satis)[0];
    const bot24 = y24.slice().sort((a, b) => a.xalis_satis - b.xalis_satis)[0];
    const bot25 = y25.slice().sort((a, b) => a.xalis_satis - b.xalis_satis)[0];
    const lossDays = daily.filter((r) => r.menfeet < 0);

    return { avg24, avg25, top24, top25, bot24, bot25, lossDays };
  }, [daily]);

  // Holiday comparison rows
  const holidayRows = React.useMemo(() => {
    return HOLIDAY_SPECS.map((sp) => {
      const r24 = daily.filter(sp.match24);
      const r25 = daily.filter(sp.match25);
      const s24 = summarizeDays(r24, baselines.avg24);
      const s25 = summarizeDays(r25, baselines.avg25);
      return {
        ...sp,
        s24,
        s25,
        diff2024: Number(s24.diffPct.toFixed(1)),
        diff2025: Number(s25.diffPct.toFixed(1)),
      };
    });
  }, [daily, baselines]);

  // Weekday vs Weekend summary (respects all 4 global filters)
  const weekdayData = React.useMemo(() => {
    const names = ["", "B.e", "Ç.a", "Çər", "C.a", "Cümə", "Şənbə", "Bazar"];
    const byDay = Array.from({ length: 7 }, (_, i) => ({
      hefte_gunu: i + 1,
      gun: names[i + 1],
      hefte_sonu: i + 1 >= 6 ? 1 : 0,
      s24: 0,
      d24: 52,
      s25: 0,
      d25: 52,
    }));

    const dayCountSeen = { 2024: new Map<number, number>(), 2025: new Map<number, number>() };
    for (const w of data.weekday_cube ?? []) {
      if (filters.year !== "all" && String(w.il) !== filters.year) continue;
      if (filters.channel !== "all" && w.kanal !== filters.channel) continue;
      if (filters.branch !== "all" && w.filial_kodu !== filters.branch) continue;
      if (filters.category !== "all" && w.kateqoriya !== filters.category) continue;
      const slot = byDay[w.hefte_gunu - 1];
      if (!slot) continue;
      if (w.il === 2024) {
        slot.s24 += w.xalis_satis;
        dayCountSeen[2024].set(w.hefte_gunu, w.gun_sayi);
      } else {
        slot.s25 += w.xalis_satis;
        dayCountSeen[2025].set(w.hefte_gunu, w.gun_sayi);
      }
    }

    const chart = byDay.map((d) => {
      const c24 = dayCountSeen[2024].get(d.hefte_gunu) || 52;
      const c25 = dayCountSeen[2025].get(d.hefte_gunu) || 52;
      return {
        gun: d.gun,
        hefte_sonu: d.hefte_sonu,
        avg2024: Math.round(d.s24 / c24),
        avg2025: Math.round(d.s25 / c25),
      };
    });

    // Aggregate weekday vs weekend true daily average under active filters
    let wkySum = 0;
    let wkyDays = 0;
    let wkdSum = 0;
    let wkdDays = 0;
    const yearsIncluded =
      filters.year === "all" ? [2024, 2025] : [Number(filters.year)];

    for (const d of byDay) {
      for (const yr of yearsIncluded) {
        const val = yr === 2024 ? d.s24 : d.s25;
        const cnt = dayCountSeen[yr as 2024 | 2025].get(d.hefte_gunu) || (yr === 2024 ? 52 : 52);
        if (d.hefte_sonu === 1) {
          wkdSum += val;
          wkdDays += cnt;
        } else {
          wkySum += val;
          wkyDays += cnt;
        }
      }
    }
    const weekdayAvg = wkyDays > 0 ? wkySum / wkyDays : 0;
    const weekendAvg = wkdDays > 0 ? wkdSum / wkdDays : 0;
    const liftPct = weekdayAvg > 0 ? ((weekendAvg / weekdayAvg) - 1) * 100 : 0;

    return { chart, weekdayAvg, weekendAvg, liftPct };
  }, [data.weekday_cube, filters]);

  // Monthly Sales vs Actual Return-Date Lag (respects all 4 global filters)
  const returnLagSeries = React.useMemo(() => {
    const months = [
      "Yan", "Fev", "Mar", "Apr", "May", "İyn",
      "İyl", "Avq", "Sen", "Okt", "Noy", "Dek",
    ];
    const yearsIncluded =
      filters.year === "all" ? [2024, 2025] : [Number(filters.year)];
    const out: {
      label: string;
      xalis_satis: number;
      qaytarma_sayi: number;
      qaytarma_meblegi: number;
    }[] = [];

    for (const yr of yearsIncluded) {
      for (let ay = 1; ay <= 12; ay++) {
        const salesRows = data.monthly_cube.filter((r) => {
          if (r.il !== yr || r.ay_no !== ay) return false;
          if (filters.channel !== "all" && r.kanal !== filters.channel) return false;
          if (filters.branch !== "all" && r.filial_kodu !== filters.branch) return false;
          if (filters.category !== "all" && r.kateqoriya !== filters.category) return false;
          return true;
        });
        const retRows = (data.return_lag_cube ?? []).filter((r) => {
          if (r.il !== yr || r.ay_no !== ay) return false;
          if (filters.channel !== "all" && r.kanal !== filters.channel) return false;
          if (filters.branch !== "all" && r.filial_kodu !== filters.branch) return false;
          if (filters.category !== "all" && r.kateqoriya !== filters.category) return false;
          return true;
        });
        out.push({
          label: `${months[ay - 1]} ${String(yr).slice(2)}`,
          xalis_satis: Math.round(
            salesRows.reduce((a, b) => a + b.xalis_satis, 0)
          ),
          qaytarma_sayi: retRows.reduce((a, b) => a + b.qaytarma_sayi, 0),
          qaytarma_meblegi: Math.round(
            retRows.reduce((a, b) => a + b.qaytarma_meblegi, 0)
          ),
        });
      }
    }

    const topLag = out
      .slice()
      .sort((a, b) => b.qaytarma_sayi - a.qaytarma_sayi)[0];
    return { series: out, topLag };
  }, [data.monthly_cube, data.return_lag_cube, filters]);

  // 365-day overlay chart (2024 vs 2025 by MM-DD)
  const dailyOverlaySeries = React.useMemo(() => {
    const byMd = new Map<
      string,
      { md: string; ay_no: number; satis2024: number | null; satis2025: number | null }
    >();
    for (const r of daily) {
      const md = r.tarix.slice(5, 10);
      if (!byMd.has(md)) {
        byMd.set(md, { md, ay_no: r.ay_no, satis2024: null, satis2025: null });
      }
      const slot = byMd.get(md)!;
      if (r.il === 2024) slot.satis2024 = Math.round(r.xalis_satis);
      else slot.satis2025 = Math.round(r.xalis_satis);
    }

    return Array.from(byMd.values())
      .filter((d) => {
        if (rangeKey === "q1") return d.ay_no >= 1 && d.ay_no <= 3;
        if (rangeKey === "q2") return d.ay_no >= 4 && d.ay_no <= 6;
        if (rangeKey === "q3") return d.ay_no >= 7 && d.ay_no <= 9;
        if (rangeKey === "q4") return d.ay_no >= 10 && d.ay_no <= 12;
        if (rangeKey === "nov") return d.md >= "11-01" && d.md <= "12-05";
        return true;
      })
      .sort((a, b) => a.md.localeCompare(b.md));
  }, [daily, rangeKey]);

  // Black Friday 2025 week daily chart
  const bfWeek2025 = React.useMemo(() => {
    return daily
      .filter((r) => r.tarix >= "2025-11-24" && r.tarix <= "2025-11-30")
      .map((r) => ({
        gun: r.tarix.slice(8, 10) + " Noy",
        xalis_satis: Math.round(r.xalis_satis),
        marja:
          r.xalis_satis > 0
            ? Number(((r.menfeet / r.xalis_satis) * 100).toFixed(2))
            : 0,
        elMarja:
          r.el_xalis_satis > 0
            ? Number(((r.el_menfeet / r.el_xalis_satis) * 100).toFixed(1))
            : 0,
      }));
  }, [daily]);

  // Build 9 chronological Timeline Milestones directly from computed data
  const milestones: TimelineMilestone[] = React.useMemo(() => {
    const getH = (id: string) => holidayRows.find((h) => h.id === id)!;
    const nyA = getH("newyear-after");
    const val = getH("valentine");
    const m8 = getH("march8");
    const novruz = getH("novruz");
    const may = getH("may");
    const july = getH("july");
    const b2s = getH("b2s");
    const n8 = getH("nov8");
    const n11 = getH("nov11");
    const bf = getH("bf");
    const nye = getH("newyear-eve");

    // Back-to-school Uşaq Geyim lift
    const b2sRows24 = daily.filter((r) => r.il === 2024);
    const b2sIn24 = b2sRows24.filter((r) => r.tarix >= "2024-08-19" && r.tarix <= "2024-09-15");
    const b2sOut24 = b2sRows24.filter((r) => r.tarix < "2024-08-19" || r.tarix > "2024-09-15");
    const uLift24 =
      (b2sIn24.reduce((a, b) => a + b.usaq_geyim_satis, 0) / Math.max(b2sIn24.length, 1)) /
        Math.max(b2sOut24.reduce((a, b) => a + b.usaq_geyim_satis, 0) / Math.max(b2sOut24.length, 1), 1) -
      1;

    const b2sRows25 = daily.filter((r) => r.il === 2025);
    const b2sIn25 = b2sRows25.filter((r) => r.tarix >= "2025-08-19" && r.tarix <= "2025-09-15");
    const b2sOut25 = b2sRows25.filter((r) => r.tarix < "2025-08-19" || r.tarix > "2025-09-15");
    const uLift25 =
      (b2sIn25.reduce((a, b) => a + b.usaq_geyim_satis, 0) / Math.max(b2sIn25.length, 1)) /
        Math.max(b2sOut25.reduce((a, b) => a + b.usaq_geyim_satis, 0) / Math.max(b2sOut25.length, 1), 1) -
      1;

    const dec24Total = daily
      .filter((r) => r.il === 2024 && r.ay_no === 12)
      .reduce((a, b) => a + b.xalis_satis, 0);
    const dec25Total = daily
      .filter((r) => r.il === 2025 && r.ay_no === 12)
      .reduce((a, b) => a + b.xalis_satis, 0);
    const decDiff = dec24Total > 0 ? ((dec25Total / dec24Total) - 1) * 100 : 0;

    return [
      {
        id: "overview",
        short: "Ümumi",
        dateRange: "2024 – 2025 · 731 Gün",
        tag: "Əsas Dinamika",
        variant: "default",
        title: "Bayram Yox, Aktiv Kampaniya İdarə Edir",
        description:
          "2024 və 2025 illəri üzrə gündəlik satış ritmi göstərir ki, TexnoModa müştərisi təqvim tarixinə deyil, endirim elanına və həftəsonu alış-verişinə reaksiya verir.",
        rangeFilter: "all",
        metrics: [
          { label: "2024 Orta Gün", value: formatAZN(baselines.avg24), sub: "İllik baza" },
          {
            label: "2025 Orta Gün",
            value: formatAZN(baselines.avg25),
            sub: `${formatPct(((baselines.avg25 / Math.max(baselines.avg24, 1)) - 1) * 100, true)} YoY`,
            highlight: "success",
          },
          {
            label: "Həftəsonu Effekti",
            value: formatPct(weekdayData.liftPct, true),
            sub: `${formatAZN(weekdayData.weekendAvg)} vs ${formatAZN(weekdayData.weekdayAvg)}`,
          },
          {
            label: "Ən Yüksək Pik",
            value: baselines.top25 ? formatAZN(baselines.top25.xalis_satis) : "—",
            sub: baselines.top25?.tarix ?? "",
            highlight: "warn",
          },
        ],
        insight:
          "Kampaniya olmayan rəsmi bayramlarda (May, Fevral) satış il ortasından 20%–33% aşağı düşür; həftəsonları isə həftəiçindən orta hesabla 32.1% daha yüksəkdir.",
      },
      {
        id: "jan-feb",
        short: "Yan–Fev",
        dateRange: "01 Yan – 21 Fev",
        tag: "Tələbat Soyuması",
        variant: "warning",
        title: "Yeni İl Sonrası Eniş və İlin Ən Zəif Günləri",
        description:
          "Yanvarın ilk 5 günündə bayram sonrası kəskin soyuma yaşanır; kampaniya açılmayan 14 Fevral və Fevral sonu həftəiçi günləri ilin dibini formalaşdırır.",
        rangeFilter: "q1",
        metrics: [
          {
            label: "01–05 Yan (24/25)",
            value: `${formatAZN(nyA.s24.avg, true)} / ${formatAZN(nyA.s25.avg, true)}`,
            sub: `${formatPct(nyA.diff2024)} / ${formatPct(nyA.diff2025)}`,
            highlight: "warn",
          },
          {
            label: "14 Fevral (24/25)",
            value: `${formatAZN(val.s24.avg, true)} / ${formatAZN(val.s25.avg, true)}`,
            sub: `${formatPct(val.diff2024)} / ${formatPct(val.diff2025)}`,
            highlight: "danger",
          },
          {
            label: "2024 Ən Zəif Gün",
            value: baselines.bot24 ? formatAZN(baselines.bot24.xalis_satis) : "—",
            sub: baselines.bot24?.tarix ?? "",
          },
          {
            label: "Dövr Marjası",
            value: `${nyA.s25.marja.toFixed(1)}% – ${val.s24.marja.toFixed(1)}%`,
            sub: "Endirimsiz yüksək marja",
            highlight: "success",
          },
        ],
        insight:
          "Endirim kampaniyası olmadığı üçün dövriyyə il ortasından 10%–26% geri qalsa da, məhz bu dövr 29%–31% ilə ilin ən yüksək mənfəət marjasını verir.",
      },
      {
        id: "march",
        short: "Mart",
        dateRange: "08 Mar – 26 Mar",
        tag: "Həftəgünü + Kampaniya",
        variant: "secondary",
        title: "8 Mart Həftəgünü Fərqi və Novruz Stabilliyi",
        description:
          "8 Mart 2024-də Cümə gününə düşdüyü üçün il ortasından -23% azalıb; 2025-də Şənbə gününə düşməsi ilə +11.5% yüksəlib. Novruz (15%) isə hər iki ildə sabit artım yaradıb.",
        rangeFilter: "q1",
        metrics: [
          {
            label: "8 Mart 2024 (Cümə)",
            value: formatAZN(m8.s24.avg),
            sub: formatPct(m8.diff2024),
            highlight: "danger",
          },
          {
            label: "8 Mart 2025 (Şənbə)",
            value: formatAZN(m8.s25.avg),
            sub: formatPct(m8.diff2025, true),
            highlight: "success",
          },
          {
            label: "Novruz (15–26 Mar)",
            value: `${formatAZN(novruz.s24.avg, true)} / ${formatAZN(novruz.s25.avg, true)}`,
            sub: `${formatPct(novruz.diff2024, true)} / ${formatPct(novruz.diff2025, true)}`,
            highlight: "success",
          },
          {
            label: "Novruz Marjası",
            value: `${novruz.s24.marja.toFixed(1)}% / ${novruz.s25.marja.toFixed(1)}%`,
            sub: "15% endirim kampaniyası",
          },
        ],
        insight:
          "Eyni kampaniyasız bayram (8 Mart) Cümədən Şənbəyə keçəndə +34.5 faiz bəndi fərq yaradıb — bu, həftəsonu ritminin gücünü təsdiqləyir.",
      },
      {
        id: "may-jun",
        short: "May–İyn",
        dateRange: "09 May – 26 İyn",
        tag: "Kampaniyasız Tətil",
        variant: "warning",
        title: "May Bayramlarında -33.5% Eniş: Tətil Passivliyi",
        description:
          "9 May və 28 May tətillərində insanlar mağazaya və sayta daha az daxil olur. Kampaniya açılmadıqda rəsmi tətil günləri satış artırmır.",
        rangeFilter: "q2",
        metrics: [
          {
            label: "May 2024 (09 & 28)",
            value: formatAZN(may.s24.avg),
            sub: `${formatPct(may.diff2024)} vs il ortası`,
            highlight: "danger",
          },
          {
            label: "May 2025 (09 & 28)",
            value: formatAZN(may.s25.avg),
            sub: `${formatPct(may.diff2025)} vs il ortası`,
            highlight: "warn",
          },
          {
            label: "May Marjası",
            value: `${may.s24.marja.toFixed(1)}% / ${may.s25.marja.toFixed(1)}%`,
            sub: "İlin zirvə marjası",
            highlight: "success",
          },
          {
            label: "İyun Tətili (15–26)",
            value: `${formatPct(getH("june").diff2024)} / ${formatPct(getH("june").diff2025)}`,
            sub: "Yüngül yay passivliyi",
          },
        ],
        insight:
          "May tətillərində satış -27% ilə -33.5% arası enir. Tətil günlərində dövriyyə istənilirsə, hədəfli mini-kampaniya şərtdir.",
      },
      {
        id: "july",
        short: "İyul",
        dateRange: "01 İyl – 20 İyl",
        tag: "2025 Yay Anomaliyası",
        variant: "success",
        title: "İyul Yay Endirimi: Dövriyyədə +48.7% YoY Sıçrayış",
        description:
          "2024-də İyul kampaniyasız sakit ay idi; 2025-də 1–20 İyul tarixlərində Geyim fokuslu Yay endirimi açılması ayı rekord səviyyəyə çıxardı.",
        rangeFilter: "q3",
        metrics: [
          {
            label: "01–20 İyl 2024 (Yox)",
            value: formatAZN(july.s24.avg),
            sub: `${formatPct(july.diff2024)} · Marja ${july.s24.marja.toFixed(1)}%`,
          },
          {
            label: "01–20 İyl 2025 (Aktiv)",
            value: formatAZN(july.s25.avg),
            sub: `${formatPct(july.diff2025, true)} · Marja ${july.s25.marja.toFixed(1)}%`,
            highlight: "success",
          },
          {
            label: "İyul Aylıq YoY",
            value: "+48.7%",
            sub: "1.48M ₼ → 2.20M ₼",
            highlight: "success",
          },
          {
            label: "Kampaniya Marjası",
            value: `${july.s25.marja.toFixed(1)}%`,
            sub: "Sağlam Geyim fokuslu",
          },
        ],
        insight:
          "Yay endirimi Black Friday kimi marjanı sıfırlamadan (27.5% marja qorunub) İyul dövriyyəsini demək olar ki, 1.5 dəfə artırıb.",
      },
      {
        id: "aug-sep",
        short: "Avq–Sen",
        dateRange: "19 Avq – 30 Sen",
        tag: "Seqment & Qaytarma #1",
        variant: "secondary",
        title: "Məktəbə Qayıdışda Uşaq Geyimi Sıçrayışı & Sentyabr Qaytarma Piki",
        description:
          "Ümumi mağaza səviyyəsində sakit görünən Məktəbə qayıdış dövrü Uşaq Geyimi seqmentini 4.4× böyüdür; ardınca Sentyabrda gecikmiş qaytarma dalğası gəlir.",
        rangeFilter: "q3",
        metrics: [
          {
            label: "Ümumi Mağaza (24/25)",
            value: `${formatPct(b2s.diff2024, true)} / ${formatPct(b2s.diff2025, true)}`,
            sub: "19 Avq – 15 Sen",
          },
          {
            label: "Geyim > Uşaq Sıçrayışı",
            value: `${formatPct(uLift24 * 100, true)} / ${formatPct(uLift25 * 100, true)}`,
            sub: "Hədəf seqment partlayışı",
            highlight: "success",
          },
          {
            label: "2025 Ən Zəif Gün",
            value: baselines.bot25 ? formatAZN(baselines.bot25.xalis_satis) : "—",
            sub: baselines.bot25?.tarix ?? "",
            highlight: "warn",
          },
          {
            label: "Sentyabr Qaytarması",
            value: "463 ədəd (2025)",
            sub: "70,487 ₼ · 2024: 347 ədəd",
            highlight: "danger",
          },
        ],
        insight:
          "Sentyabr sonu 2025-in ən zəif gününə (25,233 ₼) şahidlik edərkən, Məktəbə qayıdış alışlarının ölçü/uyğunluq qaytarmaları Sentyabrda zirvəyə qalxır.",
      },
      {
        id: "nov-11",
        short: "8–11 Noy",
        dateRange: "08 Noy – 11 Noy",
        tag: "Marja Sıxılması",
        variant: "warning",
        title: "Zəfər Günü & 11.11: Satış 2×, Elektronika Marjası 1.2%",
        description:
          "8 Noyabr 2025 Şənbə gününə düşdüyü üçün +21.7% yüksəlib. 11.11 tək gündə 103k–107k ₼ satış gətirsə də, Elektronikada marja 1.2%–3.3%-ə çökür.",
        rangeFilter: "nov",
        metrics: [
          {
            label: "8 Noyabr (24/25)",
            value: `${formatAZN(n8.s24.avg, true)} / ${formatAZN(n8.s25.avg, true)}`,
            sub: `${formatPct(n8.diff2024, true)} / ${formatPct(n8.diff2025, true)}`,
          },
          {
            label: "11.11 Satış (24/25)",
            value: `${formatAZN(n11.s24.avg, true)} / ${formatAZN(n11.s25.avg, true)}`,
            sub: `${formatPct(n11.diff2024, true)} / ${formatPct(n11.diff2025, true)}`,
            highlight: "success",
          },
          {
            label: "11.11 Ümumi Marja",
            value: `${n11.s24.marja.toFixed(1)}% / ${n11.s25.marja.toFixed(1)}%`,
            sub: "Geyim balanslaşdırır",
          },
          {
            label: "11.11 Elektronika Marja",
            value: `${n11.s24.elMarja.toFixed(1)}% / ${n11.s25.elMarja.toFixed(1)}%`,
            sub: "Sıfır mənfəət həddi",
            highlight: "danger",
          },
        ],
        insight:
          "11.11 kampaniyası Elektronika kateqoriyasında marjanı kritik həddə sıxaraq 2 həftə sonra yaşanacaq Black Friday zərərinin ilkin xəbərçisi olur.",
      },
      {
        id: "black-friday",
        short: "Black Fri",
        dateRange: "24 Noy – 01 Dek",
        tag: "Kritik Zərər Anomaliyası",
        variant: "destructive",
        title: "Black Friday: Rekord Dövriyyə, Mənfi Mənfəət & Təqvim Sürüşməsi",
        description:
          "2025 BF həftəsində 24 və 26 Noyabrda şirkət zərərlə işləyib; 2024-də BF-in son günü (1 Dekabr) Dekabra düşdüyü üçün Dekabr 2025 süni aşağı görünür.",
        rangeFilter: "nov",
        metrics: [
          {
            label: "2024 & 2025 Pik",
            value: `${formatAZN(baselines.top24?.xalis_satis ?? 0, true)} / ${formatAZN(baselines.top25?.xalis_satis ?? 0, true)}`,
            sub: `${baselines.top24?.tarix} & ${baselines.top25?.tarix}`,
            highlight: "warn",
          },
          {
            label: "2025 Zərər Günləri",
            value: `${baselines.lossDays.length} gün (<0%)`,
            sub: "24 Noy (-0.2%) & 26 Noy (-0.9%)",
            highlight: "danger",
          },
          {
            label: "Elektronika BF Marja",
            value: `${bf.s24.elMarja.toFixed(1)}% / ${bf.s25.elMarja.toFixed(1)}%`,
            sub: "30% endirim maya altındadır",
            highlight: "danger",
          },
          {
            label: "Dekabr Təqvim Sürüşməsi",
            value: formatPct(decDiff, true),
            sub: "2024-12-01 (191k ₼) təsiri",
          },
        ],
        insight:
          "Adi gündə ~20.6% marjası olan Elektronikaya 30% BF endirimi verilməsi birbaşa zərər yaradıb. Dekabr 2025-in -7.7% görünməsi isə 2024 BF-in 1 Dekabra keçməsidir.",
      },
      {
        id: "dec-summary",
        short: "Dek & Yekun",
        dateRange: "20–31 Dek · Yekun",
        tag: "Optimal Model & Qaytarma #2",
        variant: "success",
        title: "Yeni İl (10%) Modeli & Dekabr Qaytarma Zirvəsi",
        description:
          "Dekabrın son 12 günündə 10%-lik Yeni il endirimi həm güclü artım, həm 24% marja saxlayır; Noyabr kampaniya alışları isə Dekabrda ilin ən böyük qaytarma dalğasını yaradır.",
        rangeFilter: "q4",
        metrics: [
          {
            label: "Yeni İl (20–31 Dek)",
            value: `${formatAZN(nye.s24.avg, true)} / ${formatAZN(nye.s25.avg, true)}`,
            sub: `${formatPct(nye.diff2024, true)} / ${formatPct(nye.diff2025, true)}`,
            highlight: "success",
          },
          {
            label: "Yeni İl Marjası",
            value: `${nye.s24.marja.toFixed(1)}% / ${nye.s25.marja.toFixed(1)}%`,
            sub: "BF-dən ~16× yüksək marja",
            highlight: "success",
          },
          {
            label: "Dekabr Qaytarması",
            value: "509 ədəd (2025)",
            sub: "92,611 ₼ · 2024: 428 / 86k",
            highlight: "danger",
          },
          {
            label: "Optimal Endirim",
            value: "10% – 25%",
            sub: "Elektronikada max 15%",
          },
        ],
        insight:
          "Strateji tövsiyə: Black Friday-də Elektronikanı 30% endirimdən çıxarıb max 15% həddinə salmaq, Yay endirimi və Yeni il 10% modelini gücləndirmək lazımdır.",
      },
    ];
  }, [daily, holidayRows, baselines, weekdayData]);

  const activeMilestone = milestones[timelineIdx] || milestones[0];

  const handleSelectMilestone = (idx: number) => {
    setTimelineIdx(idx);
    setRangeKey(milestones[idx]?.rangeFilter ?? "all");
    setShowAllTimeline(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Orta Gündəlik Satış
            </CardDescription>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatAZN(baselines.avg25)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              2024: {formatAZN(baselines.avg24)} (
              {formatPct(
                ((baselines.avg25 / Math.max(baselines.avg24, 1)) - 1) * 100,
                true
              )}
              )
            </p>
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Həftəsonu Effekti
            </CardDescription>
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {formatPct(weekdayData.liftPct, true)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Şən–Baz: {formatAZN(weekdayData.weekendAvg)} vs{" "}
              {formatAZN(weekdayData.weekdayAvg)}
            </p>
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Pik &amp; Zərər Anomaliyası
            </CardDescription>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {baselines.top25 ? formatAZN(baselines.top25.xalis_satis) : "—"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {baselines.top25?.tarix} • {baselines.lossDays.length} gün mənfi
              mənfəət
            </p>
          </CardContent>
        </Card>

        <Card className="py-4 gap-2">
          <CardHeader className="px-4 flex flex-row items-center justify-between">
            <CardDescription className="text-xs font-medium">
              Gecikmiş Qaytarma Piki
            </CardDescription>
            <RotateCcw className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-2xl font-bold tracking-tight">
              {returnLagSeries.topLag
                ? `${formatNumber(returnLagSeries.topLag.qaytarma_sayi)} ədəd`
                : "—"}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {returnLagSeries.topLag?.label} (
              {formatAZN(returnLagSeries.topLag?.qaytarma_meblegi ?? 0)})
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Zaman Xətti (Timeline) Presentation Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              İnteraktiv Zaman Xətti (Yanvar → Dekabr Anomaliyaları)
            </CardTitle>
            <CardDescription>
              Mərhələ seçdikdə həm göstəricilər yenilənir, həm də aşağıdakı
              zaman seriyası qrafiki həmin dövrə fokuslanır
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={showAllTimeline ? "default" : "outline"}
              onClick={() => setShowAllTimeline((v) => !v)}
            >
              <ListTree className="h-3.5 w-3.5" />
              {showAllTimeline ? "Slayd Görünüşü" : "Bütün Zaman Xətti"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={showAllTimeline || timelineIdx === 0}
              onClick={() => handleSelectMilestone(timelineIdx - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="px-1.5 font-mono text-xs text-muted-foreground">
              {timelineIdx + 1} / {milestones.length}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={showAllTimeline || timelineIdx === milestones.length - 1}
              onClick={() => handleSelectMilestone(timelineIdx + 1)}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          {/* Horizontal Timeline Rail */}
          <div className="relative overflow-x-auto pb-1">
            <div className="relative grid min-w-[640px] grid-cols-9 gap-1 pt-1">
              <div className="pointer-events-none absolute top-[17px] left-[5%] right-[5%] h-0.5 bg-border" />
              <div
                className="pointer-events-none absolute top-[17px] left-[5%] h-0.5 bg-primary transition-all duration-300"
                style={{
                  width: `${(timelineIdx / (milestones.length - 1)) * 90}%`,
                }}
              />
              {milestones.map((m, idx) => {
                const isActive = !showAllTimeline && idx === timelineIdx;
                const isPast = !showAllTimeline && idx < timelineIdx;
                const isDanger = m.variant === "destructive";
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMilestone(idx)}
                    className="relative z-10 flex flex-col items-center gap-1.5 text-center group cursor-pointer"
                  >
                    <span
                      className={[
                        "flex h-7 w-7 items-center justify-center rounded-full border-2 font-mono text-[11px] font-semibold transition-all",
                        isActive && isDanger
                          ? "border-destructive bg-destructive text-destructive-foreground scale-110"
                          : isActive
                          ? "border-primary bg-primary text-primary-foreground scale-110"
                          : isDanger
                          ? "border-destructive/70 bg-secondary text-foreground"
                          : isPast
                          ? "border-primary bg-secondary text-foreground"
                          : "border-border bg-secondary text-muted-foreground group-hover:border-foreground/50",
                      ].join(" ")}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`text-[11px] leading-tight ${
                        isActive
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {m.short}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {!showAllTimeline ? (
            <div className="rounded-lg border bg-muted/25 p-4 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {activeMilestone.dateRange}
                  </Badge>
                  <Badge variant={activeMilestone.variant}>
                    {activeMilestone.tag}
                  </Badge>
                </div>
                <h3 className="text-lg font-bold tracking-tight">
                  {activeMilestone.title}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {activeMilestone.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {activeMilestone.metrics.map((met) => (
                  <div
                    key={met.label}
                    className="rounded-md border bg-card p-3 flex flex-col gap-0.5"
                  >
                    <span className="text-[11px] text-muted-foreground">
                      {met.label}
                    </span>
                    <span
                      className={`font-mono text-base font-bold ${
                        met.highlight === "danger"
                          ? "text-destructive"
                          : "text-foreground"
                      }`}
                    >
                      {met.value}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {met.sub}
                    </span>
                  </div>
                ))}
              </div>

              <div
                className={`rounded-r-md border-l-2 px-3 py-2 text-xs ${
                  activeMilestone.variant === "destructive"
                    ? "border-destructive bg-destructive/10 text-foreground"
                    : "border-primary bg-secondary/60 text-foreground"
                }`}
              >
                <span className="font-semibold">Əsas Tapıntı: </span>
                {activeMilestone.insight}
              </div>
            </div>
          ) : (
            <div className="relative flex flex-col gap-3 pl-5 before:absolute before:top-2 before:bottom-2 before:left-2 before:w-px before:bg-border">
              {milestones.map((m, idx) => (
                <div
                  key={m.id}
                  onClick={() => handleSelectMilestone(idx)}
                  className="relative rounded-lg border bg-card p-3.5 hover:border-foreground/40 transition-colors cursor-pointer"
                >
                  <span
                    className={`absolute -left-[17px] top-4 h-2.5 w-2.5 rounded-full border-2 border-background ${
                      m.variant === "destructive"
                        ? "bg-destructive"
                        : "bg-primary"
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {idx + 1}. {m.dateRange}
                      </Badge>
                      <Badge variant={m.variant}>{m.tag}</Badge>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Slayda bax →
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold">{m.title}</div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
                    {m.metrics.map((met) => (
                      <span key={met.label}>
                        {met.label}:{" "}
                        <b className="text-foreground">{met.value}</b>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 365-Day Daily Sales Timeline Chart (2024 vs 2025) */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">
              Gündəlik Satış Zaman Seriyası (2024 vs 2025)
            </CardTitle>
            <CardDescription>
              İyul Yay endirimi, 11.11 və Black Friday pikləri gün-gün müqayisədə
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "Tam İl"],
                ["q1", "Q1 (Yan–Mar)"],
                ["q2", "Q2 (Apr–İyn)"],
                ["q3", "Q3 (İyl–Sen)"],
                ["q4", "Q4 (Okt–Dek)"],
                ["nov", "Noyabr Pikləri"],
              ] as [PeriodRangeKey, string][]
            ).map(([k, lbl]) => (
              <Button
                key={k}
                type="button"
                size="sm"
                variant={rangeKey === k ? "default" : "outline"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setRangeKey(k)}
              >
                {lbl}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <ChartContainer config={dailyChartConfig} className="h-[300px]">
            <AreaChart data={dailyOverlaySeries} margin={{ left: 6, right: 12 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="md"
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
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
                  fillOpacity={0.1}
                  strokeWidth={1.75}
                  connectNulls
                />
              )}
              {(filters.year === "all" || filters.year === "2025") && (
                <Area
                  type="monotone"
                  dataKey="satis2025"
                  stroke="var(--color-satis2025)"
                  fill="var(--color-satis2025)"
                  fillOpacity={0.18}
                  strokeWidth={2}
                  connectNulls
                />
              )}
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Holiday Anomalies + Black Friday Margin Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Bayram və Tətillərdə İl Ortasına Görə Sapma (%)
            </CardTitle>
            <CardDescription>
              Kampaniyasız bayramlar (-20%..-33%) vs Kampaniyalı dövrlər (+15%..+197%)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={holidayDiffConfig} className="h-[310px]">
              <BarChart data={holidayRows} margin={{ left: 4, right: 10 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="shortLabel"
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={56}
                  fontSize={11}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`}
                  width={46}
                />
                <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1.5} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => formatPct(val, true)}
                    />
                  }
                />
                {(filters.year === "all" || filters.year === "2024") && (
                  <Bar
                    dataKey="diff2024"
                    fill="var(--color-diff2024)"
                    radius={[3, 3, 0, 0]}
                    barSize={12}
                  />
                )}
                {(filters.year === "all" || filters.year === "2025") && (
                  <Bar
                    dataKey="diff2025"
                    fill="var(--color-diff2025)"
                    radius={[3, 3, 0, 0]}
                    barSize={12}
                  />
                )}
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-destructive" />
              Black Friday 2025: Rekord Satış vs Mənfi Marja
            </CardTitle>
            <CardDescription>
              24 Noyabr (-0.2%) və 26 Noyabr (-0.9%) günlərində 30% endirim
              Elektronikanı maya dəyərindən aşağı salıb
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ChartContainer config={bfChartConfig} className="h-[245px]">
              <ComposedChart data={bfWeek2025} margin={{ left: 4, right: 6 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="gun" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis
                  yAxisId="left"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                  width={44}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                  width={36}
                  domain={[-2, 4]}
                />
                <ReferenceLine
                  yAxisId="right"
                  y={0}
                  stroke="var(--destructive)"
                  strokeDasharray="3 3"
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val, key) =>
                        key === "marja" ? formatPct(val, true) : formatAZN(val)
                      }
                    />
                  }
                />
                <Bar
                  yAxisId="left"
                  dataKey="xalis_satis"
                  radius={[4, 4, 0, 0]}
                  barSize={22}
                >
                  {bfWeek2025.map((entry) => (
                    <Cell
                      key={entry.gun}
                      fill={
                        entry.marja < 0
                          ? "var(--destructive)"
                          : "var(--chart-1)"
                      }
                    />
                  ))}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="marja"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ChartContainer>
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
              <b>Təqvim Sürüşməsi:</b> 2024-də BF-in son pik günü (
              <span className="font-mono">2024-12-01</span> — 191,086 ₼)
              Dekabra düşdüyü üçün Dekabr 2025 (1.93M ₼) Dekabr 2024-dən (2.09M
              ₼) -7.7% aşağı görünür.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Weekday Rhythm & Post-Holiday Return Lag (Respects all 4 Global Filters) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Həftənin Günləri üzrə Orta Satış (Həftəiçi vs Həftəsonu)
            </CardTitle>
            <CardDescription>
              Şənbə–Bazar günləri həftəiçindən {formatPct(weekdayData.liftPct, true)}{" "}
              daha yüksəkdir (qlobal filtrlərə uyğun yenilənir)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={weekdayChartConfig} className="h-[270px]">
              <BarChart data={weekdayData.chart} margin={{ left: 6, right: 12 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="gun" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                  width={44}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val) => formatAZN(val)}
                    />
                  }
                />
                {(filters.year === "all" || filters.year === "2024") && (
                  <Bar
                    dataKey="avg2024"
                    fill="var(--color-avg2024)"
                    radius={[3, 3, 0, 0]}
                    barSize={16}
                  />
                )}
                {(filters.year === "all" || filters.year === "2025") && (
                  <Bar
                    dataKey="avg2025"
                    fill="var(--color-avg2025)"
                    radius={[3, 3, 0, 0]}
                    barSize={16}
                  />
                )}
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">
              Gecikmiş Qaytarma Dalğası (Satış Ayı vs Qaytarma Tarixi)
            </CardTitle>
            <CardDescription>
              Məktəbə qayıdışdan sonra Sentyabrda, 11.11 / BF-dən 1–3 həftə
              sonra isə Dekabrda qaytarma zirvəsi yaranır
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={returnLagChartConfig} className="h-[270px]">
              <ComposedChart
                data={returnLagSeries.series}
                margin={{ left: 4, right: 8 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  minTickGap={18}
                  fontSize={10}
                />
                <YAxis
                  yAxisId="left"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) =>
                    v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}M`
                      : `${(v / 1_000).toFixed(0)}K`
                  }
                  width={44}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(val, key) =>
                        key === "qaytarma_sayi"
                          ? `${formatNumber(val)} ədəd`
                          : formatAZN(val)
                      }
                    />
                  }
                />
                <Bar
                  yAxisId="left"
                  dataKey="xalis_satis"
                  fill="var(--color-xalis_satis)"
                  fillOpacity={0.45}
                  radius={[3, 3, 0, 0]}
                  barSize={12}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="qaytarma_sayi"
                  stroke="var(--color-qaytarma_sayi)"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </ComposedChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* Holiday Reference Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Bayram və Mövsümi Dövr Anomaliyaları Cədvəli (2024 vs 2025)
          </CardTitle>
          <CardDescription>
            Hər dövrün gündəlik orta dövriyyəsi, illik ortadan sapması və xalis
            mənfəət marjası
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dövr / Bayram</TableHead>
                <TableHead className="text-right">2024 Orta Gün</TableHead>
                <TableHead className="text-right">2025 Orta Gün</TableHead>
                <TableHead className="text-right">Sapma (24 / 25)</TableHead>
                <TableHead className="text-right">Marja %</TableHead>
                <TableHead>Müşahidə Olunan Anomaliya</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {holidayRows.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="font-medium">{h.label}</TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatAZN(h.s24.avg)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatAZN(h.s25.avg)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    <span
                      className={
                        h.diff2025 < -15
                          ? "text-destructive"
                          : "text-foreground"
                      }
                    >
                      {formatPct(h.diff2024, true)} /{" "}
                      {formatPct(h.diff2025, true)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {h.s24.marja.toFixed(1)}% – {h.s25.marja.toFixed(1)}%
                  </TableCell>
                  <TableCell className="max-w-[340px] whitespace-normal text-xs text-muted-foreground">
                    {h.note}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CleaningMethodsFooter
        pageTitle="Patternlər & Zaman Xətti"
        items={PATTERN_CLEANING_DEMOS}
      />
    </div>
  );
}
