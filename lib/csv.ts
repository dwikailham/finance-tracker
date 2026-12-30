import type { Category, Expense } from "./types";
import { monthKey, parseAmount, parseDate } from "./utils";

export interface ImportRow {
  date: string;
  categoryName: string;
  description: string;
  paymentMethod: string;
  amount: number;
  note: string;
}

/** Parser CSV sederhana yang mendukung field ber-quote dan koma di dalam quote. */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === ";") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const HEADER_ALIASES: Record<string, string[]> = {
  date: ["tanggal", "date", "tgl"],
  category: ["kategori", "category"],
  description: ["deskripsi", "description", "keterangan", "nama"],
  payment: ["metode bayar", "metode", "payment method", "payment"],
  amount: ["jumlah", "amount", "nominal", "total"],
  note: ["catatan", "note", "notes"],
};

/**
 * Ubah teks CSV menjadi baris impor.
 * Kompatibel dengan kolom: Tanggal,Kategori,Deskripsi,Metode Bayar,Jumlah,Catatan,Bulan
 * (kolom Bulan diabaikan karena diturunkan dari Tanggal).
 */
export function csvToImportRows(text: string): {
  rows: ImportRow[];
  skipped: number;
} {
  const table = parseCSV(text);
  if (table.length === 0) return { rows: [], skipped: 0 };

  const header = table[0].map((h) => h.trim().toLowerCase());
  const indexOf = (key: string) =>
    header.findIndex((h) => HEADER_ALIASES[key].includes(h));

  const idx = {
    date: indexOf("date"),
    category: indexOf("category"),
    description: indexOf("description"),
    payment: indexOf("payment"),
    amount: indexOf("amount"),
    note: indexOf("note"),
  };
  const hasHeader = idx.date >= 0 && idx.amount >= 0;
  // Tanpa header yang dikenali, asumsikan urutan kolom standar.
  const cols = hasHeader
    ? idx
    : { date: 0, category: 1, description: 2, payment: 3, amount: 4, note: 5 };
  const startRow = hasHeader ? 1 : 0;

  const rows: ImportRow[] = [];
  let skipped = 0;
  for (let i = startRow; i < table.length; i++) {
    const cells = table[i];
    const get = (col: number) => (col >= 0 ? (cells[col] ?? "").trim() : "");
    const date = parseDate(get(cols.date));
    const amount = parseAmount(get(cols.amount));
    if (!date || amount === 0) {
      skipped++;
      continue;
    }
    rows.push({
      date,
      categoryName: get(cols.category) || "Lain-lain",
      description: get(cols.description) || "(tanpa deskripsi)",
      paymentMethod: get(cols.payment) || "Cash",
      amount: Math.abs(amount),
      note: get(cols.note),
    });
  }
  return { rows, skipped };
}

function escapeCSV(value: string): string {
  if (/[",\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Export/backup CSV dengan kolom yang sama seperti format impor. */
export function expensesToCSV(
  expenses: Expense[],
  categories: Category[],
): string {
  const nameById = new Map(categories.map((c) => [c.id, c.name]));
  const header = "Tanggal,Kategori,Deskripsi,Metode Bayar,Jumlah,Catatan,Bulan";
  const lines = [...expenses]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => {
      const [year, month, day] = e.date.split("-");
      const tanggal = `${day}/${month}/${year}`;
      return [
        tanggal,
        nameById.get(e.category_id ?? "") ?? "Lain-lain",
        e.description,
        e.payment_method,
        String(Math.round(e.amount)),
        e.note ?? "",
        monthKey(e.date),
      ]
        .map(escapeCSV)
        .join(",");
    });
  return [header, ...lines].join("\n");
}

export function downloadCSV(filename: string, content: string) {
  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
