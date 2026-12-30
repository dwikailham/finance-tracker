"use client";

import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export default function AuthForm({ supabase }: { supabase: SupabaseClient }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (!data.session) {
          setInfo(
            "Akun dibuat. Cek email kamu untuk konfirmasi, lalu masuk di sini.",
          );
          setMode("login");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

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
      <h1 style={{ textAlign: "center", margin: "0 0 4px" }}>
        Finance Tracker
      </h1>
      <p className="muted" style={{ textAlign: "center", marginTop: 0 }}>
        Catat pengeluaran, atur budget, dan temukan yang bisa di-cutback.
      </p>

      <div className="card">
        <div className="tabs" role="tablist">
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => setMode("login")}
          >
            Masuk
          </button>
          <button
            type="button"
            className={mode === "signup" ? "active" : ""}
            onClick={() => setMode("signup")}
          >
            Daftar
          </button>
        </div>

        {error && <div className="error">{error}</div>}
        {info && <div className="success">{info}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
            />
          </div>
          <div>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
            />
          </div>
          <button className="btn btn-block" type="submit" disabled={busy}>
            {busy
              ? "Memproses…"
              : mode === "login"
                ? "Masuk"
                : "Buat akun"}
          </button>
        </form>
      </div>
      <p className="muted small" style={{ textAlign: "center" }}>
        Data kamu tersimpan di Supabase dan hanya bisa diakses akunmu sendiri
        (Row Level Security).
      </p>
    </div>
  );
}
