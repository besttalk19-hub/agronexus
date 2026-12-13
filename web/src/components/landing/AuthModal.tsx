"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  X,
} from "lucide-react";
import type {
  Organization,
  OrganizationType,
  PublicUserAccount,
} from "@/types/agronexus";
import type { ConfiguredScenarioSummary } from "./ScenarioConfigurator";

interface AuthModalProps {
  isOpen: boolean;
  initialMode: "login" | "register";
  scenarioSummary: ConfiguredScenarioSummary | null;
  onClose: () => void;
}

const DEMO_ACCOUNTS = [
  {
    label: "Pembeli",
    sublabel: "Koperasi Tani Makmur",
    email: "koperasi.makmur@agronexus.id",
  },
  {
    label: "Supplier",
    sublabel: "Koperasi Agribisnis Blitar",
    email: "supplier.blitar@agronexus.id",
  },
  {
    label: "Admin",
    sublabel: "Pengelola AgroNexus",
    email: "admin@agronexus.id",
  },
] as const;

const ORG_TYPE_OPTIONS: { value: OrganizationType; label: string }[] = [
  { value: "koperasi", label: "Koperasi" },
  { value: "supplier", label: "Supplier" },
  { value: "distributor", label: "Distributor" },
  { value: "agroindustri", label: "Agroindustri" },
  { value: "manufaktur", label: "Manufaktur" },
];

const SESSION_CACHE_KEY = "agronexus_session_user";

function mapScenarioRoleDefaults(
  scenarioRole?: ConfiguredScenarioSummary["roleId"]
): { orgType: OrganizationType; role: "buyer" | "supplier" } {
  if (scenarioRole === "pemasok") {
    return { orgType: "supplier", role: "supplier" };
  }
  if (scenarioRole === "distributor") {
    return { orgType: "distributor", role: "buyer" };
  }
  return { orgType: "agroindustri", role: "buyer" };
}

function AuthModalBody({
  initialMode,
  scenarioSummary,
  onClose,
}: Omit<AuthModalProps, "isOpen">) {
  const defaults = mapScenarioRoleDefaults(scenarioSummary?.roleId);

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Register-only fields (matching POST /api/auth/register)
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<OrganizationType>(defaults.orgType);
  const [accountRole, setAccountRole] = useState<"buyer" | "supplier">(
    defaults.role
  );
  const [region, setRegion] = useState("");
  const [fullName, setFullName] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [registeredOrg, setRegisteredOrg] = useState<Organization | null>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  const handleOrgTypeChange = (nextType: OrganizationType) => {
    setOrgType(nextType);
    if (nextType === "supplier") {
      setAccountRole("supplier");
    } else if (nextType === "agroindustri" || nextType === "manufaktur") {
      setAccountRole("buyer");
    }
  };

  const handleAutoFillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("demo123");
    setErrorMessage("");
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage("Masukkan email dan kata sandi akun Anda.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });

      const payload = (await response.json()) as {
        user?: PublicUserAccount;
        redirectTo?: string;
        error?: string;
      };

      if (!response.ok || !payload.user) {
        setErrorMessage(
          payload.error ||
            "Email atau kata sandi tidak valid. Silakan periksa kembali."
        );
        return;
      }

      try {
        window.sessionStorage.setItem(
          SESSION_CACHE_KEY,
          JSON.stringify(payload.user)
        );
      } catch {
        // Ignore storage errors in restricted browsing modes
      }

      const targetPath =
        payload.redirectTo ||
        (payload.user.role === "admin"
          ? "/admin"
          : payload.user.role === "supplier"
            ? "/supplier"
            : "/buyer");

      window.location.assign(
        new URL(targetPath, window.location.origin).toString()
      );
    } catch {
      setErrorMessage(
        "Gagal terhubung ke server autentikasi. Silakan coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    const trimmedEmail = email.trim();
    if (orgName.trim().length < 2) {
      setErrorMessage("Masukkan nama organisasi atau perusahaan Anda.");
      return;
    }
    if (!region.trim()) {
      setErrorMessage("Masukkan wilayah/kota operasional organisasi Anda.");
      return;
    }
    if (!fullName.trim()) {
      setErrorMessage("Masukkan nama lengkap PIC / penanggung jawab.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage("Masukkan alamat email kerja yang valid.");
      return;
    }
    if (password.length < 6) {
      setErrorMessage("Kata sandi minimal 6 karakter.");
      return;
    }

    setIsSubmitting(true);
    try {
      const docSummary = scenarioSummary
        ? `Dokumen legalitas usaha (NIB/NPWP/Akta) terdaftar via beranda AgroNexus — target awal: ${scenarioSummary.commodityName} (${scenarioSummary.volumeTons} ton/bln).`
        : "Dokumen legalitas usaha (NIB/NPWP/Akta) terdaftar untuk verifikasi Admin AgroNexus.";

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName: orgName.trim(),
          orgType,
          role: accountRole,
          region: region.trim(),
          fullName: fullName.trim(),
          email: trimmedEmail,
          password,
          documentSummary: docSummary,
        }),
      });

      const payload = (await response.json()) as {
        organization?: Organization;
        error?: string;
      };

      if (!response.ok || !payload.organization) {
        setErrorMessage(
          payload.error || "Gagal mengirim pendaftaran organisasi."
        );
        return;
      }

      setRegisteredOrg(payload.organization);
    } catch {
      setErrorMessage(
        "Gagal terhubung ke server pendaftaran. Silakan coba lagi."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg bg-white text-[#0F1712] border border-[#DCE1DA]">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white px-6 py-4 border-b border-[#E5E9E3] flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#15803D]">
              Portal B2B AgroNexus
            </p>
            <h2
              id="auth-modal-title"
              className="font-display text-lg font-semibold text-[#0F1712]"
            >
              {mode === "login"
                ? "Masuk ke Akun Anda"
                : "Daftar Mitra Agribisnis"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-md inline-flex items-center justify-center text-[#55645B] hover:text-[#0F1712] hover:bg-[#F1F4EF] transition-colors cursor-pointer"
            aria-label="Tutup jendela autentikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F4EF] rounded-md mb-5">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMessage("");
                setRegisteredOrg(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-white text-[#0F1712]"
                  : "text-[#4F5D54] hover:text-[#0F1712]"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMessage("");
                setRegisteredOrg(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === "register"
                  ? "bg-white text-[#0F1712]"
                  : "text-[#4F5D54] hover:text-[#0F1712]"
              }`}
            >
              Daftar Mitra
            </button>
          </div>

          {/* Attached Configurator Scenario Summary */}
          {scenarioSummary && mode === "register" && !registeredOrg && (
            <div className="mb-4 p-3 rounded-md bg-[#F3F8F4] border border-[#CFE4D5] text-xs text-[#1B3A26]">
              <p className="font-semibold">Skenario Konfigurator Terlampir</p>
              <p className="mt-1 text-[#2E543B]">
                {scenarioSummary.commodityName} ·{" "}
                {scenarioSummary.volumeTons.toLocaleString("id-ID")} Ton/bln ·{" "}
                {scenarioSummary.optimizationLabel} (Estimasi hemat{" "}
                {scenarioSummary.monthlySavingLabel})
              </p>
            </div>
          )}

          {registeredOrg ? (
            <div className="py-3 text-center">
              <div className="w-11 h-11 rounded-full bg-[#DCFCE7] text-[#15803D] mx-auto flex items-center justify-center">
                <Check className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-[#0F1712]">
                Pendaftaran Mitra Terkirim
              </h3>
              <p className="mt-2 text-sm text-[#4B5850] leading-relaxed">
                Organisasi{" "}
                <strong className="text-[#0F1712]">{registeredOrg.name}</strong>{" "}
                ({registeredOrg.type} • {registeredOrg.region}) telah tersimpan
                di database dengan status{" "}
                <strong className="text-[#B45309]">Menunggu Verifikasi Admin</strong>.
              </p>
              <p className="mt-2 text-xs text-[#5E6D64] leading-relaxed">
                Akun dapat digunakan untuk masuk setelah Admin AgroNexus
                menyetujui pendaftaran Anda di menu Verifikasi Organisasi.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setRegisteredOrg(null);
                    setMode("login");
                    setErrorMessage("");
                  }}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors cursor-pointer"
                >
                  Lanjut ke Tab Masuk
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 px-4 text-xs font-medium text-[#4F5D54] hover:text-[#0F1712] border border-[#DCE1DA] rounded-md transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          ) : mode === "login" ? (
            <form
              onSubmit={handleLoginSubmit}
              className="space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="modal-login-email"
                  className="block text-xs font-medium text-[#2F3C34] mb-1.5"
                >
                  Email Kerja
                </label>
                <input
                  id="modal-login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="koperasi.makmur@agronexus.id"
                  className="w-full px-3.5 py-2.5 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="modal-login-password"
                  className="block text-xs font-medium text-[#2F3C34] mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="modal-login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64736A] hover:text-[#0F1712] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-65 rounded-md transition-colors duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Memverifikasi Akun...</span>
                  </>
                ) : (
                  <span>Masuk ke Platform</span>
                )}
              </button>

              {/* Demo Auto-Fill Box */}
              <div className="pt-4 border-t border-[#E5E9E3]">
                <p className="text-[11px] font-semibold text-[#2F3C34]">
                  Akun Demo Pengujian (Auto-Fill)
                </p>
                <p className="text-[11px] text-[#64736A] mt-0.5">
                  Klik peran untuk mengisi otomatis email &amp; kata sandi
                  (<code className="font-mono">demo123</code>), lalu tekan
                  Masuk.
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {DEMO_ACCOUNTS.map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleAutoFillDemo(demo.email)}
                      className="px-2.5 py-2 text-left rounded-md border border-[#DCE1DA] bg-[#F6F7F4] hover:border-[#15803D] transition-colors cursor-pointer"
                    >
                      <span className="block text-xs font-semibold text-[#0F1712]">
                        {demo.label}
                      </span>
                      <span className="block text-[10px] text-[#5E6D64] truncate">
                        {demo.sublabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 text-center">
                <Link
                  href="/login"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] hover:text-[#166534]"
                >
                  <span>Buka halaman login penuh</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              className="space-y-3.5"
              noValidate
            >
              <div>
                <label
                  htmlFor="modal-reg-org"
                  className="block text-xs font-medium text-[#2F3C34] mb-1"
                >
                  Nama Organisasi / Perusahaan
                </label>
                <input
                  id="modal-reg-org"
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Contoh: Koperasi Tani Makmur"
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="modal-reg-type"
                    className="block text-xs font-medium text-[#2F3C34] mb-1"
                  >
                    Tipe Organisasi
                  </label>
                  <select
                    id="modal-reg-type"
                    value={orgType}
                    onChange={(e) =>
                      handleOrgTypeChange(e.target.value as OrganizationType)
                    }
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] focus:border-[#15803D] focus:outline-none"
                  >
                    {ORG_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="modal-reg-role"
                    className="block text-xs font-medium text-[#2F3C34] mb-1"
                  >
                    Peran Portal
                  </label>
                  <select
                    id="modal-reg-role"
                    value={accountRole}
                    onChange={(e) =>
                      setAccountRole(e.target.value as "buyer" | "supplier")
                    }
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] focus:border-[#15803D] focus:outline-none"
                  >
                    <option value="buyer">Pembeli / Pengadaan</option>
                    <option value="supplier">Pemasok / Penjual</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="modal-reg-region"
                    className="block text-xs font-medium text-[#2F3C34] mb-1"
                  >
                    Wilayah / Kota
                  </label>
                  <input
                    id="modal-reg-region"
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="Contoh: Surabaya / Malang"
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-reg-pic"
                    className="block text-xs font-medium text-[#2F3C34] mb-1"
                  >
                    Nama Lengkap PIC
                  </label>
                  <input
                    id="modal-reg-pic"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-reg-email"
                  className="block text-xs font-medium text-[#2F3C34] mb-1"
                >
                  Email Kerja
                </label>
                <input
                  id="modal-reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pengadaan@perusahaan.co.id"
                  className="w-full px-3 py-2 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="modal-reg-password"
                  className="block text-xs font-medium text-[#2F3C34] mb-1"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <input
                    id="modal-reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2 pr-10 text-sm rounded-md border border-[#CBD3CC] bg-white text-[#0F1712] placeholder:text-[#86948B] focus:border-[#15803D] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64736A] hover:text-[#0F1712] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2.5"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-65 rounded-md transition-colors duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Mengirim Pendaftaran...</span>
                  </>
                ) : (
                  <span>Kirim Pendaftaran Mitra B2B</span>
                )}
              </button>

              <p className="text-[11px] text-[#64736A] text-center leading-relaxed">
                Pendaftaran organisasi baru masuk antrean Verifikasi Admin
                sebelum akun diaktifkan.
              </p>

              <div className="pt-1 text-center">
                <Link
                  href="/register"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D] hover:text-[#166534]"
                >
                  <span>Buka formulir pendaftaran lengkap</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function AuthModal({
  isOpen,
  initialMode,
  scenarioSummary,
  onClose,
}: AuthModalProps) {
  if (!isOpen) return null;

  return (
    <AuthModalBody
      key={`${initialMode}-${scenarioSummary?.roleId ?? "default"}-${scenarioSummary?.commodityName ?? "none"}`}
      initialMode={initialMode}
      scenarioSummary={scenarioSummary}
      onClose={onClose}
    />
  );
}
