"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Leaf,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PublicUserAccount, UserRole } from "@/types/agronexus";

const DEMO_ACCOUNTS = [
  {
    label: "Pembeli — Koperasi Tani Makmur",
    email: "koperasi.makmur@agronexus.id",
    password: "demo123",
    roleLabel: "Pembeli",
  },
  {
    label: "Supplier — Koperasi Agribisnis Blitar",
    email: "supplier.blitar@agronexus.id",
    password: "demo123",
    roleLabel: "Supplier",
  },
  {
    label: "Admin — Pengelola AgroNexus",
    email: "admin@agronexus.id",
    password: "demo123",
    roleLabel: "Admin",
  },
];

const ROLE_REDIRECT: Record<UserRole, string> = {
  buyer: "/buyer",
  supplier: "/supplier",
  admin: "/admin",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleAutofill(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("Masukkan email dan kata sandi terlebih dahulu.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const payload = (await response.json()) as {
        user?: PublicUserAccount;
        error?: string;
      };

      if (!response.ok || !payload.user) {
        setErrorMessage(
          payload.error || "Email atau kata sandi tidak sesuai. Silakan periksa kembali."
        );
        return;
      }

      const targetPath = ROLE_REDIRECT[payload.user.role] ?? "/buyer";
      router.push(targetPath);
      router.refresh();
    } catch {
      setErrorMessage(
        "Gagal terhubung ke server autentikasi. Coba beberapa saat lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:grid lg:grid-cols-2">
      {/* Mobile Top Banner (140px) */}
      <div className="lg:hidden relative h-[140px] w-full overflow-hidden border-b border-border bg-foreground shrink-0">
        <Image
          src="/images/login-fields.jpg"
          alt="Hamparan sawah hijau di Jawa Timur Indonesia"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-foreground/80 px-4 py-2.5 flex items-center justify-between border-t border-white/15">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-xs bg-primary text-primary-foreground flex items-center justify-center">
              <Leaf className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="text-sm font-bold text-white">AgroNexus</span>
          </div>
          <Link
            href="/"
            className="text-xs font-medium text-white underline underline-offset-4"
          >
            Beranda
          </Link>
        </div>
      </div>

      {/* Desktop Left Panel (50%) */}
      <section className="hidden lg:flex relative min-h-screen overflow-hidden border-r border-border bg-foreground">
        <Image
          src="/images/login-fields.jpg"
          alt="Hamparan lahan persawahan hijau di Lamongan, Jawa Timur"
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-foreground/85 p-8 border-t border-white/15 flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-sm bg-primary text-primary-foreground flex items-center justify-center">
              <Leaf className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="text-lg font-bold text-white tracking-tight">
              AgroNexus
            </span>
          </div>
          <p className="text-base leading-6 text-white/95 max-w-prose">
            &ldquo;Keputusan pengadaan yang lebih terukur, transparan, dan
            tangguh untuk rantai pasok pertanian Indonesia.&rdquo;
          </p>
          <p className="text-xs text-white/75">
            Platform B2B Agribisnis • Sentra Jawa Timur &amp; Nasional
          </p>
        </div>
      </section>

      {/* Right Panel / Mobile Form Container */}
      <main className="flex-1 bg-background lg:bg-card flex items-start lg:items-center justify-center p-4 lg:p-8">
        <div className="w-full max-w-[420px] flex flex-col gap-5">
          <div className="hidden lg:block">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-subtle hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          <section className="bg-card border border-border lg:border-0 rounded-lg lg:rounded-none p-5 lg:p-0 flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl lg:text-2xl font-semibold tracking-tight text-foreground">
                Masuk ke AgroNexus
              </h1>
              <p className="text-sm text-on-surface-subtle">
                Masukkan kredensial akun organisasi Anda untuk mengakses
                dashboard.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-sm border border-destructive/30 bg-error-container px-3.5 py-2.5 text-sm text-on-error-container"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div className="flex flex-col gap-1.5">
                <Label
                  htmlFor="login-email"
                  className="text-xs font-medium text-foreground"
                >
                  Username atau Email
                </Label>
                <Input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contoh: koperasi.makmur@agronexus.id"
                  className="h-10 rounded-sm bg-card border-border text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="login-password"
                    className="text-xs font-medium text-foreground"
                  >
                    Kata Sandi
                  </Label>
                  <span className="text-xs text-muted-foreground">
                    Demo: demo123
                  </span>
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="h-10 rounded-sm bg-card border-border pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberSession}
                  onChange={(e) => setRememberSession(e.target.checked)}
                  className="h-4 w-4 rounded-xs border-border accent-primary"
                />
                <span className="text-[13px] text-on-surface-subtle">
                  Ingat sesi saya di perangkat ini
                </span>
              </label>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <span>Masuk ke Dashboard</span>
                )}
              </Button>
            </form>

            <div className="pt-4 border-t border-border text-center">
              <p className="text-[13px] text-on-surface-subtle">
                Belum terdaftar sebagai mitra?{" "}
                <Link
                  href="/register"
                  className="font-medium text-primary hover:text-primary-hover underline-offset-4 hover:underline"
                >
                  Daftar Mitra
                </Link>
              </p>
            </div>
          </section>

          {/* Kotak Info Akun Pengujian (Auto-Fill Saja) */}
          <section className="bg-background border border-border rounded-lg p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-foreground">
                Akun Pengujian (Prototipe)
              </h2>
              <span className="text-[11px] text-muted-foreground">
                Klik untuk isi otomatis form
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => handleAutofill(account.email, account.password)}
                  className="w-full text-left px-3 py-2 rounded-sm bg-card hover:bg-surface-subtle border border-border transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">
                      {account.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {account.email}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-primary shrink-0">
                    Isi Otomatis
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
