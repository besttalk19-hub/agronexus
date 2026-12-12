"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookmarkPlus,
  Cpu,
  Info,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import { SEED_COMMODITIES } from "@/data/seed-data";
import { runMonteCarloSimulation } from "@/lib/engines/digital-twin-engine";
import {
  formatCompactIdr,
  formatIdr,
  formatNumberId,
  formatPercentId,
} from "@/lib/format";
import type {
  Commodity,
  DigitalTwinResult,
  InventoryItem,
  PublicUserAccount,
} from "@/types/agronexus";

const DEFAULT_BASELINES: Record<string, { volumeTon: number; pricePerKg: number }> = {
  "cmd-jagung": { volumeTon: 80, pricePerKg: 5200 },
  "cmd-beras": { volumeTon: 40, pricePerKg: 11800 },
  "cmd-kedelai": { volumeTon: 35, pricePerKg: 10400 },
  "cmd-cabai": { volumeTon: 12, pricePerKg: 32000 },
  "cmd-kopi": { volumeTon: 10, pricePerKg: 48000 },
  "cmd-bawang-merah": { volumeTon: 15, pricePerKg: 28500 },
  "cmd-tomat": { volumeTon: 20, pricePerKg: 12000 },
  "cmd-kentang": { volumeTon: 25, pricePerKg: 16500 },
  "cmd-jeruk": { volumeTon: 20, pricePerKg: 14500 },
};

const WEATHER_LEVELS = [
  { level: 0, label: "Rendah", score: 24 },
  { level: 1, label: "Sedang", score: 56 },
  { level: 2, label: "Tinggi", score: 86 },
] as const;

interface SavedScenario {
  id: string;
  name: string;
  commodityName: string;
  priceIncreasePct: number;
  deliveryDelayDays: number;
  weatherLabel: string;
  demandFluctuationPct: number;
  result: DigitalTwinResult;
}

export default function BuyerDigitalTwinPage() {
  const [commodities, setCommodities] = useState<Commodity[]>(SEED_COMMODITIES);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);

  // Scenario parameters
  const [commodityId, setCommodityId] = useState<string>("cmd-beras");
  const [priceIncreasePct, setPriceIncreasePct] = useState<number>(15);
  const [deliveryDelayDays, setDeliveryDelayDays] = useState<number>(3);
  const [weatherLevel, setWeatherLevel] = useState<number>(1); // 0=Rendah, 1=Sedang, 2=Tinggi
  const [demandFluctuationPct, setDemandFluctuationPct] = useState<number>(10);
  const [runCounter, setRunCounter] = useState<number>(1);

  // Mobile Tab Switcher ("param" | "result")
  const [mobileTab, setMobileTab] = useState<"param" | "result">("param");

  // Saved Scenarios list
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);

  useEffect(() => {
    let active = true;
    async function loadBase() {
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

        const [cmdRes, invRes] = await Promise.all([
          fetch("/api/admin/commodities", { cache: "no-store" }),
          fetch(`/api/inventory?orgId=${encodeURIComponent(buyerOrgId)}`, {
            cache: "no-store",
          }),
        ]);
        const [cmdData, invData] = await Promise.all([
          cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
          invRes.json() as Promise<{ items?: InventoryItem[] }>,
        ]);
        if (active) {
          if (cmdData.commodities && cmdData.commodities.length > 0) {
            setCommodities(cmdData.commodities);
          }
          setInventoryItems(invData.items ?? []);
        }
      } catch {
        // Fallback defaults already configured
      }
    }
    loadBase();
    return () => {
      active = false;
    };
  }, []);

  const activeCommodity = useMemo(
    () => commodities.find((c) => c.id === commodityId),
    [commodities, commodityId]
  );

  const activeInventory = useMemo(
    () => inventoryItems.find((i) => i.commodityId === commodityId),
    [inventoryItems, commodityId]
  );

  const isColdStartCommodity = Boolean(
    activeCommodity && activeCommodity.hasForecast === false
  );

  const weatherMeta = WEATHER_LEVELS[weatherLevel] ?? WEATHER_LEVELS[1];

  const baselineConfig = useMemo(() => {
    const preset = DEFAULT_BASELINES[commodityId] ?? {
      volumeTon: 25,
      pricePerKg: 10000,
    };
    return {
      commodityName: activeCommodity?.name ?? "Beras Medium",
      volumeTon: preset.volumeTon,
      pricePerKg: activeCommodity?.referencePricePerKg ?? preset.pricePerKg,
      currentStockTon: activeInventory?.currentStockTon,
      dailyUsageTon: activeInventory?.dailyUsageTon,
      leadTimeDays: activeInventory?.leadTimeDays ?? 4,
    };
  }, [commodityId, activeCommodity, activeInventory]);

  // Execute 1,000 Monte Carlo iterations synchronously
  const simulationResult = useMemo<DigitalTwinResult>(() => {
    return runMonteCarloSimulation(
      {
        commodityId,
        commodityName: baselineConfig.commodityName,
        baselineVolumeTon: baselineConfig.volumeTon,
        baselinePricePerKg: baselineConfig.pricePerKg,
        baselineMarginPct: 18,
        currentStockTon: baselineConfig.currentStockTon,
        dailyUsageTon: baselineConfig.dailyUsageTon,
        leadTimeDays: baselineConfig.leadTimeDays,
        priceIncreasePct,
        deliveryDelayDays,
        weatherRiskScore: weatherMeta.score,
        demandFluctuationPct,
        seed:
          20261208 +
          runCounter * 997 +
          priceIncreasePct * 31 +
          deliveryDelayDays * 71 +
          weatherMeta.score * 17 +
          demandFluctuationPct * 13,
      },
      1000
    );
  }, [
    commodityId,
    baselineConfig,
    priceIncreasePct,
    deliveryDelayDays,
    weatherMeta.score,
    demandFluctuationPct,
    runCounter,
  ]);

  // Budget threshold = +10% above baseline total cost
  const budgetThresholdIdr = Math.round(
    simulationResult.baseline.totalCostIdr * 1.1
  );

  const histogramChartData = useMemo(
    () =>
      simulationResult.histogram.map((bin) => ({
        ...bin,
        shortLabel: bin.binLabel.replace(/^Rp\s*/i, ""),
      })),
    [simulationResult.histogram]
  );

  // Locate closest histogram bin shortLabel for ReferenceLine
  const budgetReferenceBinLabel = useMemo(() => {
    if (histogramChartData.length === 0) return undefined;
    let closest = histogramChartData[0];
    let minDiff = Math.abs(histogramChartData[0].midpointIdr - budgetThresholdIdr);
    for (const bin of histogramChartData) {
      const diff = Math.abs(bin.midpointIdr - budgetThresholdIdr);
      if (diff < minDiff) {
        minDiff = diff;
        closest = bin;
      }
    }
    return closest.shortLabel;
  }, [histogramChartData, budgetThresholdIdr]);

  function handleRunSimulation() {
    setRunCounter((c) => c + 1);
    setMobileTab("result");
  }

  function handleResetBaseline() {
    setPriceIncreasePct(0);
    setDeliveryDelayDays(0);
    setWeatherLevel(0);
    setDemandFluctuationPct(0);
    setRunCounter((c) => c + 1);
  }

  function handleSaveScenario() {
    const nextIdx = savedScenarios.length + 1;
    const entry: SavedScenario = {
      id: `scn-${Date.now()}`,
      name: `Skenario #${nextIdx}`,
      commodityName: baselineConfig.commodityName,
      priceIncreasePct,
      deliveryDelayDays,
      weatherLabel: weatherMeta.label,
      demandFluctuationPct,
      result: simulationResult,
    };
    setSavedScenarios((prev) => [entry, ...prev]);
  }

  function removeSavedScenario(id: string) {
    setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
  }

  const stockoutBadge =
    simulationResult.simulated.stockoutProbabilityPct >= 40
      ? {
          label: "Risiko Tinggi",
          className: "bg-error-container text-on-error-container border-0",
        }
      : simulationResult.simulated.stockoutProbabilityPct >= 18
        ? {
            label: "Risiko Sedang",
            className: "bg-warning-container text-on-warning-container border-0",
          }
        : {
            label: "Terkendali",
            className: "bg-primary-container text-on-primary-container border-0",
          };

  return (
    <AppShell
      role="buyer"
      title="Business Digital Twin"
      subtitle="Portal Pembeli • Simulasi skenario what-if stokastik 1.000 iterasi Monte Carlo"
      headerAction={
        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="hidden xl:inline-flex rounded-full bg-primary-container text-on-primary-container border-0 text-xs tabular-nums"
          >
            1.000 Iterasi Monte Carlo
          </Badge>
          <Button
            type="button"
            variant="outline"
            onClick={handleResetBaseline}
            className="h-9 px-3 rounded-sm border-border bg-card text-xs font-medium gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reset Baseline</span>
          </Button>
          <Button
            type="button"
            onClick={handleSaveScenario}
            className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan Skenario</span>
          </Button>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {/* Mobile Tab Switcher (< lg) */}
        <div className="flex lg:hidden bg-card border border-border p-1 rounded-sm">
          <button
            type="button"
            onClick={() => setMobileTab("param")}
            className={`flex-1 py-2 rounded-xs text-xs font-medium transition-colors ${
              mobileTab === "param"
                ? "bg-primary-container text-on-primary-container"
                : "text-on-surface-subtle"
            }`}
          >
            Parameter
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("result")}
            className={`flex-1 py-2 rounded-xs text-xs font-medium transition-colors ${
              mobileTab === "result"
                ? "bg-primary-container text-on-primary-container"
                : "text-on-surface-subtle"
            }`}
          >
            Hasil Simulasi
          </button>
        </div>

        {/* Split 2 Columns (Desktop 35% / 65% -> 4/8 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT PANEL (4 cols): What-If Scenario Controls */}
          <section
            className={`${
              mobileTab === "param" ? "flex" : "hidden lg:flex"
            } lg:col-span-4 bg-card border border-border rounded-lg p-5 flex-col gap-5`}
          >
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Cpu className="w-4 h-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">
                Parameter Skenario What-If
              </h2>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dt-commodity" className="text-xs font-medium">
                Komoditas &amp; Baseline
              </Label>
              <Select
                key={`dt-cmd-${commodities.length}`}
                value={commodityId}
                onValueChange={setCommodityId}
              >
                <SelectTrigger
                  id="dt-commodity"
                  className="h-10 w-full rounded-sm bg-card border-border text-sm"
                >
                  <SelectValue
                    placeholder={`${baselineConfig.commodityName} (${baselineConfig.volumeTon} t / ${formatCompactIdr(simulationResult.baseline.totalCostIdr)})`}
                  />
                </SelectTrigger>
                <SelectContent>
                  {commodities.map((c) => {
                    const baseVol = DEFAULT_BASELINES[c.id]?.volumeTon ?? 25;
                    const baseCost = Math.round(
                      baseVol * 1000 * c.referencePricePerKg
                    );
                    return (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} ({baseVol} t / {formatCompactIdr(baseCost)})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Baseline: {baselineConfig.volumeTon} ton @{" "}
                {formatIdr(baselineConfig.pricePerKg)}/kg ={" "}
                <strong className="text-foreground">
                  {formatIdr(simulationResult.baseline.totalCostIdr)}
                </strong>
              </p>
              {isColdStartCommodity && (
                <Badge
                  variant="secondary"
                  className="rounded-full bg-warning-container text-on-warning-container border-0 text-[11px] self-start gap-1 mt-0.5"
                >
                  <Info className="w-3 h-3" aria-hidden="true" />
                  <span>Baseline: Harga Referensi (Cold Start)</span>
                </Badge>
              )}
            </div>

            {/* Slider 1: Price Change (-20% .. +50%) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-on-surface-subtle font-medium">
                  Perubahan Harga Bahan Baku
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {priceIncreasePct > 0
                    ? `+${priceIncreasePct}%`
                    : `${priceIncreasePct}%`}
                </span>
              </div>
              <Slider
                value={[priceIncreasePct]}
                onValueChange={(v) => setPriceIncreasePct(v[0] ?? 0)}
                min={-20}
                max={50}
                step={1}
              />
              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>-20%</span>
                <span>0%</span>
                <span>+50%</span>
              </div>
            </div>

            {/* Slider 2: Delivery Delay (0 .. +10 days) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-on-surface-subtle font-medium">
                  Potensi Keterlambatan Kirim
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  +{deliveryDelayDays} hari
                </span>
              </div>
              <Slider
                value={[deliveryDelayDays]}
                onValueChange={(v) => setDeliveryDelayDays(v[0] ?? 0)}
                min={0}
                max={10}
                step={1}
              />
              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>0 hari</span>
                <span>+5 hari</span>
                <span>+10 hari</span>
              </div>
            </div>

            {/* Slider 3: Weather Intensity (Rendah / Sedang / Tinggi) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-on-surface-subtle font-medium">
                  Intensitas Gangguan Cuaca
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {weatherMeta.label} ({weatherMeta.score}/100)
                </span>
              </div>
              <Slider
                value={[weatherLevel]}
                onValueChange={(v) => setWeatherLevel(v[0] ?? 1)}
                min={0}
                max={2}
                step={1}
              />
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>Rendah</span>
                <span>Sedang</span>
                <span>Tinggi</span>
              </div>
            </div>

            {/* Slider 4: Demand Fluctuation (-20% .. +40%) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-on-surface-subtle font-medium">
                  Fluktuasi Permintaan Pasar
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {demandFluctuationPct > 0
                    ? `+${demandFluctuationPct}%`
                    : `${demandFluctuationPct}%`}
                </span>
              </div>
              <Slider
                value={[demandFluctuationPct]}
                onValueChange={(v) => setDemandFluctuationPct(v[0] ?? 0)}
                min={-20}
                max={40}
                step={2}
              />
              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>-20%</span>
                <span>0%</span>
                <span>+40%</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Button
                type="button"
                onClick={handleRunSimulation}
                className="w-full h-10 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Jalankan Simulasi Monte Carlo</span>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetBaseline}
                  className="h-9 rounded-sm border-border text-xs"
                >
                  Reset Baseline
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveScenario}
                  className="h-9 rounded-sm border-border text-xs"
                >
                  Simpan Skenario
                </Button>
              </div>
            </div>
          </section>

          {/* RIGHT PANEL (8 cols): Results, Histogram & Mitigations */}
          <section
            className={`${
              mobileTab === "result" ? "flex" : "hidden lg:flex"
            } lg:col-span-8 flex-col gap-4`}
          >
            {/* 3 Baseline vs Simulation Comparison Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
              <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Estimasi Biaya Total (Mean)
                </span>
                <p className="text-base font-semibold text-foreground tabular-nums">
                  {formatCompactIdr(simulationResult.baseline.totalCostIdr)} →{" "}
                  {formatCompactIdr(
                    simulationResult.simulated.meanTotalCostIdr
                  )}
                </p>
                <div className="flex flex-col gap-0.5 text-xs tabular-nums">
                  <span
                    className={
                      simulationResult.simulated.costDeltaIdr > 0
                        ? "text-destructive font-medium"
                        : "text-primary font-medium"
                    }
                  >
                    {simulationResult.simulated.costDeltaIdr >= 0 ? "+" : ""}
                    {formatCompactIdr(simulationResult.simulated.costDeltaIdr)}{" "}
                    ({simulationResult.simulated.costDeltaPct >= 0 ? "+" : ""}
                    {formatPercentId(
                      simulationResult.simulated.costDeltaPct,
                      1
                    )}
                    )
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    P95 (Terburuk):{" "}
                    {formatCompactIdr(
                      simulationResult.simulated.p95TotalCostIdr
                    )}
                  </span>
                </div>
              </article>

              <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Probabilitas Stockout
                </span>
                <p className="text-xl font-semibold text-foreground tabular-nums">
                  {formatPercentId(
                    simulationResult.baseline.stockoutProbabilityPct,
                    1
                  )}{" "}
                  →{" "}
                  {formatPercentId(
                    simulationResult.simulated.stockoutProbabilityPct,
                    1
                  )}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant="secondary"
                    className={`rounded-full text-[11px] ${stockoutBadge.className}`}
                  >
                    {stockoutBadge.label}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    Rata kirim{" "}
                    {formatNumberId(
                      simulationResult.simulated.avgFulfillmentDays,
                      1
                    )}{" "}
                    hr
                  </span>
                </div>
              </article>

              <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Proyeksi Dampak Margin
                </span>
                <p
                  className={`text-xl font-semibold tabular-nums ${
                    simulationResult.simulated.marginImpactPct < 0
                      ? "text-destructive"
                      : "text-primary"
                  }`}
                >
                  {simulationResult.simulated.marginImpactPct >= 0 ? "+" : ""}
                  {formatPercentId(
                    simulationResult.simulated.marginImpactPct,
                    1
                  )}
                </p>
                <span className="text-xs text-muted-foreground tabular-nums">
                  Margin: {formatPercentId(simulationResult.baseline.projectedMarginPct, 1)}{" "}
                  →{" "}
                  <strong className="text-foreground">
                    {formatPercentId(
                      simulationResult.simulated.projectedMarginPct,
                      1
                    )}
                  </strong>
                </span>
              </article>
            </div>

            {/* Recharts 12-Bin Cost Distribution Histogram */}
            <article className="bg-card border border-border rounded-lg p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Distribusi Probabilitas Total Biaya (1.000 Iterasi)
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                    Rentang simulasi:{" "}
                    {formatCompactIdr(
                      simulationResult.simulated.minTotalCostIdr
                    )}{" "}
                    –{" "}
                    {formatCompactIdr(
                      simulationResult.simulated.maxTotalCostIdr
                    )}{" "}
                    • Median (P50):{" "}
                    {formatCompactIdr(
                      simulationResult.simulated.p50TotalCostIdr
                    )}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className="rounded-full bg-error-container text-on-error-container border-0 text-[11px] tabular-nums"
                >
                  Batas Anggaran (+10%): {formatCompactIdr(budgetThresholdIdr)}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-primary inline-block" />
                  Dalam Batas Anggaran
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-outline-strong inline-block" />
                  Melebihi Batas Anggaran
                </span>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={histogramChartData}
                    margin={{ top: 24, right: 12, left: 4, bottom: 8 }}
                  >
                    <CartesianGrid stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="shortLabel"
                      tick={{ fill: "#64748B", fontSize: 10 }}
                      tickLine={false}
                      axisLine={{ stroke: "#E2E8F0" }}
                      interval="preserveStartEnd"
                      minTickGap={28}
                    />
                    <YAxis
                      tick={{ fill: "#64748B", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      width={38}
                      tickFormatter={(v: number) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderColor: "#E2E8F0",
                        borderRadius: "6px",
                        fontSize: "12px",
                        boxShadow: "none",
                      }}
                      formatter={(value, _name, item) => {
                        const pct =
                          typeof value === "number" ? value : Number(value);
                        const payload = item?.payload as
                          | { count?: number; minCostIdr?: number; maxCostIdr?: number }
                          | undefined;
                        return [
                          `${formatPercentId(pct, 1)} (${payload?.count ?? 0} iterasi)`,
                          payload?.minCostIdr && payload?.maxCostIdr
                            ? `${formatCompactIdr(payload.minCostIdr)} – ${formatCompactIdr(payload.maxCostIdr)}`
                            : "Probabilitas",
                        ];
                      }}
                    />
                    {budgetReferenceBinLabel && (
                      <ReferenceLine
                        x={budgetReferenceBinLabel}
                        stroke="#DC2626"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        label={{
                          value: "Batas Anggaran",
                          position: "top",
                          fill: "#DC2626",
                          fontSize: 11,
                        }}
                      />
                    )}
                    <Bar
                      dataKey="probabilityPct"
                      radius={[3, 3, 0, 0]}
                      isAnimationActive={false}
                    >
                      {simulationResult.histogram.map((bin, idx) => (
                        <Cell
                          key={`bin-${idx}`}
                          fill={
                            bin.midpointIdr <= budgetThresholdIdr
                              ? "#15803D"
                              : "#CBD5E1"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>

            {/* System Mitigation Recommendations */}
            <article className="bg-card border border-border rounded-lg p-5 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Rekomendasi Mitigasi Sistem
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Strategi otomatis berdasarkan distribusi risiko biaya &amp;
                    stockout di atas.
                  </p>
                </div>
                <Link
                  href="/buyer/procurement"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium whitespace-nowrap"
                >
                  <span>Terapkan ke Smart Procurement</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="flex flex-col gap-2.5">
                {simulationResult.mitigations.map((mit) => (
                  <div
                    key={mit.title}
                    className="rounded-sm border border-border bg-background p-3.5 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-foreground">
                        {mit.title}
                      </p>
                      <Badge
                        variant="secondary"
                        className={`rounded-full text-[10px] capitalize ${
                          mit.priority === "tinggi"
                            ? "bg-error-container text-on-error-container border-0"
                            : mit.priority === "sedang"
                              ? "bg-warning-container text-on-warning-container border-0"
                              : "bg-primary-container text-on-primary-container border-0"
                        }`}
                      >
                        Prioritas {mit.priority}
                      </Badge>
                    </div>
                    <p className="text-xs leading-5 text-on-surface-subtle">
                      {mit.action}
                    </p>
                    <p className="text-xs font-medium text-primary">
                      Estimasi Dampak: {mit.estimatedImpact}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          </section>
        </div>

        {/* Saved Scenarios Comparison Table / Cards */}
        {savedScenarios.length > 0 && (
          <section className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Perbandingan Skenario Tersimpan ({savedScenarios.length})
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Bandingkan dampak biaya, P95, probabilitas stockout, dan
                  margin antar skenario simulasi.
                </p>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader className="bg-surface-subtle">
                  <TableRow className="border-border hover:bg-surface-subtle">
                    <TableHead className="text-xs font-medium text-on-surface-subtle">
                      Skenario &amp; Komoditas
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle">
                      Parameter Shock
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                      Mean Biaya
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                      P95 Biaya
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                      Stockout
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                      Dampak Margin
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                      Hapus
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {savedScenarios.map((scn) => (
                    <TableRow
                      key={scn.id}
                      className="border-border hover:bg-surface-subtle/60"
                    >
                      <TableCell>
                        <p className="font-semibold text-foreground">
                          {scn.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {scn.commodityName}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-on-surface-subtle tabular-nums">
                        Harga {scn.priceIncreasePct >= 0 ? "+" : ""}
                        {scn.priceIncreasePct}% • Delay +{scn.deliveryDelayDays}{" "}
                        hr • Cuaca {scn.weatherLabel} • Permintaan{" "}
                        {scn.demandFluctuationPct >= 0 ? "+" : ""}
                        {scn.demandFluctuationPct}%
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground tabular-nums">
                        {formatCompactIdr(scn.result.simulated.meanTotalCostIdr)}
                      </TableCell>
                      <TableCell className="text-right text-on-surface-subtle tabular-nums">
                        {formatCompactIdr(scn.result.simulated.p95TotalCostIdr)}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatPercentId(
                          scn.result.simulated.stockoutProbabilityPct,
                          1
                        )}
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold tabular-nums ${
                          scn.result.simulated.marginImpactPct < 0
                            ? "text-destructive"
                            : "text-primary"
                        }`}
                      >
                        {scn.result.simulated.marginImpactPct >= 0 ? "+" : ""}
                        {formatPercentId(
                          scn.result.simulated.marginImpactPct,
                          1
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => removeSavedScenario(scn.id)}
                          aria-label={`Hapus ${scn.name}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden flex flex-col divide-y divide-border">
              {savedScenarios.map((scn) => (
                <div key={scn.id} className="p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-foreground">
                      {scn.name} — {scn.commodityName}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeSavedScenario(scn.id)}
                      aria-label={`Hapus ${scn.name}`}
                      className="text-muted-foreground hover:text-destructive p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Harga {scn.priceIncreasePct >= 0 ? "+" : ""}
                    {scn.priceIncreasePct}% • Delay +{scn.deliveryDelayDays} hr •
                    Cuaca {scn.weatherLabel} • Demand{" "}
                    {scn.demandFluctuationPct >= 0 ? "+" : ""}
                    {scn.demandFluctuationPct}%
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums pt-1">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Mean</p>
                      <p className="font-semibold text-foreground">
                        {formatCompactIdr(scn.result.simulated.meanTotalCostIdr)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Stockout</p>
                      <p className="font-semibold text-foreground">
                        {formatPercentId(
                          scn.result.simulated.stockoutProbabilityPct,
                          1
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Margin</p>
                      <p
                        className={`font-semibold ${
                          scn.result.simulated.marginImpactPct < 0
                            ? "text-destructive"
                            : "text-primary"
                        }`}
                      >
                        {scn.result.simulated.marginImpactPct >= 0 ? "+" : ""}
                        {formatPercentId(
                          scn.result.simulated.marginImpactPct,
                          1
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
