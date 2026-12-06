// Bütün layihədə istifadə olunan sadə JavaScript data təmizləmə metodları

export function trimText(val: unknown): string {
  return String(val ?? "").trim().replace(/\s+/g, " ");
}

export function cleanSku(val: unknown): string {
  const s = trimText(val).toUpperCase();
  const digits = s.replace(/\D/g, "");
  return digits ? `TM-${digits.padStart(4, "0")}` : s;
}

export function cleanBrand(val: unknown): string {
  const s = trimText(val);
  const low = s.toLowerCase().replace(/i̇/g, "i");
  const mapping: Record<string, string> = {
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

export function cleanMaya(val: unknown): number {
  const cleaned = trimText(val).toUpperCase().replace(/AZN/g, "").trim();
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0;
}

export function cleanQty(val: unknown): number | null {
  const cleaned = trimText(val).toLowerCase().replace(/ədəd/g, "").trim();
  const num = Math.round(Number(cleaned));
  if (!Number.isFinite(num) || num <= 0) return null; // Mənfi və xətalı sətirlər filtrlənir
  return num;
}

export function parseDiscount(val: unknown): number {
  const s = trimText(val).toLowerCase();
  if (["", "yoxdur", "0", "0%", "0.0", "0.00"].includes(s)) return 0;
  if (s.endsWith("%")) {
    const num = Number.parseFloat(s.slice(0, -1).trim());
    return Number.isFinite(num) ? Number((num / 100).toFixed(4)) : 0;
  }
  const num = Number.parseFloat(s);
  if (!Number.isFinite(num)) return 0;
  return Number((num > 1 ? num / 100 : num).toFixed(4));
}

export function parseDateAny(val: unknown): string {
  const s = trimText(val);
  if (/^\d+$/.test(s)) {
    const epochMs = Date.UTC(1899, 11, 30);
    const dt = new Date(epochMs + Number(s) * 86400000);
    return dt.toISOString().slice(0, 10);
  }
  if (s.includes(".")) {
    const [dd, mm, yyyy] = s.split(".");
    if (dd && mm && yyyy) {
      return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
    }
  }
  if (s.includes("T")) return s.split("T")[0];
  return s.slice(0, 10);
}

export function mapBranch(val: unknown): {
  filial_kodu: string;
  alt_kanal: string;
} {
  const s = trimText(val).toLowerCase().replace(/i̇/g, "i");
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

export function mapPayment(val: unknown): string {
  const s = trimText(val).toLowerCase();
  if (s.includes("6")) return "Taksit 6 ay";
  if (s.includes("12")) return "Taksit 12 ay";
  if (s.includes("nağd") || s.includes("nagd")) return "Nağd";
  return "Kart";
}

export function cleanDelivery(val: unknown): string {
  const s = trimText(val);
  return s || "Mağazada satış";
}

export function splitCategoryPath(val: unknown): {
  kateqoriya: string;
  alt_kateqoriya: string;
  mehsul_tipi: string;
} {
  const parts = trimText(val)
    .split(">")
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    kateqoriya: parts[0] || "Naməlum",
    alt_kateqoriya: parts[1] || parts[0] || "Naməlum",
    mehsul_tipi: parts[2] || parts[1] || parts[0] || "Naməlum",
  };
}

export function parseCustomer(val: unknown): {
  ad: string;
  cins: string;
  yas: number | null;
} {
  const s = trimText(val);
  if (!s.includes("|")) return { ad: "Qonaq", cins: "Naməlum", yas: null };
  const parts = s.split("|").map((p) => p.trim());
  const yas = /^\d+$/.test(parts[2] || "") ? Number(parts[2]) : null;
  return {
    ad: parts[0] || "Qonaq",
    cins: parts[1] || "Naməlum",
    yas,
  };
}
