"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import AuthForm from "@/components/AuthForm";
import ExpenseModal from "@/components/ExpenseModal";
import {
  AnalysisView,
  BudgetView,
  DashboardView,
  HistoryView,
} from "@/components/views";
import { csvToImportRows, downloadCSV, expensesToCSV } from "@/lib/csv";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  DEFAULT_CATEGORIES,
  type Budget,
  type Category,
  type Expense,
  type ExpenseInput,
} from "@/lib/types";
import {
  availableMonths,
  currentMonthKey,
  monthKey,
  monthLabel,
} from "@/lib/utils";

type Tab = "beranda" | "riwayat" | "budget" | "analisis";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "beranda", label: "Beranda", icon: "🏠" },
  { id: "riwayat", label: "Riwayat", icon: "🧾" },
  { id: "budget", label: "Budget", icon: "🎯" },
  { id: "analisis", label: "Analisis", icon: "📊" },
];

const COLOR_PALETTE = [
  "#f59e0b", "#3b82f6", "#ec4899", "#ef4444", "#8b5cf6", "#06b6d4",
  "#10b981", "#84cc16", "#f97316", "#14b8a6", "#64748b", "#a855f7",
];

function SetupScreen() {
  return (
    <div className="auth-wrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="auth-logo"
        src="/icons/icon-192.png"
        alt="Finance Tracker"
        width={72}
        height={72}
      />
      <h1 style={{ textAlign: "center" }}>Finance Tracker</h1>
      <section className="card">
        <h2>⚙️ Setup Supabase belum selesai</h2>
        <p>
          Aplikasi ini butuh project Supabase (gratis) untuk database dan
          login. Environment variable berikut belum diisi:
        </p>
        <pre>{`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-public-key>`}</pre>
        <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
          <li>
            Buat project di <a href="https://supabase.com">supabase.com</a>{" "}
            (plan Free cukup).
          </li>
          <li>
            Jalankan file <code>supabase/migrations/20261230000000_init.sql</code>{" "}
            di SQL Editor Supabase.
          </li>
          <li>
            Salin <em>Project URL</em> dan <em>anon public key</em> dari
            Settings → API.
          </li>
          <li>
            Isi keduanya sebagai Environment Variables di Vercel (atau{" "}
            <code>.env.local</code> untuk lokal), lalu redeploy.
          </li>
        </ol>
        <p className="muted small">
          Anon key aman dipakai di frontend karena semua tabel dilindungi Row
          Level Security — setiap pengguna hanya bisa mengakses datanya
          sendiri. Jangan pernah memakai <em>service_role key</em> di
          frontend.
        </p>
      </section>
    </div>
  );
}

export default function HomePage() {
  const supabaseRef = useRef<SupabaseClient | null>(null);
  if (supabaseRef.current === null && isSupabaseConfigured) {
    supabaseRef.current = getSupabase();
  }
  const supabase = supabaseRef.current;

  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("beranda");
  const [month, setMonth] = useState(currentMonthKey());
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [modalExpense, setModalExpense] = useState<Expense | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const monthInitialized = useRef(false);

  /* ------------------------------------------------------------ auth state */
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);
        setAuthReady(true);
        if (!nextSession) {
          setCategories([]);
          setExpenses([]);
          setBudgets([]);
          monthInitialized.current = false;
        }
      },
    );
    return () => listener.subscription.unsubscribe();
  }, [supabase]);

  /* ------------------------------------------------------- install prompt */
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  /* ------------------------------------------------------------- load data */
  const loadData = useCallback(async () => {
    if (!supabase || !session) return;
    setLoading(true);
    setError(null);
    try {
      const userId = session.user.id;

      let { data: cats, error: catError } = await supabase
        .from("categories")
        .select("*")
        .order("created_at", { ascending: true });
      if (catError) throw catError;

      // Fallback seed bila trigger database belum berjalan
      // (mis. akun dibuat sebelum migrasi dijalankan).
      if (!cats || cats.length === 0) {
        const { data: seeded, error: seedError } = await supabase
          .from("categories")
          .insert(
            DEFAULT_CATEGORIES.map((c) => ({
              user_id: userId,
              name: c.name,
              color: c.color,
            })),
          )
          .select("*");
        if (seedError) throw seedError;
        cats = seeded ?? [];
      }
      setCategories(cats as Category[]);

      const allExpenses: Expense[] = [];
      const pageSize = 1000;
      for (let from = 0; ; from += pageSize) {
        const { data, error: expError } = await supabase
          .from("expenses")
          .select("*")
          .order("date", { ascending: false })
          .range(from, from + pageSize - 1);
        if (expError) throw expError;
        const rows = (data ?? []).map((row) => ({
          ...(row as Expense),
          amount: Number((row as Expense).amount),
        }));
        allExpenses.push(...rows);
        if (rows.length < pageSize) break;
      }
      setExpenses(allExpenses);

      const { data: budgetRows, error: budgetError } = await supabase
        .from("budgets")
        .select("*");
      if (budgetError) throw budgetError;
      setBudgets(
        (budgetRows ?? []).map((row) => ({
          ...(row as Budget),
          monthly_amount: Number((row as Budget).monthly_amount),
        })),
      );

      if (!monthInitialized.current && allExpenses.length > 0) {
        monthInitialized.current = true;
        const current = currentMonthKey();
        const hasCurrent = allExpenses.some(
          (e) => monthKey(e.date) === current,
        );
        if (!hasCurrent) {
          const latest = allExpenses
            .map((e) => monthKey(e.date))
            .sort()
            .reverse()[0];
          if (latest) setMonth(latest);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Gagal memuat data: ${err.message}`
          : "Gagal memuat data.",
      );
    } finally {
      setLoading(false);
    }
  }, [supabase, session]);

  useEffect(() => {
    if (session) void loadData();
  }, [session, loadData]);

  /* ------------------------------------------------------------------ CRUD */
  const saveExpense = useCallback(
    async (input: ExpenseInput, id: string | null) => {
      if (!supabase || !session) throw new Error("Belum login.");
      if (id) {
        const { error } = await supabase
          .from("expenses")
          .update(input)
          .eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("expenses")
          .insert({ ...input, user_id: session.user.id });
        if (error) throw error;
      }
      setMonth(monthKey(input.date));
      await loadData();
    },
    [supabase, session, loadData],
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (!supabase) throw new Error("Belum login.");
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
      await loadData();
    },
    [supabase, loadData],
  );

  const saveBudget = useCallback(
    async (
      categoryId: string,
      monthlyAmount: number,
      cutbackPercent: number,
    ) => {
      if (!supabase || !session) throw new Error("Belum login.");
      const { error } = await supabase.from("budgets").upsert(
        {
          user_id: session.user.id,
          category_id: categoryId,
          monthly_amount: monthlyAmount,
          cutback_percent: cutbackPercent,
        },
        { onConflict: "user_id,category_id" },
      );
      if (error) {
        setError(`Gagal menyimpan budget: ${error.message}`);
        throw error;
      }
      await loadData();
    },
    [supabase, session, loadData],
  );

  const addCategory = useCallback(
    async (name: string) => {
      if (!supabase || !session) throw new Error("Belum login.");
      const color = COLOR_PALETTE[categories.length % COLOR_PALETTE.length];
      const { error } = await supabase.from("categories").insert({
        user_id: session.user.id,
        name,
        color,
      });
      if (error) {
        setError(
          error.message.includes("duplicate")
            ? `Kategori "${name}" sudah ada.`
            : `Gagal menambah kategori: ${error.message}`,
        );
        return;
      }
      await loadData();
    },
    [supabase, session, categories.length, loadData],
  );

  /* ---------------------------------------------------------- import/export */
  const importFile = useCallback(
    async (file: File) => {
      if (!supabase || !session) return;
      setImportMessage(null);
      setError(null);
      try {
        const text = await file.text();
        const { rows, skipped } = csvToImportRows(text);
        if (rows.length === 0) {
          setError(
            "Tidak ada baris valid di CSV. Pastikan kolomnya: Tanggal,Kategori,Deskripsi,Metode Bayar,Jumlah,Catatan,Bulan.",
          );
          return;
        }

        // Buat kategori yang belum ada.
        const byName = new Map(
          categories.map((c) => [c.name.toLowerCase(), c]),
        );
        const missing = [
          ...new Set(
            rows
              .map((r) => r.categoryName)
              .filter((name) => !byName.has(name.toLowerCase())),
          ),
        ];
        if (missing.length > 0) {
          const { data: created, error } = await supabase
            .from("categories")
            .insert(
              missing.map((name, i) => ({
                user_id: session.user.id,
                name,
                color:
                  COLOR_PALETTE[
                    (categories.length + i) % COLOR_PALETTE.length
                  ],
              })),
            )
            .select("*");
          if (error) throw error;
          for (const cat of (created ?? []) as Category[]) {
            byName.set(cat.name.toLowerCase(), cat);
          }
        }

        // Lewati baris yang persis sama dengan data yang sudah ada,
        // supaya impor ulang file yang sama tidak menggandakan data.
        const nameById = new Map(categories.map((c) => [c.id, c.name]));
        const existingCounts = new Map<string, number>();
        for (const e of expenses) {
          const key = [
            e.date,
            (nameById.get(e.category_id ?? "") ?? "").toLowerCase(),
            e.description.toLowerCase(),
            Math.round(Number(e.amount)),
            e.payment_method.toLowerCase(),
          ].join("|");
          existingCounts.set(key, (existingCounts.get(key) ?? 0) + 1);
        }

        const toInsert = [];
        let duplicates = 0;
        for (const row of rows) {
          const key = [
            row.date,
            row.categoryName.toLowerCase(),
            row.description.toLowerCase(),
            Math.round(row.amount),
            row.paymentMethod.toLowerCase(),
          ].join("|");
          const count = existingCounts.get(key) ?? 0;
          if (count > 0) {
            existingCounts.set(key, count - 1);
            duplicates++;
            continue;
          }
          toInsert.push({
            user_id: session.user.id,
            category_id:
              byName.get(row.categoryName.toLowerCase())?.id ?? null,
            date: row.date,
            description: row.description,
            payment_method: row.paymentMethod,
            amount: row.amount,
            note: row.note,
          });
        }

        for (let i = 0; i < toInsert.length; i += 500) {
          const { error } = await supabase
            .from("expenses")
            .insert(toInsert.slice(i, i + 500));
          if (error) throw error;
        }

        await loadData();
        setImportMessage(
          `Impor selesai: ${toInsert.length} transaksi masuk` +
            (duplicates > 0 ? `, ${duplicates} duplikat dilewati` : "") +
            (skipped > 0 ? `, ${skipped} baris tidak valid dilewati` : "") +
            ".",
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? `Gagal impor CSV: ${err.message}`
            : "Gagal impor CSV.",
        );
      }
    },
    [supabase, session, categories, expenses, loadData],
  );

  const exportCSV = useCallback(() => {
    const csv = expensesToCSV(expenses, categories);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCSV(`finance-tracker-backup-${stamp}.csv`, csv);
  }, [expenses, categories]);

  /* ---------------------------------------------------------------- render */
  if (!isSupabaseConfigured || !supabase) return <SetupScreen />;
  if (!authReady) {
    return (
      <div className="auth-wrap">
        <div className="empty">Memuat…</div>
      </div>
    );
  }
  if (!session) return <AuthForm supabase={supabase} />;

  const months = availableMonths(expenses.map((e) => e.date));

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-title">
          <h1>💸 Finance Tracker</h1>
          <div className="subtitle">{session.user.email}</div>
        </div>
        <div className="topbar-actions">
          <select
            className="month-select"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Pilih bulan"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void supabase.auth.signOut()}
          >
            Keluar
          </button>
        </div>
      </header>

      {installPrompt && (
        <section className="card row-between">
          <span>Install aplikasi ini di home screen?</span>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const promptEvent = installPrompt as Event & {
                prompt: () => Promise<void>;
              };
              await promptEvent.prompt();
              setInstallPrompt(null);
            }}
          >
            Install
          </button>
        </section>
      )}

      {error && <div className="error">{error}</div>}
      {loading && <div className="empty">Memuat data…</div>}

      {!loading && tab === "beranda" && (
        <DashboardView
          expenses={expenses}
          categories={categories}
          budgets={budgets}
          month={month}
        />
      )}
      {!loading && tab === "riwayat" && (
        <HistoryView
          expenses={expenses}
          categories={categories}
          month={month}
          onMonthChange={setMonth}
          onEdit={(expense) => {
            setModalExpense(expense);
            setModalOpen(true);
          }}
        />
      )}
      {!loading && tab === "budget" && (
        <BudgetView
          expenses={expenses}
          categories={categories}
          budgets={budgets}
          month={month}
          onSaveBudget={saveBudget}
          onAddCategory={addCategory}
        />
      )}
      {!loading && tab === "analisis" && (
        <AnalysisView
          expenses={expenses}
          categories={categories}
          budgets={budgets}
          month={month}
          onImportFile={importFile}
          onExport={exportCSV}
          importMessage={importMessage}
        />
      )}

      <button
        type="button"
        className="fab"
        aria-label="Tambah pengeluaran"
        onClick={() => {
          setModalExpense(null);
          setModalOpen(true);
        }}
      >
        +
      </button>

      <nav className="bottom-nav" aria-label="Navigasi utama">
        <div className="bottom-nav-inner">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`nav-item ${tab === t.id ? "active" : ""}`}
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
            >
              <span className="icon">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {modalOpen && (
        <ExpenseModal
          categories={categories}
          initial={modalExpense}
          defaultMonth={month}
          onClose={() => setModalOpen(false)}
          onSave={saveExpense}
          onDelete={deleteExpense}
        />
      )}
    </div>
  );
}
