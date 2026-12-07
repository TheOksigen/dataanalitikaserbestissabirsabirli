"use client";

import * as React from "react";
import {
  BarChart3,
  Layers,
  Sparkles,
  CalendarClock,
  RotateCcw,
  Database,
  FilterX,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { OverviewTab } from "./OverviewTab";
import { DrilldownTab } from "./DrilldownTab";
import { CampaignsOnlineTab } from "./CampaignsOnlineTab";
import { PatternsTab } from "./PatternsTab";
import { ReturnsTab } from "./ReturnsTab";
import { EtlModelTab } from "./EtlModelTab";
import { formatNumber } from "@/lib/utils";
import type { DashboardData, GlobalFilters } from "@/types/dashboard";

const DEFAULT_FILTERS: GlobalFilters = {
  year: "all",
  channel: "all",
  branch: "all",
  category: "all",
};

export function TexnoModaDashboard({ data }: { data: DashboardData }) {
  const [filters, setFilters] = React.useState<GlobalFilters>(DEFAULT_FILTERS);

  const categories = React.useMemo(() => {
    return Array.from(new Set(data.mehsullar.map((m) => m.kateqoriya))).sort();
  }, [data.mehsullar]);

  const availableBranches = React.useMemo(() => {
    if (filters.channel === "all") return data.filiallar;
    return data.filiallar.filter((b) => b.kanal === filters.channel);
  }, [data.filiallar, filters.channel]);

  const handleChannelChange = (v: string) => {
    const nextChannel = v as GlobalFilters["channel"];
    setFilters((f) => {
      let nextBranch = f.branch;
      if (nextBranch !== "all") {
        const currentBranch = data.filiallar.find(
          (b) => b.filial_kodu === nextBranch
        );
        if (
          nextChannel !== "all" &&
          currentBranch &&
          currentBranch.kanal !== nextChannel
        ) {
          nextBranch = "all";
        }
      }
      return { ...f, channel: nextChannel, branch: nextBranch };
    });
  };

  const handleBranchChange = (v: string) => {
    setFilters((f) => {
      if (v === "all") return { ...f, branch: "all" };
      const picked = data.filiallar.find((b) => b.filial_kodu === v);
      const nextChannel =
        picked && f.channel !== "all" && picked.kanal !== f.channel
          ? picked.kanal
          : f.channel;
      return { ...f, branch: v, channel: nextChannel };
    });
  };

  const hasActiveFilters =
    filters.year !== "all" ||
    filters.channel !== "all" ||
    filters.branch !== "all" ||
    filters.category !== "all";

  return (
    <div className="min-h-screen bg-background">
      {/* Top Executive Header */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight sm:text-lg">
                TexnoModa — Satış &amp; Analitika Hesabatı (Sabir Sabirli)
              </h1>
              <Badge variant="outline" className="hidden sm:inline-flex">
                2024–2025
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              AzTU • M415a1 • JS ETL + Ulduz Sxemi
            </p>
          </div>

          {/* Global Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Select
              value={filters.year}
              onValueChange={(v) =>
                setFilters((f) => ({
                  ...f,
                  year: v as GlobalFilters["year"],
                }))
              }
            >
              <SelectTrigger className="min-w-[125px]">
                <SelectValue placeholder="İl" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Bütün illər</SelectItem>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.channel} onValueChange={handleChannelChange}>
              <SelectTrigger className="min-w-[140px]">
                <SelectValue placeholder="Kanal" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Bütün kanallar</SelectItem>
                <SelectItem value="Onlayn">Onlayn</SelectItem>
                <SelectItem value="Fiziki">Fiziki</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filters.branch} onValueChange={handleBranchChange}>
              <SelectTrigger className="min-w-[160px]">
                <SelectValue placeholder="Filial" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Bütün filiallar</SelectItem>
                {availableBranches.map((b) => (
                  <SelectItem key={b.filial_kodu} value={b.filial_kodu}>
                    {b.filial_adi}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.category}
              onValueChange={(v) => setFilters((f) => ({ ...f, category: v }))}
            >
              <SelectTrigger className="min-w-[165px]">
                <SelectValue placeholder="Kateqoriya" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Bütün kateqoriyalar</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                className="text-muted-foreground"
              >
                <FilterX className="h-4 w-4" />
                Sıfırla
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Tabs defaultValue="overview" className="w-full">
          <div className="overflow-x-auto pb-1">
            <TabsList>
              <TabsTrigger value="overview">
                <BarChart3 className="h-4 w-4" />
                İcmal
              </TabsTrigger>
              <TabsTrigger value="drilldown">
                <Layers className="h-4 w-4" />
                Drill-Down & Məhsullar
              </TabsTrigger>
              <TabsTrigger value="campaigns">
                <Sparkles className="h-4 w-4" />
                Kampaniyalar & Onlayn
              </TabsTrigger>
              <TabsTrigger value="patterns">
                <CalendarClock className="h-4 w-4" />
                Patternlər
              </TabsTrigger>
              <TabsTrigger value="returns">
                <RotateCcw className="h-4 w-4" />
                Qaytarmalar
              </TabsTrigger>
              <TabsTrigger value="etl">
                <Database className="h-4 w-4" />
                ETL, Model & Nəticələr
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="mt-4">
            <OverviewTab data={data} filters={filters} />
          </TabsContent>

          <TabsContent value="drilldown" className="mt-4">
            <DrilldownTab data={data} filters={filters} />
          </TabsContent>

          <TabsContent value="campaigns" className="mt-4">
            <CampaignsOnlineTab data={data} filters={filters} />
          </TabsContent>

          <TabsContent value="patterns" className="mt-4">
            <PatternsTab data={data} filters={filters} />
          </TabsContent>

          <TabsContent value="returns" className="mt-4">
            <ReturnsTab data={data} filters={filters} />
          </TabsContent>

          <TabsContent value="etl" className="mt-4">
            <EtlModelTab data={data} />
          </TabsContent>
        </Tabs>

        <Separator className="my-8" />
        <footer className="flex flex-col items-center justify-between gap-2 pb-6 text-xs text-muted-foreground sm:flex-row">
          <span>
            TexnoModa BI Dashboard • Next.js 16 + shadcn/ui + Recharts
          </span>
          <span>
            {formatNumber(data.etl_audit.clean_sales_rows)} təmiz satış sətri •{" "}
            {formatNumber(data.etl_audit.clean_returns_rows)} qaytarma •{" "}
            {data.mehsullar.length} məhsul • {data.filiallar.length} filial
          </span>
        </footer>
      </main>
    </div>
  );
}
