const idr = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatIDR(amount: number): string {
  return idr.format(Math.round(amount || 0));
}

export function formatNumber(amount: number): string {
  return new Intl.NumberFormat("id-ID").format(Math.round(amount || 0));
}

/** "2026-12-30" -> "2026-12" */
export function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function todayISO(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function monthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function shortMonthLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return `${MONTH_NAMES[month - 1].slice(0, 3)} ${String(year).slice(2)}`;
}

/** "2026-12-30" -> "30 Des 2026" */
export function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  return `${day} ${MONTH_NAMES[month - 1].slice(0, 3)} ${year}`;
}

/** Daftar kunci bulan (YYYY-MM) dari data, terbaru dulu. */
export function availableMonths(dates: string[]): string[] {
  const set = new Set(dates.map(monthKey));
  set.add(currentMonthKey());
  return Array.from(set).sort().reverse();
}

/** N bulan terakhir termasuk bulan berjalan, urut lama -> baru. */
export function lastNMonths(n: number): string[] {
  const result: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    );
  }
  return result;
}

/**
 * Parse nominal dari berbagai format:
 * "Rp1.234.567", "1.234.567", "1234567", "1.234.567,89", "Rp 50.000"
 */
export function parseAmount(raw: string): number {
  if (!raw) return 0;
  let s = raw.replace(/rp/i, "").replace(/\s/g, "").trim();
  if (!s) return 0;
  const negative = s.startsWith("-");
  s = s.replace(/^-/, "");
  if (s.includes(",") && s.includes(".")) {
    // Format Indonesia: 1.234.567,89
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (s.includes(",")) {
    const parts = s.split(",");
    // "1,234" (ribuan) vs "1234,56" (desimal)
    if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      s = s.replace(",", "");
    } else {
      s = s.replace(",", ".");
    }
  } else if (s.includes(".")) {
    const parts = s.split(".");
    // Titik sebagai pemisah ribuan bila grup terakhir 3 digit
    if (parts.every((p, i) => i === 0 || p.length === 3)) {
      s = s.replace(/\./g, "");
    }
  }
  const value = Number(s);
  if (Number.isNaN(value)) return 0;
  return negative ? -value : value;
}

/** Parse tanggal "DD/MM/YYYY", "DD-MM-YYYY", atau "YYYY-MM-DD" -> ISO. */
export function parseDate(raw: string): string | null {
  const s = (raw || "").trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  }
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}
