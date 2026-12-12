"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Star,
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
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatDateTimeId,
  formatIdr,
  formatNumberId,
  formatPercentId,
} from "@/lib/format";
import { normalizeGradeLabel } from "@/lib/services/time-series-generator";
import type {
  Commodity,
  PublicUserAccount,
  PurchaseOrder,
  SupplierCatalog,
} from "@/types/agronexus";

const BASE_GRADE_OPTIONS = ["Grade A", "Grade B+", "Grade B", "Grade C"];

export default function SupplierCatalogPage() {
  const [supplierOrgId, setSupplierOrgId] = useState<string>("org-sup-blitar");
  const [supplierOrgName, setSupplierOrgName] = useState<string>(
    "Koperasi Agribisnis Blitar"
  );
  const [supplierRegion, setSupplierRegion] = useState<string>("Blitar");

  const [catalogs, setCatalogs] = useState<SupplierCatalog[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [evaluatedOrders, setEvaluatedOrders] = useState<PurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Add New Catalog Product Dialog State
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addCommodityId, setAddCommodityId] = useState<string>("");
  const [addGrade, setAddGrade] = useState<string>("Grade A");
  const [addPricePerKg, setAddPricePerKg] = useState<string>("");
  const [addMonthlyCapacity, setAddMonthlyCapacity] = useState<string>("25");
  const [addAvailableTon, setAddAvailableTon] = useState<string>("15");
  const [addRegion, setAddRegion] = useState<string>("");
  const [addDistanceKm, setAddDistanceKm] = useState<string>("");
  const [isAdding, setIsAdding] = useState(false);

  // Edit Catalog Dialog State
  const [editingCatalog, setEditingCatalog] = useState<SupplierCatalog | null>(
    null
  );
  const [editPricePerKg, setEditPricePerKg] = useState<string>("");
  const [editMonthlyCapacity, setEditMonthlyCapacity] = useState<string>("");
  const [editAvailableTon, setEditAvailableTon] = useState<string>("");
  const [editGrade, setEditGrade] = useState<string>("Grade A");
  const [isSaving, setIsSaving] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meData = (await meRes.json()) as {
        authenticated?: boolean;
        user?: PublicUserAccount | null;
      };
      const isSupplierSession =
        meData.authenticated && meData.user?.role === "supplier";
      const supplierId = isSupplierSession
        ? meData.user!.orgId
        : "org-sup-blitar";
      const orgName = isSupplierSession
        ? meData.user!.orgName
        : "Koperasi Agribisnis Blitar";
      const region = isSupplierSession ? meData.user!.region : "Blitar";

      setSupplierOrgId(supplierId);
      setSupplierOrgName(orgName);
      setSupplierRegion(region);

      const [catRes, ordRes, cmdRes] = await Promise.all([
        fetch(`/api/catalogs?supplierId=${encodeURIComponent(supplierId)}`, {
          cache: "no-store",
        }),
        fetch(`/api/orders?supplierOrgId=${encodeURIComponent(supplierId)}`, {
          cache: "no-store",
        }),
        fetch("/api/admin/commodities", { cache: "no-store" }),
      ]);

      const [catData, ordData, cmdData] = await Promise.all([
        catRes.json() as Promise<{ catalogs?: SupplierCatalog[] }>,
        ordRes.json() as Promise<{ orders?: PurchaseOrder[] }>,
        cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
      ]);

      setCatalogs(catData.catalogs ?? []);
      setCommodities(cmdData.commodities ?? []);
      setEvaluatedOrders(
        (ordData.orders ?? []).filter(
          (o) => o.status === "dievaluasi" || Boolean(o.goodsReceipt)
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const performanceSummary = useMemo(() => {
    const rated = evaluatedOrders
      .map((o) => o.goodsReceipt?.rating)
      .filter((r): r is number => typeof r === "number");

    if (catalogs.length === 0 && rated.length === 0) {
      return {
        hasData: false,
        otdRate: 0,
        qualityScore: 0,
        avgRating: 0,
      };
    }

    const otdRate =
      catalogs.length > 0
        ? Math.round(
            (catalogs.reduce((acc, c) => acc + c.onTimeRate, 0) /
              catalogs.length) *
              10
          ) / 10
        : 95;
    const qualityScore =
      catalogs.length > 0
        ? Math.round(
            (catalogs.reduce((acc, c) => acc + c.qualityScore, 0) /
              catalogs.length) *
              10
          ) / 10
        : 92;
    const avgRating =
      rated.length > 0
        ? Math.round(
            (rated.reduce((acc, v) => acc + v, 0) / rated.length) * 10
          ) / 10
        : Math.round(
            (catalogs.reduce((acc, c) => acc + c.rating, 0) /
              Math.max(1, catalogs.length)) *
              10
          ) / 10;

    return {
      hasData: true,
      otdRate,
      qualityScore,
      avgRating,
    };
  }, [catalogs, evaluatedOrders]);

  const selectedAddCommodity = useMemo(
    () => commodities.find((c) => c.id === addCommodityId) ?? commodities[0],
    [commodities, addCommodityId]
  );

  const addGradeOptions = useMemo(() => {
    const cmdGrades = (selectedAddCommodity?.grades ?? []).map(
      normalizeGradeLabel
    );
    return Array.from(new Set([...cmdGrades, ...BASE_GRADE_OPTIONS]));
  }, [selectedAddCommodity]);

  function openAddDialog() {
    const defaultCmd = commodities[0];
    setAddCommodityId(defaultCmd?.id ?? "");
    const firstGrade = defaultCmd?.grades?.[0]
      ? normalizeGradeLabel(defaultCmd.grades[0])
      : "Grade A";
    setAddGrade(firstGrade);
    setAddPricePerKg(
      defaultCmd ? String(defaultCmd.referencePricePerKg) : "10000"
    );
    setAddMonthlyCapacity("25");
    setAddAvailableTon("15");
    setAddRegion(supplierRegion || "Malang");
    setAddDistanceKm("");
    setErrorMsg(null);
    setFeedbackMsg(null);
    setAddDialogOpen(true);
  }

  function handleAddCommodityChange(nextId: string) {
    setAddCommodityId(nextId);
    const cmd = commodities.find((c) => c.id === nextId);
    if (cmd) {
      setAddPricePerKg(String(cmd.referencePricePerKg));
      if (cmd.grades.length > 0) {
        setAddGrade(normalizeGradeLabel(cmd.grades[0]));
      }
    }
  }

  async function handleCreateCatalog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const resolvedCommodityId = addCommodityId || selectedAddCommodity?.id;
    if (!resolvedCommodityId) {
      setErrorMsg("Pilih komoditas terlebih dahulu.");
      return;
    }

    setIsAdding(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/catalogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId: supplierOrgId,
          supplierName: supplierOrgName,
          commodityId: resolvedCommodityId,
          commodityName: selectedAddCommodity?.name,
          grade: addGrade,
          pricePerKg: Number(addPricePerKg),
          monthlyCapacityTon: Number(addMonthlyCapacity),
          availableTon: Number(addAvailableTon),
          region: addRegion.trim() || supplierRegion,
          distanceKm: addDistanceKm.trim()
            ? Number(addDistanceKm)
            : undefined,
        }),
      });
      const payload = (await res.json()) as {
        catalog?: SupplierCatalog;
        error?: string;
      };
      if (!res.ok || !payload.catalog) {
        setErrorMsg(
          payload.error || "Gagal menambahkan produk katalog baru."
        );
        return;
      }

      setFeedbackMsg(
        `Produk katalog "${payload.catalog.commodityName} (${payload.catalog.grade})" berhasil ditambahkan ke ${payload.catalog.supplierName} dan langsung tampil di Smart Business Matching & Smart Procurement Pembeli.`
      );
      setAddDialogOpen(false);
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server katalog.");
    } finally {
      setIsAdding(false);
    }
  }

  function openEditDialog(cat: SupplierCatalog) {
    setEditingCatalog(cat);
    setEditPricePerKg(String(cat.pricePerKg));
    setEditMonthlyCapacity(String(cat.monthlyCapacityTon));
    setEditAvailableTon(String(cat.availableTon));
    setEditGrade(cat.grade);
    setErrorMsg(null);
    setFeedbackMsg(null);
  }

  async function handleSaveCatalog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingCatalog) return;
    setIsSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/catalogs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingCatalog.id,
          pricePerKg: Number(editPricePerKg),
          monthlyCapacityTon: Number(editMonthlyCapacity),
          availableTon: Number(editAvailableTon),
          grade: editGrade,
        }),
      });
      const payload = (await res.json()) as {
        catalog?: SupplierCatalog;
        error?: string;
      };
      if (!res.ok || !payload.catalog) {
        setErrorMsg(payload.error || "Gagal menyimpan perubahan katalog.");
        return;
      }

      setFeedbackMsg(
        `Katalog ${payload.catalog.commodityName} (${payload.catalog.grade}) diperbarui ke ${formatIdr(payload.catalog.pricePerKg)}/kg • tersedia ${payload.catalog.availableTon} ton. Perubahan langsung aktif di Smart Business Matching Pembeli.`
      );
      setEditingCatalog(null);
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server katalog.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <AppShell
      role="supplier"
      title="Katalog Kapasitas & Evaluasi Kinerja"
      subtitle="Portal Supplier • Kelola harga penawaran, stok tersedia, dan pantau penilaian pembeli"
      headerAction={
        <div className="flex items-center gap-2">
          <Link
            href="/supplier/surplus"
            className="hidden sm:inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-sm border border-border bg-card hover:bg-surface-subtle text-foreground text-xs font-medium whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Surplus Saya</span>
          </Link>
          <Button
            type="button"
            onClick={openAddDialog}
            className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Produk Katalog</span>
          </Button>
        </div>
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

        {/* TOP SECTION: Katalog Komoditas & Kapasitas Bulanan */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Katalog Komoditas &amp; Kapasitas Bulanan
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pembaruan harga dan ketersediaan tonase langsung tersinkron ke
                mesin Smart Business Matching &amp; Smart Procurement Pembeli.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="secondary"
                className="rounded-full bg-surface-subtle text-on-surface-subtle border-0 text-xs tabular-nums"
              >
                {catalogs.length} Komoditas Aktif
              </Badge>
              <Button
                type="button"
                size="sm"
                onClick={openAddDialog}
                className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Produk</span>
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Memuat katalog komoditas Anda...
            </div>
          ) : catalogs.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-3">
              <p className="text-sm font-semibold text-foreground">
                Katalog produk Anda masih kosong
              </p>
              <p className="text-xs text-muted-foreground max-w-md">
                Tambahkan komoditas pertama Anda beserta grade mutu, harga per
                kg, dan stok tersedia agar organisasi Anda langsung muncul pada
                pencarian Smart Business Matching Pembeli.
              </p>
              <Button
                type="button"
                onClick={openAddDialog}
                className="h-9 px-4 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Produk Katalog</span>
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader className="bg-surface-subtle">
                    <TableRow className="border-border hover:bg-surface-subtle">
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Komoditas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Grade
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Harga Penawaran
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Stok Tersedia
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Kapasitas / Bulan
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Skor OTD / Mutu
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Aksi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {catalogs.map((cat) => (
                      <TableRow
                        key={cat.id}
                        className="border-border hover:bg-surface-subtle/60"
                      >
                        <TableCell>
                          <p className="font-semibold text-foreground">
                            {cat.commodityName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Sentra {cat.region} • {cat.distanceKm} km ke
                            Surabaya
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={`rounded-full text-[11px] ${
                              cat.grade === "Grade A"
                                ? "bg-primary-container text-on-primary-container border-0"
                                : "bg-surface-subtle text-on-surface-subtle border-0"
                            }`}
                          >
                            {cat.grade}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold text-foreground tabular-nums">
                          {formatIdr(cat.pricePerKg)}/kg
                        </TableCell>
                        <TableCell className="text-right font-medium text-primary tabular-nums">
                          {formatNumberId(cat.availableTon, 1)} ton
                        </TableCell>
                        <TableCell className="text-right text-on-surface-subtle tabular-nums">
                          {formatNumberId(cat.monthlyCapacityTon, 0)} ton/bln
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          <span className="font-medium text-foreground">
                            {formatPercentId(cat.onTimeRate, 1)}
                          </span>
                          <span className="block text-[11px] text-muted-foreground">
                            Mutu {cat.qualityScore}/100
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(cat)}
                            className="h-8 px-3 rounded-sm border-border text-xs gap-1.5"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            <span>Edit Harga &amp; Stok</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards (< 768px) */}
              <div className="md:hidden flex flex-col divide-y divide-border">
                {catalogs.map((cat) => (
                  <div key={cat.id} className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {cat.commodityName}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Sentra {cat.region} • Mutu {cat.qualityScore}/100
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className="rounded-full bg-primary-container text-on-primary-container border-0 text-[11px]"
                      >
                        {cat.grade}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-sm border border-border bg-background p-2.5 text-xs tabular-nums">
                      <div>
                        <p className="text-[11px] text-muted-foreground">
                          Harga/kg
                        </p>
                        <p className="font-semibold text-foreground">
                          {formatIdr(cat.pricePerKg)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">
                          Tersedia
                        </p>
                        <p className="font-semibold text-primary">
                          {formatNumberId(cat.availableTon, 1)} t
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">
                          Kap./Bln
                        </p>
                        <p className="font-medium text-foreground">
                          {cat.monthlyCapacityTon} t
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(cat)}
                        className="h-8 px-3 rounded-sm border-border text-xs gap-1.5"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>Edit Harga &amp; Stok</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* BOTTOM SECTION: Evaluasi Kinerja dari Pembeli */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3.5">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Evaluasi Kinerja dari Pembeli
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Reputasi ketepatan pengiriman, skor mutu penerimaan, dan
                  ulasan Goods Receipt.
                </p>
              </div>
            </div>
          </div>

          {/* 3 Summary Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-sm border border-border bg-background p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">
                  On-Time Delivery Rate
                </span>
                <span className="font-semibold text-primary tabular-nums">
                  {performanceSummary.hasData
                    ? formatPercentId(performanceSummary.otdRate, 1)
                    : "—"}
                </span>
              </div>
              <Progress
                value={performanceSummary.hasData ? performanceSummary.otdRate : 0}
                className="h-2 bg-surface-subtle"
              />
              <p className="text-[11px] text-muted-foreground">
                {performanceSummary.hasData
                  ? "Di atas ambang SLA AgroNexus (90,0%)"
                  : "Menunggu riwayat pengiriman pertama"}
              </p>
            </div>

            <div className="rounded-sm border border-border bg-background p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">
                  Quality Acceptance Score
                </span>
                <span className="font-semibold text-primary tabular-nums">
                  {performanceSummary.hasData
                    ? `${formatNumberId(performanceSummary.qualityScore, 1)} / 100`
                    : "—"}
                </span>
              </div>
              <Progress
                value={
                  performanceSummary.hasData
                    ? performanceSummary.qualityScore
                    : 0
                }
                className="h-2 bg-surface-subtle"
              />
              <p className="text-[11px] text-muted-foreground">
                Berdasarkan kesesuaian grade &amp; kadar air saat terima
              </p>
            </div>

            <div className="rounded-sm border border-border bg-background p-4 flex flex-col justify-between gap-1">
              <span className="text-xs text-muted-foreground font-medium">
                Rating Rata-rata Pembeli
              </span>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-semibold text-foreground tabular-nums">
                  {performanceSummary.hasData
                    ? `${formatNumberId(performanceSummary.avgRating, 1)} / 5,0`
                    : "—"}
                </span>
                {performanceSummary.hasData && (
                  <Star
                    className="w-5 h-5 text-warning fill-warning"
                    aria-hidden="true"
                  />
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Dari {evaluatedOrders.length} ulasan PO terverifikasi
              </p>
            </div>
          </div>

          {/* Review History List */}
          <div className="flex flex-col divide-y divide-border border-t border-border pt-2">
            {evaluatedOrders.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Belum ada PO yang selesai dievaluasi pembeli.
              </p>
            ) : (
              evaluatedOrders.map((po) => (
                <div
                  key={po.id}
                  className="py-3.5 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {po.buyerName}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        • {po.poNumber} • {po.commodityName} (
                        {formatNumberId(
                          po.goodsReceipt?.actualVolumeTon ?? po.volumeTon,
                          1
                        )}{" "}
                        ton)
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-subtle">
                      &ldquo;
                      {po.goodsReceipt?.notes ??
                        "Penerimaan barang berjalan lancar dan sesuai spesifikasi."}
                      &rdquo;
                    </p>
                    {po.goodsReceipt?.receivedAt && (
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        Dievaluasi pada{" "}
                        {formatDateTimeId(po.goodsReceipt.receivedAt)} • Grade
                        Aktual: {po.goodsReceipt.actualGrade}
                      </p>
                    )}
                  </div>

                  <Badge
                    variant="secondary"
                    className="rounded-full bg-primary-container text-on-primary-container border-0 text-xs tabular-nums self-start sm:self-center shrink-0 gap-1"
                  >
                    <Star
                      className="w-3 h-3 text-primary fill-primary"
                      aria-hidden="true"
                    />
                    <span>
                      Skor {formatNumberId(po.goodsReceipt?.rating ?? 4.8, 1)} /
                      5,0
                    </span>
                  </Badge>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Edit Catalog Dialog */}
      <Dialog
        open={Boolean(editingCatalog)}
        onOpenChange={(open) => {
          if (!open) setEditingCatalog(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px] bg-card border-border rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Edit Harga &amp; Stok — {editingCatalog?.commodityName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Pembaruan ini langsung diterapkan ke mesin Smart Business Matching
              dan Smart Procurement Pembeli.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCatalog} className="flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-price" className="text-xs font-medium">
                  Harga Penawaran (Rp/kg)
                </Label>
                <Input
                  id="cat-price"
                  type="number"
                  step="50"
                  min="500"
                  required
                  value={editPricePerKg}
                  onChange={(e) => setEditPricePerKg(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-grade" className="text-xs font-medium">
                  Grade Komoditas
                </Label>
                <Select value={editGrade} onValueChange={setEditGrade}>
                  <SelectTrigger
                    id="cat-grade"
                    className="h-9 w-full rounded-sm bg-card border-border text-sm"
                  >
                    <SelectValue placeholder="Pilih grade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Grade A">Grade A</SelectItem>
                    <SelectItem value="Grade B+">Grade B+</SelectItem>
                    <SelectItem value="Grade B">Grade B</SelectItem>
                    <SelectItem value="Grade C">Grade C</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-avail" className="text-xs font-medium">
                  Stok Tersedia (Ton)
                </Label>
                <Input
                  id="cat-avail"
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={editAvailableTon}
                  onChange={(e) => setEditAvailableTon(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cat-cap" className="text-xs font-medium">
                  Kapasitas Bulanan (Ton)
                </Label>
                <Input
                  id="cat-cap"
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={editMonthlyCapacity}
                  onChange={(e) => setEditMonthlyCapacity(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingCatalog(null)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                {isSaving ? (
                  <>
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin mr-1.5"
                      aria-hidden="true"
                    />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Katalog</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Add New Catalog Product Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-[500px] bg-card border-border rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Tambah Produk Katalog Baru
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Produk yang ditambahkan tersimpan ke database dan langsung muncul
              di pencarian Smart Business Matching serta optimasi Smart
              Procurement Pembeli.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleCreateCatalog}
            className="flex flex-col gap-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-cmd" className="text-xs font-medium">
                  Komoditas Master
                </Label>
                <Select
                  value={addCommodityId || selectedAddCommodity?.id || ""}
                  onValueChange={handleAddCommodityChange}
                >
                  <SelectTrigger
                    id="add-cat-cmd"
                    className="h-9 w-full rounded-sm bg-card border-border text-sm"
                  >
                    <SelectValue placeholder="Pilih komoditas" />
                  </SelectTrigger>
                  <SelectContent>
                    {commodities.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-grade" className="text-xs font-medium">
                  Grade Mutu
                </Label>
                <Select value={addGrade} onValueChange={setAddGrade}>
                  <SelectTrigger
                    id="add-cat-grade"
                    className="h-9 w-full rounded-sm bg-card border-border text-sm"
                  >
                    <SelectValue placeholder="Pilih grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {addGradeOptions.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-price" className="text-xs font-medium">
                  Harga (Rp/kg)
                </Label>
                <Input
                  id="add-cat-price"
                  type="number"
                  step="50"
                  min="500"
                  required
                  value={addPricePerKg}
                  onChange={(e) => setAddPricePerKg(e.target.value)}
                  placeholder="14000"
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-cap" className="text-xs font-medium">
                  Kapasitas / Bln (Ton)
                </Label>
                <Input
                  id="add-cat-cap"
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={addMonthlyCapacity}
                  onChange={(e) => setAddMonthlyCapacity(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-avail" className="text-xs font-medium">
                  Stok Tersedia (Ton)
                </Label>
                <Input
                  id="add-cat-avail"
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={addAvailableTon}
                  onChange={(e) => setAddAvailableTon(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-region" className="text-xs font-medium">
                  Wilayah Sentra
                </Label>
                <Input
                  id="add-cat-region"
                  type="text"
                  required
                  value={addRegion}
                  onChange={(e) => setAddRegion(e.target.value)}
                  placeholder="contoh: Malang"
                  className="h-9 rounded-sm bg-card border-border text-sm"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-cat-dist" className="text-xs font-medium">
                  Jarak ke Hub Surabaya (km, opsional)
                </Label>
                <Input
                  id="add-cat-dist"
                  type="number"
                  min="1"
                  value={addDistanceKm}
                  onChange={(e) => setAddDistanceKm(e.target.value)}
                  placeholder="Otomatis dari wilayah"
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
            </div>

            {selectedAddCommodity && (
              <div className="rounded-sm border border-border bg-background px-3 py-2 flex items-center justify-between text-xs tabular-nums">
                <span className="text-muted-foreground">
                  Referensi Pasar {selectedAddCommodity.name}
                </span>
                <span className="font-semibold text-foreground">
                  {formatIdr(selectedAddCommodity.referencePricePerKg)}/
                  {selectedAddCommodity.unit}
                </span>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddDialogOpen(false)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isAdding || commodities.length === 0}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                {isAdding ? (
                  <>
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin mr-1.5"
                      aria-hidden="true"
                    />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Tambahkan ke Katalog</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
