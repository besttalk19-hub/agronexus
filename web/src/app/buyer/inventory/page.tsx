"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { recalculateInventoryList } from "@/lib/engines/inventory-engine";
import {
  formatDateId,
  formatIdr,
  formatNumberId,
  INVENTORY_STATUS_META,
} from "@/lib/format";
import type {
  Commodity,
  InventoryEvaluationResult,
  InventoryItem,
  PublicUserAccount,
  PurchaseOrder,
  SurplusListing,
} from "@/types/agronexus";

export default function BuyerInventoryPage() {
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [surplusListings, setSurplusListings] = useState<SurplusListing[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [surplusCommodityFilter, setSurplusCommodityFilter] =
    useState<string>("all");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Update Stock Dialog state
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [editStockTon, setEditStockTon] = useState<string>("");
  const [editDailyUsage, setEditDailyUsage] = useState<string>("");
  const [editLeadTime, setEditLeadTime] = useState<string>("");
  const [editSpoilageDays, setEditSpoilageDays] = useState<string>("");
  const [isSavingStock, setIsSavingStock] = useState(false);

  // Create Surplus Dialog state
  const [createSurplusOpen, setCreateSurplusOpen] = useState(false);
  const [surplusCommodityId, setSurplusCommodityId] =
    useState<string>("cmd-jagung");
  const [surplusGrade, setSurplusGrade] = useState<string>("Grade A");
  const [surplusVolumeTon, setSurplusVolumeTon] = useState<string>("5");
  const [surplusPricePerKg, setSurplusPricePerKg] = useState<string>("4750");
  const [surplusValidUntil, setSurplusValidUntil] =
    useState<string>("2026-12-16");
  const [isPublishingSurplus, setIsPublishingSurplus] = useState(false);

  // Claiming surplus loading id
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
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

      const [invRes, srpRes, cmdRes] = await Promise.all([
        fetch(`/api/inventory?orgId=${encodeURIComponent(buyerOrgId)}`, {
          cache: "no-store",
        }),
        fetch("/api/surplus", { cache: "no-store" }),
        fetch("/api/admin/commodities", { cache: "no-store" }),
      ]);
      const [invData, srpData, cmdData] = await Promise.all([
        invRes.json() as Promise<{ items?: InventoryItem[] }>,
        srpRes.json() as Promise<{ listings?: SurplusListing[] }>,
        cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
      ]);
      setInventoryItems(invData.items ?? []);
      setSurplusListings(srpData.listings ?? []);
      setCommodities(cmdData.commodities ?? []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Recalculate via inventory-engine.ts on client for instant reactive KPIs
  const evaluations = useMemo<InventoryEvaluationResult[]>(
    () => recalculateInventoryList(inventoryItems),
    [inventoryItems]
  );

  const commodityPriceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of commodities) {
      map.set(c.id, c.referencePricePerKg);
    }
    return map;
  }, [commodities]);

  const totalStockValueIdr = useMemo(() => {
    return evaluations.reduce((acc, ev) => {
      const refPrice = commodityPriceMap.get(ev.item.commodityId) ?? 10000;
      return acc + Math.round(ev.item.currentStockTon * 1000 * refPrice);
    }, 0);
  }, [evaluations, commodityPriceMap]);

  const belowSafetyItems = useMemo(
    () => evaluations.filter((ev) => ev.item.currentStockTon <= ev.safetyStockTon),
    [evaluations]
  );

  const spoilageRiskTonTotal = useMemo(() => {
    return evaluations
      .filter((ev) => ev.item.daysUntilSpoilage <= 7 || ev.spoilageRiskTon > 0)
      .reduce((acc, ev) => acc + ev.item.currentStockTon, 0);
  }, [evaluations]);

  const filteredSurplus = useMemo(() => {
    return surplusListings.filter((item) =>
      surplusCommodityFilter === "all"
        ? true
        : item.commodityId === surplusCommodityFilter
    );
  }, [surplusListings, surplusCommodityFilter]);

  function openUpdateStockModal(item: InventoryItem) {
    setEditingItem(item);
    setEditStockTon(String(item.currentStockTon));
    setEditDailyUsage(String(item.dailyUsageTon));
    setEditLeadTime(String(item.leadTimeDays));
    setEditSpoilageDays(String(item.daysUntilSpoilage));
    setErrorMsg(null);
  }

  async function handleSaveStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingItem) return;
    setIsSavingStock(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/inventory", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingItem.id,
          currentStockTon: Number(editStockTon),
          dailyUsageTon: Number(editDailyUsage),
          leadTimeDays: Number(editLeadTime),
          daysUntilSpoilage: Number(editSpoilageDays),
        }),
      });
      const payload = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error || "Gagal memperbarui stok gudang.");
        return;
      }
      setFeedbackMsg(
        payload.message || `Stok ${editingItem.commodityName} diperbarui.`
      );
      setEditingItem(null);
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server inventori.");
    } finally {
      setIsSavingStock(false);
    }
  }

  function handleSurplusCommoditySelect(nextId: string) {
    setSurplusCommodityId(nextId);
    const refPrice = commodityPriceMap.get(nextId) ?? 10000;
    setSurplusPricePerKg(String(Math.round(refPrice * 0.9)));
  }

  async function handlePublishSurplus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPublishingSurplus(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const normalPrice = commodityPriceMap.get(surplusCommodityId) ?? 10000;
      const res = await fetch("/api/surplus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          commodityId: surplusCommodityId,
          grade: surplusGrade,
          volumeTon: Number(surplusVolumeTon) || 1,
          normalPricePerKg: normalPrice,
          surplusPricePerKg: Number(surplusPricePerKg) || Math.round(normalPrice * 0.9),
          validUntil: `${surplusValidUntil}T18:00:00+07:00`,
        }),
      });
      const payload = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error || "Gagal mempublikasikan surplus.");
        return;
      }
      setFeedbackMsg(
        payload.message || "Penawaran surplus berhasil dipublikasikan."
      );
      setCreateSurplusOpen(false);
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server Bursa Surplus.");
    } finally {
      setIsPublishingSurplus(false);
    }
  }

  async function handleClaimSurplus(listing: SurplusListing) {
    setClaimingId(listing.id);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/surplus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "claim",
          listingId: listing.id,
        }),
      });
      const payload = (await res.json()) as {
        message?: string;
        purchaseOrder?: PurchaseOrder;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(payload.error || "Gagal mengajukan pembelian surplus.");
        return;
      }
      setFeedbackMsg(
        payload.message ||
          `Pembelian surplus ${listing.commodityName} berhasil dibuat sebagai ${payload.purchaseOrder?.poNumber ?? "PO baru"}.`
      );
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server Bursa Surplus.");
    } finally {
      setClaimingId(null);
    }
  }

  return (
    <AppShell
      role="buyer"
      title="Inventori Gudang & Bursa Surplus"
      subtitle="Portal Pembeli • Pengendalian Safety Stock, risiko penyusutan, dan penyaluran surplus"
      headerAction={
        <Button
          type="button"
          onClick={() => setCreateSurplusOpen(true)}
          className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tawarkan Surplus Saya</span>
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

        <Tabs defaultValue="inventory" className="w-full flex flex-col gap-4">
          <TabsList className="bg-card border border-border p-1 h-auto rounded-sm self-start flex-wrap">
            <TabsTrigger
              value="inventory"
              className="rounded-xs px-4 py-2 text-xs font-medium data-[state=active]:bg-primary-container data-[state=active]:text-on-primary-container"
            >
              Stok Gudang (Inventory Intelligence)
            </TabsTrigger>
            <TabsTrigger
              value="surplus"
              className="rounded-xs px-4 py-2 text-xs font-medium data-[state=active]:bg-primary-container data-[state=active]:text-on-primary-container"
            >
              Bursa Surplus ({surplusListings.filter((s) => s.status === "tersedia").length}{" "}
              Tersedia)
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Stok Gudang */}
          <TabsContent value="inventory" className="flex flex-col gap-4 mt-0">
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
              <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Total Nilai Stok Gudang
                </span>
                <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {isLoading ? "—" : formatIdr(totalStockValueIdr)}
                </p>
              </article>

              <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Item di Bawah Safety Stock
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {belowSafetyItems.length} Komoditas
                  </p>
                  {belowSafetyItems[0] && (
                    <Badge
                      variant="secondary"
                      className="rounded-full bg-warning-container text-on-warning-container border-0 text-[11px]"
                    >
                      {belowSafetyItems[0].item.commodityName}
                    </Badge>
                  )}
                </div>
              </article>

              <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Berisiko Susut &lt; 7 Hari
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {formatNumberId(spoilageRiskTonTotal, 1)} Ton
                  </p>
                  {spoilageRiskTonTotal > 0 && (
                    <Badge
                      variant="secondary"
                      className="rounded-full bg-error-container text-on-error-container border-0 text-[11px]"
                    >
                      Prioritas FIFO
                    </Badge>
                  )}
                </div>
              </article>
            </section>

            <section className="bg-card border border-border rounded-lg overflow-hidden">
              <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Pemantauan Stok, Safety Stock &amp; Reorder Point
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Perhitungan otomatis menggunakan Inventory Intelligence
                    Engine berdasarkan pemakaian harian dan lead time.
                  </p>
                </div>
              </div>

              {isLoading ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  Memuat data stok gudang...
                </div>
              ) : evaluations.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center gap-2.5">
                  <p className="text-sm font-semibold text-foreground">
                    Belum ada catatan stok gudang untuk organisasi Anda
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md">
                    Anda tetap dapat menyerap penawaran harga khusus di tab
                    Bursa Surplus atau mencari pemasok terverifikasi untuk
                    pengadaan perdana.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    <Link
                      href="/buyer/matching"
                      className="inline-flex items-center justify-center h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                    >
                      Cari Mitra Pemasok
                    </Link>
                    <Link
                      href="/buyer/procurement"
                      className="inline-flex items-center justify-center h-9 px-3.5 rounded-sm border border-border bg-card hover:bg-surface-subtle text-foreground text-xs font-medium"
                    >
                      Buka Pengadaan &amp; PO
                    </Link>
                  </div>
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
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Stok Saat Ini
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Safety Stock
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Reorder Point
                          </TableHead>
                          <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                            Tahan / Masa Simpan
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
                        {evaluations.map((ev) => {
                          const statusMeta = INVENTORY_STATUS_META[ev.status];
                          return (
                            <TableRow
                              key={ev.item.id}
                              className="border-border hover:bg-surface-subtle/60"
                            >
                              <TableCell>
                                <p className="font-medium text-foreground">
                                  {ev.item.commodityName}
                                </p>
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                  Pakai {formatNumberId(ev.item.dailyUsageTon, 1)}{" "}
                                  ton/hr • Lead time {ev.item.leadTimeDays} hr
                                </p>
                              </TableCell>
                              <TableCell className="text-right font-semibold text-foreground tabular-nums">
                                {formatNumberId(ev.item.currentStockTon, 1)} ton
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatNumberId(ev.safetyStockTon, 1)} ton
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatNumberId(ev.reorderPointTon, 1)} ton
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                <span
                                  className={
                                    ev.daysOfCover <= 4
                                      ? "font-semibold text-destructive"
                                      : "font-medium text-foreground"
                                  }
                                >
                                  {formatNumberId(ev.daysOfCover, 1)} hr
                                </span>
                                <span className="block text-[11px] text-muted-foreground">
                                  Simpan: {ev.item.daysUntilSpoilage} hr
                                </span>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="secondary"
                                  className={`rounded-full text-[11px] ${statusMeta.badgeClass}`}
                                >
                                  {statusMeta.label}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openUpdateStockModal(ev.item)}
                                    className="h-8 px-2.5 rounded-sm border-border text-xs gap-1"
                                  >
                                    <Pencil className="w-3 h-3" aria-hidden="true" />
                                    <span>Update Stok</span>
                                  </Button>
                                  {ev.status !== "aman" && (
                                    <Link
                                      href="/buyer/procurement"
                                      className="inline-flex items-center justify-center h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                                    >
                                      Restock Cepat
                                    </Link>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Mobile Stacked Cards (< 768px) */}
                  <div className="md:hidden flex flex-col divide-y divide-border">
                    {evaluations.map((ev) => {
                      const statusMeta = INVENTORY_STATUS_META[ev.status];
                      return (
                        <div key={ev.item.id} className="p-4 flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {ev.item.commodityName}
                              </p>
                              <p className="text-xs text-muted-foreground tabular-nums mt-0.5">
                                Pakai {formatNumberId(ev.item.dailyUsageTon, 1)} t/hr
                                • Simpan {ev.item.daysUntilSpoilage} hari
                              </p>
                            </div>
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[11px] shrink-0 ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-sm border border-border bg-background p-2.5 text-xs tabular-nums">
                            <div>
                              <p className="text-[11px] text-muted-foreground">
                                Stok Kini
                              </p>
                              <p className="font-semibold text-foreground">
                                {formatNumberId(ev.item.currentStockTon, 1)} t
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-muted-foreground">
                                Safety / ROP
                              </p>
                              <p className="font-medium text-foreground">
                                {formatNumberId(ev.safetyStockTon, 1)} /{" "}
                                {formatNumberId(ev.reorderPointTon, 1)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[11px] text-muted-foreground">
                                Est. Tahan
                              </p>
                              <p className="font-semibold text-foreground">
                                {formatNumberId(ev.daysOfCover, 1)} hr
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openUpdateStockModal(ev.item)}
                              className="h-8 px-3 rounded-sm border-border text-xs"
                            >
                              Update Stok
                            </Button>
                            {ev.status !== "aman" && (
                              <Link
                                href="/buyer/procurement"
                                className="inline-flex items-center justify-center h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                              >
                                Restock Cepat
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </TabsContent>

          {/* TAB 2: Bursa Surplus */}
          <TabsContent value="surplus" className="flex flex-col gap-4 mt-0">
            <div className="bg-card border border-border rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Label
                  htmlFor="surplus-filter"
                  className="text-xs font-medium text-on-surface-subtle whitespace-nowrap"
                >
                  Filter Komoditas
                </Label>
                <Select
                  value={surplusCommodityFilter}
                  onValueChange={setSurplusCommodityFilter}
                >
                  <SelectTrigger
                    id="surplus-filter"
                    className="h-9 w-[200px] rounded-sm bg-card border-border text-xs"
                  >
                    <SelectValue placeholder="Semua Komoditas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Komoditas</SelectItem>
                    {commodities.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateSurplusOpen(true)}
                className="h-9 px-3.5 rounded-sm border-border text-xs font-medium gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tawarkan Surplus Saya</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
              {filteredSurplus.map((item) => {
                const discountPct =
                  item.normalPricePerKg > 0
                    ? Math.round(
                        ((item.normalPricePerKg - item.surplusPricePerKg) /
                          item.normalPricePerKg) *
                          100
                      )
                    : 0;
                const isAvailable = item.status === "tersedia";
                const isClaiming = claimingId === item.id;

                return (
                  <article
                    key={item.id}
                    className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-4 h-full"
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] tabular-nums ${
                            isAvailable
                              ? "bg-primary-container text-on-primary-container border-0"
                              : "bg-surface-subtle text-on-surface-subtle border-0"
                          }`}
                        >
                          {isAvailable
                            ? `Diskon ${discountPct}% vs Pasar`
                            : "Terjual"}
                        </Badge>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          s/d {formatDateId(item.validUntil)}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-semibold text-foreground">
                          Surplus {formatNumberId(item.volumeTon, 1)} Ton{" "}
                          {item.commodityName}
                        </h3>
                        <p className="text-xs text-on-surface-subtle mt-1 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {item.sellerName} • {item.region} ({item.grade})
                          </span>
                        </p>
                      </div>

                      <div className="pt-2 border-t border-border flex items-baseline justify-between gap-2">
                        <div>
                          <p className="text-xl font-semibold text-foreground tabular-nums">
                            {formatIdr(item.surplusPricePerKg)}/kg
                          </p>
                          <p className="text-xs text-muted-foreground line-through tabular-nums">
                            Normal {formatIdr(item.normalPricePerKg)}/kg
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-muted-foreground">
                            Estimasi Total
                          </p>
                          <p className="text-xs font-semibold text-foreground tabular-nums">
                            {formatIdr(
                              Math.round(
                                item.volumeTon * 1000 * item.surplusPricePerKg
                              )
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {isAvailable ? (
                      <Button
                        type="button"
                        disabled={isClaiming}
                        onClick={() => handleClaimSurplus(item)}
                        className="w-full h-9 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                      >
                        {isClaiming ? (
                          <>
                            <Loader2
                              className="w-3.5 h-3.5 animate-spin mr-1.5"
                              aria-hidden="true"
                            />
                            <span>Memproses PO...</span>
                          </>
                        ) : (
                          <span>Ajukan Pembelian Surplus</span>
                        )}
                      </Button>
                    ) : (
                      <div className="rounded-sm border border-border bg-background px-3 py-2 text-xs text-muted-foreground text-center">
                        Diserap oleh {item.buyerName || "Mitra AgroNexus"}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Update Stock Dialog */}
      <Dialog
        open={Boolean(editingItem)}
        onOpenChange={(open) => {
          if (!open) setEditingItem(null);
        }}
      >
        <DialogContent className="sm:max-w-[440px] bg-card border-border rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Update Stok — {editingItem?.commodityName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Safety Stock, Reorder Point, dan status susut akan dihitung ulang
              secara otomatis.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveStock} className="flex flex-col gap-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-stock" className="text-xs font-medium">
                  Stok Saat Ini (Ton)
                </Label>
                <Input
                  id="upd-stock"
                  type="number"
                  step="0.1"
                  min="0"
                  required
                  value={editStockTon}
                  onChange={(e) => setEditStockTon(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-usage" className="text-xs font-medium">
                  Pemakaian / Hari (Ton)
                </Label>
                <Input
                  id="upd-usage"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={editDailyUsage}
                  onChange={(e) => setEditDailyUsage(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-lead" className="text-xs font-medium">
                  Lead Time (Hari)
                </Label>
                <Input
                  id="upd-lead"
                  type="number"
                  min="1"
                  required
                  value={editLeadTime}
                  onChange={(e) => setEditLeadTime(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="upd-spoil" className="text-xs font-medium">
                  Sisa Masa Simpan (Hari)
                </Label>
                <Input
                  id="upd-spoil"
                  type="number"
                  min="0"
                  required
                  value={editSpoilageDays}
                  onChange={(e) => setEditSpoilageDays(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingItem(null)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSavingStock}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                {isSavingStock ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Publish Surplus Dialog */}
      <Dialog open={createSurplusOpen} onOpenChange={setCreateSurplusOpen}>
        <DialogContent className="sm:max-w-[460px] bg-card border-border rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Tawarkan Kelebihan Stok ke Bursa Surplus
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Salurkan kelebihan inventori atau stok menjelang batas simpan ke
              mitra B2B lain dengan harga khusus.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePublishSurplus} className="flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="srp-cmd" className="text-xs font-medium">
                  Komoditas
                </Label>
                <Select
                  value={surplusCommodityId}
                  onValueChange={handleSurplusCommoditySelect}
                >
                  <SelectTrigger
                    id="srp-cmd"
                    className="h-9 w-full rounded-sm bg-card border-border text-sm"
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
                <Label htmlFor="srp-grade" className="text-xs font-medium">
                  Grade
                </Label>
                <Select value={surplusGrade} onValueChange={setSurplusGrade}>
                  <SelectTrigger
                    id="srp-grade"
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="srp-vol" className="text-xs font-medium">
                  Volume Surplus (Ton)
                </Label>
                <Input
                  id="srp-vol"
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={surplusVolumeTon}
                  onChange={(e) => setSurplusVolumeTon(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="srp-price" className="text-xs font-medium">
                  Harga Surplus (Rp/kg)
                </Label>
                <Input
                  id="srp-price"
                  type="number"
                  step="50"
                  min="500"
                  required
                  value={surplusPricePerKg}
                  onChange={(e) => setSurplusPricePerKg(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="srp-valid" className="text-xs font-medium">
                Berlaku Hingga
              </Label>
              <Input
                id="srp-valid"
                type="date"
                required
                value={surplusValidUntil}
                onChange={(e) => setSurplusValidUntil(e.target.value)}
                className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateSurplusOpen(false)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isPublishingSurplus}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                {isPublishingSurplus ? "Mempublikasikan..." : "Publikasikan Surplus"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
