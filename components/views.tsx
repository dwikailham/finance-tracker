"use client";

import { useMemo, useRef, useState } from "react";
import {
  FLEXIBLE_HINTS,
  type Budget,
  type Category,
  type Expense,
} from "@/lib/types";
import {
  availableMonths,
  formatDate,
  formatIDR,
  monthKey,
  monthLabel,
  parseAmount,
  shortMonthLabel,
} from "@/lib/utils";

/* ------------------------------------------------------------------ helpers */
export function sumByCategory(expenses: Expense[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of expenses) {
    const key = e.category_id ?? "__none__";
    map.set(key, (map.get(key) ?? 0) + Number(e.amount));
  }
  return map;
}

function categoryName(categories: Category[], id: string | null): string {
  return categories.find((c) => c.id === id)?.name ?? "Lain-lain";
}

function categoryColor(categories: Category[], id: string | null): string {
  return categories.find((c) => c.id === id)?.color ?? "#a3a3a3";
}

function isFlexible(name: string): boolean {
  const lower = name.toLowerCase();
  return FLEXIBLE_HINTS.some((hint) => lower.includes(hint));
}

/* ---------------------------------------------------------------- dashboard */
interface DashboardProps {
  expenses: Expense[];
  categories: Category[];
  budgets: Budget[];
  month: string;
}

export function DashboardView({
  expenses,
  categories,
  budgets,
  month,
}: DashboardProps) {
  const monthExpenses = expenses.filter((e) => monthKey(e.date) === month);
  const total = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const byCategory = sumByCategory(monthExpenses);
  const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
  const totalBudget = budgets.reduce(
    (s, b) => s + Number(b.monthly_amount),
    0,
  );
  const remaining = totalBudget - total;
  const daysInMonth = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)),
    0,
  ).getDate();
  const recent = [...monthExpenses]
    .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
    .slice(0, 5);

  return (
    <>
      <section className="card hero">
        <div className="label">Total pengeluaran · {monthLabel(month)}</div>
        <div className="amount">{formatIDR(total)}</div>
        <div className="meta">
          {monthExpenses.length} transaksi · rata-rata{" "}
          {formatIDR(total / daysInMonth)}/hari
        </div>
      </section>

      <div className="grid2">
        <section className="card stat">
          <div className="label">Kategori terbesar</div>
          <div className="value">
            {top ? categoryName(categories, top[0] === "__none__" ? null : top[0]) : "—"}
          </div>
          <div className="muted">{top ? formatIDR(top[1]) : "Belum ada data"}</div>
        </section>
        <section className="card stat">
          <div className="label">Sisa budget bulan ini</div>
          <div
            className="value"
            style={totalBudget > 0 && remaining < 0 ? { color: "var(--danger)" } : undefined}
          >
            {totalBudget > 0 ? formatIDR(remaining) : "—"}
          </div>
          <div className="muted">
            {totalBudget > 0
              ? `dari budget ${formatIDR(totalBudget)}`
              : "Atur budget di tab Budget"}
          </div>
        </section>
      </div>

      <section className="card">
        <h2>Pengeluaran per kategori</h2>
        {byCategory.size === 0 ? (
          <div className="empty">
            Belum ada pengeluaran bulan ini. Tekan tombol + untuk mencatat.
          </div>
        ) : (
          [...byCategory.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([id, amount]) => (
              <div key={id} style={{ marginBottom: 12 }}>
                <div className="row-between">
                  <span className="row" style={{ gap: 8 }}>
                    <span
                      className="dot"
                      style={{
                        background: categoryColor(
                          categories,
                          id === "__none__" ? null : id,
                        ),
                        marginTop: 0,
                      }}
                    />
                    {categoryName(categories, id === "__none__" ? null : id)}
                  </span>
                  <strong>{formatIDR(amount)}</strong>
                </div>
                <div className="progress">
                  <div
                    style={{
                      width: `${total > 0 ? Math.min(100, (amount / total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))
        )}
      </section>

      {recent.length > 0 && (
        <section className="card">
          <h2>Terakhir dicatat</h2>
          {recent.map((e) => (
            <div className="expense-item" key={e.id}>
              <span
                className="dot"
                style={{ background: categoryColor(categories, e.category_id) }}
              />
              <div className="expense-main">
                <div className="expense-desc">{e.description}</div>
                <div className="muted">
                  {categoryName(categories, e.category_id)} · {formatDate(e.date)}
                </div>
              </div>
              <div className="expense-amount">{formatIDR(e.amount)}</div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ history */
interface HistoryProps {
  expenses: Expense[];
  categories: Category[];
  month: string;
  onMonthChange: (month: string) => void;
  onEdit: (expense: Expense) => void;
}

export function HistoryView({
  expenses,
  categories,
  month,
  onMonthChange,
  onEdit,
}: HistoryProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const months = availableMonths(expenses.map((e) => e.date));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => monthKey(e.date) === month)
      .filter(
        (e) => categoryFilter === "all" || e.category_id === categoryFilter,
      )
      .filter(
        (e) =>
          !q ||
          e.description.toLowerCase().includes(q) ||
          (e.note ?? "").toLowerCase().includes(q) ||
          categoryName(categories, e.category_id).toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.created_at.localeCompare(a.created_at),
      );
  }, [expenses, categories, month, categoryFilter, search]);

  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <>
      <div className="filters">
        <input
          type="search"
          placeholder="Cari deskripsi, kategori, catatan…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Cari pengeluaran"
        />
        <div className="cols">
          <select
            value={month}
            onChange={(e) => onMonthChange(e.target.value)}
            aria-label="Filter bulan"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori"
          >
            <option value="all">Semua kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="card">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <strong>{filtered.length} transaksi</strong>
          <strong>{formatIDR(total)}</strong>
        </div>
        {filtered.length === 0 ? (
          <div className="empty">Tidak ada transaksi yang cocok.</div>
        ) : (
          filtered.map((e) => (
            <div className="expense-item" key={e.id}>
              <span
                className="dot"
                style={{ background: categoryColor(categories, e.category_id) }}
              />
              <div className="expense-main">
                <div className="expense-desc">{e.description}</div>
                <div className="muted">
                  {categoryName(categories, e.category_id)} · {formatDate(e.date)} ·{" "}
                  {e.payment_method}
                  {e.note ? ` · ${e.note}` : ""}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="expense-amount">{formatIDR(e.amount)}</div>
                <button
                  type="button"
                  className="btn btn-ghost small"
                  onClick={() => onEdit(e)}
                >
                  Edit
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </>
  );
}

/* ------------------------------------------------------------------- budget */
interface BudgetProps {
  expenses: Expense[];
  categories: Category[];
  budgets: Budget[];
  month: string;
  onSaveBudget: (
    categoryId: string,
    monthlyAmount: number,
    cutbackPercent: number,
  ) => Promise<void>;
  onAddCategory: (name: string) => Promise<void>;
}

function previousMonths(month: string, count: number): string[] {
  const [year, mon] = month.split("-").map(Number);
  const result: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date(year, mon - 1 - i, 1);
    result.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    );
  }
  return result;
}

function BudgetRow({
  category,
  actual,
  average,
  budget,
  onSave,
}: {
  category: Category;
  actual: number;
  average: number;
  budget: Budget | undefined;
  onSave: BudgetProps["onSaveBudget"];
}) {
  const [amountText, setAmountText] = useState(
    budget ? String(Math.round(Number(budget.monthly_amount))) : "",
  );
  const [percentText, setPercentText] = useState(
    budget ? String(budget.cutback_percent) : "0",
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const limit = budget ? Number(budget.monthly_amount) : 0;
  const ratio = limit > 0 ? actual / limit : 0;

  async function save() {
    setBusy(true);
    setSaved(false);
    try {
      await onSave(
        category.id,
        parseAmount(amountText),
        Math.max(0, Math.min(90, Math.round(Number(percentText) || 0))),
      );
      setSaved(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: "12px 0", borderBottom: "1px solid var(--border)" }}>
      <div className="row-between">
        <span className="row" style={{ gap: 8 }}>
          <span className="dot" style={{ background: category.color, marginTop: 0 }} />
          <strong>{category.name}</strong>
          {isFlexible(category.name) && <span className="chip">fleksibel</span>}
        </span>
        <span>
          {formatIDR(actual)}
          {limit > 0 && <span className="muted"> / {formatIDR(limit)}</span>}
        </span>
      </div>
      {limit > 0 && (
        <div className={`progress ${ratio > 1 ? "over" : ratio > 0.8 ? "warn" : ""}`}>
          <div style={{ width: `${Math.min(100, ratio * 100)}%` }} />
        </div>
      )}
      <div className="muted small" style={{ marginTop: 6 }}>
        Rata-rata 3 bulan sebelumnya: {formatIDR(average)}
        {limit > 0 &&
          (ratio > 1
            ? ` · over budget ${formatIDR(actual - limit)}`
            : ` · sisa ${formatIDR(limit - actual)}`)}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 96px auto",
          gap: 8,
          marginTop: 10,
          alignItems: "end",
        }}
      >
        <div>
          <label>Budget / bulan (Rp)</label>
          <input
            inputMode="numeric"
            placeholder="cth. 500000"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
          />
        </div>
        <div>
          <label>Target potong %</label>
          <input
            inputMode="numeric"
            min={0}
            max={90}
            value={percentText}
            onChange={(e) => setPercentText(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={save}
          disabled={busy}
        >
          {busy ? "…" : saved ? "Tersimpan ✓" : "Simpan"}
        </button>
      </div>
    </div>
  );
}

export function BudgetView({
  expenses,
  categories,
  budgets,
  month,
  onSaveBudget,
  onAddCategory,
}: BudgetProps) {
  const [newCategory, setNewCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const actualByCategory = sumByCategory(
    expenses.filter((e) => monthKey(e.date) === month),
  );
  const prev = previousMonths(month, 3);

  function averageFor(categoryId: string): number {
    const totals = prev.map((m) =>
      expenses
        .filter((e) => monthKey(e.date) === m && e.category_id === categoryId)
        .reduce((s, e) => s + Number(e.amount), 0),
    );
    const nonZero = totals.filter((t) => t > 0);
    if (nonZero.length === 0) return 0;
    return totals.reduce((s, t) => s + t, 0) / nonZero.length;
  }

  async function addCategory() {
    const name = newCategory.trim();
    if (!name) return;
    setBusy(true);
    try {
      await onAddCategory(name);
      setNewCategory("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="card">
        <h2>Budget · {monthLabel(month)}</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Isi budget bulanan per kategori. Target potong dipakai di tab
          Analisis untuk menghitung potensi hemat cutback.
        </p>
        {categories.map((category) => {
          const budget = budgets.find((b) => b.category_id === category.id);
          return (
            <BudgetRow
              key={`${category.id}-${budget?.id ?? "none"}-${budget?.monthly_amount ?? 0}-${budget?.cutback_percent ?? 0}`}
              category={category}
              actual={actualByCategory.get(category.id) ?? 0}
              average={averageFor(category.id)}
              budget={budget}
              onSave={onSaveBudget}
            />
          );
        })}
      </section>

      <section className="card">
        <h2>Tambah kategori</h2>
        <div className="row">
          <input
            placeholder="Nama kategori baru"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void addCategory();
            }}
          />
          <button
            type="button"
            className="btn"
            onClick={addCategory}
            disabled={busy || !newCategory.trim()}
          >
            Tambah
          </button>
        </div>
      </section>
    </>
  );
}

/* ----------------------------------------------------------------- analysis */
interface AnalysisProps {
  expenses: Expense[];
  categories: Category[];
  budgets: Budget[];
  month: string;
  onImportFile: (file: File) => Promise<void>;
  onExport: () => void;
  importMessage: string | null;
}

export function AnalysisView({
  expenses,
  categories,
  budgets,
  month,
  onImportFile,
  onExport,
  importMessage,
}: AnalysisProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const monthlyTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      const key = monthKey(e.date);
      map.set(key, (map.get(key) ?? 0) + Number(e.amount));
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12);
  }, [expenses]);
  const maxMonthly = Math.max(1, ...monthlyTotals.map(([, v]) => v));

  const monthExpenses = expenses.filter((e) => monthKey(e.date) === month);
  const monthTotal = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const byCategory = sumByCategory(monthExpenses);
  const ranking = [...byCategory.entries()]
    .map(([id, amount]) => {
      const name = categoryName(categories, id === "__none__" ? null : id);
      const budget = budgets.find((b) => b.category_id === id);
      const configured = budget?.cutback_percent ?? 0;
      const percent = configured > 0 ? configured : isFlexible(name) ? 20 : 0;
      return {
        id,
        name,
        amount,
        percent,
        configured: configured > 0,
        flexible: isFlexible(name),
        potential: (amount * percent) / 100,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const candidates = ranking
    .filter((r) => r.potential > 0)
    .sort((a, b) => b.potential - a.potential);
  const totalPotential = candidates.reduce((s, r) => s + r.potential, 0);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setImporting(true);
    try {
      await onImportFile(file);
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <section className="card">
        <h2>Total per bulan</h2>
        {monthlyTotals.length === 0 ? (
          <div className="empty">Belum ada data untuk dianalisis.</div>
        ) : (
          <>
            <div className="chart" role="img" aria-label="Grafik total pengeluaran per bulan">
              {monthlyTotals.map(([key, value]) => (
                <div className="chart-col" key={key} title={`${monthLabel(key)}: ${formatIDR(value)}`}>
                  <span
                    className={`chart-value ${key === month || value === maxMonthly ? "chart-value-visible" : ""}`}
                  >
                    {value >= 1000000
                      ? `${(value / 1000000).toFixed(1).replace(".", ",")}jt`
                      : `${Math.round(value / 1000)}rb`}
                  </span>
                  <div
                    className={`chart-bar ${key === month ? "current" : ""}`}
                    style={{ height: `${Math.max(3, (value / maxMonthly) * 110)}px` }}
                  />
                  <span className="chart-label">{shortMonthLabel(key)}</span>
                </div>
              ))}
            </div>
            <p className="muted small">
              Batang kuning = bulan terpilih ({monthLabel(month)}):{" "}
              {formatIDR(monthTotal)}.
            </p>
          </>
        )}
      </section>

      <section className="card">
        <h2>Ranking kategori · {monthLabel(month)}</h2>
        {ranking.length === 0 ? (
          <div className="empty">Belum ada pengeluaran bulan ini.</div>
        ) : (
          ranking.map((r, i) => (
            <div key={r.id} style={{ marginBottom: 12 }}>
              <div className="row-between">
                <span>
                  {i + 1}. {r.name}{" "}
                  {r.flexible && <span className="chip">fleksibel</span>}
                </span>
                <strong>
                  {formatIDR(r.amount)}{" "}
                  <span className="muted small">
                    ({monthTotal > 0 ? Math.round((r.amount / monthTotal) * 100) : 0}%)
                  </span>
                </strong>
              </div>
              <div className="progress">
                <div
                  style={{
                    width: `${monthTotal > 0 ? (r.amount / monthTotal) * 100 : 0}%`,
                    background: categoryColor(
                      categories,
                      r.id === "__none__" ? null : r.id,
                    ),
                  }}
                />
              </div>
            </div>
          ))
        )}
      </section>

      <section className="card">
        <h2>Kandidat cutback</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Kategori fleksibel diasumsikan bisa dipotong 20% kecuali kamu
          mengatur target potong sendiri di tab Budget. Kategori besar +
          fleksibel + low-pain adalah kandidat terbaik.
        </p>
        {candidates.length === 0 ? (
          <div className="empty">
            Belum ada kandidat. Atur target potong di tab Budget untuk melihat
            potensi hemat.
          </div>
        ) : (
          <>
            {candidates.map((r) => (
              <div className="expense-item" key={r.id}>
                <div className="expense-main">
                  <div className="expense-desc">{r.name}</div>
                  <div className="muted">
                    {formatIDR(r.amount)}/bulan · potong {r.percent}%
                    {r.configured ? " (targetmu)" : " (asumsi fleksibel)"}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="expense-amount" style={{ color: "var(--accent)" }}>
                    hemat {formatIDR(r.potential)}
                  </div>
                  <div className="muted small">per bulan</div>
                </div>
              </div>
            ))}
            <div className="row-between" style={{ marginTop: 12 }}>
              <strong>Total potensi hemat</strong>
              <strong style={{ color: "var(--accent)" }}>
                {formatIDR(totalPotential)}/bulan · {formatIDR(totalPotential * 12)}/tahun
              </strong>
            </div>
          </>
        )}
      </section>

      <section className="card">
        <h2>Impor & backup data</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Impor CSV dengan kolom{" "}
          <code>Tanggal,Kategori,Deskripsi,Metode Bayar,Jumlah,Catatan,Bulan</code>{" "}
          (mis. hasil export spreadsheet). Kategori yang belum ada akan dibuat
          otomatis. Export menghasilkan file CSV yang sama untuk backup.
        </p>
        {importMessage && <div className="success">{importMessage}</div>}
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: "none" }}
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
          >
            {importing ? "Mengimpor…" : "Impor CSV"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onExport}>
            Export / backup CSV
          </button>
        </div>
      </section>
    </>
  );
}
