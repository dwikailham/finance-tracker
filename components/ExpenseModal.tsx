"use client";

import { useState, type FormEvent } from "react";
import { PAYMENT_METHODS, type Category, type Expense, type ExpenseInput } from "@/lib/types";
import { formatNumber, parseAmount, todayISO } from "@/lib/utils";

interface Props {
  categories: Category[];
  initial: Expense | null;
  defaultMonth: string;
  onClose: () => void;
  onSave: (input: ExpenseInput, id: string | null) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function ExpenseModal({
  categories,
  initial,
  defaultMonth,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const defaultDate = initial
    ? initial.date
    : defaultMonth === todayISO().slice(0, 7)
      ? todayISO()
      : `${defaultMonth}-01`;

  const [date, setDate] = useState(defaultDate);
  const [categoryId, setCategoryId] = useState<string>(
    initial?.category_id ?? categories[0]?.id ?? "",
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [paymentMethod, setPaymentMethod] = useState(
    initial?.payment_method ?? "Cash",
  );
  const [amountText, setAmountText] = useState(
    initial ? formatNumber(initial.amount) : "",
  );
  const [note, setNote] = useState(initial?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paymentOptions = PAYMENT_METHODS.includes(paymentMethod)
    ? PAYMENT_METHODS
    : [paymentMethod, ...PAYMENT_METHODS];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const amount = parseAmount(amountText);
    if (!date) return setError("Tanggal wajib diisi.");
    if (amount <= 0) return setError("Jumlah harus lebih dari 0.");
    setBusy(true);
    setError(null);
    try {
      await onSave(
        {
          date,
          category_id: categoryId || null,
          description: description.trim() || "(tanpa deskripsi)",
          payment_method: paymentMethod,
          amount,
          note: note.trim(),
        },
        initial?.id ?? null,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!initial) return;
    if (!window.confirm("Hapus pengeluaran ini?")) return;
    setBusy(true);
    try {
      await onDelete(initial.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={initial ? "Edit pengeluaran" : "Tambah pengeluaran"}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between" style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>
            {initial ? "Edit Pengeluaran" : "Tambah Pengeluaran"}
          </h2>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>

        {error && <div className="error">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="amount">Jumlah (Rp)</label>
            <input
              id="amount"
              inputMode="numeric"
              autoFocus={!initial}
              placeholder="cth. 50.000"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              onBlur={() => {
                const v = parseAmount(amountText);
                if (v > 0) setAmountText(formatNumber(v));
              }}
              required
            />
          </div>
          <div>
            <label htmlFor="description">Deskripsi</label>
            <input
              id="description"
              placeholder="cth. Makan siang, bensin, wifi"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="cols">
            <div>
              <label htmlFor="date">Tanggal</label>
              <input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="category">Kategori</label>
              <select
                id="category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="payment">Metode Bayar</label>
            <select
              id="payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              {paymentOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="note">Catatan (opsional)</label>
            <input
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan tambahan"
            />
          </div>

          <button className="btn btn-block" type="submit" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
          {initial && (
            <button
              type="button"
              className="btn btn-danger btn-block"
              onClick={handleDelete}
              disabled={busy}
            >
              Hapus pengeluaran
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
