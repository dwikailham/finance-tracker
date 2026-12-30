export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  category_id: string | null;
  date: string; // YYYY-MM-DD
  description: string;
  payment_method: string;
  amount: number;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  monthly_amount: number;
  cutback_percent: number;
  created_at: string;
  updated_at: string;
}

export interface ExpenseInput {
  date: string;
  category_id: string | null;
  description: string;
  payment_method: string;
  amount: number;
  note: string;
}

/** Kategori bawaan generik untuk pengguna baru. */
export const DEFAULT_CATEGORIES: { name: string; color: string }[] = [
  { name: "Makan", color: "#f59e0b" },
  { name: "Transport", color: "#3b82f6" },
  { name: "Jajan", color: "#ec4899" },
  { name: "Tagihan", color: "#ef4444" },
  { name: "Hiburan", color: "#8b5cf6" },
  { name: "Belanja", color: "#06b6d4" },
  { name: "Kesehatan", color: "#10b981" },
  { name: "Olahraga", color: "#84cc16" },
  { name: "Keluarga", color: "#f97316" },
  { name: "Sedekah", color: "#14b8a6" },
  { name: "Admin Bank", color: "#64748b" },
  { name: "Lain-lain", color: "#a3a3a3" },
];

export const PAYMENT_METHODS = [
  "Cash",
  "Transfer Bank",
  "E-Wallet",
  "Kartu Debit",
  "Kartu Kredit",
  "QRIS",
  "Lainnya",
];

/** Kategori yang umumnya fleksibel sehingga layak jadi kandidat cutback. */
export const FLEXIBLE_HINTS = [
  "jajan",
  "hiburan",
  "belanja",
  "shopping",
  "kopi",
  "cafe",
  "kafe",
  "game",
  "streaming",
  "langganan",
  "subscription",
  "travelling",
  "travel",
  "liburan",
];
