export interface EtlAudit {
  raw_sales_rows: number;
  exact_duplicates_removed: number;
  negative_qty_removed: number;
  excel_serial_dates_fixed: number;
  dirty_qty_formats_fixed: number;
  zero_price_imputed: number;
  lowercase_sku_fixed: number;
  guest_customers: number;
  raw_branch_variants: number;
  raw_payment_variants: number;
  raw_discount_variants: number;
  mehsul_sheets_merged: number;
  mehsul_maya_azn_fixed: number;
  mehsul_brand_variants_before: number;
  mehsul_brand_variants_after: number;
  clean_sales_rows: number;
  unique_orders: number;
  raw_returns_nested: number;
  clean_returns_rows: number;
}

export interface Filial {
  filial_kodu: string;
  filial_adi: string;
  seher: string;
  acilis_tarixi: string;
  sahe_m2: number | null;
  isci_sayi: number | null;
  kanal: "Onlayn" | "Fiziki";
}

export interface Mehsul {
  mehsul_kodu: string;
  mehsul_adi: string;
  kateqoriya: string;
  alt_kateqoriya: string;
  mehsul_tipi: string;
  brend: string;
  maya_deyeri: number;
  siyahi_qiymeti: number;
  menbe_vereq: string;
  esas_qaytarma_sebebi: string;
}

export interface MonthlyCubeRow {
  il: number;
  ay_no: number;
  ay_adi: string;
  filial_kodu: string;
  kanal: "Onlayn" | "Fiziki";
  kateqoriya: string;
  xalis_satis: number;
  umumi_satis: number;
  endirim_meblegi: number;
  menfeet: number;
  miqdar: number;
  sifaris_sayi: number;
  qaytarma_sayi: number;
  qaytarma_meblegi: number;
}

export interface OrderCubeRow {
  il: number;
  ay_no: number;
  filial_kodu: string;
  kanal: "Onlayn" | "Fiziki";
  sifaris_sayi: number;
}

export interface DrilldownCubeRow {
  il: number;
  kanal: "Onlayn" | "Fiziki";
  filial_kodu: string;
  mehsul_kodu: string;
  xalis_satis: number;
  menfeet: number;
  miqdar: number;
  qaytarma_sayi: number;
  qaytarma_meblegi: number;
}

export interface CampaignRow {
  kampaniya_id: string;
  kampaniya_adi: string;
  il: number;
  baslama: string;
  bitme: string;
  gun_sayi: number;
  endirim_faizi: number;
  ehate: string;
  xalis_satis: number;
  umumi_satis: number;
  endirim_meblegi: number;
  menfeet: number;
  marja_faizi: number;
  miqdar: number;
  sifaris_sayi: number;
  gunluk_xalis_satis: number;
  gunluk_menfeet: number;
  adi_gun_ortalama: number;
  gunluk_artim_faizi: number;
}

export interface CampaignBreakdownRow {
  kampaniya_id: string;
  il: number;
  kanal: "Onlayn" | "Fiziki";
  filial_kodu: string;
  kateqoriya: string;
  xalis_satis: number;
  menfeet: number;
  miqdar: number;
}

export interface OnlineSubRow {
  il: number;
  ay_no: number;
  ay_adi: string;
  alt_kanal: string;
  kateqoriya: string;
  xalis_satis: number;
  menfeet: number;
  miqdar: number;
  sifaris_sayi: number;
}

export interface PaymentRow {
  il: number;
  kanal: string;
  filial_kodu: string;
  kateqoriya: string;
  odenis: string;
  xalis_satis: number;
  sifaris_sayi: number;
  miqdar: number;
}

export interface DeliveryRow {
  il: number;
  kanal: string;
  filial_kodu: string;
  kateqoriya: string;
  catdirilma: string;
  xalis_satis: number;
  sifaris_sayi: number;
  miqdar: number;
}

export interface ReturnReasonRow {
  il: number;
  kanal: string;
  filial_kodu: string;
  kateqoriya: string;
  sebeb: string;
  say: number;
  mebleg: number;
}

export interface DailySeriesRow {
  tarix: string;
  il: number;
  ay_no: number;
  hefte_gunu: number;
  hefte_sonu: number;
  kampaniya_id: string | null;
  kampaniya_adi: string | null;
  xalis_satis: number;
  menfeet: number;
  el_xalis_satis: number;
  el_menfeet: number;
  usaq_geyim_satis: number;
  sifaris_sayi: number;
  qaytarma_sayi: number;
  qaytarma_meblegi: number;
}

export interface WeekdayCubeRow {
  il: number;
  hefte_gunu: number;
  hefte_sonu: number;
  filial_kodu: string;
  kanal: string;
  kateqoriya: string;
  gun_sayi: number;
  xalis_satis: number;
  menfeet: number;
}

export interface ReturnLagCubeRow {
  il: number;
  ay_no: number;
  filial_kodu: string;
  kanal: string;
  kateqoriya: string;
  qaytarma_sayi: number;
  qaytarma_meblegi: number;
}

export interface DashboardData {
  meta: {
    company: string;
    period: string;
    generated_at: string;
    normal_daily_avg: Record<
      string,
      { xalis_satis: number; menfeet: number; marja: number }
    >;
  };
  etl_audit: EtlAudit;
  filiallar: Filial[];
  mehsullar: Mehsul[];
  monthly_cube: MonthlyCubeRow[];
  order_cube: OrderCubeRow[];
  drilldown_cube: DrilldownCubeRow[];
  campaigns: CampaignRow[];
  campaign_breakdown: CampaignBreakdownRow[];
  online_subchannels: OnlineSubRow[];
  payments: PaymentRow[];
  deliveries: DeliveryRow[];
  return_reasons: ReturnReasonRow[];
  daily_series: DailySeriesRow[];
  weekday_cube: WeekdayCubeRow[];
  return_lag_cube: ReturnLagCubeRow[];
}

export interface GlobalFilters {
  year: "all" | "2024" | "2025";
  channel: "all" | "Onlayn" | "Fiziki";
  branch: string;
  category: string;
}
