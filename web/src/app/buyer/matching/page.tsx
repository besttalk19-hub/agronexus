"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  GitCompareArrows,
  RotateCcw,
  Star,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { CreateOrderDialog } from "@/components/buyer/CreateOrderDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { rankSuppliers } from "@/lib/engines/matching-engine";
import { formatIdr, formatNumberId, formatPercentId } from "@/lib/format";
import { normalizeGradeLabel } from "@/lib/services/time-series-generator";
import type {
  Commodity,
  RankedSupplierResult,
  SupplierCatalog,
} from "@/types/agronexus";

const GRADE_ORDER: Record<string, number> = {
  "Grade A": 4,
  "Grade B+": 3,
  "Grade B": 2,
  "Grade C": 1,
};

function getGradeRank(grade: string): number {
  return GRADE_ORDER[normalizeGradeLabel(grade)] ?? 0;
}

export default function BuyerMatchingPage() {
  const [catalogs, setCatalogs] = useState<SupplierCatalog[]>([]);
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [commodityId, setCommodityId] = useState<string>("cmd-jagung");
  const [targetVolumeTon, setTargetVolumeTon] = useState<string>("");
  const [region, setRegion] = useState<string>("all");
  const [minGrade, setMinGrade] = useState<string>("all");

  // Criteria Weights (0–60)
  const [weightPrice, setWeightPrice] = useState<number>(35);
  const [weightQuality, setWeightQuality] = useState<number>(25);
  const [weightCapacity, setWeightCapacity] = useState<number>(20);
  const [weightOnTime, setWeightOnTime] = useState<number>(20);

  // Compare state (max 3)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareDialogOpen, setCompareDialogOpen] = useState(false);

  // Create PO Dialog state
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);
  const [selectedOrderCatalogId, setSelectedOrderCatalogId] = useState<
    string | undefined
  >(undefined);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [catRes, cmdRes] = await Promise.all([
          fetch("/api/catalogs", { cache: "no-store" }),
          fetch("/api/admin/commodities", { cache: "no-store" }),
        ]);
        const [catData, cmdData] = await Promise.all([
          catRes.json() as Promise<{ catalogs?: SupplierCatalog[] }>,
          cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
        ]);
        if (active) {
          setCatalogs(catData.catalogs ?? []);
          setCommodities(cmdData.commodities ?? []);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const regions = useMemo(() => {
    return Array.from(new Set(catalogs.map((c) => c.region))).sort();
  }, [catalogs]);

  const totalRawWeight =
    weightPrice + weightQuality + weightCapacity + weightOnTime;

  const effectiveWeights = useMemo(() => {
    if (totalRawWeight <= 0) {
      return { price: 35, quality: 25, capacity: 20, onTime: 20 };
    }
    return {
      price: Math.round((weightPrice / totalRawWeight) * 100),
      quality: Math.round((weightQuality / totalRawWeight) * 100),
      capacity: Math.round((weightCapacity / totalRawWeight) * 100),
      onTime: Math.round((weightOnTime / totalRawWeight) * 100),
    };
  }, [weightPrice, weightQuality, weightCapacity, weightOnTime, totalRawWeight]);

  const rankedSuppliers = useMemo<RankedSupplierResult[]>(() => {
    const minVolume = Math.max(0, Number(targetVolumeTon) || 0);
    const minGradeRank = minGrade === "all" ? 0 : getGradeRank(minGrade);

    const preFiltered = catalogs.filter((item) => {
      if (minGradeRank > 0 && getGradeRank(item.grade) < minGradeRank) {
        return false;
      }
      return true;
    });

    return rankSuppliers(
      preFiltered,
      {
        commodityId: commodityId === "all" ? undefined : commodityId,
        region: region === "all" ? undefined : region,
        minAvailableTon: minVolume > 0 ? minVolume : undefined,
      },
      {
        price: weightPrice,
        quality: weightQuality,
        capacity: weightCapacity,
        onTime: weightOnTime,
      }
    );
  }, [
    catalogs,
    commodityId,
    targetVolumeTon,
    region,
    minGrade,
    weightPrice,
    weightQuality,
    weightCapacity,
    weightOnTime,
  ]);

  const comparedItems = useMemo(() => {
    return compareIds
      .map((id) => rankedSuppliers.find((r) => r.catalog.id === id))
      .filter((r): r is RankedSupplierResult => Boolean(r));
  }, [compareIds, rankedSuppliers]);

  function toggleCompare(catalogId: string) {
    setCompareIds((prev) => {
      if (prev.includes(catalogId)) {
        return prev.filter((id) => id !== catalogId);
      }
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, catalogId];
    });
  }

  function resetWeights() {
    setWeightPrice(35);
    setWeightQuality(25);
    setWeightCapacity(20);
    setWeightOnTime(20);
  }

  function openCreateOrder(catalogId: string) {
    setSelectedOrderCatalogId(catalogId);
    setOrderDialogOpen(true);
  }

  return (
    <AppShell
      role="buyer"
      title="Smart Business Matching"
      subtitle="Portal Pembeli • Peringkat pemasok real-time berbasis normalisasi min-max & weighted scoring"
      headerAction={
        <Button
          type="button"
          variant="outline"
          onClick={resetWeights}
          className="h-9 px-3 rounded-sm border-border bg-card text-xs font-medium gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset Bobot</span>
        </Button>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {orderFeedback && (
          <div className="rounded-lg border border-primary/30 bg-primary-container px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-on-primary-container">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              {orderFeedback}
            </span>
            <button
              type="button"
              onClick={() => setOrderFeedback(null)}
              aria-label="Tutup notifikasi"
              className="p-0.5 hover:opacity-75"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Filter & Weighting Controls */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="match-commodity" className="text-xs font-medium">
                Komoditas
              </Label>
              <Select value={commodityId} onValueChange={setCommodityId}>
                <SelectTrigger
                  id="match-commodity"
                  className="h-10 w-full rounded-sm bg-card border-border text-sm"
                >
                  <SelectValue placeholder="Pilih komoditas" />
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

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="match-volume" className="text-xs font-medium">
                Target Volume Minimal (Ton)
              </Label>
              <Input
                id="match-volume"
                type="number"
                min="0"
                step="5"
                value={targetVolumeTon}
                onChange={(e) => setTargetVolumeTon(e.target.value)}
                placeholder="Semua stok (opsional)"
                className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="match-region" className="text-xs font-medium">
                Wilayah Sentra
              </Label>
              <Select value={region} onValueChange={setRegion}>
                <SelectTrigger
                  id="match-region"
                  className="h-10 w-full rounded-sm bg-card border-border text-sm"
                >
                  <SelectValue placeholder="Semua Wilayah" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Wilayah</SelectItem>
                  {regions.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="match-grade" className="text-xs font-medium">
                Grade Minimal
              </Label>
              <Select value={minGrade} onValueChange={setMinGrade}>
                <SelectTrigger
                  id="match-grade"
                  className="h-10 w-full rounded-sm bg-card border-border text-sm"
                >
                  <SelectValue placeholder="Semua Grade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua Grade</SelectItem>
                  <SelectItem value="Grade A">Grade A</SelectItem>
                  <SelectItem value="Grade B+">Minimal Grade B+</SelectItem>
                  <SelectItem value="Grade B">Minimal Grade B</SelectItem>
                  <SelectItem value="Grade C">Minimal Grade C</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="pt-4 border-t border-border flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                Bobot Kriteria Penilaian (Otomatis Dinormalisasi ke 100%)
              </p>
              <span className="text-xs text-muted-foreground tabular-nums">
                Efektif: Harga {effectiveWeights.price}% • Kualitas{" "}
                {effectiveWeights.quality}% • Kapasitas{" "}
                {effectiveWeights.capacity}% • OTD {effectiveWeights.onTime}%
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-subtle font-medium">
                    Harga Kompetitif
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {effectiveWeights.price}%
                  </span>
                </div>
                <Slider
                  value={[weightPrice]}
                  onValueChange={(v) => setWeightPrice(v[0] ?? 35)}
                  min={0}
                  max={60}
                  step={5}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-subtle font-medium">
                    Kualitas Mutu
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {effectiveWeights.quality}%
                  </span>
                </div>
                <Slider
                  value={[weightQuality]}
                  onValueChange={(v) => setWeightQuality(v[0] ?? 25)}
                  min={0}
                  max={60}
                  step={5}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-subtle font-medium">
                    Kapasitas Pasokan
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {effectiveWeights.capacity}%
                  </span>
                </div>
                <Slider
                  value={[weightCapacity]}
                  onValueChange={(v) => setWeightCapacity(v[0] ?? 20)}
                  min={0}
                  max={60}
                  step={5}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-on-surface-subtle font-medium">
                    Ketepatan Kirim (OTD)
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {effectiveWeights.onTime}%
                  </span>
                </div>
                <Slider
                  value={[weightOnTime]}
                  onValueChange={(v) => setWeightOnTime(v[0] ?? 20)}
                  min={0}
                  max={60}
                  step={5}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Ranked Suppliers List */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Peringkat Pemasok Teratas ({rankedSuppliers.length} Mitra)
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Centang hingga 3 mitra untuk membandingkan skor per kriteria
                secara berdampingan.
              </p>
            </div>
            {comparedItems.length > 0 && (
              <Button
                type="button"
                onClick={() => setCompareDialogOpen(true)}
                className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
              >
                <GitCompareArrows className="w-4 h-4" aria-hidden="true" />
                <span>Bandingkan ({comparedItems.length}/3)</span>
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Memuat katalog pemasok dan menghitung peringkat...
            </div>
          ) : rankedSuppliers.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2">
              <p className="text-sm font-medium text-foreground">
                Tidak ada pemasok yang sesuai filter saat ini
              </p>
              <p className="text-xs text-muted-foreground">
                Coba turunkan target volume minimal atau perluas filter wilayah
                dan grade.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader className="bg-surface-subtle">
                    <TableRow className="border-border hover:bg-surface-subtle">
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Peringkat &amp; Mitra
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Skor Kecocokan &amp; Rincian
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Harga Indikatif
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Grade
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Tersedia / Kapasitas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        OTD &amp; Rating
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Aksi
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rankedSuppliers.map((entry) => {
                      const { catalog, breakdown, matchScore, rank } = entry;
                      const isChecked = compareIds.includes(catalog.id);
                      const disableCheck =
                        !isChecked && compareIds.length >= 3;

                      return (
                        <TableRow
                          key={catalog.id}
                          className="border-border hover:bg-surface-subtle/60"
                        >
                          <TableCell className="align-top">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-primary tabular-nums">
                                  #{rank}
                                </span>
                                <span className="text-sm font-semibold text-foreground">
                                  {catalog.supplierName}
                                </span>
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {catalog.commodityName} • {catalog.region} (
                                {catalog.distanceKm} km)
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="min-w-[230px]">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-2">
                                <Progress
                                  value={matchScore}
                                  className="h-2 w-24 bg-surface-subtle"
                                />
                                <span className="text-xs font-semibold text-foreground tabular-nums">
                                  {formatNumberId(matchScore, 1)}/100
                                </span>
                                <Badge
                                  variant="secondary"
                                  className={`rounded-full text-[10px] ${
                                    entry.recommendationTag === "Sangat Cocok"
                                      ? "bg-primary-container text-on-primary-container border-0"
                                      : entry.recommendationTag ===
                                          "Direkomendasikan"
                                        ? "bg-info-container text-on-info-container border-0"
                                        : "bg-surface-subtle text-on-surface-subtle border-0"
                                  }`}
                                >
                                  {entry.recommendationTag}
                                </Badge>
                              </div>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                Hrg {formatNumberId(breakdown.priceScore, 0)} •
                                Mutu {formatNumberId(breakdown.qualityScore, 0)}{" "}
                                • Kap {formatNumberId(breakdown.capacityScore, 0)}{" "}
                                • OTD {formatNumberId(breakdown.onTimeScore, 0)}
                              </p>
                            </div>
                          </TableCell>

                          <TableCell className="text-right font-semibold text-foreground tabular-nums">
                            {formatIdr(catalog.pricePerKg)}/kg
                          </TableCell>

                          <TableCell>
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[11px] ${
                                catalog.grade === "Grade A"
                                  ? "bg-primary-container text-on-primary-container border-0"
                                  : "bg-surface-subtle text-on-surface-subtle border-0"
                              }`}
                            >
                              {catalog.grade}
                            </Badge>
                          </TableCell>

                          <TableCell className="text-right tabular-nums">
                            <span className="font-medium text-foreground">
                              {formatNumberId(catalog.availableTon, 0)} ton
                            </span>
                            <span className="block text-[11px] text-muted-foreground">
                              Kap. {catalog.monthlyCapacityTon} t/bln
                            </span>
                          </TableCell>

                          <TableCell className="text-right tabular-nums">
                            <span className="font-medium text-primary">
                              {formatPercentId(catalog.onTimeRate, 1)}
                            </span>
                            <span className="flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
                              <Star
                                className="w-3 h-3 text-warning fill-warning"
                                aria-hidden="true"
                              />
                              {formatNumberId(catalog.rating, 1)}
                            </span>
                          </TableCell>

                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-2.5">
                              <label
                                className={`inline-flex items-center gap-1.5 text-xs select-none ${
                                  disableCheck
                                    ? "text-muted-foreground opacity-50 cursor-not-allowed"
                                    : "text-on-surface-subtle cursor-pointer"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={disableCheck}
                                  onChange={() => toggleCompare(catalog.id)}
                                  className="h-3.5 w-3.5 rounded-xs border-border accent-primary"
                                />
                                <span>Bandingkan</span>
                              </label>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => openCreateOrder(catalog.id)}
                                className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                              >
                                Buat RFQ / PO
                              </Button>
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
                {rankedSuppliers.map((entry) => {
                  const { catalog, breakdown, matchScore, rank } = entry;
                  const isChecked = compareIds.includes(catalog.id);
                  const disableCheck = !isChecked && compareIds.length >= 3;

                  return (
                    <div key={catalog.id} className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-foreground">
                            #{rank} {catalog.supplierName}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {catalog.commodityName} • {catalog.region} (
                            {catalog.distanceKm} km)
                          </p>
                        </div>
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-primary-container text-on-primary-container border-0 text-[11px] shrink-0"
                        >
                          {catalog.grade}
                        </Badge>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-on-surface-subtle">
                            Skor Kecocokan ({entry.recommendationTag})
                          </span>
                          <span className="font-semibold text-foreground tabular-nums">
                            {formatNumberId(matchScore, 1)} / 100
                          </span>
                        </div>
                        <Progress
                          value={matchScore}
                          className="h-2 bg-surface-subtle"
                        />
                        <div className="grid grid-cols-4 gap-1.5 text-[11px] text-muted-foreground tabular-nums pt-0.5">
                          <span>Hrg: {formatNumberId(breakdown.priceScore, 0)}</span>
                          <span>Mutu: {formatNumberId(breakdown.qualityScore, 0)}</span>
                          <span>Kap: {formatNumberId(breakdown.capacityScore, 0)}</span>
                          <span>OTD: {formatNumberId(breakdown.onTimeScore, 0)}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-sm border border-border bg-background p-2.5 text-xs tabular-nums">
                        <div>
                          <p className="text-[11px] text-muted-foreground">
                            Harga
                          </p>
                          <p className="font-semibold text-foreground">
                            {formatIdr(catalog.pricePerKg)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">
                            Tersedia
                          </p>
                          <p className="font-semibold text-foreground">
                            {catalog.availableTon} ton
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">
                            On-Time
                          </p>
                          <p className="font-semibold text-primary">
                            {formatPercentId(catalog.onTimeRate, 1)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <label
                          className={`inline-flex items-center gap-1.5 text-xs ${
                            disableCheck
                              ? "text-muted-foreground opacity-50"
                              : "text-on-surface-subtle"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={disableCheck}
                            onChange={() => toggleCompare(catalog.id)}
                            className="h-4 w-4 rounded-xs border-border accent-primary"
                          />
                          <span>Bandingkan</span>
                        </label>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openCreateOrder(catalog.id)}
                          className="h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                        >
                          Buat RFQ / PO
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Bottom Compare Bar */}
        {comparedItems.length > 0 && (
          <section className="sticky bottom-18 lg:bottom-4 z-20 bg-card border border-primary/40 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground">
                Mitra Dipilih ({comparedItems.length}/3):
              </span>
              {comparedItems.map((item) => (
                <Badge
                  key={item.catalog.id}
                  variant="secondary"
                  className="rounded-full bg-surface-subtle text-foreground border border-border text-xs gap-1.5"
                >
                  <span>{item.catalog.supplierName}</span>
                  <button
                    type="button"
                    onClick={() => toggleCompare(item.catalog.id)}
                    aria-label={`Hapus ${item.catalog.supplierName}`}
                    className="hover:text-destructive"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCompareIds([])}
                className="h-8 rounded-sm border-border text-xs"
              >
                Bersihkan
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setCompareDialogOpen(true)}
                className="h-8 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs gap-1.5"
              >
                <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Bandingkan Berdampingan</span>
              </Button>
            </div>
          </section>
        )}
      </div>

      {/* Side-by-Side Comparison Dialog */}
      <Dialog open={compareDialogOpen} onOpenChange={setCompareDialogOpen}>
        <DialogContent className="sm:max-w-[780px] bg-card border-border rounded-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-foreground">
              Perbandingan Mitra Pemasok ({comparedItems.length} Mitra)
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Perbandingan berdampingan berdasarkan skor normalisasi min-max dan
              atribut operasional.
            </DialogDescription>
          </DialogHeader>

          <div
            className={`grid grid-cols-1 ${
              comparedItems.length === 2
                ? "sm:grid-cols-2"
                : comparedItems.length >= 3
                  ? "sm:grid-cols-3"
                  : ""
            } gap-3`}
          >
            {comparedItems.map((entry) => (
              <div
                key={entry.catalog.id}
                className="rounded-lg border border-border bg-background p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant="secondary"
                      className="rounded-full bg-primary-container text-on-primary-container border-0 text-[11px] tabular-nums"
                    >
                      Peringkat #{entry.rank}
                    </Badge>
                    <span className="text-sm font-bold text-primary tabular-nums">
                      {formatNumberId(entry.matchScore, 1)}/100
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {entry.catalog.supplierName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.catalog.region} ({entry.catalog.distanceKm} km) •{" "}
                      {entry.catalog.grade}
                    </p>
                  </div>

                  <div className="border-t border-border pt-2.5 flex flex-col gap-1.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Harga/kg</span>
                      <span className="font-semibold text-foreground">
                        {formatIdr(entry.catalog.pricePerKg)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stok Tersedia</span>
                      <span className="font-medium text-foreground">
                        {entry.catalog.availableTon} ton
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Ketepatan Kirim</span>
                      <span className="font-medium text-primary">
                        {formatPercentId(entry.catalog.onTimeRate, 1)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Skor Mutu</span>
                      <span className="font-medium text-foreground">
                        {entry.catalog.qualityScore}/100
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Rating</span>
                      <span className="font-medium text-foreground">
                        {formatNumberId(entry.catalog.rating, 1)} / 5,0
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-border pt-2.5 flex flex-col gap-1 text-[11px] tabular-nums">
                    <p className="font-semibold text-foreground mb-0.5">
                      Rincian Skor Normalisasi
                    </p>
                    <div className="flex justify-between text-on-surface-subtle">
                      <span>Harga</span>
                      <span>{formatNumberId(entry.breakdown.priceScore, 1)}</span>
                    </div>
                    <div className="flex justify-between text-on-surface-subtle">
                      <span>Kualitas</span>
                      <span>{formatNumberId(entry.breakdown.qualityScore, 1)}</span>
                    </div>
                    <div className="flex justify-between text-on-surface-subtle">
                      <span>Kapasitas</span>
                      <span>{formatNumberId(entry.breakdown.capacityScore, 1)}</span>
                    </div>
                    <div className="flex justify-between text-on-surface-subtle">
                      <span>Ketepatan Kirim</span>
                      <span>{formatNumberId(entry.breakdown.onTimeScore, 1)}</span>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setCompareDialogOpen(false);
                    openCreateOrder(entry.catalog.id);
                  }}
                  className="w-full h-9 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs"
                >
                  Pilih &amp; Buat RFQ / PO
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <CreateOrderDialog
        open={orderDialogOpen}
        onOpenChange={setOrderDialogOpen}
        catalogs={catalogs}
        initialCatalogId={selectedOrderCatalogId}
        initialVolumeTon={Math.max(1, Number(targetVolumeTon) || 15)}
        onCreated={(order) => {
          setOrderFeedback(
            `PO ${order.poNumber} berhasil diajukan ke ${order.supplierName} (${order.volumeTon} ton ${order.commodityName}).`
          );
        }}
      />
    </AppShell>
  );
}
