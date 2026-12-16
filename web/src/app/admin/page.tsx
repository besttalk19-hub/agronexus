"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Loader2,
  Plus,
  Receipt,
  ShieldCheck,
  Upload,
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
import {
  formatDateId,
  formatIdr,
  formatNumberId,
  PO_STATUS_META,
} from "@/lib/format";
import {
  PLATFORM_ADMIN_FEE_IDR,
  type AdminRevenueSummary,
  type Commodity,
  type Organization,
  type VerificationStatus,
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

function countCsvDataRows(csvText: string): number {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return Math.max(0, lines.length - 1);
}

function buildSampleTemplateCsv(referencePricePerKg: number): string {
  const basePrice = Math.max(500, Math.round(referencePricePerKg || 15000));
  const step = basePrice < 8000 ? 10 : basePrice < 25000 ? 50 : 100;
  const rows: string[] = ["date,actual_price,demand_ton,supply_ton"];
  const anchor = new Date(Date.UTC(2026, 11, 8)); // 2026-12-08

  for (let i = 13; i >= 0; i--) {
    const dt = new Date(anchor.getTime() - i * 86_400_000);
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const wave = Math.sin((14 - i) * 0.65) * 0.032;
    const price = Math.max(
      step,
      Math.round((basePrice * (1 + wave)) / step) * step
    );
    const demand = Number((48 + Math.sin((14 - i) * 0.5) * 4.5).toFixed(1));
    const supply = Number((50 + Math.cos((14 - i) * 0.45) * 4.2).toFixed(1));
    rows.push(`${yyyy}-${mm}-${dd},${price},${demand},${supply}`);
  }

  return `${rows.join("\r\n")}\r\n`;
}

function triggerTemplateCsvDownload(
  code: string,
  referencePricePerKg: number
): void {
  const safeCode = (code || "komoditas")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  const csv = buildSampleTemplateCsv(referencePricePerKg);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `template_historis_${safeCode || "komoditas"}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AdminVerificationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [revenue, setRevenue] = useState<AdminRevenueSummary | null>(null);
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
  const [cmdGrades, setCmdGrades] = useState("Grade A, Grade B+, Grade B");
  const [cmdPrice, setCmdPrice] = useState("");
  const [cmdShelfLife, setCmdShelfLife] = useState("30");
  const [addCsvFileName, setAddCsvFileName] = useState<string | null>(null);
  const [addCsvText, setAddCsvText] = useState<string>("");
  const [addCsvRowCount, setAddCsvRowCount] = useState<number>(0);
  const [isCreatingCommodity, setIsCreatingCommodity] = useState(false);

  // Upload CSV Historical Dialog State (per-commodity)
  const [csvDialogCommodity, setCsvDialogCommodity] =
    useState<Commodity | null>(null);
  const [uploadCsvFileName, setUploadCsvFileName] = useState<string | null>(
    null
  );
  const [uploadCsvText, setUploadCsvText] = useState<string>("");
  const [uploadCsvRowCount, setUploadCsvRowCount] = useState<number>(0);
  const [csvDialogError, setCsvDialogError] = useState<string | null>(null);
  const [isUploadingCsv, setIsUploadingCsv] = useState(false);
  const [isSeedingPrototype, setIsSeedingPrototype] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [orgRes, cmdRes, revRes] = await Promise.all([
        fetch("/api/admin/verifications", { cache: "no-store" }),
        fetch("/api/admin/commodities", { cache: "no-store" }),
        fetch("/api/admin/revenue", { cache: "no-store" }),
      ]);
      const [orgData, cmdData, revData] = await Promise.all([
        orgRes.json() as Promise<{ organizations?: Organization[] }>,
        cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
        revRes.ok
          ? (revRes.json() as Promise<AdminRevenueSummary>)
          : Promise.resolve(null),
      ]);
      setOrganizations(orgData.organizations ?? []);
      setCommodities(cmdData.commodities ?? []);
      if (revData) setRevenue(revData);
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

  async function handleAddModalCsvFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) {
      setAddCsvFileName(null);
      setAddCsvText("");
      setAddCsvRowCount(0);
      return;
    }
    const text = await file.text();
    setAddCsvFileName(file.name);
    setAddCsvText(text);
    setAddCsvRowCount(countCsvDataRows(text));
  }

  function openUploadCsvDialog(cmd: Commodity) {
    setCsvDialogCommodity(cmd);
    setUploadCsvFileName(null);
    setUploadCsvText("");
    setUploadCsvRowCount(0);
    setCsvDialogError(null);
    setErrorMsg(null);
    setFeedbackMsg(null);
  }

  async function handleDialogCsvFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    setCsvDialogError(null);
    const file = event.target.files?.[0];
    if (!file) {
      setUploadCsvFileName(null);
      setUploadCsvText("");
      setUploadCsvRowCount(0);
      return;
    }
    const text = await file.text();
    setUploadCsvFileName(file.name);
    setUploadCsvText(text);
    setUploadCsvRowCount(countCsvDataRows(text));
  }

  async function handleSubmitCsvUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csvDialogCommodity) return;
    setCsvDialogError(null);

    if (!uploadCsvText.trim()) {
      setCsvDialogError("Pilih file .csv data historis terlebih dahulu.");
      return;
    }

    setIsUploadingCsv(true);
    try {
      const res = await fetch("/api/admin/commodities/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodityId: csvDialogCommodity.id,
          mode: "csv",
          csvText: uploadCsvText,
        }),
      });
      const payload = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setCsvDialogError(
          payload.error || "Gagal memvalidasi & mengunggah CSV historis."
        );
        return;
      }

      setFeedbackMsg(
        payload.message ||
          `Data CSV historis untuk "${csvDialogCommodity.name}" berhasil diunggah dan proyeksi diperbarui.`
      );
      setCsvDialogCommodity(null);
      await loadData();
    } catch {
      setCsvDialogError("Gagal terhubung ke server unggah data historis.");
    } finally {
      setIsUploadingCsv(false);
    }
  }

  async function handlePrototypeSeedForCommodity() {
    if (!csvDialogCommodity) return;
    setCsvDialogError(null);
    setIsSeedingPrototype(true);

    try {
      const res = await fetch("/api/admin/commodities/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodityId: csvDialogCommodity.id,
          mode: "prototype_seed",
        }),
      });
      const payload = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setCsvDialogError(
          payload.error || "Gagal mengisi data simulasi prototipe."
        );
        return;
      }

      setFeedbackMsg(
        payload.message ||
          `Data simulasi prototipe berhasil diisi untuk "${csvDialogCommodity.name}".`
      );
      setCsvDialogCommodity(null);
      await loadData();
    } catch {
      setCsvDialogError("Gagal terhubung ke server simulasi prototipe.");
    } finally {
      setIsSeedingPrototype(false);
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

      let finalMessage =
        payload.message ||
        `Master komoditas "${payload.commodity.name}" (${payload.commodity.code}) berhasil ditambahkan dengan status Cold Start (aktif di Katalog & PO).`;

      if (addCsvText.trim()) {
        const histRes = await fetch("/api/admin/commodities/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commodityId: payload.commodity.id,
            mode: "csv",
            csvText: addCsvText,
          }),
        });
        const histPayload = (await histRes.json()) as {
          message?: string;
          error?: string;
        };
        if (histRes.ok) {
          finalMessage = `Komoditas "${payload.commodity.name}" berhasil ditambahkan. ${histPayload.message ?? "CSV historis diproses dan proyeksi aktif."}`;
        } else {
          setErrorMsg(
            `Komoditas "${payload.commodity.name}" berhasil dibuat (status Cold Start), namun unggah CSV gagal: ${histPayload.error ?? "format CSV tidak valid."}`
          );
          finalMessage = "";
        }
      }

      if (finalMessage) {
        setFeedbackMsg(finalMessage);
      }
      setAddCommodityOpen(false);
      setCmdCode("");
      setCmdName("");
      setCmdPrice("");
      setCmdShelfLife("30");
      setAddCsvFileName(null);
      setAddCsvText("");
      setAddCsvRowCount(0);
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

        {/* 4 KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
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

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Pendapatan Biaya Admin
            </span>
            <div>
              <p className="text-xl lg:text-2xl font-semibold tracking-tight text-primary tabular-nums">
                {isLoading || !revenue ? "—" : formatIdr(revenue.realizedRevenue)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">
                Potensi PO diajukan:{" "}
                {formatIdr(revenue?.pendingRevenue ?? 0)} • Tarif{" "}
                {formatIdr(revenue?.feePerPo ?? PLATFORM_ADMIN_FEE_IDR)} / PO
              </p>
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
                    Daftar Grade
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                    Harga Referensi
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                    Masa Simpan
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle">
                    Status Data Historis
                  </TableHead>
                  <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {commodities.map((cmd) => {
                  const historyDays = cmd.historyCount ?? 0;
                  const ready = Boolean(cmd.hasForecast);
                  return (
                    <TableRow
                      key={cmd.id}
                      className="border-border hover:bg-surface-subtle/60"
                    >
                      <TableCell className="font-semibold text-foreground tabular-nums">
                        {cmd.code}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {cmd.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Satuan {cmd.unit} / ton
                        </p>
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
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] tabular-nums ${
                            ready
                              ? "bg-primary-container text-on-primary-container border-0"
                              : "bg-warning-container text-on-warning-container border-0"
                          }`}
                        >
                          {ready
                            ? `Siap Prediksi (${historyDays} hari)`
                            : `Cold Start (${historyDays} hari)`}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openUploadCsvDialog(cmd)}
                          className="h-8 px-2.5 rounded-sm border-border bg-card text-xs gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Upload CSV</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Stacked Cards (< 768px) */}
          <div className="md:hidden flex flex-col divide-y divide-border">
            {commodities.map((cmd) => {
              const historyDays = cmd.historyCount ?? 0;
              const ready = Boolean(cmd.hasForecast);
              return (
                <div key={cmd.id} className="p-4 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-foreground">
                        {cmd.name}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        Kode {cmd.code} • Satuan {cmd.unit}/ton
                      </span>
                    </div>
                    <Badge
                      variant="secondary"
                      className={`rounded-full text-[11px] tabular-nums shrink-0 ${
                        ready
                          ? "bg-primary-container text-on-primary-container border-0"
                          : "bg-warning-container text-on-warning-container border-0"
                      }`}
                    >
                      {ready
                        ? `Siap Prediksi (${historyDays} hr)`
                        : `Cold Start (${historyDays} hr)`}
                    </Badge>
                  </div>
                  <p className="text-xs text-on-surface-subtle">
                    {cmd.grades.join(", ")}
                  </p>
                  <div className="flex items-center justify-between text-xs tabular-nums pt-1">
                    <div>
                      <span className="font-semibold text-foreground">
                        Ref: {formatIdr(cmd.referencePricePerKg)}/{cmd.unit}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        Masa simpan {cmd.shelfLifeDays} hari
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openUploadCsvDialog(cmd)}
                      className="h-8 px-3 rounded-sm border-border bg-card text-xs gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload CSV</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: Pendapatan Biaya Admin PO (Rp 150.000 / Transaksi) */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt
                  className="w-4 h-4 text-primary shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Pendapatan Biaya Admin PO (Rp 150.000 / Transaksi)
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Rekap biaya administrasi flat per Purchase Order lintas
                    mitra — tidak memotong nilai penjualan pemasok.
                  </p>
                </div>
              </div>
              <Badge
                variant="secondary"
                className="rounded-full bg-primary-container text-on-primary-container border-0 text-[11px] tabular-nums"
              >
                {revenue ? `${revenue.totalPoCount} Total PO` : "Memuat..."}
              </Badge>
            </div>

            {revenue && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs tabular-nums">
                <div className="rounded-sm border border-border bg-background p-3">
                  <p className="text-muted-foreground">
                    Pendapatan Terealisasi ({revenue.realizedCount} PO)
                  </p>
                  <p className="text-sm font-semibold text-primary mt-0.5">
                    {formatIdr(revenue.realizedRevenue)}
                  </p>
                </div>
                <div className="rounded-sm border border-border bg-background p-3">
                  <p className="text-muted-foreground">
                    Potensi PO Diajukan ({revenue.pendingCount} PO)
                  </p>
                  <p className="text-sm font-semibold text-foreground mt-0.5">
                    {formatIdr(revenue.pendingRevenue)}
                  </p>
                </div>
                <div className="rounded-sm border border-border bg-background p-3">
                  <p className="text-muted-foreground">
                    Total Potensi Pendapatan
                  </p>
                  <p className="text-sm font-semibold text-foreground mt-0.5">
                    {formatIdr(revenue.totalPotentialRevenue)}
                  </p>
                </div>
                <div className="rounded-sm border border-border bg-background p-3">
                  <p className="text-muted-foreground">
                    Total GMV Komoditas
                  </p>
                  <p className="text-sm font-semibold text-foreground mt-0.5">
                    {formatIdr(revenue.totalGmv)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {!revenue || revenue.orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {isLoading
                ? "Memuat rekap pendapatan biaya admin PO..."
                : "Belum ada transaksi Purchase Order yang tercatat."}
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader className="bg-surface-subtle">
                    <TableRow className="border-border hover:bg-surface-subtle">
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Nomor PO
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Pembeli &amp; Pemasok
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Komoditas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Subtotal Komoditas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Biaya Admin
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Status PO
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Status Pendapatan
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {revenue.orders.map((po) => {
                      const poMeta = PO_STATUS_META[po.status];
                      const isRealized = po.revenueStatus === "terealisasi";
                      return (
                        <TableRow
                          key={po.id}
                          className="border-border hover:bg-surface-subtle/60"
                        >
                          <TableCell className="align-top font-semibold text-foreground tabular-nums">
                            <p>{po.poNumber}</p>
                            <p className="text-[11px] font-normal text-muted-foreground">
                              {formatDateId(po.createdAt)}
                            </p>
                          </TableCell>
                          <TableCell className="align-top text-xs">
                            <p className="font-medium text-foreground">
                              {po.buyerName}
                            </p>
                            <p className="text-muted-foreground">
                              &rarr; {po.supplierName}
                            </p>
                          </TableCell>
                          <TableCell className="align-top text-xs text-on-surface-subtle tabular-nums">
                            {po.commodityName} ({po.grade}) •{" "}
                            {formatNumberId(po.volumeTon, 1)} ton
                          </TableCell>
                          <TableCell className="align-top text-right text-xs text-on-surface-subtle tabular-nums">
                            {formatIdr(po.totalValue)}
                          </TableCell>
                          <TableCell className="align-top text-right font-semibold text-primary tabular-nums">
                            {formatIdr(po.adminFee)}
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[11px] ${poMeta.badgeClass}`}
                            >
                              {poMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="align-top text-right">
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[11px] ${
                                isRealized
                                  ? "bg-primary-container text-on-primary-container border-0"
                                  : "bg-warning-container text-on-warning-container border-0"
                              }`}
                            >
                              {isRealized ? "Terealisasi" : "Potensi"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards (< 768px) */}
              <div className="md:hidden flex flex-col divide-y divide-border">
                {revenue.orders.map((po) => {
                  const poMeta = PO_STATUS_META[po.status];
                  const isRealized = po.revenueStatus === "terealisasi";
                  return (
                    <div key={po.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-foreground tabular-nums">
                            {po.poNumber}
                          </span>
                          <span className="block text-[11px] text-muted-foreground tabular-nums">
                            {formatDateId(po.createdAt)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge
                            variant="secondary"
                            className={`rounded-full text-[10px] ${poMeta.badgeClass}`}
                          >
                            {poMeta.label}
                          </Badge>
                          <Badge
                            variant="secondary"
                            className={`rounded-full text-[10px] ${
                              isRealized
                                ? "bg-primary-container text-on-primary-container border-0"
                                : "bg-warning-container text-on-warning-container border-0"
                            }`}
                          >
                            {isRealized ? "Terealisasi" : "Potensi"}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-foreground">
                        {po.buyerName}{" "}
                        <span className="text-muted-foreground">
                          &rarr; {po.supplierName}
                        </span>
                      </p>
                      <p className="text-xs text-on-surface-subtle tabular-nums">
                        {po.commodityName} ({po.grade}) •{" "}
                        {formatNumberId(po.volumeTon, 1)} ton
                      </p>
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-border/70 tabular-nums">
                        <span className="text-muted-foreground">
                          Subtotal: {formatIdr(po.totalValue)}
                        </span>
                        <span className="font-semibold text-primary">
                          Admin: {formatIdr(po.adminFee)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Add Commodity Dialog */}
      <Dialog open={addCommodityOpen} onOpenChange={setAddCommodityOpen}>
        <DialogContent className="sm:max-w-[500px] bg-card border-border rounded-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Tambah Master Komoditas Baru
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Komoditas baru langsung aktif untuk katalog pemasok, Smart
              Business Matching, dan PO. Unggah CSV historis bila ingin langsung
              mengaktifkan proyeksi Time Series.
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
                  placeholder="contoh: WRT"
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
                placeholder="contoh: Wortel Brastagi"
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
                  placeholder="contoh: 14500"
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

            {/* Optional Historical CSV Upload Section */}
            <div className="border-t border-border pt-3.5 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="cmd-optional-csv"
                  className="text-xs font-semibold text-foreground inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet
                    className="w-3.5 h-3.5 text-primary"
                    aria-hidden="true"
                  />
                  <span>Data Historis Forecasting (CSV — Opsional)</span>
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    triggerTemplateCsvDownload(
                      cmdCode || "komoditas",
                      Number(cmdPrice) || 15000
                    )
                  }
                  className="h-7 px-2.5 rounded-sm border-border bg-card text-[11px] gap-1"
                >
                  <Download className="w-3 h-3" aria-hidden="true" />
                  <span>Unduh Template CSV</span>
                </Button>
              </div>

              <Input
                id="cmd-optional-csv"
                type="file"
                accept=".csv,text/csv"
                onChange={handleAddModalCsvFileChange}
                className="h-9 rounded-sm bg-card border-border text-xs file:mr-3 file:text-xs file:font-medium"
              />

              {addCsvFileName ? (
                <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background px-3 py-1.5 text-xs">
                  <span className="truncate text-foreground font-medium">
                    {addCsvFileName} ({addCsvRowCount} baris data)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAddCsvFileName(null);
                      setAddCsvText("");
                      setAddCsvRowCount(0);
                    }}
                    className="text-muted-foreground hover:text-destructive shrink-0"
                    aria-label="Hapus lampiran CSV"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Kosongkan jika belum ada data historis — komoditas tetap aktif
                  untuk katalog &amp; PO dengan status{" "}
                  <strong className="text-foreground">Cold Start</strong>.
                </p>
              )}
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

      {/* Upload Historical CSV Dialog (Per Commodity Row) */}
      <Dialog
        open={Boolean(csvDialogCommodity)}
        onOpenChange={(open) => {
          if (!open) setCsvDialogCommodity(null);
        }}
      >
        <DialogContent className="sm:max-w-[520px] bg-card border-border rounded-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Upload CSV Historis — {csvDialogCommodity?.name} (
              {csvDialogCommodity?.code})
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Unggah file CSV data harga &amp; volume historis aktual (minimal
              14 hari, mendukung pemisah koma{" "}
              <code className="font-mono">,</code> maupun titik koma{" "}
              <code className="font-mono">;</code> Excel Indonesia) untuk
              menghitung proyeksi 30 hari Holt-Winters.
            </DialogDescription>
          </DialogHeader>

          {csvDialogError && (
            <div className="rounded-sm border border-destructive/30 bg-error-container px-3 py-2 flex items-start gap-2 text-xs text-on-error-container">
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{csvDialogError}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmitCsvUpload}
            className="flex flex-col gap-3.5"
          >
            <div className="rounded-sm border border-border bg-background p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-semibold text-foreground">
                  Format Header Wajib
                </p>
                <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                  date,actual_price,demand_ton,supply_ton
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (csvDialogCommodity) {
                    triggerTemplateCsvDownload(
                      csvDialogCommodity.code,
                      csvDialogCommodity.referencePricePerKg
                    );
                  }
                }}
                className="h-8 px-3 rounded-sm border-border bg-card text-xs gap-1.5"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unduh Template CSV</span>
              </Button>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="row-csv-upload" className="text-xs font-medium">
                Pilih File CSV Data Historis (.csv)
              </Label>
              <Input
                id="row-csv-upload"
                type="file"
                accept=".csv,text/csv"
                onChange={handleDialogCsvFileChange}
                className="h-10 rounded-sm bg-card border-border text-xs file:mr-3 file:text-xs file:font-medium"
              />
              {uploadCsvFileName && (
                <div className="flex items-center justify-between gap-2 rounded-sm border border-border bg-background px-3 py-2 text-xs">
                  <span className="truncate font-medium text-foreground">
                    {uploadCsvFileName}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`rounded-full text-[11px] tabular-nums shrink-0 ${
                      uploadCsvRowCount >= 14
                        ? "bg-primary-container text-on-primary-container border-0"
                        : "bg-warning-container text-on-warning-container border-0"
                    }`}
                  >
                    {uploadCsvRowCount} baris terdeteksi
                  </Badge>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCsvDialogCommodity(null)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isUploadingCsv || !uploadCsvText.trim()}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground gap-1.5"
              >
                {isUploadingCsv ? (
                  <>
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Memproses CSV...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unggah &amp; Hitung Prediksi</span>
                  </>
                )}
              </Button>
            </div>
          </form>

          {/* Optional Prototype Demo Seed Trigger */}
          <div className="border-t border-border pt-3.5 mt-1 flex flex-col gap-2">
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              <strong className="text-foreground">
                Opsi Khusus Uji Prototipe / Demo:
              </strong>{" "}
              Bila belum memiliki file CSV aktual dan hanya ingin meninjau
              tampilan grafik, Anda dapat mengisi data sintetis sementara secara
              eksplisit.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSeedingPrototype || isUploadingCsv}
              onClick={handlePrototypeSeedForCommodity}
              className="h-8 px-3 rounded-sm border-border bg-background text-xs text-on-surface-subtle hover:text-foreground gap-1.5 self-start"
            >
              {isSeedingPrototype ? (
                <>
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Mengisi Data Simulasi...</span>
                </>
              ) : (
                <>
                  <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Isi Data Simulasi Prototipe (Khusus Demo)</span>
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
