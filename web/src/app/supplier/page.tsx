"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MessageSquare,
  Plus,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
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
import {
  formatDateId,
  formatDateTimeId,
  formatIdr,
  formatNumberId,
  PO_STATUS_META,
} from "@/lib/format";
import type {
  BuyerDeliveryPreference,
  PublicUserAccount,
  PurchaseOrder,
  PurchaseOrderStatus,
  ShipmentMethod,
} from "@/types/agronexus";

function mapPreferenceToShipmentMethod(
  pref?: BuyerDeliveryPreference
): ShipmentMethod {
  if (pref === "Diambil Pembeli") return "Diambil Pembeli";
  if (pref === "Ekspedisi Luar") return "Ekspedisi Luar";
  return "Armada Sendiri";
}

function defaultCarrierNoteForMethod(method: ShipmentMethod): string {
  if (method === "Diambil Pembeli") {
    return "Barang siap muat di gudang pemasok sesuai jadwal pengambilan pembeli";
  }
  if (method === "Ekspedisi Luar") {
    return "Pengiriman via ekspedisi kargo mitra (resi menyusul)";
  }
  return "Truk Fuso Box AG 8421 KB — Supir Pak Darmanto";
}

const SUPPLIER_STEPS = [
  { key: "masuk", label: "1. PO Masuk" },
  { key: "dikonfirmasi", label: "2. Dikonfirmasi" },
  { key: "dikirim", label: "3. Dalam Pengiriman" },
  { key: "selesai", label: "4. Selesai" },
] as const;

type FilterTab = "all" | "perlu_konfirmasi" | "dikirim" | "selesai";

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "perlu_konfirmasi", label: "Perlu Konfirmasi" },
  { key: "dikirim", label: "Dikirim" },
  { key: "selesai", label: "Selesai" },
];

function getSupplierStepIndex(status: PurchaseOrderStatus): number {
  switch (status) {
    case "diajukan":
      return 0;
    case "dikonfirmasi":
      return 1;
    case "dikirim":
      return 2;
    case "diterima":
    case "dievaluasi":
      return 3;
  }
}

export default function SupplierOrdersPage() {
  const [supplierOrgId, setSupplierOrgId] = useState<string>("org-sup-blitar");
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FilterTab>("all");
  const [isLoading, setIsLoading] = useState(true);

  // Self-reported shipment form state
  const [shipmentMethod, setShipmentMethod] =
    useState<ShipmentMethod>("Armada Sendiri");
  const [carrierNote, setCarrierNote] = useState<string>(
    "Truk Fuso Box AG 8421 KB — Supir Pak Darmanto"
  );
  const [estimatedArrival, setEstimatedArrival] =
    useState<string>("2026-12-12T14:00");

  const [isUpdating, setIsUpdating] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const syncShipmentFormFromPo = useCallback((po: PurchaseOrder | null) => {
    if (!po) return;
    const resolvedMethod =
      po.shipment?.method ??
      mapPreferenceToShipmentMethod(po.shipment?.requestedMethod);
    setShipmentMethod(resolvedMethod);
    setCarrierNote(
      po.shipment?.carrierNote || defaultCarrierNoteForMethod(resolvedMethod)
    );
    setEstimatedArrival(
      po.shipment?.estimatedArrival
        ? po.shipment.estimatedArrival.slice(0, 16)
        : `${po.targetDate}T14:00`
    );
  }, []);

  const loadOrders = useCallback(
    async (preferredPoId?: string | null) => {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        const meData = (await meRes.json()) as {
          authenticated?: boolean;
          user?: PublicUserAccount | null;
        };

        const resolvedOrgId =
          meData.authenticated && meData.user?.role === "supplier"
            ? meData.user.orgId
            : "org-sup-blitar";
        setSupplierOrgId(resolvedOrgId);

        const ordersRes = await fetch(
          `/api/orders?supplierOrgId=${encodeURIComponent(resolvedOrgId)}`,
          { cache: "no-store" }
        );
        const ordersData = (await ordersRes.json()) as {
          orders?: PurchaseOrder[];
        };
        const fetched = ordersData.orders ?? [];
        setOrders(fetched);

        let nextSelected: PurchaseOrder | null = null;
        setSelectedPoId((prev) => {
          if (preferredPoId && fetched.some((o) => o.id === preferredPoId)) {
            nextSelected =
              fetched.find((o) => o.id === preferredPoId) ?? null;
            return preferredPoId;
          }
          if (prev && fetched.some((o) => o.id === prev)) {
            nextSelected = fetched.find((o) => o.id === prev) ?? null;
            return prev;
          }
          const actionable =
            fetched.find((o) => o.status === "dikonfirmasi") ??
            fetched.find((o) => o.status === "diajukan") ??
            fetched[0] ??
            null;
          nextSelected = actionable;
          return actionable?.id ?? null;
        });

        if (nextSelected) {
          syncShipmentFormFromPo(nextSelected);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [syncShipmentFormFromPo]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const selectedPo = useMemo(
    () => orders.find((o) => o.id === selectedPoId) ?? orders[0] ?? null,
    [orders, selectedPoId]
  );

  // KPI calculations
  const pendingConfirmCount = useMemo(
    () => orders.filter((o) => o.status === "diajukan").length,
    [orders]
  );

  const shippingCount = useMemo(
    () => orders.filter((o) => o.status === "dikirim").length,
    [orders]
  );

  const ratedOrderCount = useMemo(
    () =>
      orders.filter((o) => typeof o.goodsReceipt?.rating === "number").length,
    [orders]
  );

  const avgBuyerRating = useMemo(() => {
    const rated = orders
      .map((o) => o.goodsReceipt?.rating)
      .filter((r): r is number => typeof r === "number");
    if (rated.length === 0) return null;
    const sum = rated.reduce((acc, val) => acc + val, 0);
    return Math.round((sum / rated.length) * 10) / 10;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    switch (statusFilter) {
      case "perlu_konfirmasi":
        return orders.filter(
          (o) => o.status === "diajukan" || o.status === "dikonfirmasi"
        );
      case "dikirim":
        return orders.filter((o) => o.status === "dikirim");
      case "selesai":
        return orders.filter(
          (o) => o.status === "diterima" || o.status === "dievaluasi"
        );
      default:
        return orders;
    }
  }, [orders, statusFilter]);

  function handleSelectPo(po: PurchaseOrder) {
    setSelectedPoId(po.id);
    setFeedbackMsg(null);
    setErrorMsg(null);
    syncShipmentFormFromPo(po);
  }

  async function handleConfirmOrder(po: PurchaseOrder) {
    setIsUpdating(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: po.id,
          action: "confirm",
        }),
      });
      const payload = (await res.json()) as {
        order?: PurchaseOrder;
        error?: string;
      };
      if (!res.ok || !payload.order) {
        setErrorMsg(payload.error || "Gagal mengonfirmasi pesanan.");
        return;
      }

      setFeedbackMsg(
        `Pesanan ${payload.order.poNumber} telah dikonfirmasi. Silakan lengkapi info pengiriman mandiri di bawah.`
      );
      syncShipmentFormFromPo(payload.order);
      await loadOrders(payload.order.id);
    } catch {
      setErrorMsg("Gagal terhubung ke server saat konfirmasi PO.");
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleDispatchShipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPo) return;

    if (!carrierNote.trim() || !estimatedArrival) {
      setErrorMsg("Lengkapi catatan armada/ekspedisi dan estimasi tiba.");
      return;
    }

    setIsUpdating(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const isoEta = estimatedArrival.includes("+")
        ? estimatedArrival
        : `${estimatedArrival}:00+07:00`;

      const res = await fetch("/api/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedPo.id,
          action: "update_shipment",
          shipment: {
            method: shipmentMethod,
            carrierNote: carrierNote.trim(),
            estimatedArrival: isoEta,
          },
        }),
      });

      const payload = (await res.json()) as {
        order?: PurchaseOrder;
        error?: string;
      };

      if (!res.ok || !payload.order) {
        setErrorMsg(payload.error || "Gagal memperbarui status pengiriman.");
        return;
      }

      setFeedbackMsg(
        `Status ${payload.order.poNumber} diperbarui menjadi Dalam Pengiriman (${shipmentMethod}). Pembeli kini dapat melacak dan mengonfirmasi Goods Receipt.`
      );
      await loadOrders(payload.order.id);
    } catch {
      setErrorMsg("Gagal terhubung ke server saat mengirim info logistik.");
    } finally {
      setIsUpdating(false);
    }
  }

  const activeStepIdx = selectedPo ? getSupplierStepIndex(selectedPo.status) : 0;

  return (
    <AppShell
      role="supplier"
      title="Pesanan Masuk & Pengiriman"
      subtitle="Portal Supplier • Konfirmasi PO pembeli & update pelacakan pengiriman mandiri"
      headerAction={
        <Link
          href="/supplier/catalog"
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium whitespace-nowrap"
        >
          <Store className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Update Katalog</span>
        </Link>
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

        {/* Row 1: 3 KPI Cards */}
        <section
          aria-label="Ringkasan Pesanan Supplier"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch"
        >
          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              PO Perlu Konfirmasi
            </span>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : pendingConfirmCount}
              </p>
              <span className="text-xs text-muted-foreground">
                Menunggu respons Anda
              </span>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Sedang Dikirim
            </span>
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight text-primary tabular-nums">
                {isLoading ? "—" : shippingCount}
              </p>
              <span className="text-xs text-muted-foreground">
                Dalam perjalanan ke pembeli
              </span>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Skor Evaluasi Pembeli
            </span>
            <div className="flex items-center justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums inline-flex items-center gap-1.5">
                {isLoading ? (
                  <span>—</span>
                ) : avgBuyerRating !== null ? (
                  <>
                    <span>{formatNumberId(avgBuyerRating, 1)} / 5,0</span>
                    <Star
                      className="w-5 h-5 text-warning fill-warning"
                      aria-hidden="true"
                    />
                  </>
                ) : (
                  <span>—</span>
                )}
              </p>
              <span className="text-xs text-primary font-medium">
                {ratedOrderCount > 0
                  ? `${ratedOrderCount} Evaluasi PO`
                  : "Mitra Baru"}
              </span>
            </div>
          </article>
        </section>

        {/* Row 2: Selected PO Detail & Self-Reported Tracking Panel */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
          {selectedPo ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3.5">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Detail Pesanan &amp; Pelacakan Pengiriman Mandiri
                    (Self-Reported Tracking)
                  </p>
                  <h2 className="text-base font-semibold text-foreground tabular-nums mt-0.5">
                    {selectedPo.poNumber} dari {selectedPo.buyerName} —{" "}
                    {formatNumberId(selectedPo.volumeTon, 1)} Ton{" "}
                    {selectedPo.commodityName} ({selectedPo.grade})
                  </h2>
                  <p className="text-xs text-on-surface-subtle mt-1 tabular-nums">
                    Nilai PO:{" "}
                    <strong className="text-foreground">
                      {formatIdr(selectedPo.totalValue)}
                    </strong>{" "}
                    (@ {formatIdr(selectedPo.pricePerKg)}/kg) • Tenggat Tiba:{" "}
                    {formatDateId(selectedPo.targetDate)}
                  </p>
                  <p className="text-[11px] text-primary mt-1 tabular-nums">
                    Pendapatan pemasok diterima 100% utuh sebesar Subtotal
                    Komoditas ({formatIdr(selectedPo.totalValue)}) — biaya admin
                    platform {formatIdr(selectedPo.adminFee)} dibebankan pada
                    transaksi PO, tidak memotong harga pemasok.
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className={`rounded-full text-xs ${PO_STATUS_META[selectedPo.status].badgeClass}`}
                >
                  {PO_STATUS_META[selectedPo.status].label}
                </Badge>
              </div>

              {/* 4-Step Supplier Stepper */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {SUPPLIER_STEPS.map((step, idx) => {
                  const isCompleted = idx < activeStepIdx;
                  const isCurrent = idx === activeStepIdx;
                  return (
                    <div
                      key={step.key}
                      className={`rounded-sm px-3 py-2 border text-xs font-medium flex items-center gap-1.5 ${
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
                      ) : isCurrent && idx === 2 ? (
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

              {/* Buyer Delivery Preference & Logistics Coordination Note */}
              {(selectedPo.shipment?.requestedMethod ||
                selectedPo.shipment?.buyerLogisticsNote) && (
                <div className="rounded-sm border border-primary/25 bg-primary-container/30 p-3.5 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-primary-container">
                      <MessageSquare
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Permintaan Pengiriman dari Pembeli</span>
                    </span>
                    {selectedPo.shipment.requestedMethod && (
                      <Badge
                        variant="secondary"
                        className="rounded-full bg-card border border-primary/25 text-on-primary-container text-[11px]"
                      >
                        Preferensi: {selectedPo.shipment.requestedMethod}
                      </Badge>
                    )}
                  </div>
                  {selectedPo.shipment.buyerLogisticsNote ? (
                    <p className="text-xs text-foreground leading-relaxed">
                      Catatan Pembeli:{" "}
                      <span className="text-on-surface-subtle">
                        {selectedPo.shipment.buyerLogisticsNote}
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs text-on-surface-subtle">
                      Pembeli memilih metode{" "}
                      <strong className="text-foreground">
                        {selectedPo.shipment.requestedMethod}
                      </strong>{" "}
                      tanpa catatan koordinasi tambahan.
                    </p>
                  )}
                  {selectedPo.status === "dikonfirmasi" && (
                    <p className="text-[11px] text-muted-foreground">
                      Metode pengiriman di bawah otomatis disesuaikan dengan
                      permintaan pembeli; Anda tetap dapat mengubahnya dengan
                      mencatat detail armada/ekspedisi.
                    </p>
                  )}
                </div>
              )}

              {/* State-Specific Action Area */}
              {selectedPo.status === "diajukan" && (
                <div className="rounded-sm border border-border bg-background p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Pesanan Baru Menunggu Konfirmasi Anda
                    </p>
                    <p className="text-xs text-on-surface-subtle mt-0.5">
                      Pastikan ketersediaan stok{" "}
                      {formatNumberId(selectedPo.volumeTon, 1)} ton{" "}
                      {selectedPo.commodityName} ({selectedPo.grade}) sebelum
                      mengonfirmasi pesanan.
                    </p>
                  </div>
                  <Button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleConfirmOrder(selectedPo)}
                    className="h-10 px-5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium shrink-0"
                  >
                    {isUpdating ? (
                      <>
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin mr-1.5"
                          aria-hidden="true"
                        />
                        <span>Mengonfirmasi...</span>
                      </>
                    ) : (
                      <span>Konfirmasi Pesanan (PO)</span>
                    )}
                  </Button>
                </div>
              )}

              {selectedPo.status === "dikonfirmasi" && (
                <form
                  onSubmit={handleDispatchShipment}
                  className="rounded-sm border border-primary/30 bg-background p-4 flex flex-col gap-3.5"
                >
                  <div className="flex items-center gap-2">
                    <Truck
                      className="w-4 h-4 text-primary"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-foreground">
                      Input Pengiriman Mandiri (Self-Reported Tracking)
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                    <div className="flex flex-col gap-1.5">
                      <Label
                        htmlFor="ship-method"
                        className="text-xs font-medium"
                      >
                        Metode Pengiriman
                      </Label>
                      <Select
                        value={shipmentMethod}
                        onValueChange={(v) =>
                          setShipmentMethod(v as ShipmentMethod)
                        }
                      >
                        <SelectTrigger
                          id="ship-method"
                          className="h-10 w-full rounded-sm bg-card border-border text-sm"
                        >
                          <SelectValue placeholder="Pilih metode" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Armada Sendiri">
                            Armada Sendiri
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
                        htmlFor="ship-carrier"
                        className="text-xs font-medium"
                      >
                        No. Plat / Nama Ekspedisi
                      </Label>
                      <Input
                        id="ship-carrier"
                        type="text"
                        required
                        value={carrierNote}
                        onChange={(e) => setCarrierNote(e.target.value)}
                        placeholder="contoh: Truk AG 8421 UB — Pak Darmanto"
                        className="h-10 rounded-sm bg-card border-border text-sm"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="ship-eta" className="text-xs font-medium">
                        Estimasi Tiba
                      </Label>
                      <Input
                        id="ship-eta"
                        type="datetime-local"
                        required
                        value={estimatedArrival}
                        onChange={(e) => setEstimatedArrival(e.target.value)}
                        className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
                      />
                    </div>

                    <Button
                      type="submit"
                      disabled={isUpdating}
                      className="h-10 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                    >
                      {isUpdating ? (
                        <>
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin mr-1.5"
                            aria-hidden="true"
                          />
                          <span>Memperbarui...</span>
                        </>
                      ) : (
                        <span>Tandai Barang Dikirim</span>
                      )}
                    </Button>
                  </div>
                </form>
              )}

              {(selectedPo.status === "dikirim" ||
                selectedPo.status === "diterima" ||
                selectedPo.status === "dievaluasi") && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {(selectedPo.shipment?.method ||
                    selectedPo.shipment?.dispatchedAt) && (
                    <div className="rounded-sm border border-border bg-background p-4 flex flex-col gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Truck
                          className="w-4 h-4 text-primary"
                          aria-hidden="true"
                        />
                        <span>Ringkasan Pengiriman</span>
                      </span>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <p className="text-muted-foreground">Metode</p>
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
                        <div className="col-span-2">
                          <p className="text-muted-foreground">
                            Armada / Resi Ekspedisi
                          </p>
                          <p className="font-medium text-foreground mt-0.5">
                            {selectedPo.shipment.carrierNote ?? "—"}
                          </p>
                        </div>
                        {selectedPo.shipment.actualArrival && (
                          <div className="col-span-2">
                            <p className="text-muted-foreground">
                              Tiba Aktual di Gudang Pembeli
                            </p>
                            <p className="font-medium text-primary tabular-nums mt-0.5">
                              {formatDateTimeId(
                                selectedPo.shipment.actualArrival
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedPo.goodsReceipt ? (
                    <div className="rounded-sm border border-primary/25 bg-primary-container/35 p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-primary-container">
                          <ClipboardCheck
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                          <span>Evaluasi &amp; Rating dari Pembeli</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground tabular-nums">
                          <Star
                            className="w-3.5 h-3.5 text-warning fill-warning"
                            aria-hidden="true"
                          />
                          {formatNumberId(selectedPo.goodsReceipt.rating, 1)} /
                          5,0
                        </span>
                      </div>
                      <p className="text-xs text-foreground tabular-nums">
                        Diterima aktual:{" "}
                        <strong>
                          {formatNumberId(
                            selectedPo.goodsReceipt.actualVolumeTon,
                            1
                          )}{" "}
                          ton
                        </strong>{" "}
                        ({selectedPo.goodsReceipt.actualGrade}) pada{" "}
                        {formatDateTimeId(selectedPo.goodsReceipt.receivedAt)}
                      </p>
                      <p className="text-xs text-on-surface-subtle italic">
                        &ldquo;{selectedPo.goodsReceipt.notes}&rdquo;
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-sm border border-border bg-background p-4 flex flex-col justify-center gap-1">
                      <p className="text-xs font-semibold text-foreground">
                        Menunggu Konfirmasi Goods Receipt dari Pembeli
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Setelah barang tiba di gudang {selectedPo.buyerName},
                        pembeli akan mengonfirmasi berat aktual dan memberikan
                        penilaian mutu.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="py-6 text-center flex flex-col items-center gap-2.5">
              <p className="text-sm font-semibold text-foreground">
                Belum ada pesanan masuk untuk organisasi Anda
              </p>
              <p className="text-xs text-muted-foreground max-w-md">
                Tambahkan komoditas dan ketersediaan stok di Katalog Produk agar
                pembeli B2B dapat menemukan organisasi Anda melalui Smart
                Business Matching dan mengajukan PO.
              </p>
              <Link
                href="/supplier/catalog"
                className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium mt-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah Produk Katalog Pertama</span>
              </Link>
              <span className="text-[11px] text-muted-foreground">
                ID Organisasi: {supplierOrgId}
              </span>
            </div>
          )}
        </section>

        {/* Row 3: Daftar PO Masuk with Filter Tabs */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Daftar PO Masuk ({filteredOrders.length})
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Klik satu baris pesanan untuk memproses konfirmasi atau
                pengiriman pada panel di atas.
              </p>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto bg-background border border-border p-1 rounded-sm self-start sm:self-center">
              {FILTER_TABS.map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-xs text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "bg-primary-container text-on-primary-container"
                        : "text-on-surface-subtle hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Tidak ada pesanan dengan filter status yang dipilih.
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader className="bg-surface-subtle">
                    <TableRow className="border-border hover:bg-surface-subtle">
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        No. PO
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Pembeli
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Komoditas &amp; Grade
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Tonase
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Nilai PO
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Tenggat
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
                    {filteredOrders.map((po) => {
                      const isSelected = selectedPo?.id === po.id;
                      const meta = PO_STATUS_META[po.status];
                      return (
                        <TableRow
                          key={po.id}
                          onClick={() => handleSelectPo(po)}
                          className={`border-border cursor-pointer ${
                            isSelected
                              ? "bg-primary-container/35 hover:bg-primary-container/45"
                              : "hover:bg-surface-subtle/60"
                          }`}
                        >
                          <TableCell className="font-semibold text-foreground tabular-nums">
                            {po.poNumber}
                          </TableCell>
                          <TableCell className="text-foreground">
                            {po.buyerName}
                          </TableCell>
                          <TableCell className="text-on-surface-subtle">
                            {po.commodityName} ({po.grade})
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumberId(po.volumeTon, 1)} ton
                          </TableCell>
                          <TableCell className="text-right font-medium text-foreground tabular-nums">
                            {formatIdr(po.totalValue)}
                          </TableCell>
                          <TableCell className="text-right text-on-surface-subtle tabular-nums">
                            {formatDateId(po.targetDate)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[11px] ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant={
                                po.status === "diajukan" ||
                                po.status === "dikonfirmasi"
                                  ? "default"
                                  : "outline"
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectPo(po);
                              }}
                              className={
                                po.status === "diajukan" ||
                                po.status === "dikonfirmasi"
                                  ? "h-7 px-2.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                                  : "h-7 px-2.5 rounded-sm border-border text-xs"
                              }
                            >
                              {po.status === "diajukan"
                                ? "Konfirmasi"
                                : po.status === "dikonfirmasi"
                                  ? "Input Kirim"
                                  : "Detail"}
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
                {filteredOrders.map((po) => {
                  const isSelected = selectedPo?.id === po.id;
                  const meta = PO_STATUS_META[po.status];
                  return (
                    <div
                      key={po.id}
                      onClick={() => handleSelectPo(po)}
                      className={`p-4 flex flex-col gap-2 cursor-pointer ${
                        isSelected ? "bg-primary-container/35" : "bg-card"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {po.poNumber}
                        </span>
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-foreground">
                        {po.buyerName}
                      </p>
                      <p className="text-xs text-on-surface-subtle tabular-nums">
                        {po.commodityName} ({po.grade}) •{" "}
                        {formatNumberId(po.volumeTon, 1)} ton • Tenggat{" "}
                        {formatDateId(po.targetDate)}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {formatIdr(po.totalValue)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPo(po);
                          }}
                          className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                        >
                          {po.status === "diajukan"
                            ? "Konfirmasi PO"
                            : po.status === "dikonfirmasi"
                              ? "Input Kirim"
                              : "Lihat Detail"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
