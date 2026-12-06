"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChevronRight, ArrowLeft, Layers } from "lucide-react";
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
import type { DashboardData, GlobalFilters, Mehsul } from "@/types/dashboard";
import { formatAZN, formatNumber, formatPct } from "@/lib/utils";
import {
  cleanBrand,
  cleanMaya,
  cleanSku,
  splitCategoryPath,
} from "@/lib/cleaning-methods";
import {
  CleaningMethodsFooter,
  type CleaningDemoItem,
} from "./CleaningMethodsFooter";

const DRILLDOWN_CLEANING_DEMOS: CleaningDemoItem[] = [
  {
    id: "dd-sku",
    title: "1. Məhsul Kodu Standartlaşdırma (trim + toUpperCase + padStart)",
    column: "Məhsul kodu",
    code: `function cleanSku(val) {
  const s = String(val).trim().toUpperCase();
  const digits = s.replace(/\\D/g, "");
  return digits ? \`TM-\${digits.padStart(4, "0")}\` : s;
}`,
    samples: ["tm-37", "TM0028", "  TM-0011 ", "tm-0085"],
    run: (v) => JSON.stringify(cleanSku(v)),
  },
  {
    id: "dd-cat",
    title: "2. Kateqoriya İyerarxiyasının Bölünməsi (split + map + trim)",
    column: "Kateqoriya yolu",
    code: `function splitCategoryPath(val) {
  const [kateqoriya, alt_kateqoriya, mehsul_tipi] =
    String(val).trim().split(">").map((p) => p.trim());
  return { kateqoriya, alt_kateqoriya, mehsul_tipi };
}`,
    samples: [
      "Elektronika > Telefonlar > Smartfon",
      "Geyim > Kişi > Köynək",
      "Aksesuar > Çanta > Bel çantası",
    ],
    run: (v) => JSON.stringify(splitCategoryPath(v)),
  },
  {
    id: "dd-brand",
    title: "3. Brend Adlarının Təmizlənməsi (trim + toLowerCase + Title Case)",
    column: "Brend",
    code: `function cleanBrand(val) {
  const s = String(val).trim().replace(/\\s+/g, " ");
  const low = s.toLowerCase();
  return mapping[low] ?? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}`,
    samples: ["URBANO", "  novex ", "moda line", "ZENTRA"],
    run: (v) => JSON.stringify(cleanBrand(v)),
  },
  {
    id: "dd-maya",
    title: "4. Maya Dəyərindən 'AZN' Mətninin Silinməsi (replace + trim + parseFloat)",
    column: "Maya dəyəri",
    code: `function cleanMaya(val) {
  const cleaned = String(val).trim().toUpperCase().replace(/AZN/g, "").trim();
  return Number(parseFloat(cleaned).toFixed(2));
}`,
    samples: ["19.13 AZN", " 33.29 azn ", "814.96", "222.37 AZN"],
    run: (v) => String(cleanMaya(v)),
  },
];

const drillChartConfig: ChartConfig = {
  xalis_satis: { label: "Xalis Satış", color: "var(--chart-1)" },
  menfeet: { label: "Mənfəət", color: "var(--chart-2)" },
};

export function DrilldownTab({
  data,
  filters,
}: {
  data: DashboardData;
  filters: GlobalFilters;
}) {
  const [selectedCat, setSelectedCat] = React.useState<string | null>(null);
  const [selectedSubCat, setSelectedSubCat] = React.useState<string | null>(null);
  const [sortBy, setSortBy] = React.useState<"xalis_satis" | "menfeet" | "marja">(
    "xalis_satis"
  );
  const [topN, setTopN] = React.useState<number>(10);

  // Sync drilldown state when the global Category filter changes so it never gets stuck empty
  React.useEffect(() => {
    if (filters.category !== "all") {
      setSelectedCat(filters.category);
      setSelectedSubCat(null);
    } else {
      setSelectedCat(null);
      setSelectedSubCat(null);
    }
  }, [filters.category]);

  const productMap = React.useMemo(() => {
    const m = new Map<string, Mehsul>();
    for (const p of data.mehsullar) m.set(p.mehsul_kodu, p);
    return m;
  }, [data.mehsullar]);

  const filteredRows = React.useMemo(() => {
    return data.drilldown_cube.filter((r) => {
      if (filters.year !== "all" && String(r.il) !== filters.year) return false;
      if (filters.channel !== "all" && r.kanal !== filters.channel) return false;
      if (filters.branch !== "all" && r.filial_kodu !== filters.branch)
        return false;
      const p = productMap.get(r.mehsul_kodu);
      if (!p) return false;
      if (filters.category !== "all" && p.kateqoriya !== filters.category)
        return false;
      return true;
    });
  }, [data.drilldown_cube, filters, productMap]);

  // Determine current drill-down level
  const level: "category" | "subcategory" | "product" = selectedSubCat
    ? "product"
    : selectedCat
    ? "subcategory"
    : "category";

  const drillItems = React.useMemo(() => {
    const agg = new Map<
      string,
      {
        key: string;
        label: string;
        sublabel?: string;
        xalis_satis: number;
        menfeet: number;
        miqdar: number;
        qaytarma_sayi: number;
      }
    >();

    for (const r of filteredRows) {
      const p = productMap.get(r.mehsul_kodu);
      if (!p) continue;
      if (selectedCat && p.kateqoriya !== selectedCat) continue;
      if (selectedSubCat && p.alt_kateqoriya !== selectedSubCat) continue;

      const key =
        level === "category"
          ? p.kateqoriya
          : level === "subcategory"
          ? p.alt_kateqoriya
          : p.mehsul_kodu;

      const label =
        level === "category"
          ? p.kateqoriya
          : level === "subcategory"
          ? p.alt_kateqoriya
          : p.mehsul_adi;

      const cur = agg.get(key) || {
        key,
        label,
        sublabel: level === "product" ? `${p.mehsul_kodu} • ${p.brend}` : undefined,
        xalis_satis: 0,
        menfeet: 0,
        miqdar: 0,
        qaytarma_sayi: 0,
      };
      cur.xalis_satis += r.xalis_satis;
      cur.menfeet += r.menfeet;
      cur.miqdar += r.miqdar;
      cur.qaytarma_sayi += r.qaytarma_sayi;
      agg.set(key, cur);
    }

    return Array.from(agg.values())
      .map((item) => ({
        ...item,
        xalis_satis: Math.round(item.xalis_satis),
        menfeet: Math.round(item.menfeet),
        marja: item.xalis_satis > 0 ? (item.menfeet / item.xalis_satis) * 100 : 0,
        qaytarma_faizi:
          item.miqdar > 0 ? (item.qaytarma_sayi / item.miqdar) * 100 : 0,
      }))
      .sort((a, b) => b.xalis_satis - a.xalis_satis);
  }, [filteredRows, productMap, selectedCat, selectedSubCat, level]);

  // Top-N products overall (respecting global filters & current drill level)
  const topProducts = React.useMemo(() => {
    const agg = new Map<
      string,
      {
        mehsul: Mehsul;
        xalis_satis: number;
        menfeet: number;
        miqdar: number;
        qaytarma_sayi: number;
      }
    >();
    for (const r of filteredRows) {
      const p = productMap.get(r.mehsul_kodu);
      if (!p) continue;
      if (selectedCat && p.kateqoriya !== selectedCat) continue;
      if (selectedSubCat && p.alt_kateqoriya !== selectedSubCat) continue;

      const cur = agg.get(p.mehsul_kodu) || {
        mehsul: p,
        xalis_satis: 0,
        menfeet: 0,
        miqdar: 0,
        qaytarma_sayi: 0,
      };
      cur.xalis_satis += r.xalis_satis;
      cur.menfeet += r.menfeet;
      cur.miqdar += r.miqdar;
      cur.qaytarma_sayi += r.qaytarma_sayi;
      agg.set(p.mehsul_kodu, cur);
    }

    return Array.from(agg.values())
      .map((x) => ({
        ...x,
        marja: x.xalis_satis > 0 ? (x.menfeet / x.xalis_satis) * 100 : 0,
        qaytarma_faizi: x.miqdar > 0 ? (x.qaytarma_sayi / x.miqdar) * 100 : 0,
      }))
      .sort((a, b) => b[sortBy] - a[sortBy])
      .slice(0, topN);
  }, [filteredRows, productMap, selectedCat, selectedSubCat, sortBy, topN]);

  const handleDrillClick = (key: string) => {
    if (level === "category") setSelectedCat(key);
    else if (level === "subcategory") setSelectedSubCat(key);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Interactive Drill-Down Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              İnteraktiv İyerarxiya Drill-Down (Kateqoriya → Alt-kateqoriya → Məhsul)
            </CardTitle>
            <CardDescription>
              Dərinliyə enmək üçün qrafik sütunlarına və ya cədvəl sətrlərinə klikləyin
            </CardDescription>
          </div>

          {/* Breadcrumb */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Button
              variant={level === "category" ? "secondary" : "ghost"}
              size="sm"
              disabled={filters.category !== "all"}
              onClick={() => {
                setSelectedCat(null);
                setSelectedSubCat(null);
              }}
            >
              Bütün Kateqoriyalar
            </Button>
            {selectedCat && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                <Button
                  variant={level === "subcategory" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setSelectedSubCat(null)}
                >
                  {selectedCat}
                </Button>
              </>
            )}
            {selectedSubCat && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                <Badge variant="default" className="h-8 px-3">
                  {selectedSubCat}
                </Badge>
              </>
            )}
            {((level === "subcategory" && filters.category === "all") ||
              level === "product") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (selectedSubCat) setSelectedSubCat(null);
                  else if (filters.category === "all") setSelectedCat(null);
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Geri
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6 min-w-0">
            <ChartContainer config={drillChartConfig} className="h-[320px]">
              <BarChart
                data={drillItems.slice(0, 10)}
                layout="vertical"
                margin={{ left: 10, right: 16 }}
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
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  width={145}
                  tickFormatter={(v: string) =>
                    v.length > 20 ? `${v.slice(0, 19)}…` : v
                  }
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent formatter={(val) => formatAZN(val)} />
                  }
                />
                <Bar
                  dataKey="xalis_satis"
                  fill="var(--color-xalis_satis)"
                  radius={[0, 4, 4, 0]}
                  barSize={14}
                  className={level !== "product" ? "cursor-pointer" : ""}
                  onClick={(barData) => {
                    const key = (barData as { key?: string })?.key;
                    if (key) handleDrillClick(key);
                  }}
                />
                <Bar
                  dataKey="menfeet"
                  fill="var(--color-menfeet)"
                  radius={[0, 4, 4, 0]}
                  barSize={14}
                  className={level !== "product" ? "cursor-pointer" : ""}
                  onClick={(barData) => {
                    const key = (barData as { key?: string })?.key;
                    if (key) handleDrillClick(key);
                  }}
                />
              </BarChart>
            </ChartContainer>
          </div>

          <div className="lg:col-span-6 min-w-0 max-h-[340px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    {level === "category"
                      ? "Kateqoriya"
                      : level === "subcategory"
                      ? "Alt-kateqoriya"
                      : `Məhsul (${drillItems.length})`}
                  </TableHead>
                  <TableHead className="text-right">Xalis Satış</TableHead>
                  <TableHead className="text-right">Mənfəət</TableHead>
                  <TableHead className="text-right">Marja</TableHead>
                  <TableHead className="text-right">Qaytarma</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drillItems.map((row) => (
                  <TableRow
                    key={row.key}
                    onClick={() => handleDrillClick(row.key)}
                    className={
                      level !== "product"
                        ? "cursor-pointer hover:bg-accent/60"
                        : ""
                    }
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        <span>{row.label}</span>
                        {level !== "product" && (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </div>
                      {row.sublabel && (
                        <div className="text-[11px] text-muted-foreground">
                          {row.sublabel}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatAZN(row.xalis_satis, true)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatAZN(row.menfeet, true)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          row.marja >= 40
                            ? "success"
                            : row.marja >= 20
                            ? "secondary"
                            : "warning"
                        }
                      >
                        {formatPct(row.marja)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {row.qaytarma_faizi.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Top-N Products Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Top-{topN} Məhsullar</CardTitle>
            <CardDescription>
              Xalis satış, mənfəət və ya marjaya görə dinamik sıralama
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["xalis_satis", "Xalis Satış"],
                ["menfeet", "Mənfəət"],
                ["marja", "Marja %"],
              ] as const
            ).map(([k, lbl]) => (
              <Button
                key={k}
                size="sm"
                variant={sortBy === k ? "default" : "outline"}
                onClick={() => setSortBy(k)}
              >
                {lbl}
              </Button>
            ))}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setTopN(topN === 10 ? 20 : 10)}
            >
              {topN === 10 ? "Top 20 göstər" : "Top 10 göstər"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Məhsul</TableHead>
                <TableHead>Kateqoriya</TableHead>
                <TableHead>Brend</TableHead>
                <TableHead className="text-right">Miqdar</TableHead>
                <TableHead className="text-right">Xalis Satış</TableHead>
                <TableHead className="text-right">Mənfəət</TableHead>
                <TableHead className="text-right">Marja</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topProducts.map((row, idx) => (
                <TableRow key={row.mehsul.mehsul_kodu}>
                  <TableCell className="text-muted-foreground font-mono text-xs">
                    {idx + 1}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{row.mehsul.mehsul_adi}</div>
                    <div className="text-[11px] text-muted-foreground font-mono">
                      {row.mehsul.mehsul_kodu}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {row.mehsul.kateqoriya} › {row.mehsul.alt_kateqoriya}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{row.mehsul.brend}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatNumber(row.miqdar)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-medium">
                    {formatAZN(row.xalis_satis)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {formatAZN(row.menfeet)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge
                      variant={
                        row.marja >= 45
                          ? "success"
                          : row.marja >= 20
                          ? "secondary"
                          : "warning"
                      }
                    >
                      {formatPct(row.marja)}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CleaningMethodsFooter
        pageTitle="Drill-Down & Məhsullar"
        items={DRILLDOWN_CLEANING_DEMOS}
      />
    </div>
  );
}
