"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MessageSquare,
  PackageCheck,
  Plus,
  Star,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CreateOrderDialog } from "@/components/buyer/CreateOrderDialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { optimizeProcurement } from "@/lib/engines/procurement-engine";
import {
  formatDateId,
  formatDateTimeId,
  formatIdr,
  formatNumberId,
  formatPercentId,
  PO_STATUS_META,
} from "@/lib/format";
import {
  PLATFORM_ADMIN_FEE_IDR,
  type BuyerDeliveryPreference,
  type Commodity,
  type ProcurementOptimizationResult,
  type PublicUserAccount,
  type PurchaseOrder,
  type SupplierCatalog,
} from "@/types/agronexus";

const PO_STEPS = [
  { key: "diajukan", label: "1. Diajukan" },
  { key: "dikonfirmasi", label: "2. Dikonfirmasi" },
  { key: "dikirim", label: "3. Dikirim" },
  { key: "diterima", label: "4. Diterima" },
  { key: "dievaluasi", label: "5. Dievaluasi" },
] as const;

const DEFAULT_TARGET_TON: Record<string, number> = {
  "cmd-jagung": 100,
  "cmd-beras": 120,
  "cmd-kedelai": 60,
  "cmd-cabai": 30,
  "cmd-kopi": 50,
  "cmd-bawang-merah": 25,
  "cmd-tomat": 25,
  "cmd-kentang": 30,
  "cmd-jeruk": 25,
};

export default function BuyerProcurementPage() {
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [catalogs, setCatalogs] = useState<SupplierCatalog[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Smart Procurement (LP) Form State
  const [optCommodityId, setOptCommodityId] = useState<string>("cmd-jagung");
  const [optVolumeTon, setOptVolumeTon] = useState<string>("100");
  const [optMaxBudget, setOptMaxBudget] = useState<string>("530000000");
  const [optMinGrade, setOptMinGrade] = useState<string>("Grade A");
  const [optRequestedMethod, setOptRequestedMethod] =
    useState<BuyerDeliveryPreference>("Armada Supplier");
  const [optLogisticsNote, setOptLogisticsNote] = useState<string>("");
  const [optResult, setOptResult] =
    useState<ProcurementOptimizationResult | null>(null);
  const [isApplyingDrafts, setIsApplyingDrafts] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected PO + Goods Receipt Form State
  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [actualVolumeTon, setActualVolumeTon] = useState<string>("");
  const [actualGrade, setActualGrade] = useState<string>("Grade A");
  const [receiptRating, setReceiptRating] = useState<string>("5");
  const [receiptNotes, setReceiptNotes] = useState<string>("");
  const [isSubmittingReceipt, setIsSubmittingReceipt] = useState(false);

  // Manual Create PO Dialog
  const [createOrderOpen, setCreateOrderOpen] = useState(false);

  const loadData = useCallback(async (preferredPoId?: string | null) => {
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meData = (await meRes.json()) as {
        authenticated?: boolean;
        user?: PublicUserAccount | null;
      };
      const buyerOrgId =
        meData.authenticated && meData.user?.role === "buyer"
          ? meData.user.orgId
          : "org-buyer-makmur";

      const [cmdRes, catRes, ordRes] = await Promise.all([
        fetch("/api/admin/commodities", { cache: "no-store" }),
        fetch("/api/catalogs", { cache: "no-store" }),
        fetch(`/api/orders?buyerOrgId=${encodeURIComponent(buyerOrgId)}`, {
          cache: "no-store",
        }),
      ]);
      const [cmdData, catData, ordData] = await Promise.all([
        cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
        catRes.json() as Promise<{ catalogs?: SupplierCatalog[] }>,
        ordRes.json() as Promise<{ orders?: PurchaseOrder[] }>,
      ]);

      const fetchedCommodities = cmdData.commodities ?? [];
      const fetchedCatalogs = catData.catalogs ?? [];
      const fetchedOrders = ordData.orders ?? [];

      setCommodities(fetchedCommodities);
      setCatalogs(fetchedCatalogs);
      setOrders(fetchedOrders);

      // Run initial optimization once catalogs are loaded
      const jagungCatalogs = fetchedCatalogs.filter(
        (c) => c.commodityId === "cmd-jagung"
      );
      setOptResult((prev) =>
        prev ?? optimizeProcurement(jagungCatalogs, 100, 530_000_000, "Grade A")
      );

      const nextSelected =
        (preferredPoId &&
          fetchedOrders.find((o) => o.id === preferredPoId)) ||
        fetchedOrders.find((o) => o.status === "dikirim") ||
        fetchedOrders[0] ||
        null;

      setSelectedPoId((prev) => {
        if (preferredPoId && fetchedOrders.some((o) => o.id === preferredPoId)) {
          return preferredPoId;
        }
        if (prev && fetchedOrders.some((o) => o.id === prev)) {
          return prev;
        }
        return nextSelected?.id ?? null;
      });

      if (nextSelected) {
        setActualVolumeTon(String(nextSelected.volumeTon));
        setActualGrade(nextSelected.grade);
        setReceiptRating("5");
        setReceiptNotes("");
        setShowReceiptForm(nextSelected.status === "dikirim");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const queryPoId =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("poId")
        : null;
    loadData(queryPoId);
  }, [loadData]);

  const selectedPo = useMemo(
    () => orders.find((o) => o.id === selectedPoId) ?? orders[0] ?? null,
    [orders, selectedPoId]
  );

  function handleSelectPo(po: PurchaseOrder) {
    setSelectedPoId(po.id);
    setActualVolumeTon(String(po.volumeTon));
    setActualGrade(po.grade);
    setReceiptRating("5");
    setReceiptNotes("");
    setShowReceiptForm(po.status === "dikirim");
  }

  function handleOptCommodityChange(nextId: string) {
    setOptCommodityId(nextId);
    const cmd = commodities.find((c) => c.id === nextId);
    const matchingCatalogs = catalogs.filter((c) => c.commodityId === nextId);
    const totalAvail = matchingCatalogs.reduce(
      (acc, item) => acc + item.availableTon,
      0
    );
    const defaultTon =
      DEFAULT_TARGET_TON[nextId] ??
      (totalAvail > 0 ? Math.min(20, Math.max(5, Math.floor(totalAvail))) : 20);
    const defaultBudget = cmd
      ? Math.round(defaultTon * 1000 * cmd.referencePricePerKg * 1.04)
      : 300_000_000;
    setOptVolumeTon(String(defaultTon));
    setOptMaxBudget(String(defaultBudget));

    setOptResult(
      optimizeProcurement(matchingCatalogs, defaultTon, defaultBudget, optMinGrade)
    );
  }

  function handleRunOptimization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    const matchingCatalogs = catalogs.filter(
      (c) => c.commodityId === optCommodityId
    );
    const result = optimizeProcurement(
      matchingCatalogs,
      Number(optVolumeTon) || 0,
      Number(optMaxBudget) || 0,
      optMinGrade
    );
    setOptResult(result);
  }

  async function handleApplyOptimizationToDraftPo() {
    if (!optResult || optResult.allocations.length === 0) return;
    setIsApplyingDrafts(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const createdOrders: PurchaseOrder[] = [];
      for (const alloc of optResult.allocations) {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplierOrgId: alloc.supplierId,
            supplierName: alloc.supplierName,
            commodityId: optCommodityId,
            grade: alloc.grade,
            volumeTon: alloc.allocatedTon,
            pricePerKg: alloc.pricePerKg,
            targetDate: "2026-12-18",
            requestedMethod: optRequestedMethod,
            buyerLogisticsNote: optLogisticsNote.trim() || undefined,
          }),
        });
        const payload = (await res.json()) as {
          order?: PurchaseOrder;
          error?: string;
        };
        if (!res.ok || !payload.order) {
          throw new Error(payload.error || "Gagal membuat PO dari alokasi.");
        }
        createdOrders.push(payload.order);
      }

      const poNumbers = createdOrders.map((o) => o.poNumber).join(", ");
      setFeedbackMsg(
        `Berhasil menerapkan alokasi optimal ke ${createdOrders.length} Draft PO baru (${poNumbers}).`
      );
      await loadData(createdOrders[0]?.id ?? null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal menerapkan alokasi optimal ke Draft PO."
      );
    } finally {
      setIsApplyingDrafts(false);
    }
  }

  async function handleSubmitGoodsReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPo) return;
    setIsSubmittingReceipt(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedPo.id,
          action: "confirm_receipt",
          goodsReceipt: {
            actualVolumeTon: Number(actualVolumeTon) || selectedPo.volumeTon,
            actualGrade,
            rating: Number(receiptRating) || 5,
            notes:
              receiptNotes.trim() ||
              "Barang diterima lengkap, kadar air dan spesifikasi sesuai PO.",
          },
        }),
      });

      const payload = (await res.json()) as {
        order?: PurchaseOrder;
        error?: string;
      };

      if (!res.ok || !payload.order) {
        setErrorMsg(payload.error || "Gagal menyimpan Goods Receipt.");
        return;
      }

      setFeedbackMsg(
        `Penerimaan ${payload.order.poNumber} berhasil dikonfirmasi & dievaluasi (Rating ${payload.order.goodsReceipt?.rating}/5). Stok gudang telah diperbarui.`
      );
      setShowReceiptForm(false);
      await loadData(payload.order.id);
    } catch {
      setErrorMsg("Gagal terhubung ke server saat konfirmasi Goods Receipt.");
    } finally {
      setIsSubmittingReceipt(false);
    }
  }

  const activeStepIndex = selectedPo
    ? PO_STATUS_META[selectedPo.status].stepIndex
    : 0;

  return (
    <AppShell
      role="buyer"
      title="Smart Procurement & Pelacakan PO"
      subtitle="Portal Pembeli • Optimasi alokasi biaya minimum (LP), tracking pengiriman mandiri, & Goods Receipt"
      headerAction={
        <Button
          type="button"
          onClick={() => setCreateOrderOpen(true)}
          className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Buat Draft PO</span>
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

        {/* TOP SECTION: Smart Procurement (LP Cost Minimization) */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-foreground">
                  Smart Procurement — Optimasi Alokasi Biaya Minimum
                </h2>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Hitung pembagian tonase optimal lintas pemasok sesuai kapasitas
                dan grade minimum menggunakan solver alokasi biaya minimum.
              </p>
            </div>
            <Badge
              variant="secondary"
              className="rounded-full bg-primary-container text-on-primary-container border-0 text-[11px]"
            >
              Linear Programming Solver
            </Badge>
          </div>

          <form
            onSubmit={handleRunOptimization}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opt-commodity" className="text-xs font-medium">
                Komoditas
              </Label>
              <Select
                value={optCommodityId}
                onValueChange={handleOptCommodityChange}
              >
                <SelectTrigger
                  id="opt-commodity"
                  className="h-10 w-full rounded-sm bg-card border-border text-sm"
                >
                  <SelectValue placeholder="Pilih komoditas" />
                </SelectTrigger>
                <SelectContent>
                  {commodities.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opt-volume" className="text-xs font-medium">
                Target Kebutuhan (Ton)
              </Label>
              <Input
                id="opt-volume"
                type="number"
                min="1"
                step="1"
                value={optVolumeTon}
                onChange={(e) => setOptVolumeTon(e.target.value)}
                className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opt-budget" className="text-xs font-medium">
                Anggaran Maksimal (Rp)
              </Label>
              <Input
                id="opt-budget"
                type="number"
                min="1000000"
                step="1000000"
                value={optMaxBudget}
                onChange={(e) => setOptMaxBudget(e.target.value)}
                className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="opt-grade" className="text-xs font-medium">
                Grade Minimal
              </Label>
              <Select value={optMinGrade} onValueChange={setOptMinGrade}>
                <SelectTrigger
                  id="opt-grade"
                  className="h-10 w-full rounded-sm bg-card border-border text-sm"
                >
                  <SelectValue placeholder="Pilih grade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Grade A">Grade A</SelectItem>
                  <SelectItem value="Grade B+">Minimal Grade B+</SelectItem>
                  <SelectItem value="Grade B">Minimal Grade B</SelectItem>
                  <SelectItem value="Grade C">Minimal Grade C</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              className="h-10 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
            >
              Optimalkan Alokasi
            </Button>
          </form>

          {optResult && (
            <div className="rounded-lg border border-border bg-background p-4 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-primary">
                      Rekomendasi Alokasi Biaya Minimum
                    </span>
                    <Badge
                      variant="secondary"
                      className={`rounded-full text-[11px] ${
                        optResult.feasible
                          ? "bg-primary-container text-on-primary-container border-0"
                          : "bg-warning-container text-on-warning-container border-0"
                      }`}
                    >
                      {optResult.feasible
                        ? "Optimal & Dalam Anggaran"
                        : "Perlu Penyesuaian"}
                    </Badge>
                  </div>
                  {optResult.reason && (
                    <p className="text-xs text-on-warning-container">
                      {optResult.reason}
                    </p>
                  )}
                </div>

                <Button
                  type="button"
                  disabled={
                    isApplyingDrafts || optResult.allocations.length === 0
                  }
                  onClick={handleApplyOptimizationToDraftPo}
                  className="h-9 px-4 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                >
                  {isApplyingDrafts ? (
                    <>
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin mr-1.5"
                        aria-hidden="true"
                      />
                      <span>Membuat Draft PO...</span>
                    </>
                  ) : (
                    <span>
                      Terapkan ke Draft PO ({optResult.allocations.length} PO)
                    </span>
                  )}
                </Button>
              </div>

              {/* Logistics Preference for Generated Draft POs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-sm border border-border bg-card p-3.5">
                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="opt-delivery-pref"
                    className="text-xs font-medium"
                  >
                    Preferensi Pengiriman / Kendaraan (untuk Draft PO)
                  </Label>
                  <Select
                    value={optRequestedMethod}
                    onValueChange={(v) =>
                      setOptRequestedMethod(v as BuyerDeliveryPreference)
                    }
                  >
                    <SelectTrigger
                      id="opt-delivery-pref"
                      className="h-9 w-full rounded-sm bg-card border-border text-xs"
                    >
                      <SelectValue placeholder="Pilih metode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Armada Supplier">
                        Armada Supplier
                      </SelectItem>
                      <SelectItem value="Diambil Pembeli">
                        Diambil Pembeli
                      </SelectItem>
                      <SelectItem value="Ekspedisi Luar">
                        Ekspedisi Luar
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="opt-logistics-note"
                    className="text-xs font-medium"
                  >
                    Catatan Koordinasi Logistik Pembeli (Opsional)
                  </Label>
                  <Input
                    id="opt-logistics-note"
                    type="text"
                    value={optLogisticsNote}
                    onChange={(e) => setOptLogisticsNote(e.target.value)}
                    placeholder="Alamat gudang tujuan, jam bongkar, atau kontak PIC"
                    className="h-9 rounded-sm bg-card border-border text-xs"
                  />
                </div>
              </div>

              {/* 3 Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-sm border border-border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Total Biaya Optimal ({optResult.allocatedVolumeTon} ton)
                  </p>
                  <p className="text-base font-semibold text-foreground tabular-nums mt-0.5">
                    {formatIdr(optResult.totalOptimalCostIdr)}
                  </p>
                </div>
                <div className="rounded-sm border border-border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Harga Rata-rata Tertimbang
                  </p>
                  <p className="text-base font-semibold text-foreground tabular-nums mt-0.5">
                    {formatIdr(optResult.weightedAvgPricePerKg)}/kg
                  </p>
                </div>
                <div className="rounded-sm border border-border bg-card p-3">
                  <p className="text-[11px] text-muted-foreground">
                    Estimasi Penghematan vs Plafon
                  </p>
                  <p
                    className={`text-base font-semibold tabular-nums mt-0.5 ${
                      optResult.estimatedSavingsIdr >= 0
                        ? "text-primary"
                        : "text-destructive"
                    }`}
                  >
                    {optResult.estimatedSavingsIdr >= 0 ? "Hemat " : "Defisit "}
                    {formatIdr(Math.abs(optResult.estimatedSavingsIdr))} (
                    {formatPercentId(Math.abs(optResult.estimatedSavingsPct), 1)})
                  </p>
                </div>
              </div>

              {/* Platform Admin Fee Info Strip for Smart Procurement Draft POs */}
              {optResult.allocations.length > 0 && (
                <div className="rounded-sm border border-border bg-card px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="text-on-surface-subtle">
                    Biaya Admin Platform:{" "}
                    <strong className="text-foreground">
                      {formatIdr(PLATFORM_ADMIN_FEE_IDR)} / PO
                    </strong>{" "}
                    ({optResult.allocations.length} Draft PO ={" "}
                    {formatIdr(
                      optResult.allocations.length * PLATFORM_ADMIN_FEE_IDR
                    )}
                    )
                  </span>
                  <span className="text-on-surface-subtle">
                    Total Tagihan Estimasi:{" "}
                    <strong className="text-primary">
                      {formatIdr(
                        optResult.totalOptimalCostIdr +
                          optResult.allocations.length * PLATFORM_ADMIN_FEE_IDR
                      )}
                    </strong>
                  </span>
                </div>
              )}

              {/* Split Allocation Breakdown: Desktop Table + Mobile Cards */}
              {optResult.allocations.length > 0 && (
                <>
                  <div className="hidden md:block rounded-sm border border-border bg-card overflow-hidden">
                    <Table>
                      <TableHeader className="bg-surface-subtle">
                        <TableRow className="border-border hover:bg-surface-subtle">
                          <TableHead className="text-xs font-medium text-on-surface-subtle">
                            Pemasok
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle">
                            Wilayah &amp; Grade
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Alokasi Tonase
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Harga / kg
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            OTD
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Subtotal Biaya
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {optResult.allocations.map((alloc) => (
                          <TableRow
                            key={alloc.catalogId}
                            className="border-border hover:bg-surface-subtle/60"
                          >
                            <TableCell className="font-medium text-foreground">
                              {alloc.supplierName}
                            </TableCell>
                            <TableCell className="text-on-surface-subtle">
                              {alloc.region} • {alloc.grade}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-primary tabular-nums">
                              {formatNumberId(alloc.allocatedTon, 1)} /{" "}
                              {alloc.availableTon} ton
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatIdr(alloc.pricePerKg)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatPercentId(alloc.onTimeRate, 1)}
                            </TableCell>
                            <TableCell className="text-right font-semibold text-foreground tabular-nums">
                              {formatIdr(alloc.subtotalCostIdr)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="md:hidden grid grid-cols-1 gap-2.5">
                    {optResult.allocations.map((alloc) => (
                      <div
                        key={alloc.catalogId}
                        className="rounded-sm border border-border bg-card p-3.5 flex flex-col gap-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {alloc.supplierName}
                          </p>
                          <Badge
                            variant="secondary"
                            className="rounded-full bg-surface-subtle text-on-surface-subtle border-0 text-[10px]"
                          >
                            {alloc.grade}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {alloc.region} • OTD{" "}
                          {formatPercentId(alloc.onTimeRate, 1)}
                        </p>
                        <div className="pt-1.5 border-t border-border flex items-center justify-between text-xs tabular-nums">
                          <span className="font-semibold text-primary">
                            Alokasi {formatNumberId(alloc.allocatedTon, 1)} /{" "}
                            {alloc.availableTon} ton
                          </span>
                          <span className="text-on-surface-subtle">
                            {formatIdr(alloc.pricePerKg)}/kg
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-foreground tabular-nums text-right">
                          Subtotal: {formatIdr(alloc.subtotalCostIdr)}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* BOTTOM SECTION: PO Tracking & Goods Receipt */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 5 Cols: PO List */}
          <article className="lg:col-span-5 bg-card border border-border rounded-lg overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Daftar Purchase Order ({orders.length})
                </h2>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Pilih salah satu PO untuk melihat pelacakan &amp; konfirmasi
                </p>
              </div>
            </div>

            {isLoading ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                Memuat daftar Purchase Order...
              </div>
            ) : orders.length === 0 ? (
              <div className="p-6 text-center flex flex-col items-center gap-2">
                <p className="text-xs font-medium text-foreground">
                  Belum ada Purchase Order
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Buat Draft PO manual atau terapkan hasil optimasi Smart
                  Procurement di atas.
                </p>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border max-h-[560px] overflow-y-auto">
                {orders.map((po) => {
                  const isSelected = selectedPo?.id === po.id;
                  const meta = PO_STATUS_META[po.status];
                  return (
                    <button
                      key={po.id}
                      type="button"
                      onClick={() => handleSelectPo(po)}
                      className={`w-full text-left p-4 transition-colors flex flex-col gap-1.5 ${
                        isSelected
                          ? "bg-primary-container/45 border-l-2 border-l-primary"
                          : "bg-card hover:bg-surface-subtle/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {po.poNumber}
                        </span>
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[10px] ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-foreground">
                        {po.supplierName}
                      </p>
                      <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                        <span>
                          {po.commodityName} ({formatNumberId(po.volumeTon, 1)}{" "}
                          ton)
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatIdr(po.grandTotal)}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground tabular-nums text-right">
                        Subtotal {formatIdr(po.totalValue)} + Admin{" "}
                        {formatIdr(po.adminFee)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </article>

          {/* Right 7 Cols: Selected PO Detail, Stepper & Goods Receipt */}
          <article className="lg:col-span-7 bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
            {selectedPo ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3.5">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      Pelacakan PO &amp; Penerimaan Barang (Goods Receipt)
                    </p>
                    <h2 className="text-base font-semibold text-foreground tabular-nums mt-0.5">
                      {selectedPo.poNumber} — {selectedPo.supplierName}
                    </h2>
                    <p className="text-xs text-on-surface-subtle mt-0.5 tabular-nums">
                      {selectedPo.commodityName} ({selectedPo.grade}) •{" "}
                      {formatNumberId(selectedPo.volumeTon, 1)} ton @{" "}
                      {formatIdr(selectedPo.pricePerKg)}/kg • Total Tagihan{" "}
                      <strong className="text-foreground">
                        {formatIdr(selectedPo.grandTotal)}
                      </strong>
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className={`rounded-full text-xs ${PO_STATUS_META[selectedPo.status].badgeClass}`}
                  >
                    {PO_STATUS_META[selectedPo.status].label}
                  </Badge>
                </div>

                {/* 5-Step Horizontal Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PO_STEPS.map((step, idx) => {
                    const isCompleted = idx < activeStepIndex;
                    const isCurrent = idx === activeStepIndex;
                    return (
                      <div
                        key={step.key}
                        className={`rounded-sm px-2.5 py-2 border text-xs font-medium flex items-center gap-1.5 ${
                          isCurrent
                            ? "bg-primary text-primary-foreground border-primary"
                            : isCompleted
                              ? "bg-primary-container text-on-primary-container border-primary/20"
                              : "bg-surface-subtle text-muted-foreground border-border"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : isCurrent && step.key === "dikirim" ? (
                          <Truck
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className="truncate">{step.label}</span>
                      </div>
                    );
                  })}
                </div>

                {/* PO Metadata Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-sm border border-border bg-background p-3.5 text-xs">
                  <div>
                    <p className="text-muted-foreground">Tanggal Dibuat</p>
                    <p className="font-medium text-foreground tabular-nums mt-0.5">
                      {formatDateId(selectedPo.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Target Tiba</p>
                    <p className="font-medium text-foreground tabular-nums mt-0.5">
                      {formatDateId(selectedPo.targetDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Pembeli</p>
                    <p className="font-medium text-foreground mt-0.5">
                      {selectedPo.buyerName}
                    </p>
                  </div>
                </div>

                {/* PO Financial Breakdown (Subtotal + Platform Admin Fee = Grand Total) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-sm border border-border bg-surface-subtle p-3.5 text-xs tabular-nums">
                  <div>
                    <p className="text-muted-foreground">Subtotal Komoditas</p>
                    <p className="font-medium text-foreground mt-0.5">
                      {formatIdr(selectedPo.totalValue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">
                      Biaya Admin Platform (Flat / PO)
                    </p>
                    <p className="font-medium text-foreground mt-0.5">
                      {formatIdr(selectedPo.adminFee)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total Tagihan PO</p>
                    <p className="font-semibold text-primary mt-0.5">
                      {formatIdr(selectedPo.grandTotal)}
                    </p>
                  </div>
                </div>

                {/* Buyer Delivery Preference Card */}
                {(selectedPo.shipment?.requestedMethod ||
                  selectedPo.shipment?.buyerLogisticsNote) && (
                  <div className="rounded-sm border border-primary/25 bg-primary-container/30 p-3.5 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-primary-container">
                        <MessageSquare
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Preferensi Pengiriman Pembeli</span>
                      </span>
                      {selectedPo.shipment.requestedMethod && (
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-card border border-primary/25 text-on-primary-container text-[11px]"
                        >
                          {selectedPo.shipment.requestedMethod}
                        </Badge>
                      )}
                    </div>
                    {selectedPo.shipment.buyerLogisticsNote && (
                      <p className="text-xs text-on-surface-subtle">
                        Catatan Koordinasi:{" "}
                        <span className="text-foreground">
                          {selectedPo.shipment.buyerLogisticsNote}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {/* Self-Reported Shipment Info */}
                <div className="rounded-sm border border-border bg-background p-4 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Truck className="w-4 h-4 text-primary" aria-hidden="true" />
                      <span>Informasi Pengiriman Aktual (Supplier)</span>
                    </span>
                    {selectedPo.status === "dikirim" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setShowReceiptForm((prev) => !prev)}
                        className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                      >
                        {showReceiptForm
                          ? "Tutup Form Penerimaan"
                          : "Konfirmasi Barang Diterima"}
                      </Button>
                    )}
                  </div>

                  {selectedPo.shipment?.method ||
                  selectedPo.shipment?.dispatchedAt ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                      <div>
                        <p className="text-muted-foreground">Metode Pengiriman</p>
                        <p className="font-medium text-foreground mt-0.5">
                          {selectedPo.shipment.method ?? "Armada Sendiri"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Estimasi Tiba</p>
                        <p className="font-medium text-foreground tabular-nums mt-0.5">
                          {selectedPo.shipment.estimatedArrival
                            ? formatDateTimeId(
                                selectedPo.shipment.estimatedArrival
                              )
                            : formatDateId(selectedPo.targetDate)}
                        </p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-muted-foreground">
                          Catatan Armada / Resi Ekspedisi
                        </p>
                        <p className="font-medium text-foreground mt-0.5">
                          {selectedPo.shipment.carrierNote ?? "—"}
                        </p>
                      </div>
                      {selectedPo.shipment.actualArrival && (
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">
                            Tiba Aktual di Gudang
                          </p>
                          <p className="font-medium text-primary tabular-nums mt-0.5">
                            {formatDateTimeId(selectedPo.shipment.actualArrival)}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Belum ada informasi keberangkatan dari pemasok. Menunggu
                      konfirmasi dan input pelacakan pengiriman oleh pemasok.
                    </p>
                  )}
                </div>

                {/* Goods Receipt & Supplier Rating Form (when status === 'dikirim') */}
                {selectedPo.status === "dikirim" && showReceiptForm && (
                  <form
                    onSubmit={handleSubmitGoodsReceipt}
                    className="rounded-sm border border-primary/30 bg-background p-4 flex flex-col gap-3.5"
                  >
                    <div className="flex items-center gap-2">
                      <PackageCheck
                        className="w-4 h-4 text-primary"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-foreground">
                        Konfirmasi Barang Diterima &amp; Evaluasi Pemasok
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor="gr-volume"
                          className="text-xs font-medium"
                        >
                          Berat Aktual Diterima (Ton)
                        </Label>
                        <Input
                          id="gr-volume"
                          type="number"
                          step="0.1"
                          min="0.1"
                          required
                          value={actualVolumeTon}
                          onChange={(e) => setActualVolumeTon(e.target.value)}
                          className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <Label
                          htmlFor="gr-grade"
                          className="text-xs font-medium"
                        >
                          Grade Aktual Hasil Cek
                        </Label>
                        <Select
                          value={actualGrade}
                          onValueChange={setActualGrade}
                        >
                          <SelectTrigger
                            id="gr-grade"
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
                        <Label
                          htmlFor="gr-rating"
                          className="text-xs font-medium"
                        >
                          Rating Pemasok (1–5)
                        </Label>
                        <Select
                          value={receiptRating}
                          onValueChange={setReceiptRating}
                        >
                          <SelectTrigger
                            id="gr-rating"
                            className="h-9 w-full rounded-sm bg-card border-border text-sm"
                          >
                            <SelectValue placeholder="Rating" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="5">5 — Sangat Baik</SelectItem>
                            <SelectItem value="4">4 — Baik</SelectItem>
                            <SelectItem value="3">3 — Cukup</SelectItem>
                            <SelectItem value="2">2 — Kurang</SelectItem>
                            <SelectItem value="1">1 — Buruk</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="gr-notes" className="text-xs font-medium">
                        Catatan Mutu &amp; Penerimaan Gudang
                      </Label>
                      <Input
                        id="gr-notes"
                        type="text"
                        value={receiptNotes}
                        onChange={(e) => setReceiptNotes(e.target.value)}
                        placeholder="contoh: Kadar air 13,4%, karung utuh, pengiriman tepat waktu"
                        className="h-9 rounded-sm bg-card border-border text-sm"
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={isSubmittingReceipt}
                        className="h-9 px-4 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                      >
                        {isSubmittingReceipt ? (
                          <>
                            <Loader2
                              className="w-3.5 h-3.5 animate-spin mr-1.5"
                              aria-hidden="true"
                            />
                            <span>Menyimpan...</span>
                          </>
                        ) : (
                          <span>Simpan Goods Receipt &amp; Evaluasi PO</span>
                        )}
                      </Button>
                    </div>
                  </form>
                )}

                {/* Existing Goods Receipt Summary */}
                {selectedPo.goodsReceipt && (
                  <div className="rounded-sm border border-primary/25 bg-primary-container/35 p-4 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-primary-container">
                        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Hasil Goods Receipt &amp; Evaluasi Pemasok</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground tabular-nums">
                        <Star
                          className="w-3.5 h-3.5 text-warning fill-warning"
                          aria-hidden="true"
                        />
                        {formatNumberId(selectedPo.goodsReceipt.rating, 1)} / 5,0
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">Berat Aktual</p>
                        <p className="font-semibold text-foreground tabular-nums">
                          {formatNumberId(
                            selectedPo.goodsReceipt.actualVolumeTon,
                            1
                          )}{" "}
                          ton
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Grade Aktual</p>
                        <p className="font-semibold text-foreground">
                          {selectedPo.goodsReceipt.actualGrade}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Diterima Pada</p>
                        <p className="font-medium text-foreground tabular-nums">
                          {formatDateTimeId(selectedPo.goodsReceipt.receivedAt)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-on-surface-subtle pt-1 border-t border-border/60">
                      Catatan: {selectedPo.goodsReceipt.notes}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="py-6 text-center flex flex-col items-center gap-2.5">
                <p className="text-sm font-semibold text-foreground">
                  Belum ada Purchase Order aktif
                </p>
                <p className="text-xs text-muted-foreground max-w-sm">
                  Ajukan PO pertama Anda dari tombol di bawah atau gunakan
                  optimasi Smart Procurement untuk membuat alokasi otomatis.
                </p>
                <Button
                  type="button"
                  onClick={() => setCreateOrderOpen(true)}
                  className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5 mt-1"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buat Draft PO</span>
                </Button>
              </div>
            )}
          </article>
        </section>
      </div>

      <CreateOrderDialog
        open={createOrderOpen}
        onOpenChange={setCreateOrderOpen}
        catalogs={catalogs}
        onCreated={(order) => {
          setFeedbackMsg(`Purchase Order ${order.poNumber} berhasil dibuat.`);
          loadData(order.id);
        }}
      />
    </AppShell>
  );
}
