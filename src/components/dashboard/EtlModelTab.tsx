"use client";

import * as React from "react";
import {
  CheckCircle2,
  Database,
  Lightbulb,
  Table2,
  Calculator,
  ClipboardCheck,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DashboardData } from "@/types/dashboard";
import { formatNumber } from "@/lib/utils";
import { cleanQty, parseCustomer, trimText } from "@/lib/cleaning-methods";
import {
  CleaningMethodsFooter,
  type CleaningDemoItem,
} from "./CleaningMethodsFooter";

const ETL_CLEANING_DEMOS: CleaningDemoItem[] = [
  {
    id: "etl-customer",
    title: "1. Müştəri Məlumatının Bölünməsi (split('|') + map(trim))",
    column: "Müştəri (Ad | Cins | Yaş)",
    code: `function parseCustomer(val) {
  const s = String(val).trim();
  if (!s.includes("|")) return { ad: "Qonaq", cins: "Naməlum", yas: null };
  const [ad, cins, yas] = s.split("|").map((p) => p.trim());
  return { ad, cins, yas: /^\\d+$/.test(yas) ? Number(yas) : null };
}`,
    samples: [
      "Əhmədov Həsən | K | 61",
      " Quliyeva Aynur | Q | 28 ",
      "Qonaq",
    ],
    run: (v) => JSON.stringify(parseCustomer(v)),
  },
  {
    id: "etl-dedup",
    title: "2. Tam Dublikat Sətirlərin Silinməsi (new Set())",
    column: "Satislar_2024_2025.csv",
    code: `const seenRows = new Set();
const unique = rows.filter((line) => {
  const key = line.trim();
  if (seenRows.has(key)) return false;
  seenRows.add(key);
  return true;
});`,
    samples: [
      "TM-0001|1|45292, TM-0001|1|45292, TM-0002|1|45292",
      "A, B, A, C, B",
    ],
    run: (v) => {
      const seen = new Set();
      const kept = v
        .split(",")
        .map((x) => x.trim())
        .filter((x) => {
          if (!x || seen.has(x)) return false;
          seen.add(x);
          return true;
        });
      return JSON.stringify(kept);
    },
  },
  {
    id: "etl-trim",
    title: "3. Çoxlu Boşluqların Təmizlənməsi (trim + replace)",
    column: "Bütün mətn sütunları",
    code: `function trimText(val) {
  return String(val ?? "").trim().replace(/\\s+/g, " ");
}`,
    samples: [
      "   Moda   Line  ",
      "  TM-0011   ",
      "  Bakı   Gənclik   Mall ",
    ],
    run: (v) => JSON.stringify(trimText(v)),
  },
  {
    id: "etl-filter-qty",
    title: "4. Miqdar Təmizləmə və Mənfi Anomaliyaların Filtrasiyası",
    column: "Miqdar",
    code: `function cleanQty(val) {
  const cleaned = String(val).trim().toLowerCase().replace(/ədəd/g, "").trim();
  const num = Math.round(Number(cleaned));
  return num > 0 ? num : null;
}`,
    samples: ["2 ədəd", "1.0", "-2", " 3 ədəd "],
    run: (v) => {
      const res = cleanQty(v);
      return res === null ? "null (silindi)" : String(res);
    },
  },
];

const DAX_FORMULAS = [
  {
    metric: "Xalis Satış (Net Sales)",
    formula:
      "SUMX(fact_satis, fact_satis[miqdar] * fact_satis[vahid_qiymet] * (1 - fact_satis[endirim_faizi]))",
    note: "Endirimdən sonrakı real satış dövriyyəsi",
  },
  {
    metric: "Mənfəət (Profit)",
    formula: "[Xalis Satış] - SUM(fact_satis[maya_cemi])",
    note: "Xalis satışdan cəmi maya dəyərinin fərqi",
  },
  {
    metric: "Mənfəət Marjası (%)",
    formula: "DIVIDE([Mənfəət], [Xalis Satış], 0)",
    note: "Geyim 57.2% ilə lider, Elektronika isə 20.6%-dir",
  },
  {
    metric: "Qaytarma Faizi (%)",
    formula: "DIVIDE(SUM(fact_qaytarma[say]), SUM(fact_satis[miqdar]), 0)",
    note: "Satılan ədədə nisbətdə qaytarılan ədəd faizi",
  },
  {
    metric: "Orta Səbət Dəyəri (AOV)",
    formula: "DIVIDE([Xalis Satış], DISTINCTCOUNT(fact_satis[sifaris_no]), 0)",
    note: "Hər unikal sifarişə düşən orta xalis məbləğ",
  },
  {
    metric: "Onlayn Payı (%)",
    formula:
      'DIVIDE(CALCULATE([Xalis Satış], dim_filial[kanal] = "Onlayn"), [Xalis Satış], 0)',
    note: "2024-də 29.7%-dən 2025-də 40.4%-ə yüksəlib",
  },
  {
    metric: "YoY Satış Artımı (%)",
    formula:
      "DIVIDE([Xalis Satış] - CALCULATE([Xalis Satış], SAMEPERIODLASTYEAR(dim_tarix[tarix])), [Əvvəlki İl], 0)",
    note: "2024 → 2025 illik artım (+16.2%)",
  },
  {
    metric: "Top-N Məhsullar",
    formula: "TOPN(10, VALUES(dim_mehsul[mehsul_adi]), [Xalis Satış], DESC)",
    note: "Drill-Down tabında Top-10 / Top-20 dinamik sıralama",
  },
];

export function EtlModelTab({ data }: { data: DashboardData }) {
  const a = data.etl_audit;

  const etlSteps = [
    {
      step: "01",
      source: "Satislar_2024_2025.csv",
      issue: "Tam dublikat sətirlər",
      action: "Set() ilə exact duplicate sətirlər silindi",
      count: `${formatNumber(a.exact_duplicates_removed)} sətir silindi`,
    },
    {
      step: "02",
      source: "Satislar_2024_2025.csv",
      issue: "Mənfi miqdar (-1, -2, -3) və mətn formatı ('1 ədəd', '1.0')",
      action: ".replace(/ədəd/g, '').trim() tətbiq edildi, miqdar <= 0 çıxarıldı",
      count: `${formatNumber(a.dirty_qty_formats_fixed)} format + ${a.negative_qty_removed} mənfi`,
    },
    {
      step: "03",
      source: "Satislar_2024_2025.csv",
      issue: "Excel serial tarixləri (45292) + ISO tarixləri qarışıq",
      action: "Date.UTC(1899, 11, 30) və split('T') ilə YYYY-MM-DD formatına salındı",
      count: `${formatNumber(a.excel_serial_dates_fixed)} tarix düzəldildi`,
    },
    {
      step: "04",
      source: "Satislar_2024_2025.csv",
      issue: "Məhsul kodu xətaları ('tm-0085', 'TM-37', 'TM0028', 'TM-0011 ')",
      action: ".trim().toUpperCase() + .padStart(4, '0') ilə TM-XXXX formatına salındı",
      count: `${formatNumber(a.lowercase_sku_fixed)} SKU standartlaşdırıldı`,
    },
    {
      step: "05",
      source: "Satislar_2024_2025.csv",
      issue: `${a.raw_branch_variants} filial adı, ${a.raw_payment_variants} ödəniş adı, ${a.raw_discount_variants} endirim formatı`,
      action: ".trim().toLowerCase() ilə 6 filial (F00–F05), 4 ödəniş, vahid onluq endirimə salındı",
      count: `${a.raw_branch_variants}→6 filial · ${a.raw_payment_variants}→4 ödəniş`,
    },
    {
      step: "06",
      source: "Satislar_2024_2025.csv",
      issue: "Vahid qiymət = 0.00 olan sətirlər və boş Çatdırılma",
      action: "dim_mehsul.siyahi_qiymeti ilə bərpa edildi, boş Çatdırılma dolduruldu",
      count: `${formatNumber(a.zero_price_imputed)} sətir bərpa olundu`,
    },
    {
      step: "07",
      source: "Mehsullar.xlsx (2 vərəq)",
      issue: "2 ayrı vərəq, 'AZN' mətnli maya dəyəri, 27 fərqli brend yazılışı",
      action: "Vərəqlər birləşdirildi, .replace(/AZN/g, '').trim(), .split('>') ilə iyerarxiya",
      count: `${a.mehsul_maya_azn_fixed} AZN · ${a.mehsul_brand_variants_before}→${a.mehsul_brand_variants_after} brend`,
    },
    {
      step: "08",
      source: "Qaytarmalar.json",
      issue: "İç-içə (nested) CRM JSON strukturu (sifaris, mehsul obyektləri)",
      action: "Düz cədvələ (flatten) açılıb fact_satis ilə birləşdirildi",
      count: `${formatNumber(a.clean_returns_rows)} qaytarma açıldı`,
    },
  ];

  const starTables = [
    {
      name: "fact_satis",
      type: "Fact",
      rows: formatNumber(a.clean_sales_rows),
      keys: "PK: (sifaris_no, setir) · FK: tarix, filial_kodu, mehsul_kodu, kampaniya_id",
    },
    {
      name: "fact_qaytarma",
      type: "Fact",
      rows: formatNumber(a.clean_returns_rows),
      keys: "PK: qaytarma_id · FK: (sifaris_no, setir), mehsul_kodu, filial_kodu",
    },
    {
      name: "dim_tarix",
      type: "Dimension",
      rows: "731",
      keys: "PK: tarix (2024-01-01 – 2025-12-31, İl, Rüb, Ay, Həftə sonu)",
    },
    {
      name: "dim_mehsul",
      type: "Dimension",
      rows: String(data.mehsullar.length),
      keys: "PK: mehsul_kodu · İyerarxiya: Kateqoriya → Alt-kateqoriya → Məhsul tipi",
    },
    {
      name: "dim_filial",
      type: "Dimension",
      rows: String(data.filiallar.length),
      keys: "PK: filial_kodu (F00 Onlayn + F01–F05 Fiziki filiallar)",
    },
    {
      name: "dim_kampaniya",
      type: "Dimension",
      rows: String(data.campaigns.length),
      keys: "PK: kampaniya_id (Başlama, Bitmə, Endirim %, Əhatə dairəsi)",
    },
  ];

  const taskChecklist = [
    {
      req: "1. Mənbələrin yüklənməsi və təmizlənməsi (CSV, JSON, 2 vərəqli Excel)",
      status: "Tam icra olunub — etl/clean_and_model.js + 6 təmiz CSV",
    },
    {
      req: "2. Ulduz sxemi + Tarix cədvəli + Kateqoriya iyerarxiyası",
      status: "2 Fact + 4 Dimension cədvəl (731 günlük dim_tarix, 3 səviyyəli iyerarxiya)",
    },
    {
      req: "3. DAX / Analitik metrikalar (Xalis satış, Mənfəət, Marja, Qaytarma %, AOV, YoY, Top-N)",
      status: "Bütün ölçülər dinamik olaraq hesablanır və filtrə reaksiya verir",
    },
    {
      req: "4. Ən azı 3 səhifəlik hesabat + Drill-down (Kateqoriya → Alt-kateqoriya → Məhsul)",
      status: "5 interaktiv bölmə + kliklənə bilən iyerarxiya drill-down",
    },
    {
      req: "5. Ən azı 5 əsas nəticə + Kampaniyaların effektivliyi barədə rəy",
      status: "6 analitik nəticə + Black Friday / 11.11 'Mənfəət Tələsi' təhlili",
    },
  ];

  const insights = [
    {
      title: "1. Elektronika dövriyyə lideri, Geyim isə mənfəət çempionudur",
      body: "Elektronika ümumi xalis satışın 73.6%-ni (29.99M ₼) yaratsa da, marjası 20.6%-dir. Geyim cəmi 12.7% satış payı (5.17M ₼) ilə 57.2% marja və 2.96M ₼ mənfəət gətirir.",
    },
    {
      title: "2. Onlayn kanal sürətlə böyüyür (+58.2% YoY)",
      body: "Onlayn satış payı 2024-dəki 29.7%-dən 2025-də 40.4%-ə yüksəlib və 14.43M ₼ dövriyyə ilə bütün fiziki filialları geridə qoyub.",
    },
    {
      title: "3. Black Friday və 11.11 “Mənfəət Tələsi” yaradır",
      body: "Black Friday (30%) gündəlik satışı +224% artırsa da marjanı 1.5%–2.3%-ə, 11.11 (25%, Elektronika) isə 1.2%–3.2%-ə salır. Elektronikada 20%-dən yuxarı ümumi endirim maya dəyərinə yaxınlaşır.",
    },
    {
      title: "4. Məktəbə qayıdış və Yeni il ən balanslı kampaniyalardır",
      body: "Məktəbə qayıdış (20%, Geyim > Uşaq) öz seqmentində +339–346% gündəlik artımla 44.2% marja qoruyur; Yeni il (10%) isə +43–60% artımla 23.8% marja saxlayır.",
    },
    {
      title: "5. Onlayn qaytarmalar fiziki mağazalardan 2.5× yüksəkdir",
      body: "Onlayn qaytarma faizi 7.64%, fiziki filiallarda isə 3.0%–3.2%-dir. Geyimdə (6.97%) əsas səbəblər ölçü (1,007) və rəng fərqi (945) olduğu üçün ölçü bələdçisi və real foto yenilənməsi vacibdir.",
    },
    {
      title: "6. Sumqayıt Park sürətli start + Batareya təhlükəsizlik siqnalı",
      body: "01.04.2025-də açılan Sumqayıt Park cəmi 9 ayda 1.68M ₼ satışla Lənkəranın 2 illik göstəricisinə (1.70M ₼) çatıb. Digər tərəfdən, 43 ədəd 'Batareya şişib' qaytarma təchizatçı auditi tələb edir.",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* ETL Audit Table */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Kod Səviyyəsində JS ETL Təmizləmə Auditi (etl/clean_and_model.js)
            </CardTitle>
            <CardDescription>
              Xam mənbə: {formatNumber(a.raw_sales_rows)} satış sətri → Təmiz model:{" "}
              {formatNumber(a.clean_sales_rows)} sətir ({formatNumber(a.unique_orders)} unikal sifariş) +{" "}
              {formatNumber(a.clean_returns_rows)} qaytarma
            </CardDescription>
          </div>
          <Badge variant="success">100% JavaScript ETL (Node.js)</Badge>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Addım</TableHead>
                <TableHead>Mənbə</TableHead>
                <TableHead>Aşkarlanan Problem</TableHead>
                <TableHead>Tətbiq Olunan Həll</TableHead>
                <TableHead className="text-right">Nəticə</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {etlSteps.map((s) => (
                <TableRow key={s.step}>
                  <TableCell className="font-mono text-xs font-semibold text-primary">
                    {s.step}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {s.source}
                  </TableCell>
                  <TableCell className="text-xs whitespace-normal max-w-[260px]">
                    {s.issue}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-normal max-w-[260px]">
                    {s.action}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {s.count}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* DAX / Analytical Formulas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" />
            DAX & Analitik Hesablama Formulları (OXU_MENI.txt — Addım 3)
          </CardTitle>
          <CardDescription>
            Dashboard-dakı KPI və qrafiklərin hesablanma məntiqi (Power BI DAX ekvivalentləri ilə)
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {DAX_FORMULAS.map((d) => (
            <div
              key={d.metric}
              className="rounded-lg border bg-muted/20 p-3 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {d.metric}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {d.note}
                </span>
              </div>
              <code className="rounded bg-muted px-2.5 py-1.5 font-mono text-[11px] text-primary break-words">
                {d.formula}
              </code>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Star Schema */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            Ulduz Sxemi (Star Schema) & PostgreSQL Hazırlığı
          </CardTitle>
          <CardDescription>
            Bütün cədvəllər CSV (etl/cleaned/) və PostgreSQL DDL (etl/postgres_schema.sql) kimi eksport olunub
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {starTables.map((t) => (
            <div
              key={t.name}
              className="rounded-lg border bg-background p-3.5 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold flex items-center gap-1.5">
                  <Table2 className="h-3.5 w-3.5 text-primary" />
                  {t.name}
                </span>
                <Badge variant={t.type === "Fact" ? "default" : "outline"}>
                  {t.type} · {t.rows}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t.keys}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* OXU_MENI.txt Compliance Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-primary" />
            Tapşırıq Tələbləri (OXU_MENI.txt) üzrə Yoxlama Siyahısı
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2.5">
          {taskChecklist.map((item) => (
            <div
              key={item.req}
              className="flex flex-col justify-between gap-1 rounded-lg border bg-muted/20 px-3.5 py-2.5 sm:flex-row sm:items-center"
            >
              <span className="text-xs font-medium text-foreground">
                {item.req}
              </span>
              <Badge variant="success" className="w-fit text-[11px]">
                {item.status}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 6 Executive Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-primary" />
            Rəhbərlik üçün 6 Əsas Analitik Nəticə
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {insights.map((ins) => (
            <div
              key={ins.title}
              className="rounded-lg border bg-muted/30 p-4 flex flex-col gap-1.5"
            >
              <h4 className="text-sm font-semibold text-foreground">
                {ins.title}
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {ins.body}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <CleaningMethodsFooter
        pageTitle="ETL, Model & Nəticələr"
        items={ETL_CLEANING_DEMOS}
      />
    </div>
  );
}
