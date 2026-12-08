"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateId, formatIdr } from "@/lib/format";
import type {
  Commodity,
  Organization,
  VerificationStatus,
} from "@/types/agronexus";

const VERIFICATION_META: Record<
  VerificationStatus,
  { label: string; badgeClass: string }
> = {
  verified: {
    label: "Terverifikasi",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
  },
  pending: {
    label: "Menunggu Verifikasi",
    badgeClass: "bg-warning-container text-on-warning-container border-0",
  },
  rejected: {
    label: "Ditolak",
    badgeClass: "bg-error-container text-on-error-container border-0",
  },
};

export default function AdminVerificationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [orgFilterTab, setOrgFilterTab] = useState<"pending" | "all">(
    "pending"
  );
  const [processingOrgId, setProcessingOrgId] = useState<string | null>(null);

  // Add Commodity Modal State
  const [addCommodityOpen, setAddCommodityOpen] = useState(false);
  const [cmdCode, setCmdCode] = useState("");
  const [cmdName, setCmdName] = useState("");
  const [cmdUnit, setCmdUnit] = useState("kg");
  const [cmdGrades, setCmdGrades] = useState("Grade A, Grade B, Grade C");
  const [cmdPrice, setCmdPrice] = useState("");
  const [cmdShelfLife, setCmdShelfLife] = useState("30");
  const [isCreatingCommodity, setIsCreatingCommodity] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [orgRes, cmdRes] = await Promise.all([
        fetch("/api/admin/verifications", { cache: "no-store" }),
        fetch("/api/admin/commodities", { cache: "no-store" }),
      ]);
      const [orgData, cmdData] = await Promise.all([
        orgRes.json() as Promise<{ organizations?: Organization[] }>,
        cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
      ]);
      setOrganizations(orgData.organizations ?? []);
      setCommodities(cmdData.commodities ?? []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const verifiedCount = useMemo(
    () =>
      organizations.filter((o) => o.verificationStatus === "verified").length,
    [organizations]
  );

  const pendingCount = useMemo(
    () =>
      organizations.filter((o) => o.verificationStatus === "pending").length,
    [organizations]
  );

  const visibleOrganizations = useMemo(() => {
    if (orgFilterTab === "pending") {
      return organizations.filter((o) => o.verificationStatus === "pending");
    }
    return organizations;
  }, [organizations, orgFilterTab]);

  async function handleReviewOrg(
    org: Organization,
    decision: "verified" | "rejected"
  ) {
    setProcessingOrgId(org.id);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/admin/verifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orgId: org.id,
          decision,
          rejectionReason:
            decision === "rejected"
              ? "Dokumen NIB/legalitas usaha belum lengkap untuk verifikasi B2B."
              : undefined,
        }),
      });
      const payload = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error || "Gagal memperbarui status verifikasi.");
        return;
      }

      setFeedbackMsg(
        payload.message ||
          `Status verifikasi "${org.name}" diperbarui dan tercatat di Audit Log.`
      );
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server verifikasi Admin.");
    } finally {
      setProcessingOrgId(null);
    }
  }

  async function handleAddCommodity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    const parsedGrades = cmdGrades
      .split(",")
      .map((g) => g.trim())
      .filter(Boolean);

    if (!cmdCode.trim() || !cmdName.trim() || !Number(cmdPrice)) {
      setErrorMsg("Lengkapi kode, nama komoditas, dan harga referensi/kg.");
      return;
    }

    setIsCreatingCommodity(true);
    try {
      const res = await fetch("/api/admin/commodities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cmdCode.trim().toUpperCase(),
          name: cmdName.trim(),
          unit: cmdUnit.trim() || "kg",
          grades: parsedGrades.length > 0 ? parsedGrades : undefined,
          referencePricePerKg: Number(cmdPrice),
          shelfLifeDays: Number(cmdShelfLife) || 30,
        }),
      });
      const payload = (await res.json()) as {
        commodity?: Commodity;
        message?: string;
        error?: string;
      };
      if (!res.ok || !payload.commodity) {
        setErrorMsg(payload.error || "Gagal menambahkan master komoditas.");
        return;
      }

      setFeedbackMsg(
        payload.message ||
          `Master komoditas "${payload.commodity.name}" (${payload.commodity.code}) berhasil ditambahkan.`
      );
      setAddCommodityOpen(false);
      setCmdCode("");
      setCmdName("");
      setCmdPrice("");
      setCmdShelfLife("30");
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server master komoditas.");
    } finally {
      setIsCreatingCommodity(false);
    }
  }

  return (
    <AppShell
      role="admin"
      title="Verifikasi Mitra & Master Komoditas"
      subtitle="Portal Admin • Tata kelola verifikasi organisasi B2B dan standar komoditas pertanian"
      headerAction={
        <Button
          type="button"
          onClick={() => setAddCommodityOpen(true)}
          className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tambah Komoditas</span>
        </Button>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {feedbackMsg && (
          <div className="rounded-lg border border-primary/30 bg-primary-container px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-on-primary-container">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-destructive/30 bg-error-container px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-on-error-container">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 3 KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Organisasi Terverifikasi
            </span>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : verifiedCount}
              </p>
              <span className="text-xs text-primary font-medium">
                Aktif bertransaksi
              </span>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Menunggu Verifikasi
            </span>
            <div className="flex items-center justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : pendingCount}
              </p>
              <Badge
                variant="secondary"
                className={`rounded-full text-[11px] ${
                  pendingCount > 0
                    ? "bg-warning-container text-on-warning-container border-0"
                    : "bg-primary-container text-on-primary-container border-0"
                }`}
              >
                {pendingCount > 0 ? "Perlu Tinjauan" : "Antrean Kosong"}
              </Badge>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Master Komoditas Aktif
            </span>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : commodities.length}
              </p>
              <span className="text-xs text-muted-foreground">
                Standar harga &amp; grade
              </span>
            </div>
          </article>
        </section>

        {/* SECTION 1: Antrean Verifikasi Organisasi */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="w-4 h-4 text-primary shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Antrean Verifikasi Organisasi
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Tinjau dokumen legalitas mitra baru sebelum diaktifkan ke
                  jaringan B2B AgroNexus.
                </p>
              </div>
            </div>

            <div className="inline-flex bg-background border border-border p-1 rounded-sm self-start sm:self-center">
              <button
                type="button"
                onClick={() => setOrgFilterTab("pending")}
                className={`px-3 py-1.5 rounded-xs text-xs font-medium whitespace-nowrap transition-colors ${
                  orgFilterTab === "pending"
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface-subtle hover:text-foreground"
                }`}
              >
                Menunggu Verifikasi ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setOrgFilterTab("all")}
                className={`px-3 py-1.5 rounded-xs text-xs font-medium whitespace-nowrap transition-colors ${
                  orgFilterTab === "all"
                    ? "bg-primary-container text-on-primary-container"
                    : "text-on-surface-subtle hover:text-foreground"
                }`}
              >
                Semua Organisasi ({organizations.length})
              </button>
            </div>
          </div>

          {visibleOrganizations.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {orgFilterTab === "pending"
                ? "Seluruh pendaftaran organisasi baru telah diverifikasi."
                : "Belum ada data organisasi."}
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader className="bg-surface-subtle">
                    <TableRow className="border-border hover:bg-surface-subtle">
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Nama Organisasi
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Tipe &amp; Wilayah
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Kelengkapan Dokumen
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Tanggal Daftar
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Status
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Aksi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleOrganizations.map((org) => {
                      const meta = VERIFICATION_META[org.verificationStatus];
                      const isBusy = processingOrgId === org.id;
                      return (
                        <TableRow
                          key={org.id}
                          className="border-border hover:bg-surface-subtle/60"
                        >
                          <TableCell className="align-top">
                            <p className="font-semibold text-foreground">
                              {org.name}
                            </p>
                            {org.contactEmail && (
                              <p className="text-[11px] text-muted-foreground">
                                {org.contactEmail}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="align-top text-xs text-on-surface-subtle capitalize whitespace-nowrap">
                            {org.type} • {org.region}
                          </TableCell>
                          <TableCell className="align-top text-xs text-on-surface-subtle max-w-[280px] whitespace-normal">
                            {org.documentSummary}
                          </TableCell>
                          <TableCell className="align-top text-right text-xs text-on-surface-subtle tabular-nums whitespace-nowrap">
                            {formatDateId(org.registeredAt)}
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[11px] ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="align-top text-right">
                            {org.verificationStatus === "pending" ? (
                              <div className="inline-flex items-center justify-end gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleReviewOrg(org, "verified")
                                  }
                                  className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Setujui</span>
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleReviewOrg(org, "rejected")
                                  }
                                  className="h-8 px-3 rounded-sm border-destructive text-destructive hover:bg-error-container text-xs gap-1"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Tolak</span>
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {org.verifiedAt
                                  ? `Disetujui ${formatDateId(org.verifiedAt)}`
                                  : "Diproses"}
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards (< 768px) */}
              <div className="md:hidden flex flex-col divide-y divide-border">
                {visibleOrganizations.map((org) => {
                  const meta = VERIFICATION_META[org.verificationStatus];
                  const isBusy = processingOrgId === org.id;
                  return (
                    <div key={org.id} className="p-4 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            {org.name}
                          </p>
                          <p className="text-xs text-muted-foreground capitalize mt-0.5">
                            {org.type} • {org.region} • Daftar{" "}
                            {formatDateId(org.registeredAt)}
                          </p>
                        </div>
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] shrink-0 ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-on-surface-subtle leading-5">
                        {org.documentSummary}
                      </p>
                      {org.verificationStatus === "pending" && (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleReviewOrg(org, "rejected")}
                            className="h-8 px-3 rounded-sm border-destructive text-destructive hover:bg-error-container text-xs"
                          >
                            Tolak
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleReviewOrg(org, "verified")}
                            className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                          >
                            Setujui
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* SECTION 2: Master Data Komoditas & Grade */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Master Data Komoditas &amp; Grade
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Acuan kode, satuan, klasifikasi grade, harga referensi pasar,
                dan masa simpan standar ekosistem.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setAddCommodityOpen(true)}
              className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tambah Komoditas</span>
            </Button>
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="hidden md:block">
            <Table>
              <TableHeader className="bg-surface-subtle">
                <TableRow className="border-border hover:bg-surface-subtle">
                  <TableHead className="text-xs font-medium text-on-surface-subtle">
                    Kode
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle">
                    Nama Komoditas
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle">
                    Satuan
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle">
                    Daftar Grade
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                    Harga Referensi / kg
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                    Masa Simpan
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commodities.map((cmd) => (
                  <TableRow
                    key={cmd.id}
                    className="border-border hover:bg-surface-subtle/60"
                  >
                    <TableCell className="font-semibold text-foreground tabular-nums">
                      {cmd.code}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">
                      {cmd.name}
                    </TableCell>
                    <TableCell className="text-on-surface-subtle">
                      {cmd.unit} / ton
                    </TableCell>
                    <TableCell className="text-xs text-on-surface-subtle">
                      {cmd.grades.join(", ")}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground tabular-nums">
                      {formatIdr(cmd.referencePricePerKg)}/{cmd.unit}
                    </TableCell>
                    <TableCell className="text-right text-on-surface-subtle tabular-nums">
                      {cmd.shelfLifeDays} hari
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Stacked Cards (< 768px) */}
          <div className="md:hidden flex flex-col divide-y divide-border">
            {commodities.map((cmd) => (
              <div key={cmd.id} className="p-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {cmd.name}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {cmd.code}
                  </span>
                </div>
                <p className="text-xs text-on-surface-subtle">
                  {cmd.grades.join(", ")} • Satuan {cmd.unit}/ton
                </p>
                <div className="flex items-center justify-between text-xs tabular-nums pt-1">
                  <span className="font-semibold text-foreground">
                    Ref: {formatIdr(cmd.referencePricePerKg)}/{cmd.unit}
                  </span>
                  <span className="text-muted-foreground">
                    Masa simpan {cmd.shelfLifeDays} hari
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Add Commodity Dialog */}
      <Dialog open={addCommodityOpen} onOpenChange={setAddCommodityOpen}>
        <DialogContent className="sm:max-w-[460px] bg-card border-border rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Tambah Master Komoditas Baru
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Komoditas baru akan tersedia di katalog pemasok, Bursa Surplus,
              dan feed harga referensi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddCommodity} className="flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cmd-code" className="text-xs font-medium">
                  Kode Komoditas
                </Label>
                <Input
                  id="cmd-code"
                  type="text"
                  required
                  value={cmdCode}
                  onChange={(e) => setCmdCode(e.target.value)}
                  placeholder="contoh: BWM-06"
                  className="h-9 rounded-sm bg-card border-border text-sm uppercase"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cmd-unit" className="text-xs font-medium">
                  Satuan Dasar
                </Label>
                <Input
                  id="cmd-unit"
                  type="text"
                  required
                  value={cmdUnit}
                  onChange={(e) => setCmdUnit(e.target.value)}
                  placeholder="kg"
                  className="h-9 rounded-sm bg-card border-border text-sm"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cmd-name" className="text-xs font-medium">
                Nama Komoditas
              </Label>
              <Input
                id="cmd-name"
                type="text"
                required
                value={cmdName}
                onChange={(e) => setCmdName(e.target.value)}
                placeholder="contoh: Bawang Merah Brebes"
                className="h-9 rounded-sm bg-card border-border text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cmd-grades" className="text-xs font-medium">
                Daftar Grade (pisahkan dengan koma)
              </Label>
              <Input
                id="cmd-grades"
                type="text"
                required
                value={cmdGrades}
                onChange={(e) => setCmdGrades(e.target.value)}
                className="h-9 rounded-sm bg-card border-border text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cmd-price" className="text-xs font-medium">
                  Harga Referensi (Rp/kg)
                </Label>
                <Input
                  id="cmd-price"
                  type="number"
                  min="500"
                  step="50"
                  required
                  value={cmdPrice}
                  onChange={(e) => setCmdPrice(e.target.value)}
                  placeholder="contoh: 28500"
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cmd-shelf" className="text-xs font-medium">
                  Masa Simpan (Hari)
                </Label>
                <Input
                  id="cmd-shelf"
                  type="number"
                  min="1"
                  required
                  value={cmdShelfLife}
                  onChange={(e) => setCmdShelfLife(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddCommodityOpen(false)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isCreatingCommodity}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                {isCreatingCommodity ? (
                  <>
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin mr-1.5"
                      aria-hidden="true"
                    />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Komoditas</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
