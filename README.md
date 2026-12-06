# TexnoModa — Satış və Analitika Dashboard (2024–2025)

**Fənn:** Data analitika və süni intellektin tətbiqləri  
**Tələbə:** David Məmmədov (`M415a1`)  
**Texnologiyalar:** JavaScript ETL (Node.js + Ulduz Sxemi) + Next.js 16 + Tailwind CSS v4 + shadcn/ui + Recharts + PostgreSQL DDL

## Layihənin Strukturu
- `etl/clean_and_model.js` — 5 xam mənbəni (CSV, JSON, 2 vərəqli Excel — həm qovluqdan, həm də `3_TexnoModa_Onlayn_Magaza.zip` arxivindən) təmizləyən, Ulduz Sxemini quran və dashboard kubunu yaradan Node.js JavaScript ETL skripti
- `etl/cleaned/` — Təmizlənmiş Ulduz Sxemi cədvəlləri (`dim_tarix.csv`, `dim_filial.csv`, `dim_kampaniya.csv`, `dim_mehsul.csv`, `fact_satis.csv`, `fact_qaytarma.csv`)
- `etl/postgres_schema.sql` — İstəyə bağlı PostgreSQL verilənlər bazası üçün tam DDL + `\copy` yükləmə skripti
- `src/lib/cleaning-methods.ts` — Dashboard və ETL-də istifadə olunan sadə JS təmizləmə funksiyaları (`trim`, `toUpperCase`, `toLowerCase`, `replace`, `split`, `padStart`)
- `src/data/dashboard-data.json` — Təmizlənmiş model əsasında hesablanmış interaktiv analitika kubu
- `src/components/dashboard/` — 5 bölməli interaktiv hesabat (`İcmal`, `Drill-Down & Məhsullar`, `Kampaniyalar & Onlayn`, `Qaytarmalar`, `ETL, Model & Nəticələr`) — hər səhifənin sonunda həmin səhifəyə aid JS təmizləmə metodları kod + canlı Giriş → Çıxış nümunəsi ilə göstərilir.

## İstifadə Olunan Sadə JS Təmizləmə Metodları
| Əməliyyat | JavaScript Metodu | Nümunə (Əvvəl → Sonra) |
| :--- | :--- | :--- |
| **Trim** (boşluq silmə) | `.trim().replace(/\s+/g, " ")` | `"28 Mall "` → `"28 Mall"` |
| **Upper / Lower / Title** | `.toUpperCase()`, `.toLowerCase()` | `"tm-0085"`, `"URBANO"` → `"TM-0085"`, `"Urbano"` |
| **Replace** (mətn əvəzi) | `.replace(/AZN/g, "")`, `.replace(/ədəd/g, "")` | `"19.13 AZN"` → `19.13`, `"1 ədəd"` → `1` |
| **Split** (bölmə) | `.split(">")`, `.split("\|")`, `.split("T")` | `"Elektronika > Telefonlar > Smartfon"` → 3 sütun |
| **Zero-Pad** (SKU) | `.padStart(4, "0")` | `"TM-37"`, `"TM0028"` → `"TM-0037"`, `"TM-0028"` |
| **Dublikat silmə** | `new Set()` | 1,390 dublikat sətir silindi |

## İşə Salma
```bash
npm install
npm run dev
```
Brauzerdə açın: `http://localhost:3000`

### JS ETL Skriptini Yenidən İşə Salmaq
```bash
npm run etl
```

### Tip Yoxlaması və Build
```bash
npm run typecheck
npm run build
```

### Docker / Coolify Deploy (`dataanalitikaserbestissabirsabirli.davidjs.dev`)
Layihədə `output: "standalone"` ilə multi-stage [Dockerfile](./Dockerfile) və [.dockerignore](./.dockerignore) hazırdır:
- **Build Pack:** `Dockerfile`
- **Port:** `3000`
- **Domain:** `https://dataanalitikaserbestissabirsabirli.davidjs.dev`
```bash
docker build -t texnomoda-dashboard .
docker run -p 3000:3000 texnomoda-dashboard
```
