"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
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
import { formatDateId, formatIdr, formatNumberId } from "@/lib/format";
import { normalizeGradeLabel } from "@/lib/services/time-series-generator";
import type {
  Commodity,
  PublicUserAccount,
  SurplusListing,
} from "@/types/agronexus";

export default function SupplierSurplusPage() {
  const [supplierOrgId, setSupplierOrgId] = useState<string>("org-sup-blitar");
  const [supplierOrgName, setSupplierOrgName] = useState<string>(
    "Koperasi Agribisnis Blitar"
  );
  const [supplierRegion, setSupplierRegion] = useState<string>("Blitar");

  const [allListings, setAllListings] = useState<SurplusListing[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [scopeTab, setScopeTab] = useState<"mine" | "all">("mine");
  const [isLoading, setIsLoading] = useState(true);

  // Create Surplus Dialog State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [commodityId, setCommodityId] = useState<string>("cmd-jagung");
  const [grade, setGrade] = useState<string>("Grade A");
  const [volumeTon, setVolumeTon] = useState<string>("10");
  const [surplusPricePerKg, setSurplusPricePerKg] = useState<string>("4650");
  const [validUntil, setValidUntil] = useState<string>("2026-12-16");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [meRes, srpRes, cmdRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/surplus", { cache: "no-store" }),
        fetch("/api/admin/commodities", { cache: "no-store" }),
      ]);
      const [meData, srpData, cmdData] = await Promise.all([
        meRes.json() as Promise<{
          authenticated?: boolean;
          user?: PublicUserAccount | null;
        }>,
        srpRes.json() as Promise<{ listings?: SurplusListing[] }>,
        cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
      ]);

      if (meData.authenticated && meData.user?.role === "supplier") {
        setSupplierOrgId(meData.user.orgId);
        setSupplierOrgName(meData.user.orgName);
        setSupplierRegion(meData.user.region);
      }

      setAllListings(srpData.listings ?? []);
      setCommodities(cmdData.commodities ?? []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const myListings = useMemo(
    () => allListings.filter((item) => item.sellerOrgId === supplierOrgId),
    [allListings, supplierOrgId]
  );

  const visibleListings = scopeTab === "mine" ? myListings : allListings;

  const myAvailableCount = useMemo(
    () => myListings.filter((s) => s.status === "tersedia").length,
    [myListings]
  );

  const myAvailableTon = useMemo(
    () =>
      myListings
        .filter((s) => s.status === "tersedia")
        .reduce((acc, s) => acc + s.volumeTon, 0),
    [myListings]
  );

  const mySoldCount = useMemo(
    () => myListings.filter((s) => s.status === "terjual").length,
    [myListings]
  );

  const selectedCommodity = useMemo(
    () => commodities.find((c) => c.id === commodityId),
    [commodities, commodityId]
  );

  const gradeOptions = useMemo(() => {
    const cmdGrades = (selectedCommodity?.grades ?? []).map(
      normalizeGradeLabel
    );
    return Array.from(
      new Set([...cmdGrades, "Grade A", "Grade B+", "Grade B", "Grade C"])
    );
  }, [selectedCommodity]);

  const normalPricePreview = selectedCommodity?.referencePricePerKg ?? 5200;
  const numericSurplusPrice = Number(surplusPricePerKg) || 0;
  const previewDiscountPct =
    normalPricePreview > 0 && numericSurplusPrice > 0
      ? Math.round(
          ((normalPricePreview - numericSurplusPrice) / normalPricePreview) *
            100
        )
      : 0;

  function handleCommodityChange(nextId: string) {
    setCommodityId(nextId);
    const cmd = commodities.find((c) => c.id === nextId);
    if (cmd) {
      setSurplusPricePerKg(String(Math.round(cmd.referencePricePerKg * 0.88)));
    }
  }

  async function handlePublishSurplus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    const vol = Number(volumeTon);
    const price = Number(surplusPricePerKg);
    if (!vol || vol <= 0 || !price || price <= 0) {
      setErrorMsg("Volume dan harga surplus harus lebih besar dari 0.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/surplus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          sellerOrgId: supplierOrgId,
          sellerName: supplierOrgName,
          region: supplierRegion,
          commodityId,
          commodityName: selectedCommodity?.name,
          grade,
          volumeTon: vol,
          normalPricePerKg: normalPricePreview,
          surplusPricePerKg: price,
          validUntil: `${validUntil}T18:00:00+07:00`,
        }),
      });
      const payload = (await res.json()) as {
        listing?: SurplusListing;
        error?: string;
      };
      if (!res.ok || !payload.listing) {
        setErrorMsg(payload.error || "Gagal mempublikasikan surplus panen.");
        return;
      }

      setFeedbackMsg(
        `Surplus ${payload.listing.volumeTon} ton ${payload.listing.commodityName} (${payload.listing.grade}) berhasil ditayangkan dan langsung tampil di Bursa Surplus Pembeli.`
      );
      setDialogOpen(false);
      setScopeTab("mine");
      await loadData();
    } catch {
      setErrorMsg("Gagal terhubung ke server Bursa Surplus.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppShell
      role="supplier"
      title="Surplus Saya (Surplus Exchange)"
      subtitle="Portal Supplier • Publikasikan kelebihan hasil panen agar cepat terserap mitra pembeli"
      headerAction={
        <Button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tawarkan Surplus Panen</span>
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
              Penawaran Surplus Aktif
            </span>
            <p className="text-2xl font-semibold tracking-tight text-primary tabular-nums">
              {isLoading ? "—" : `${myAvailableCount} Listing`}
            </p>
          </article>
          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Total Tonase Surplus Tersedia
            </span>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {isLoading ? "—" : `${formatNumberId(myAvailableTon, 1)} Ton`}
            </p>
          </article>
          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Surplus Terserap Pembeli
            </span>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {isLoading ? "—" : `${mySoldCount} Transaksi`}
            </p>
          </article>
        </section>

        {/* Scope Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-card border border-border p-1 rounded-sm">
            <button
              type="button"
              onClick={() => setScopeTab("mine")}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-medium transition-colors ${
                scopeTab === "mine"
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-subtle hover:text-foreground"
              }`}
            >
              Surplus Saya ({myListings.length})
            </button>
            <button
              type="button"
              onClick={() => setScopeTab("all")}
              className={`px-3.5 py-1.5 rounded-xs text-xs font-medium transition-colors ${
                scopeTab === "all"
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-subtle hover:text-foreground"
              }`}
            >
              Semua Bursa Ekosistem ({allListings.length})
            </button>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setDialogOpen(true)}
            className="h-9 px-3.5 rounded-sm border-border bg-card text-xs font-medium gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tawarkan Surplus Panen</span>
          </Button>
        </div>

        {/* Listings Grid */}
        {isLoading ? (
          <div className="bg-card border border-border rounded-lg p-8 text-center text-xs text-muted-foreground">
            Memuat daftar surplus panen...
          </div>
        ) : visibleListings.length === 0 ? (
          <div className="bg-card border border-border rounded-lg p-8 text-center flex flex-col items-center gap-3">
            <p className="text-sm font-medium text-foreground">
              Belum ada listing surplus panen yang aktif
            </p>
            <p className="text-xs text-muted-foreground max-w-md">
              Tawarkan kelebihan panen Anda dengan harga khusus agar cepat
              terserap oleh koperasi dan agroindustri sebelum mengalami
              penyusutan mutu.
            </p>
            <Button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="h-9 px-4 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tawarkan Surplus Panen</span>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {visibleListings.map((item) => {
              const discountPct =
                item.normalPricePerKg > 0
                  ? Math.round(
                      ((item.normalPricePerKg - item.surplusPricePerKg) /
                        item.normalPricePerKg) *
                        100
                    )
                  : 0;
              const isAvailable = item.status === "tersedia";
              const isMine = item.sellerOrgId === supplierOrgId;

              return (
                <article
                  key={item.id}
                  className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-4 h-full"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] ${
                            isAvailable
                              ? "bg-primary-container text-on-primary-container border-0"
                              : "bg-surface-subtle text-on-surface-subtle border-0"
                          }`}
                        >
                          {isAvailable ? "Tersedia" : "Terjual"}
                        </Badge>
                        {discountPct > 0 && (
                          <Badge
                            variant="outline"
                            className="rounded-full border-border text-[11px] text-primary tabular-nums"
                          >
                            Diskon {discountPct}%
                          </Badge>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        s/d {formatDateId(item.validUntil)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {formatNumberId(item.volumeTon, 1)} Ton{" "}
                        {item.commodityName} ({item.grade})
                      </h3>
                      <p className="text-xs text-on-surface-subtle mt-1 inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {item.sellerName} • {item.region}
                          {isMine ? " (Milik Anda)" : ""}
                        </span>
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-border flex items-baseline justify-between gap-2">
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
                          Nilai Total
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

                  <div className="rounded-sm border border-border bg-background px-3 py-2 text-xs text-on-surface-subtle">
                    {isAvailable ? (
                      <span>
                        Tayang aktif di Bursa Surplus Portal Pembeli hingga{" "}
                        <strong className="text-foreground tabular-nums">
                          {formatDateId(item.validUntil)}
                        </strong>
                        .
                      </span>
                    ) : (
                      <span>
                        Terjual ke{" "}
                        <strong className="text-foreground">
                          {item.buyerName || "Pembeli AgroNexus"}
                        </strong>
                        .
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Publish Surplus Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[460px] bg-card border-border rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Tawarkan Surplus Panen ke Bursa
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Penawaran Anda langsung muncul pada tab Bursa Surplus di Portal
              Pembeli dan otomatis membentuk PO saat diajukan pembeli.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handlePublishSurplus}
            className="flex flex-col gap-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sup-srp-cmd" className="text-xs font-medium">
                  Komoditas
                </Label>
                <Select
                  value={commodityId}
                  onValueChange={handleCommodityChange}
                >
                  <SelectTrigger
                    id="sup-srp-cmd"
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
                <Label htmlFor="sup-srp-grade" className="text-xs font-medium">
                  Grade Mutu
                </Label>
                <Select value={grade} onValueChange={setGrade}>
                  <SelectTrigger
                    id="sup-srp-grade"
                    className="h-9 w-full rounded-sm bg-card border-border text-sm"
                  >
                    <SelectValue placeholder="Pilih grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {gradeOptions.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sup-srp-vol" className="text-xs font-medium">
                  Volume Surplus (Ton)
                </Label>
                <Input
                  id="sup-srp-vol"
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  value={volumeTon}
                  onChange={(e) => setVolumeTon(e.target.value)}
                  className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sup-srp-price" className="text-xs font-medium">
                  Harga Surplus (Rp/kg)
                </Label>
                <Input
                  id="sup-srp-price"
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

            <div className="rounded-sm border border-border bg-background px-3 py-2 flex items-center justify-between text-xs tabular-nums">
              <span className="text-muted-foreground">
                Harga Referensi Pasar: {formatIdr(normalPricePreview)}/kg
              </span>
              <span
                className={
                  previewDiscountPct > 0
                    ? "font-semibold text-primary"
                    : "text-on-surface-subtle"
                }
              >
                {previewDiscountPct > 0
                  ? `Diskon ${previewDiscountPct}%`
                  : "Harga normal"}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sup-srp-valid" className="text-xs font-medium">
                Berlaku Hingga
              </Label>
              <Input
                id="sup-srp-valid"
                type="date"
                required
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="h-9 rounded-sm bg-card border-border text-sm tabular-nums"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="rounded-sm border-border"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="w-3.5 h-3.5 animate-spin mr-1.5"
                      aria-hidden="true"
                    />
                    <span>Mempublikasikan...</span>
                  </>
                ) : (
                  <span>Tayangkan ke Bursa Surplus</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
