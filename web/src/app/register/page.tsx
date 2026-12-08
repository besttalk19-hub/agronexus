"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Organization, OrganizationType } from "@/types/agronexus";

const ORG_TYPE_OPTIONS: { value: OrganizationType; label: string }[] = [
  { value: "koperasi", label: "Koperasi" },
  { value: "supplier", label: "Supplier" },
  { value: "distributor", label: "Distributor" },
  { value: "agroindustri", label: "Agroindustri" },
  { value: "manufaktur", label: "Manufaktur" },
];

const ROLE_OPTIONS: { value: "buyer" | "supplier"; label: string }[] = [
  { value: "buyer", label: "Pembeli / Pengadaan Bahan Baku" },
  { value: "supplier", label: "Pemasok / Penjual Komoditas" },
];

export default function RegisterPage() {
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<OrganizationType>("koperasi");
  const [role, setRole] = useState<"buyer" | "supplier">("buyer");
  const [region, setRegion] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nibNumber, setNibNumber] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdOrg, setCreatedOrg] = useState<Organization | null>(null);

  function handleOrgTypeChange(nextType: OrganizationType) {
    setOrgType(nextType);
    if (nextType === "supplier") {
      setRole("supplier");
    } else if (nextType === "agroindustri" || nextType === "manufaktur") {
      setRole("buyer");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (
      !orgName.trim() ||
      !region.trim() ||
      !fullName.trim() ||
      !email.trim() ||
      password.length < 6
    ) {
      setErrorMessage(
        "Lengkapi seluruh kolom wajib dan pastikan kata sandi minimal 6 karakter."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgName: orgName.trim(),
          orgType,
          role,
          region: region.trim(),
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          nibNumber: nibNumber.trim() || undefined,
          documentSummary: nibNumber.trim()
            ? `NIB ${nibNumber.trim()}, dokumen legalitas usaha diunggah saat pendaftaran mitra.`
            : "Dokumen legalitas usaha (NIB/NPWP/Akta) terdaftar untuk verifikasi Admin.",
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

      setCreatedOrg(payload.organization);
    } catch {
      setErrorMessage(
        "Gagal terhubung ke server pendaftaran. Silakan coba lagi."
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

      {/* Desktop Left Panel */}
      <section className="hidden lg:flex relative min-h-screen overflow-hidden border-r border-border bg-foreground">
        <Image
          src="/images/login-fields.jpg"
          alt="Hamparan lahan persawahan hijau Indonesia"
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
            Bergabung dalam jaringan B2B terverifikasi untuk akses pengadaan
            transparan, peramalan harga komoditas, dan bursa surplus pertanian.
          </p>
          <p className="text-xs text-white/75">
            Setiap organisasi baru diverifikasi oleh tim Admin sebelum
            transaksi aktif.
          </p>
        </div>
      </section>

      {/* Right Panel / Mobile Container */}
      <main className="flex-1 bg-background lg:bg-card flex items-start lg:items-center justify-center p-4 lg:p-8">
        <div className="w-full max-w-[460px] flex flex-col gap-5">
          <div className="hidden lg:block">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-subtle hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          {createdOrg ? (
            <section className="bg-card border border-border rounded-lg p-6 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-sm bg-primary-container text-primary flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-semibold text-foreground">
                      Pendaftaran Mitra Terkirim
                    </h1>
                    <Badge
                      variant="secondary"
                      className="rounded-full bg-warning-container text-on-warning-container border-0 text-[11px]"
                    >
                      Menunggu Verifikasi Admin
                    </Badge>
                  </div>
                  <p className="text-sm text-on-surface-subtle">
                    Organisasi Anda telah berhasil didaftarkan dan masuk ke
                    antrean Verifikasi Admin AgroNexus.
                  </p>
                </div>
              </div>

              <div className="rounded-sm border border-border bg-background p-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Organisasi</p>
                  <p className="font-medium text-foreground mt-0.5">
                    {createdOrg.name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Tipe &amp; Wilayah</p>
                  <p className="font-medium text-foreground capitalize mt-0.5">
                    {createdOrg.type} • {createdOrg.region}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground">Status Verifikasi</p>
                  <p className="text-[13px] text-on-surface-subtle mt-0.5">
                    Status saat ini <strong className="text-foreground">pending</strong>.
                    Admin dapat meninjau dan menyetujui pendaftaran ini di menu
                    Verifikasi Organisasi.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Link
                  href="/login"
                  className="flex-1 inline-flex items-center justify-center h-10 px-4 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium transition-colors"
                >
                  Lanjut ke Halaman Masuk
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center h-10 px-4 rounded-sm bg-card hover:bg-surface-subtle border border-border text-sm font-medium text-foreground transition-colors"
                >
                  Ke Beranda
                </Link>
              </div>
            </section>
          ) : (
            <section className="bg-card border border-border lg:border-0 rounded-lg lg:rounded-none p-5 lg:p-0 flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h1 className="text-xl lg:text-2xl font-semibold tracking-tight text-foreground">
                  Daftar Mitra Organisasi
                </h1>
                <p className="text-sm text-on-surface-subtle">
                  Daftarkan koperasi, pemasok, distributor, atau perusahaan
                  agroindustri Anda ke ekosistem AgroNexus.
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

              <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-org-name" className="text-xs font-medium">
                    Nama Organisasi
                  </Label>
                  <Input
                    id="reg-org-name"
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="contoh: Koperasi Tani Makmur Sejahtera"
                    className="h-10 rounded-sm bg-card border-border text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-org-type" className="text-xs font-medium">
                      Tipe Organisasi
                    </Label>
                    <Select
                      value={orgType}
                      onValueChange={(val) =>
                        handleOrgTypeChange(val as OrganizationType)
                      }
                    >
                      <SelectTrigger
                        id="reg-org-type"
                        className="h-10 w-full rounded-sm bg-card border-border text-sm"
                      >
                        <SelectValue placeholder="Pilih tipe" />
                      </SelectTrigger>
                      <SelectContent>
                        {ORG_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-region" className="text-xs font-medium">
                      Wilayah (Kota / Kabupaten)
                    </Label>
                    <Input
                      id="reg-region"
                      type="text"
                      required
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      placeholder="contoh: Malang"
                      className="h-10 rounded-sm bg-card border-border text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-role" className="text-xs font-medium">
                      Peran Utama
                    </Label>
                    <Select
                      value={role}
                      onValueChange={(val) =>
                        setRole(val as "buyer" | "supplier")
                      }
                    >
                      <SelectTrigger
                        id="reg-role"
                        className="h-10 w-full rounded-sm bg-card border-border text-sm"
                      >
                        <SelectValue placeholder="Pilih peran" />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-nib" className="text-xs font-medium">
                      Nomor NIB (Opsional)
                    </Label>
                    <Input
                      id="reg-nib"
                      type="text"
                      value={nibNumber}
                      onChange={(e) => setNibNumber(e.target.value)}
                      placeholder="contoh: 0220911240089"
                      className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-pic" className="text-xs font-medium">
                    Nama PIC (Penanggung Jawab)
                  </Label>
                  <Input
                    id="reg-pic"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="contoh: Budi Santoso"
                    className="h-10 rounded-sm bg-card border-border text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-email" className="text-xs font-medium">
                      Email Resmi
                    </Label>
                    <Input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="pic@organisasi.id"
                      className="h-10 rounded-sm bg-card border-border text-sm"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-password" className="text-xs font-medium">
                      Kata Sandi
                    </Label>
                    <div className="relative">
                      <Input
                        id="reg-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="h-10 rounded-sm bg-card border-border pr-9 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-10 mt-1 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-medium"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mengirim Pendaftaran...</span>
                    </>
                  ) : (
                    <span>Daftarkan Organisasi</span>
                  )}
                </Button>
              </form>

              <div className="pt-4 border-t border-border text-center">
                <p className="text-[13px] text-on-surface-subtle">
                  Sudah memiliki akun mitra?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-primary hover:text-primary-hover underline-offset-4 hover:underline"
                  >
                    Masuk ke Dashboard
                  </Link>
                </p>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
