#!/usr/bin/env node
/**
 * TexnoModa — JavaScript ETL & Ulduz Sxemi (Star Schema) Skripti
 * 5 xam mənbəni (CSV, JSON, 2 vərəqli Excel) təmizləyir,
 * etl/cleaned/*.csv və src/data/dashboard-data.json fayllarını yaradır.
 */

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const PROJECT_DIR = path.resolve(__dirname, "..");
const PARENT_DIR = path.dirname(PROJECT_DIR);
const CLEAN_DIR = path.join(PROJECT_DIR, "etl", "cleaned");
const DATA_DIR = path.join(PROJECT_DIR, "src", "data");

fs.mkdirSync(CLEAN_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

const MONTH_NAMES_AZ = {
  1: "Yan",
  2: "Fev",
  3: "Mar",
  4: "Apr",
  5: "May",
  6: "İyn",
  7: "İyl",
  8: "Avq",
  9: "Sen",
  10: "Okt",
  11: "Noy",
  12: "Dek",
};

// =====================================================================
// 1. SADƏ DATA TƏMİZLƏMƏ METODLARI (trim, upper/lower, replace, split)
// =====================================================================
function trimText(val) {
  return String(val ?? "").trim().replace(/\s+/g, " ");
}

function cleanSku(rawVal) {
  const s = trimText(rawVal).toUpperCase();
  const digits = s.replace(/\D/g, "");
  return digits ? `TM-${digits.padStart(4, "0")}` : s;
}

function cleanBrand(rawVal) {
  const s = trimText(rawVal);
  const low = s.toLowerCase().replace(/i̇/g, "i");
  const mapping = {
    "moda line": "Moda Line",
    urbano: "Urbano",
    homly: "Homly",
    novex: "Novex",
    orbix: "Orbix",
    sonik: "Sonik",
    vortexa: "Vortexa",
    zentra: "Zentra",
    arcline: "Arcline",
    balaca: "Balaca",
    bassly: "Bassly",
    brevio: "Brevio",
    denimo: "Denimo",
    klikx: "Klikx",
    lilia: "Lilia",
    tempo: "Tempo",
  };
  if (mapping[low]) return mapping[low];
  return s
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function cleanMaya(rawVal) {
  const upper = trimText(rawVal).toUpperCase();
  const hadAzn = upper.includes("AZN");
  const num = Number.parseFloat(upper.replace(/AZN/g, "").trim());
  return { value: Number(num.toFixed(2)), hadAzn };
}

function parseQty(rawVal) {
  const cleaned = trimText(rawVal).toLowerCase().replace(/ədəd/g, "").trim();
  return Math.round(Number(cleaned));
}

function parseDiscount(rawVal) {
  const s = trimText(rawVal).toLowerCase();
  if (["", "yoxdur", "0", "0%", "0.0", "0.00"].includes(s)) return 0.0;
  if (s.endsWith("%")) {
    return Number((Number.parseFloat(s.slice(0, -1).trim()) / 100).toFixed(4));
  }
  const num = Number.parseFloat(s);
  return Number((num > 1 ? num / 100 : num).toFixed(4));
}

function parseDateAny(rawVal) {
  const s = trimText(rawVal);
  if (/^\d+$/.test(s)) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
    return { date: dt.toISOString().slice(0, 10), wasSerial: true };
  }
  if (s.includes(".")) {
    const [dd, mm, yyyy] = s.split(".");
    return {
      date: `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`,
      wasSerial: false,
    };
  }
  if (s.includes("T")) {
    return { date: s.split("T")[0], wasSerial: false };
  }
  return { date: s.slice(0, 10), wasSerial: false };
}

function mapBranch(rawB) {
  const s = trimText(rawB).toLowerCase().replace(/i̇/g, "i");
  if (s === "website") return { filial_kodu: "F00", alt_kanal: "Website" };
  if (s === "mobil tətbiq")
    return { filial_kodu: "F00", alt_kanal: "Mobil tətbiq" };
  if (s === "onlayn" || s === "online")
    return { filial_kodu: "F00", alt_kanal: "Digər Onlayn" };
  if (s.includes("gənclik") || s.includes("genclik"))
    return { filial_kodu: "F01", alt_kanal: "Fiziki" };
  if (s.includes("28")) return { filial_kodu: "F02", alt_kanal: "Fiziki" };
  if (s.includes("gəncə") || s.includes("gence"))
    return { filial_kodu: "F03", alt_kanal: "Fiziki" };
  if (s.includes("lənkəran") || s.includes("lenkeran"))
    return { filial_kodu: "F04", alt_kanal: "Fiziki" };
  if (s.includes("sumqayıt") || s.includes("sumqayit"))
    return { filial_kodu: "F05", alt_kanal: "Fiziki" };
  return { filial_kodu: "F00", alt_kanal: "Digər Onlayn" };
}

function mapPayment(rawVal) {
  const s = trimText(rawVal).toLowerCase();
  if (s.includes("6")) return "Taksit 6 ay";
  if (s.includes("12")) return "Taksit 12 ay";
  if (s.includes("nağd") || s.includes("nagd")) return "Nağd";
  return "Kart";
}

function parseCustomer(rawCust) {
  const s = trimText(rawCust);
  if (!s.includes("|")) {
    return { ad: "Qonaq", cins: "Naməlum", yas: null, isGuest: true };
  }
  const parts = s.split("|").map((p) => p.trim());
  const yas = /^\d+$/.test(parts[2] || "") ? Number(parts[2]) : null;
  return {
    ad: parts[0] || "Qonaq",
    cins: parts[1] || "Naməlum",
    yas,
    isGuest: false,
  };
}

function ageGroup(age) {
  if (age === null) return "Qonaq";
  if (age <= 25) return "18–25";
  if (age <= 35) return "26–35";
  if (age <= 45) return "36–45";
  if (age <= 55) return "46–55";
  return "56+";
}

// =====================================================================
// 2. XAM MƏNBƏ OXUYUCULARI (ZIP / XLSX / CSV — əlavə paket olmadan)
// =====================================================================
function readZipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error("Etibarsız ZIP faylı");
  const total = buf.readUInt16LE(eocd + 10);
  let ptr = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let i = 0; i < total; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOff = buf.readUInt32LE(ptr + 42);
    const name = buf.toString("utf8", ptr + 46, ptr + 46 + nameLen);
    ptr += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compSize);
    out[name] = method === 0 ? raw : zlib.inflateRawSync(raw);
  }
  return out;
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

function parseXmlAttrs(str) {
  const attrs = {};
  const re = /([A-Za-z0-9_:]+)="([^"]*)"/g;
  let m;
  while ((m = re.exec(str))) attrs[m[1]] = decodeXml(m[2]);
  return attrs;
}

function readXlsxBuffer(buf) {
  const entries = readZipEntries(buf);
  const strings = [];
  if (entries["xl/sharedStrings.xml"]) {
    const ssXml = entries["xl/sharedStrings.xml"].toString("utf8");
    const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    let m;
    while ((m = siRe.exec(ssXml))) {
      let text = "";
      const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let tm;
      while ((tm = tRe.exec(m[1]))) text += decodeXml(tm[1]);
      strings.push(text);
    }
  }
  const relsXml = entries["xl/_rels/workbook.xml.rels"].toString("utf8");
  const relMap = {};
  const relRe = /<Relationship\b([^>]*?)\/?>/g;
  let rm;
  while ((rm = relRe.exec(relsXml))) {
    const a = parseXmlAttrs(rm[1]);
    relMap[a.Id] = a.Target;
  }
  const wbXml = entries["xl/workbook.xml"].toString("utf8");
  const shRe = /<sheet\b([^>]*?)\/?>/g;
  const out = {};
  let sm;
  while ((sm = shRe.exec(wbXml))) {
    const a = parseXmlAttrs(sm[1]);
    const name = a.name;
    const rid = a["r:id"];
    let target = "xl/" + relMap[rid].replace(/^\/+/, "");
    if (target.startsWith("xl/xl/")) target = target.slice(3);
    const sXml = entries[target].toString("utf8");
    const rows = [];
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rwm;
    while ((rwm = rowRe.exec(sXml))) {
      const rvals = [];
      const cRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cm;
      while ((cm = cRe.exec(rwm[1]))) {
        const ca = parseXmlAttrs(cm[1]);
        const body = cm[2] || "";
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
        let val = "";
        if (vMatch) {
          val = ca.t === "s" ? strings[Number(vMatch[1])] : decodeXml(vMatch[1]);
        } else {
          const isMatch = /<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body);
          if (isMatch) {
            const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
            let tm;
            while ((tm = tRe.exec(isMatch[1]))) val += decodeXml(tm[1]);
          }
        }
        rvals.push(val);
      }
      rows.push(rvals);
    }
    out[name] = rows;
  }
  return out;
}

function parseCsvLine(line) {
  const res = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      res.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  res.push(cur);
  return res;
}

function openRawSource() {
  const dirCandidates = [
    path.join(PARENT_DIR, "3_TexnoModa_Onlayn_Magaza"),
    path.join(PROJECT_DIR, "3_TexnoModa_Onlayn_Magaza"),
    path.join(PROJECT_DIR, "etl", "raw", "3_TexnoModa_Onlayn_Magaza"),
  ];
  const zipCandidates = [
    path.join(PARENT_DIR, "3_TexnoModa_Onlayn_Magaza.zip"),
    path.join(PROJECT_DIR, "3_TexnoModa_Onlayn_Magaza.zip"),
  ];
  const folder = dirCandidates.find((d) => fs.existsSync(d) && fs.statSync(d).isDirectory());
  if (folder) {
    return (filename) => fs.readFileSync(path.join(folder, filename));
  }
  const zipPath = zipCandidates.find((z) => fs.existsSync(z) && fs.statSync(z).isFile());
  if (!zipPath) {
    throw new Error("Xam data qovluğu (3_TexnoModa_Onlayn_Magaza) və ya .zip arxivi tapılmadı.");
  }
  const zipEntries = readZipEntries(fs.readFileSync(zipPath));
  return (filename) => {
    const key = Object.keys(zipEntries).find((k) => k === filename || k.endsWith("/" + filename));
    if (!key) throw new Error(`${filename} arxivdə tapılmadı: ${zipPath}`);
    return zipEntries[key];
  };
}

function writeCsv(filename, rows) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => esc(r[h])).join(","));
  }
  fs.writeFileSync(path.join(CLEAN_DIR, filename), lines.join("\n") + "\n", "utf8");
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// =====================================================================
// 3. ƏSAS ETL AXINI (EXTRACT -> TRANSFORM -> LOAD)
// =====================================================================
function runEtl() {
  const readRaw = openRawSource();

  // 3.1 dim_filial
  const filialRows = readXlsxBuffer(readRaw("Filiallar.xlsx")).Filiallar;
  const dimFilial = [];
  const filialMap = new Map();
  for (const r of filialRows.slice(1)) {
    const kod = trimText(r[0]);
    const rec = {
      filial_kodu: kod,
      filial_adi: trimText(r[1]),
      seher: trimText(r[2]),
      acilis_tarixi: parseDateAny(r[3]).date,
      sahe_m2: r[4] && trimText(r[4]) !== "" ? Number(r[4]) : null,
      isci_sayi: r[5] && trimText(r[5]) !== "" ? Number(r[5]) : null,
      kanal: kod === "F00" ? "Onlayn" : "Fiziki",
    };
    dimFilial.push(rec);
    filialMap.set(kod, rec);
  }

  // 3.2 dim_kampaniya
  const kampRows = readXlsxBuffer(readRaw("Kampaniyalar.xlsx")).Kampaniyalar;
  const dimKampaniya = [];
  kampRows.slice(1).forEach((r, idx) => {
    const baslama = parseDateAny(r[1]).date;
    const bitme = parseDateAny(r[2]).date;
    const d1 = new Date(baslama + "T00:00:00Z");
    const d2 = new Date(bitme + "T00:00:00Z");
    const gunSayi = Math.round((d2 - d1) / 86400000) + 1;
    dimKampaniya.push({
      kampaniya_id: `K${String(idx + 1).padStart(2, "0")}`,
      kampaniya_adi: trimText(r[0]),
      il: Number(baslama.slice(0, 4)),
      baslama,
      bitme,
      gun_sayi: gunSayi,
      endirim_faizi: parseDiscount(r[3]),
      ehate: trimText(r[4]),
    });
  });

  // 3.3 dim_mehsul (2 vərəq append edilir)
  const mehsulSheets = readXlsxBuffer(readRaw("Mehsullar.xlsx"));
  const dimMehsul = [];
  const mehsulMap = new Map();
  let mayaAznFixed = 0;
  const rawBrands = new Set();
  const cleanBrands = new Set();

  for (const [sheetName, rows] of Object.entries(mehsulSheets)) {
    for (const r of rows.slice(1)) {
      if (r.length < 6) continue;
      const kod = cleanSku(r[0]);
      const ad = trimText(r[1]);
      const parts = trimText(r[2]).split(">").map((p) => p.trim());
      const kat = parts[0];
      const altKat = parts[1] || parts[0];
      const tip = parts[2] || altKat;

      const rawB = r[3];
      rawBrands.add(rawB);
      const brend = cleanBrand(rawB);
      cleanBrands.add(brend);

      const { value: maya, hadAzn } = cleanMaya(r[4]);
      if (hadAzn) mayaAznFixed++;
      const siyahiQiymet = round2(Number.parseFloat(trimText(r[5])));

      const rec = {
        mehsul_kodu: kod,
        mehsul_adi: ad,
        kateqoriya: kat,
        alt_kateqoriya: altKat,
        mehsul_tipi: tip,
        brend,
        maya_deyeri: maya,
        siyahi_qiymeti: siyahiQiymet,
        menbe_vereq: sheetName,
      };
      dimMehsul.push(rec);
      mehsulMap.set(kod, rec);
    }
  }

  // 3.4 dim_tarix (2024-01-01 .. 2025-12-31)
  const dimTarix = [];
  let curMs = Date.UTC(2024, 0, 1);
  const endMs = Date.UTC(2025, 11, 31);
  while (curMs <= endMs) {
    const dt = new Date(curMs);
    const il = dt.getUTCFullYear();
    const ayNo = dt.getUTCMonth() + 1;
    const wd = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
    dimTarix.push({
      tarix: dt.toISOString().slice(0, 10),
      il,
      rub: `Q${Math.floor((ayNo - 1) / 3) + 1}`,
      ay_no: ayNo,
      ay_adi: MONTH_NAMES_AZ[ayNo],
      ay_il: `${il}-${String(ayNo).padStart(2, "0")}`,
      hefte_gunu: wd,
      hefte_sonu: wd >= 6 ? 1 : 0,
    });
    curMs += 86400000;
  }

  // 3.5 fact_satis
  const audit = {
    raw_sales_rows: 0,
    exact_duplicates_removed: 0,
    negative_qty_removed: 0,
    excel_serial_dates_fixed: 0,
    dirty_qty_formats_fixed: 0,
    zero_price_imputed: 0,
    lowercase_sku_fixed: 0,
    guest_customers: 0,
    raw_branch_variants: 0,
    raw_payment_variants: 0,
    raw_discount_variants: 0,
    mehsul_sheets_merged: Object.keys(mehsulSheets).length,
    mehsul_maya_azn_fixed: mayaAznFixed,
    mehsul_brand_variants_before: rawBrands.size,
    mehsul_brand_variants_after: cleanBrands.size,
    clean_sales_rows: 0,
    unique_orders: 0,
    raw_returns_nested: 0,
    clean_returns_rows: 0,
  };

  function matchCampaign(tarix, kat, altKat) {
    for (const k of dimKampaniya) {
      if (k.baslama <= tarix && tarix <= k.bitme) {
        const eh = k.ehate;
        if (eh === "Hamısı" || eh === kat) {
          return { id: k.kampaniya_id, name: k.kampaniya_adi };
        }
        if (eh.includes(">")) {
          const ep = eh.split(">").map((x) => x.trim());
          if (ep[0] === kat && ep[1] === altKat) {
            return { id: k.kampaniya_id, name: k.kampaniya_adi };
          }
        }
      }
    }
    return { id: "", name: "Kampaniyasız" };
  }

  const seenRows = new Set();
  const rawBranchesSet = new Set();
  const rawPaymentsSet = new Set();
  const rawDiscountsSet = new Set();
  const uniqueOrdersSet = new Set();

  const factSatis = [];
  const orderLineLookup = new Map();

  const csvText = readRaw("Satislar_2024_2025.csv").toString("utf8").replace(/^\uFEFF/, "");
  const csvLines = csvText.split(/\r?\n/);
  const headers = parseCsvLine(csvLines[0]);
  const colIdx = Object.fromEntries(headers.map((h, i) => [h, i]));

  for (let i = 1; i < csvLines.length; i++) {
    const line = csvLines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    audit.raw_sales_rows++;

    const rawBranch = cols[colIdx["Filial"]];
    const rawPay = cols[colIdx["Ödəniş"]];
    const rawDisc = cols[colIdx["Endirim"]];
    rawBranchesSet.add(rawBranch);
    rawPaymentsSet.add(rawPay);
    rawDiscountsSet.add(rawDisc);

    const rowSig = line;
    if (seenRows.has(rowSig)) {
      audit.exact_duplicates_removed++;
      continue;
    }
    seenRows.add(rowSig);

    const rawM = cols[colIdx["Miqdar"]].trim();
    if (!/^-?\d+$/.test(rawM)) audit.dirty_qty_formats_fixed++;
    const miqdar = parseQty(rawM);
    if (miqdar <= 0) {
      audit.negative_qty_removed++;
      continue;
    }

    const { date: tarix, wasSerial } = parseDateAny(cols[colIdx["Tarix"]]);
    if (wasSerial) audit.excel_serial_dates_fixed++;

    const rawSkuOrig = cols[colIdx["Məhsul kodu"]];
    const sku = cleanSku(rawSkuOrig);
    if (rawSkuOrig !== sku) audit.lowercase_sku_fixed++;
    const prod = mehsulMap.get(sku);

    const { filial_kodu, alt_kanal } = mapBranch(rawBranch);
    const kanal = filialMap.get(filial_kodu).kanal;

    let vahidQiymet = Number.parseFloat(trimText(cols[colIdx["Vahid qiymət"]]));
    if (vahidQiymet <= 0) {
      vahidQiymet = prod.siyahi_qiymeti;
      audit.zero_price_imputed++;
    }

    const endirim = parseDiscount(rawDisc);
    const odenis = mapPayment(rawPay);

    const cust = parseCustomer(cols[colIdx["Müştəri (Ad | Cins | Yaş)"]]);
    if (cust.isGuest) audit.guest_customers++;
    const yasQrupu = ageGroup(cust.yas);

    const catdirilma = trimText(cols[colIdx["Çatdırılma"]]) || "Mağazada satış";

    const umumi = round2(miqdar * vahidQiymet);
    const endirimMeb = round2(umumi * endirim);
    const xalis = round2(umumi - endirimMeb);
    const mayaCemi = round2(miqdar * prod.maya_deyeri);
    const menfeet = round2(xalis - mayaCemi);

    const camp = matchCampaign(tarix, prod.kateqoriya, prod.alt_kateqoriya);
    const il = Number(tarix.slice(0, 4));
    const ayNo = Number(tarix.slice(5, 7));
    const sifarisNo = trimText(cols[colIdx["Sifariş No"]]);
    const setir = Number(trimText(cols[colIdx["Sətir"]]));
    uniqueOrdersSet.add(sifarisNo);

    const rec = {
      sifaris_no: sifarisNo,
      setir,
      tarix,
      il,
      ay_no: ayNo,
      filial_kodu,
      kanal,
      onlayn_alt_kanal: alt_kanal,
      mehsul_kodu: sku,
      miqdar,
      vahid_qiymet: round2(vahidQiymet),
      endirim_faizi: endirim,
      umumi_satis: umumi,
      endirim_meblegi: endirimMeb,
      xalis_satis: xalis,
      maya_cemi: mayaCemi,
      menfeet,
      odenis,
      catdirilma,
      cins: cust.cins,
      yas_qrupu: yasQrupu,
      kampaniya_id: camp.id,
      kampaniya_adi: camp.name,
    };
    factSatis.push(rec);
    orderLineLookup.set(`${sifarisNo}::${setir}`, rec);
  }

  audit.raw_branch_variants = rawBranchesSet.size;
  audit.raw_payment_variants = rawPaymentsSet.size;
  audit.raw_discount_variants = rawDiscountsSet.size;
  audit.clean_sales_rows = factSatis.length;
  audit.unique_orders = uniqueOrdersSet.size;

  // 3.6 fact_qaytarma (nested JSON -> flat)
  const rawQ = JSON.parse(readRaw("Qaytarmalar.json").toString("utf8")).qaytarmalar;
  audit.raw_returns_nested = rawQ.length;

  const factQaytarma = rawQ.map((q) => {
    const sNo = trimText(q.sifaris.no);
    const sSetir = Number(q.sifaris.setir);
    const qTarix = parseDateAny(q.tarix).date;
    const sku = cleanSku(q.mehsul.kod);
    const say = Number(q.mehsul.say);
    const sebeb = trimText(q.sebeb);
    const geriOdenis = round2(Number(q.geri_odenis_azn));

    const orig = orderLineLookup.get(`${sNo}::${sSetir}`);
    const prod = mehsulMap.get(sku);

    return {
      qaytarma_id: trimText(q.qaytarma_id),
      sifaris_no: sNo,
      setir: sSetir,
      qaytarma_tarixi: qTarix,
      il: orig ? orig.il : Number(qTarix.slice(0, 4)),
      ay_no: orig ? orig.ay_no : Number(qTarix.slice(5, 7)),
      filial_kodu: orig ? orig.filial_kodu : "F00",
      kanal: orig ? orig.kanal : "Onlayn",
      mehsul_kodu: sku,
      kateqoriya: prod ? prod.kateqoriya : "Naməlum",
      alt_kateqoriya: prod ? prod.alt_kateqoriya : "Naməlum",
      say,
      sebeb,
      geri_odenis_azn: geriOdenis,
    };
  });
  audit.clean_returns_rows = factQaytarma.length;

  // 4. Export Star Schema CSVs
  writeCsv("dim_tarix.csv", dimTarix);
  writeCsv("dim_filial.csv", dimFilial);
  writeCsv("dim_kampaniya.csv", dimKampaniya);
  writeCsv("dim_mehsul.csv", dimMehsul);
  writeCsv("fact_satis.csv", factSatis);
  writeCsv("fact_qaytarma.csv", factQaytarma);

  // 5. Build Pre-Aggregated Cubes for Next.js Dashboard
  const monthlyAgg = new Map();
  const orderAgg = new Map();
  const drillAgg = new Map();
  const onlineSubAgg = new Map();
  const payAgg = new Map();
  const delivAgg = new Map();
  const dailySales = new Map();
  const campAgg = new Map();
  const campBreakAgg = new Map();

  // Pattern & Timeline cubes
  const tarixInfoMap = new Map(dimTarix.map((t) => [t.tarix, t]));
  const dailyMap = new Map(
    dimTarix.map((t) => [
      t.tarix,
      {
        tarix: t.tarix,
        il: t.il,
        ay_no: t.ay_no,
        hefte_gunu: t.hefte_gunu,
        hefte_sonu: t.hefte_sonu,
        kampaniya_id: null,
        kampaniya_adi: null,
        xalis_satis: 0,
        menfeet: 0,
        el_xalis_satis: 0,
        el_menfeet: 0,
        usaq_geyim_satis: 0,
        orders: new Set(),
        qaytarma_sayi: 0,
        qaytarma_meblegi: 0,
      },
    ])
  );
  // Mark active campaign per date if any (matching all or primary campaign)
  for (const k of dimKampaniya) {
    let tMs = new Date(k.baslama + "T00:00:00Z").getTime();
    const endTMs = new Date(k.bitme + "T00:00:00Z").getTime();
    while (tMs <= endTMs) {
      const dsKey = new Date(tMs).toISOString().slice(0, 10);
      const row = dailyMap.get(dsKey);
      if (row) {
        row.kampaniya_id = k.kampaniya_id;
        row.kampaniya_adi = k.kampaniya_adi;
      }
      tMs += 86400000;
    }
  }
  const weekdayDayCounts = { 2024: {}, 2025: {} };
  for (const t of dimTarix) {
    weekdayDayCounts[t.il][t.hefte_gunu] = (weekdayDayCounts[t.il][t.hefte_gunu] || 0) + 1;
  }
  const weekdayAgg = new Map();
  const returnLagAgg = new Map();

  for (const s of factSatis) {
    const prod = mehsulMap.get(s.mehsul_kodu);
    const kat = prod.kateqoriya;

    const mk = `${s.il}|${s.ay_no}|${s.filial_kodu}|${s.kanal}|${kat}`;
    if (!monthlyAgg.has(mk)) {
      monthlyAgg.set(mk, {
        il: s.il,
        ay_no: s.ay_no,
        filial_kodu: s.filial_kodu,
        kanal: s.kanal,
        kateqoriya: kat,
        xalis_satis: 0,
        umumi_satis: 0,
        endirim_meblegi: 0,
        menfeet: 0,
        miqdar: 0,
        orders: new Set(),
        qaytarma_sayi: 0,
        qaytarma_meblegi: 0,
      });
    }
    const m = monthlyAgg.get(mk);
    m.xalis_satis += s.xalis_satis;
    m.umumi_satis += s.umumi_satis;
    m.endirim_meblegi += s.endirim_meblegi;
    m.menfeet += s.menfeet;
    m.miqdar += s.miqdar;
    m.orders.add(s.sifaris_no);

    const okOrder = `${s.il}|${s.ay_no}|${s.filial_kodu}|${s.kanal}`;
    if (!orderAgg.has(okOrder)) {
      orderAgg.set(okOrder, {
        il: s.il,
        ay_no: s.ay_no,
        filial_kodu: s.filial_kodu,
        kanal: s.kanal,
        orders: new Set(),
      });
    }
    orderAgg.get(okOrder).orders.add(s.sifaris_no);

    const dk = `${s.il}|${s.kanal}|${s.filial_kodu}|${s.mehsul_kodu}`;
    if (!drillAgg.has(dk)) {
      drillAgg.set(dk, {
        il: s.il,
        kanal: s.kanal,
        filial_kodu: s.filial_kodu,
        mehsul_kodu: s.mehsul_kodu,
        xalis_satis: 0,
        menfeet: 0,
        miqdar: 0,
        qaytarma_sayi: 0,
        qaytarma_meblegi: 0,
      });
    }
    const d = drillAgg.get(dk);
    d.xalis_satis += s.xalis_satis;
    d.menfeet += s.menfeet;
    d.miqdar += s.miqdar;

    if (s.kanal === "Onlayn") {
      const ok = `${s.il}|${s.ay_no}|${s.onlayn_alt_kanal}|${kat}`;
      if (!onlineSubAgg.has(ok)) {
        onlineSubAgg.set(ok, {
          il: s.il,
          ay_no: s.ay_no,
          alt_kanal: s.onlayn_alt_kanal,
          kateqoriya: kat,
          xalis_satis: 0,
          menfeet: 0,
          miqdar: 0,
          orders: new Set(),
        });
      }
      const o = onlineSubAgg.get(ok);
      o.xalis_satis += s.xalis_satis;
      o.menfeet += s.menfeet;
      o.miqdar += s.miqdar;
      o.orders.add(s.sifaris_no);
    }

    const pk = `${s.il}|${s.kanal}|${s.filial_kodu}|${kat}|${s.odenis}`;
    if (!payAgg.has(pk)) {
      payAgg.set(pk, {
        il: s.il,
        kanal: s.kanal,
        filial_kodu: s.filial_kodu,
        kateqoriya: kat,
        odenis: s.odenis,
        xalis_satis: 0,
        orders: new Set(),
        miqdar: 0,
      });
    }
    const p = payAgg.get(pk);
    p.xalis_satis += s.xalis_satis;
    p.orders.add(s.sifaris_no);
    p.miqdar += s.miqdar;

    const dlk = `${s.il}|${s.kanal}|${s.filial_kodu}|${kat}|${s.catdirilma}`;
    if (!delivAgg.has(dlk)) {
      delivAgg.set(dlk, {
        il: s.il,
        kanal: s.kanal,
        filial_kodu: s.filial_kodu,
        kateqoriya: kat,
        catdirilma: s.catdirilma,
        xalis_satis: 0,
        orders: new Set(),
        miqdar: 0,
      });
    }
    const dl = delivAgg.get(dlk);
    dl.xalis_satis += s.xalis_satis;
    dl.orders.add(s.sifaris_no);
    dl.miqdar += s.miqdar;

    const dsk = `${s.il}|${s.tarix}`;
    if (!dailySales.has(dsk)) {
      dailySales.set(dsk, { il: s.il, tarix: s.tarix, xalis_satis: 0, menfeet: 0 });
    }
    const ds = dailySales.get(dsk);
    ds.xalis_satis += s.xalis_satis;
    ds.menfeet += s.menfeet;

    const dm = dailyMap.get(s.tarix);
    if (dm) {
      dm.xalis_satis += s.xalis_satis;
      dm.menfeet += s.menfeet;
      dm.orders.add(s.sifaris_no);
      if (kat === "Elektronika") {
        dm.el_xalis_satis += s.xalis_satis;
        dm.el_menfeet += s.menfeet;
      }
      if (kat === "Geyim" && prod.alt_kateqoriya === "Uşaq") {
        dm.usaq_geyim_satis += s.xalis_satis;
      }
    }

    const tInfo = tarixInfoMap.get(s.tarix);
    if (tInfo) {
      const wkKey = `${s.il}|${tInfo.hefte_gunu}|${s.filial_kodu}|${s.kanal}|${kat}`;
      if (!weekdayAgg.has(wkKey)) {
        weekdayAgg.set(wkKey, {
          il: s.il,
          hefte_gunu: tInfo.hefte_gunu,
          hefte_sonu: tInfo.hefte_sonu,
          filial_kodu: s.filial_kodu,
          kanal: s.kanal,
          kateqoriya: kat,
          gun_sayi: weekdayDayCounts[s.il][tInfo.hefte_gunu] || 52,
          xalis_satis: 0,
          menfeet: 0,
        });
      }
      const wRow = weekdayAgg.get(wkKey);
      wRow.xalis_satis += s.xalis_satis;
      wRow.menfeet += s.menfeet;
    }

    if (s.kampaniya_id) {
      if (!campAgg.has(s.kampaniya_id)) {
        campAgg.set(s.kampaniya_id, {
          xalis_satis: 0,
          umumi_satis: 0,
          endirim_meblegi: 0,
          menfeet: 0,
          miqdar: 0,
          orders: new Set(),
        });
      }
      const ca = campAgg.get(s.kampaniya_id);
      ca.xalis_satis += s.xalis_satis;
      ca.umumi_satis += s.umumi_satis;
      ca.endirim_meblegi += s.endirim_meblegi;
      ca.menfeet += s.menfeet;
      ca.miqdar += s.miqdar;
      ca.orders.add(s.sifaris_no);

      const cbk = `${s.kampaniya_id}|${s.il}|${s.kanal}|${s.filial_kodu}|${kat}`;
      if (!campBreakAgg.has(cbk)) {
        campBreakAgg.set(cbk, {
          kampaniya_id: s.kampaniya_id,
          il: s.il,
          kanal: s.kanal,
          filial_kodu: s.filial_kodu,
          kateqoriya: kat,
          xalis_satis: 0,
          menfeet: 0,
          miqdar: 0,
        });
      }
      const cb = campBreakAgg.get(cbk);
      cb.xalis_satis += s.xalis_satis;
      cb.menfeet += s.menfeet;
      cb.miqdar += s.miqdar;
    }
  }

  const returnReasons = new Map();
  const prodReturnReasons = new Map();

  for (const q of factQaytarma) {
    const mk = `${q.il}|${q.ay_no}|${q.filial_kodu}|${q.kanal}|${q.kateqoriya}`;
    if (monthlyAgg.has(mk)) {
      monthlyAgg.get(mk).qaytarma_sayi += q.say;
      monthlyAgg.get(mk).qaytarma_meblegi += q.geri_odenis_azn;
    }

    const dk = `${q.il}|${q.kanal}|${q.filial_kodu}|${q.mehsul_kodu}`;
    if (drillAgg.has(dk)) {
      drillAgg.get(dk).qaytarma_sayi += q.say;
      drillAgg.get(dk).qaytarma_meblegi += q.geri_odenis_azn;
    }

    const rk = `${q.il}|${q.kanal}|${q.filial_kodu}|${q.kateqoriya}|${q.sebeb}`;
    if (!returnReasons.has(rk)) {
      returnReasons.set(rk, {
        il: q.il,
        kanal: q.kanal,
        filial_kodu: q.filial_kodu,
        kateqoriya: q.kateqoriya,
        sebeb: q.sebeb,
        say: 0,
        mebleg: 0,
      });
    }
    const r = returnReasons.get(rk);
    r.say += q.say;
    r.mebleg += q.geri_odenis_azn;

    if (!prodReturnReasons.has(q.mehsul_kodu)) {
      prodReturnReasons.set(q.mehsul_kodu, new Map());
    }
    const pr = prodReturnReasons.get(q.mehsul_kodu);
    pr.set(q.sebeb, (pr.get(q.sebeb) || 0) + q.say);

    const dmRet = dailyMap.get(q.qaytarma_tarixi);
    if (dmRet) {
      dmRet.qaytarma_sayi += q.say;
      dmRet.qaytarma_meblegi += q.geri_odenis_azn;
    }

    const rYear = Number(q.qaytarma_tarixi.slice(0, 4));
    const rMonth = Number(q.qaytarma_tarixi.slice(5, 7));
    const rlKey = `${rYear}|${rMonth}|${q.filial_kodu}|${q.kanal}|${q.kateqoriya}`;
    if (!returnLagAgg.has(rlKey)) {
      returnLagAgg.set(rlKey, {
        il: rYear,
        ay_no: rMonth,
        filial_kodu: q.filial_kodu,
        kanal: q.kanal,
        kateqoriya: q.kateqoriya,
        qaytarma_sayi: 0,
        qaytarma_meblegi: 0,
      });
    }
    const rlRow = returnLagAgg.get(rlKey);
    rlRow.qaytarma_sayi += q.say;
    rlRow.qaytarma_meblegi += q.geri_odenis_azn;
  }

  // Campaign lift baseline
  function scopeMatches(ehate, kat, altKat) {
    if (ehate === "Hamısı" || ehate === kat) return true;
    if (ehate.includes(">")) {
      const ep = ehate.split(">").map((x) => x.trim());
      return ep[0] === kat && ep[1] === altKat;
    }
    return false;
  }

  const campDatesByYear = { 2024: new Set(), 2025: new Set() };
  for (const k of dimKampaniya) {
    let tMs = new Date(k.baslama + "T00:00:00Z").getTime();
    const endTMs = new Date(k.bitme + "T00:00:00Z").getTime();
    while (tMs <= endTMs) {
      campDatesByYear[k.il].add(new Date(tMs).toISOString().slice(0, 10));
      tMs += 86400000;
    }
  }

  const scopedDaily = new Map();
  const allNonCampDays = { 2024: new Set(), 2025: new Set() };
  const scopesList = Array.from(new Set(dimKampaniya.map((k) => k.ehate)));

  for (const s of factSatis) {
    const yr = s.il;
    const dt = s.tarix;
    if (!campDatesByYear[yr].has(dt)) {
      allNonCampDays[yr].add(dt);
      const prod = mehsulMap.get(s.mehsul_kodu);
      for (const sc of scopesList) {
        if (scopeMatches(sc, prod.kateqoriya, prod.alt_kateqoriya)) {
          const k = `${yr}|${sc}`;
          scopedDaily.set(k, (scopedDaily.get(k) || 0) + s.xalis_satis);
        }
      }
    }
  }

  const normalDailyAvg = {};
  for (const yr of [2024, 2025]) {
    let sumSales = 0;
    let sumProf = 0;
    let cnt = 0;
    for (const v of dailySales.values()) {
      if (v.il === yr && !campDatesByYear[yr].has(v.tarix)) {
        sumSales += v.xalis_satis;
        sumProf += v.menfeet;
        cnt++;
      }
    }
    normalDailyAvg[yr] = {
      xalis_satis: round2(sumSales / Math.max(cnt, 1)),
      menfeet: round2(sumProf / Math.max(cnt, 1)),
      marja: round2((sumProf / Math.max(sumSales, 1)) * 100),
    };
  }

  const campaignsOut = dimKampaniya.map((k) => {
    const ca = campAgg.get(k.kampaniya_id) || {
      xalis_satis: 0,
      umumi_satis: 0,
      endirim_meblegi: 0,
      menfeet: 0,
      miqdar: 0,
      orders: new Set(),
    };
    const gun = k.gun_sayi;
    const gunlukSatis = round2(ca.xalis_satis / gun);
    const gunlukMenfeet = round2(ca.menfeet / gun);
    const nDays = Math.max(allNonCampDays[k.il].size, 1);
    const baseS = round2((scopedDaily.get(`${k.il}|${k.ehate}`) || 0) / nDays);
    const liftPct = baseS ? Number((((gunlukSatis - baseS) / baseS) * 100).toFixed(1)) : 0;
    const marja = ca.xalis_satis ? round2((ca.menfeet / ca.xalis_satis) * 100) : 0;
    return {
      ...k,
      xalis_satis: round2(ca.xalis_satis),
      umumi_satis: round2(ca.umumi_satis),
      endirim_meblegi: round2(ca.endirim_meblegi),
      menfeet: round2(ca.menfeet),
      marja_faizi: marja,
      miqdar: ca.miqdar,
      sifaris_sayi: ca.orders.size,
      gunluk_xalis_satis: gunlukSatis,
      gunluk_menfeet: gunlukMenfeet,
      adi_gun_ortalama: baseS,
      gunluk_artim_faizi: liftPct,
    };
  });

  const monthlyCube = Array.from(monthlyAgg.values())
    .sort((a, b) => a.il - b.il || a.ay_no - b.ay_no || a.filial_kodu.localeCompare(b.filial_kodu))
    .map((v) => ({
      il: v.il,
      ay_no: v.ay_no,
      ay_adi: MONTH_NAMES_AZ[v.ay_no],
      filial_kodu: v.filial_kodu,
      kanal: v.kanal,
      kateqoriya: v.kateqoriya,
      xalis_satis: round2(v.xalis_satis),
      umumi_satis: round2(v.umumi_satis),
      endirim_meblegi: round2(v.endirim_meblegi),
      menfeet: round2(v.menfeet),
      miqdar: v.miqdar,
      sifaris_sayi: v.orders.size,
      qaytarma_sayi: v.qaytarma_sayi,
      qaytarma_meblegi: round2(v.qaytarma_meblegi),
    }));

  const orderCube = Array.from(orderAgg.values()).map((v) => ({
    il: v.il,
    ay_no: v.ay_no,
    filial_kodu: v.filial_kodu,
    kanal: v.kanal,
    sifaris_sayi: v.orders.size,
  }));

  const drilldownCube = Array.from(drillAgg.values()).map((v) => ({
    il: v.il,
    kanal: v.kanal,
    filial_kodu: v.filial_kodu,
    mehsul_kodu: v.mehsul_kodu,
    xalis_satis: round2(v.xalis_satis),
    menfeet: round2(v.menfeet),
    miqdar: v.miqdar,
    qaytarma_sayi: v.qaytarma_sayi,
    qaytarma_meblegi: round2(v.qaytarma_meblegi),
  }));

  const onlineSubOut = Array.from(onlineSubAgg.values()).map((v) => ({
    il: v.il,
    ay_no: v.ay_no,
    ay_adi: MONTH_NAMES_AZ[v.ay_no],
    alt_kanal: v.alt_kanal,
    kateqoriya: v.kateqoriya,
    xalis_satis: round2(v.xalis_satis),
    menfeet: round2(v.menfeet),
    miqdar: v.miqdar,
    sifaris_sayi: v.orders.size,
  }));

  const paymentOut = Array.from(payAgg.values()).map((v) => ({
    il: v.il,
    kanal: v.kanal,
    filial_kodu: v.filial_kodu,
    kateqoriya: v.kateqoriya,
    odenis: v.odenis,
    xalis_satis: round2(v.xalis_satis),
    sifaris_sayi: v.orders.size,
    miqdar: v.miqdar,
  }));

  const deliveryOut = Array.from(delivAgg.values()).map((v) => ({
    il: v.il,
    kanal: v.kanal,
    filial_kodu: v.filial_kodu,
    kateqoriya: v.kateqoriya,
    catdirilma: v.catdirilma,
    xalis_satis: round2(v.xalis_satis),
    sifaris_sayi: v.orders.size,
    miqdar: v.miqdar,
  }));

  const returnReasonsOut = Array.from(returnReasons.values()).map((v) => ({
    ...v,
    mebleg: round2(v.mebleg),
  }));

  const campaignBreakdown = Array.from(campBreakAgg.values()).map((v) => ({
    ...v,
    xalis_satis: round2(v.xalis_satis),
    menfeet: round2(v.menfeet),
  }));

  for (const p of dimMehsul) {
    const cntMap = prodReturnReasons.get(p.mehsul_kodu);
    if (!cntMap || cntMap.size === 0) {
      p.esas_qaytarma_sebebi = "—";
    } else {
      let bestSeb = "—";
      let bestN = -1;
      for (const [seb, n] of cntMap.entries()) {
        if (n > bestN) {
          bestN = n;
          bestSeb = seb;
        }
      }
      p.esas_qaytarma_sebebi = bestSeb;
    }
  }

  const dailySeries = Array.from(dailyMap.values())
    .sort((a, b) => a.tarix.localeCompare(b.tarix))
    .map((v) => ({
      tarix: v.tarix,
      il: v.il,
      ay_no: v.ay_no,
      hefte_gunu: v.hefte_gunu,
      hefte_sonu: v.hefte_sonu,
      kampaniya_id: v.kampaniya_id,
      kampaniya_adi: v.kampaniya_adi,
      xalis_satis: round2(v.xalis_satis),
      menfeet: round2(v.menfeet),
      el_xalis_satis: round2(v.el_xalis_satis),
      el_menfeet: round2(v.el_menfeet),
      usaq_geyim_satis: round2(v.usaq_geyim_satis),
      sifaris_sayi: v.orders.size,
      qaytarma_sayi: v.qaytarma_sayi,
      qaytarma_meblegi: round2(v.qaytarma_meblegi),
    }));

  const weekdayCube = Array.from(weekdayAgg.values()).map((v) => ({
    ...v,
    xalis_satis: round2(v.xalis_satis),
    menfeet: round2(v.menfeet),
  }));

  const returnLagCube = Array.from(returnLagAgg.values())
    .sort((a, b) => a.il - b.il || a.ay_no - b.ay_no)
    .map((v) => ({
      ...v,
      qaytarma_meblegi: round2(v.qaytarma_meblegi),
    }));

  const dashboardData = {
    meta: {
      company: "TexnoModa",
      period: "2024–2025",
      generated_at: new Date().toISOString().slice(0, 16).replace("T", " "),
      normal_daily_avg: normalDailyAvg,
    },
    etl_audit: audit,
    filiallar: dimFilial,
    mehsullar: dimMehsul,
    monthly_cube: monthlyCube,
    order_cube: orderCube,
    drilldown_cube: drilldownCube,
    campaigns: campaignsOut,
    campaign_breakdown: campaignBreakdown,
    online_subchannels: onlineSubOut,
    payments: paymentOut,
    deliveries: deliveryOut,
    return_reasons: returnReasonsOut,
    daily_series: dailySeries,
    weekday_cube: weekdayCube,
    return_lag_cube: returnLagCube,
  };

  const outJsonPath = path.join(DATA_DIR, "dashboard-data.json");
  fs.writeFileSync(outJsonPath, JSON.stringify(dashboardData), "utf8");

  console.log("=== JS ETL SUMMARY ===");
  console.log(JSON.stringify(audit, null, 2));
  console.log("JSON Size:", fs.statSync(outJsonPath).size, "bytes");
}

runEtl();
