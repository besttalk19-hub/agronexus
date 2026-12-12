"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Info,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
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
import { evaluateSupplyRisk } from "@/lib/engines/risk-engine";
import {
  formatIdr,
  formatNumberId,
  formatPercentId,
  formatShortDateId,
  RISK_CATEGORY_META,
} from "@/lib/format";
import type {
  Commodity,
  ExternalCommodityPriceFeed,
  ForecastMetrics,
  ForecastPoint,
  PriceHistoryPoint,
  SupplierCatalog,
  SupplyRiskEvaluation,
  WeatherRiskFeed,
} from "@/types/agronexus";

interface PriceSeriesRow {
  date: string;
  label: string;
  actualPrice: number | null;
  predictedPrice: number | null;
  confidenceRange: [number, number] | null;
  demandTon: number | null;
  supplyTon: number | null;
  predictedDemandTon: number | null;
}

interface SupplierRiskRow {
  supplierId: string;
  supplierName: string;
  region: string;
  rainfallMm: number;
  onTimeRate: number;
  evaluation: SupplyRiskEvaluation;
}

export default function BuyerAnalyticsPage() {
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [selectedCommodityId, setSelectedCommodityId] =
    useState<string>("cmd-jagung");

  const [history, setHistory] = useState<PriceHistoryPoint[]>([]);
  const [forecasts, setForecasts] = useState<ForecastPoint[]>([]);
  const [metrics, setMetrics] = useState<ForecastMetrics[]>([]);
  const [externalPrices, setExternalPrices] = useState<
    ExternalCommodityPriceFeed[]
  >([]);
  const [weatherFeeds, setWeatherFeeds] = useState<WeatherRiskFeed[]>([]);
  const [catalogs, setCatalogs] = useState<SupplierCatalog[]>([]);
  const [extremeWeatherActive, setExtremeWeatherActive] = useState(false);
  const [priceSpikeActive, setPriceSpikeActive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        const [cmdRes, foreRes, priceRes, weatherRes, catRes] =
          await Promise.all([
            fetch("/api/admin/commodities", { cache: "no-store" }),
            fetch("/api/forecasts", { cache: "no-store" }),
            fetch("/api/external/prices", { cache: "no-store" }),
            fetch("/api/external/weather", { cache: "no-store" }),
            fetch("/api/catalogs", { cache: "no-store" }),
          ]);

        const [cmdData, foreData, priceData, weatherData, catData] =
          await Promise.all([
            cmdRes.json() as Promise<{ commodities?: Commodity[] }>,
            foreRes.json() as Promise<{
              history?: PriceHistoryPoint[];
              forecasts?: ForecastPoint[];
              metrics?: ForecastMetrics[];
              priceSpikeActive?: boolean;
            }>,
            priceRes.json() as Promise<{
              prices?: ExternalCommodityPriceFeed[];
              priceSpikeActive?: boolean;
            }>,
            weatherRes.json() as Promise<{
              feeds?: WeatherRiskFeed[];
              extremeWeatherActive?: boolean;
            }>,
            catRes.json() as Promise<{ catalogs?: SupplierCatalog[] }>,
          ]);

        if (active) {
          setCommodities(cmdData.commodities ?? []);
          setHistory(foreData.history ?? []);
          setForecasts(foreData.forecasts ?? []);
          setMetrics(foreData.metrics ?? []);
          setExternalPrices(priceData.prices ?? []);
          setWeatherFeeds(weatherData.feeds ?? []);
          setCatalogs(catData.catalogs ?? []);
          setExtremeWeatherActive(Boolean(weatherData.extremeWeatherActive));
          setPriceSpikeActive(
            Boolean(priceData.priceSpikeActive || foreData.priceSpikeActive)
          );
          setLoadError(null);
        }
      } catch {
        if (active) {
          setLoadError(
            "Gagal memuat data analitik prediksi & risiko. Silakan muat ulang halaman."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const activeCommodity = useMemo(
    () => commodities.find((c) => c.id === selectedCommodityId),
    [commodities, selectedCommodityId]
  );

  const activeMetric = useMemo(
    () => metrics.find((m) => m.commodityId === selectedCommodityId),
    [metrics, selectedCommodityId]
  );

  const activePriceFeed = useMemo(
    () => externalPrices.find((p) => p.commodityId === selectedCommodityId),
    [externalPrices, selectedCommodityId]
  );

  const { chartRows, anchorLabel, priceVolatilityPct, selectedHistoryCount } =
    useMemo(() => {
      const hist = history.filter((h) => h.commodityId === selectedCommodityId);
      const fore = forecasts.filter((f) => f.commodityId === selectedCommodityId);

      const rows: PriceSeriesRow[] = hist.map((pt, idx) => {
        const isLast = idx === hist.length - 1;
        return {
          date: pt.date,
          label: formatShortDateId(pt.date),
          actualPrice: pt.actualPrice,
          predictedPrice: isLast ? pt.actualPrice : null,
          confidenceRange: isLast ? [pt.actualPrice, pt.actualPrice] : null,
          demandTon: pt.demandTon,
          supplyTon: pt.supplyTon,
          predictedDemandTon: isLast ? pt.demandTon : null,
        };
      });

      for (const fp of fore) {
        rows.push({
          date: fp.date,
          label: formatShortDateId(fp.date),
          actualPrice: null,
          predictedPrice: fp.predictedPrice,
          confidenceRange: [fp.lowerBound, fp.upperBound],
          demandTon: null,
          supplyTon: null,
          predictedDemandTon: fp.predictedDemandTon,
        });
      }

      let volPct = priceSpikeActive ? 24 : 8.5;
      if (hist.length >= 14) {
        const recentPrices = hist.slice(-14).map((p) => p.actualPrice);
        const minP = Math.min(...recentPrices);
        const maxP = Math.max(...recentPrices);
        const spread = minP > 0 ? ((maxP - minP) / minP) * 100 : 8;
        volPct = priceSpikeActive
          ? Math.min(35, Math.round((spread + 18) * 10) / 10)
          : Math.round(spread * 10) / 10;
      }

      const lastHist = hist[hist.length - 1];
      return {
        chartRows: rows,
        anchorLabel: lastHist ? formatShortDateId(lastHist.date) : undefined,
        priceVolatilityPct: volPct,
        selectedHistoryCount: hist.length,
      };
    }, [history, forecasts, selectedCommodityId, priceSpikeActive]);

  const isColdStart = !isLoading && selectedHistoryCount === 0;

  // Regional & Supplier Fuzzy Risk Evaluations
  const { aggregateRisk, avgWeatherScore, avgDelayPct, supplierRiskRows } =
    useMemo(() => {
      const weatherMap = new Map<string, WeatherRiskFeed>();
      for (const feed of weatherFeeds) {
        weatherMap.set(feed.region.toLowerCase(), feed);
      }

      const relevantCatalogs = catalogs.filter(
        (c) => c.commodityId === selectedCommodityId
      );
      const sourceCatalogs =
        relevantCatalogs.length > 0 ? relevantCatalogs : catalogs;

      const uniqueSuppliers = new Map<string, SupplierCatalog>();
      for (const c of sourceCatalogs) {
        if (!uniqueSuppliers.has(c.supplierId)) {
          uniqueSuppliers.set(c.supplierId, c);
        }
      }

      const rows: SupplierRiskRow[] = Array.from(uniqueSuppliers.values()).map(
        (cat) => {
          const wFeed = weatherMap.get(cat.region.toLowerCase());
          const weatherScore = wFeed?.weatherRiskScore ?? 35;
          const baseDelay = Math.max(0, 100 - cat.onTimeRate);
          const effectiveDelay = extremeWeatherActive
            ? Math.min(40, Math.round((baseDelay + 14) * 10) / 10)
            : Math.round(baseDelay * 10) / 10;

          const evaluation = evaluateSupplyRisk(
            weatherScore,
            priceVolatilityPct,
            effectiveDelay
          );

          return {
            supplierId: cat.supplierId,
            supplierName: cat.supplierName,
            region: cat.region,
            rainfallMm: wFeed?.rainfallMm ?? 25,
            onTimeRate: cat.onTimeRate,
            evaluation,
          };
        }
      );

      rows.sort((a, b) => b.evaluation.riskScore - a.evaluation.riskScore);

      const meanWeather =
        weatherFeeds.length > 0
          ? Math.round(
              weatherFeeds.reduce((acc, f) => acc + f.weatherRiskScore, 0) /
                weatherFeeds.length
            )
          : 35;

      const meanDelay =
        rows.length > 0
          ? Math.round(
              (rows.reduce(
                (acc, r) =>
                  acc +
                  Math.max(
                    0,
                    100 - r.onTimeRate + (extremeWeatherActive ? 14 : 0)
                  ),
                0
              ) /
                rows.length) *
                10
            ) / 10
          : 6;

      const agg = evaluateSupplyRisk(
        meanWeather,
        priceVolatilityPct,
        meanDelay
      );

      return {
        aggregateRisk: agg,
        avgWeatherScore: meanWeather,
        avgDelayPct: meanDelay,
        supplierRiskRows: rows,
      };
    }, [weatherFeeds, catalogs, selectedCommodityId, priceVolatilityPct, extremeWeatherActive]);

  const aggMeta = RISK_CATEGORY_META[aggregateRisk.category];

  return (
    <AppShell
      role="buyer"
      title="Prediksi & Risiko Rantai Pasok"
      subtitle="Portal Pembeli • Time Series Forecasting 90 hari & Fuzzy Logic Risk Intelligence"
      headerAction={
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <Select
              value={selectedCommodityId}
              onValueChange={setSelectedCommodityId}
            >
              <SelectTrigger
                aria-label="Pilih Komoditas"
                className="h-9 w-[195px] rounded-sm bg-card border-border text-xs"
              >
                <SelectValue placeholder="Pilih Komoditas" />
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
          <Link
            href="/buyer/digital-twin"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium whitespace-nowrap"
          >
            <span>Simulasi Digital Twin</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {loadError && (
          <div className="rounded-lg border border-destructive/30 bg-error-container px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-on-error-container">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Commodity Pill Selector (Mobile & Quick Switch) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {commodities.map((cmd) => {
            const active = selectedCommodityId === cmd.id;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => setSelectedCommodityId(cmd.id)}
                className={`px-3 py-1.5 rounded-sm text-xs font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? "bg-primary-container text-on-primary-container border-primary/25"
                    : "bg-card text-on-surface-subtle border-border hover:bg-surface-subtle hover:text-foreground"
                }`}
              >
                {cmd.name}
              </button>
            );
          })}
        </div>

        {/* Mock API Simulation Status Strip */}
        <section
          className={`rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
            extremeWeatherActive || priceSpikeActive
              ? "border-destructive/30 bg-error-container text-on-error-container"
              : "border-border bg-card text-on-surface-subtle"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {extremeWeatherActive || priceSpikeActive ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <CloudRain
                className="w-4 h-4 shrink-0 text-primary"
                aria-hidden="true"
              />
            )}
            <span className="font-semibold">
              Status Feed Eksternal Mock API:
            </span>
            <Badge
              variant="secondary"
              className={`rounded-full text-[11px] ${
                extremeWeatherActive
                  ? "bg-destructive text-destructive-foreground border-0"
                  : "bg-primary-container text-on-primary-container border-0"
              }`}
            >
              Cuaca: {extremeWeatherActive ? "Ekstrem Aktif" : "Normal"}
            </Badge>
            <Badge
              variant="secondary"
              className={`rounded-full text-[11px] ${
                priceSpikeActive
                  ? "bg-destructive text-destructive-foreground border-0"
                  : "bg-primary-container text-on-primary-container border-0"
              }`}
            >
              Harga Pasar:{" "}
              {priceSpikeActive ? "Lonjakan +20% Aktif" : "Stabil"}
            </Badge>
          </div>
          {activePriceFeed && (
            <span className="font-medium tabular-nums">
              Harga Referensi Pasar:{" "}
              <strong>
                {formatIdr(activePriceFeed.currentReferencePricePerKg)}/kg
              </strong>
              {activePriceFeed.changePct > 0
                ? ` (+${activePriceFeed.changePct}%)`
                : ""}
            </span>
          )}
        </section>

        {/* TOP HALF: Predictive Intelligence (90-Day Price + Demand Charts) */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" aria-hidden="true" />
                <h2 className="text-base font-semibold text-foreground">
                  Predictive Intelligence — Proyeksi 90 Hari (60 Historis + 30
                  Prediksi)
                </h2>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Proyeksi harga acuan dengan interval kepercayaan serta tren
                permintaan &amp; pasokan pasar.
              </p>
            </div>

            {isColdStart ? (
              <Badge
                variant="secondary"
                className="rounded-full bg-warning-container text-on-warning-container border-0 text-xs self-start lg:self-center"
              >
                Status: Cold Start (0 hari historis)
              </Badge>
            ) : (
              activeMetric && (
                <div className="flex flex-wrap items-center gap-2 rounded-sm border border-border bg-background px-3 py-2 text-xs tabular-nums">
                  <span className="font-medium text-foreground">
                    Model: {activeMetric.modelName}
                  </span>
                  <span className="text-border">|</span>
                  <span className="text-on-surface-subtle">
                    MAE: <strong>{formatIdr(activeMetric.mae)}/kg</strong>
                  </span>
                  <span className="text-border">|</span>
                  <span className="text-on-surface-subtle">
                    RMSE: <strong>{formatIdr(activeMetric.rmse)}/kg</strong>
                  </span>
                  <span className="text-border">|</span>
                  <span className="text-primary font-semibold">
                    {activeMetric.baselineImprovementPct >= 0 ? "+" : ""}
                    {formatNumberId(activeMetric.baselineImprovementPct, 1)}% vs
                    Baseline
                  </span>
                </div>
              )
            )}
          </div>

          {isLoading ? (
            <div className="h-[250px] flex items-center justify-center text-xs text-muted-foreground">
              Memuat grafik proyeksi harga dan tren permintaan...
            </div>
          ) : isColdStart ? (
            <div className="rounded-lg border border-border bg-background p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-sm bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-foreground">
                      Data Historis Belum Tersedia (Cold Start)
                    </h3>
                    {activeCommodity && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-border text-[11px] font-medium text-on-surface-subtle"
                      >
                        {activeCommodity.code} • {activeCommodity.name}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs leading-5 text-on-surface-subtle max-w-2xl">
                    Komoditas ini sudah aktif untuk pencarian mitra (Smart
                    Business Matching), katalog supplier, dan transaksi PO.
                    Modul Prediksi Harga (Time Series Forecasting) akan aktif
                    otomatis setelah Admin mengunggah data historis CSV (minimal
                    14 hari) atau data transaksi harian terkumpul.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-sm border border-border bg-card p-4 text-xs">
                <div>
                  <p className="text-muted-foreground">
                    Harga Referensi Saat Ini
                  </p>
                  <p className="text-lg font-semibold text-foreground tabular-nums mt-0.5">
                    {activePriceFeed
                      ? `${formatIdr(activePriceFeed.currentReferencePricePerKg)}/${activePriceFeed.unit}`
                      : activeCommodity
                        ? `${formatIdr(activeCommodity.referencePricePerKg)}/${activeCommodity.unit}`
                        : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">
                    Standar Grade &amp; Masa Simpan
                  </p>
                  <p className="font-medium text-foreground mt-1">
                    {activeCommodity
                      ? `${activeCommodity.grades.join(", ")} • ${activeCommodity.shelfLifeDays} hari`
                      : "—"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center sm:justify-end gap-2">
                  <Link
                    href="/buyer/matching"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                  >
                    <span>Cari Mitra</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/buyer/digital-twin"
                    className="inline-flex items-center justify-center h-9 px-3 rounded-sm border border-border bg-card hover:bg-surface-subtle text-foreground text-xs font-medium"
                  >
                    Simulasi Digital Twin
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* 90-Day Price Forecast Chart */}
              <div className="lg:col-span-7 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <h3 className="font-semibold text-foreground">
                    Grafik Harga Aktual &amp; Proyeksi 30 Hari (Rp/kg)
                  </h3>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-on-surface-subtle">
                      <span className="w-3.5 h-0.5 bg-foreground inline-block" />
                      Historis
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                      <span className="w-3.5 h-0.5 border-t-2 border-dashed border-primary inline-block" />
                      Prediksi
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span className="w-3 h-3 rounded-xs bg-primary-container inline-block" />
                      Confidence
                    </span>
                  </div>
                </div>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <ComposedChart
                      data={chartRows}
                      margin={{ top: 18, right: 10, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#64748B", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#E2E8F0" }}
                        minTickGap={28}
                      />
                      <YAxis
                        tick={{ fill: "#64748B", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={56}
                        domain={["auto", "auto"]}
                        tickFormatter={(v: number) =>
                          v >= 1000
                            ? `${(v / 1000).toFixed(1).replace(".", ",")}k`
                            : String(v)
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          borderColor: "#E2E8F0",
                          borderRadius: "6px",
                          fontSize: "12px",
                          boxShadow: "none",
                        }}
                        formatter={(value, name) => {
                          if (Array.isArray(value) && value.length === 2) {
                            return [
                              `${formatIdr(Number(value[0]))} – ${formatIdr(Number(value[1]))}/kg`,
                              "Interval Kepercayaan",
                            ];
                          }
                          const num =
                            typeof value === "number" ? value : Number(value);
                          if (!Number.isFinite(num)) return ["-", String(name)];
                          return [
                            `${formatIdr(num)}/kg`,
                            name === "actualPrice"
                              ? "Harga Aktual"
                              : "Prediksi Harga",
                          ];
                        }}
                      />
                      {anchorLabel && (
                        <ReferenceLine
                          x={anchorLabel}
                          stroke="#CBD5E1"
                          strokeDasharray="4 4"
                        />
                      )}
                      <Area
                        type="monotone"
                        dataKey="confidenceRange"
                        stroke="none"
                        fill="#DCFCE7"
                        fillOpacity={0.85}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="actualPrice"
                        stroke="#0F172A"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="predictedPrice"
                        stroke="#15803D"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 90-Day Demand & Supply Trend Chart */}
              <div className="lg:col-span-5 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <h3 className="font-semibold text-foreground">
                    Tren Permintaan &amp; Pasokan (Ton/Hari)
                  </h3>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-info">
                      <span className="w-3.5 h-0.5 bg-info inline-block" />
                      Permintaan
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span className="w-3.5 h-0.5 bg-muted-foreground inline-block" />
                      Pasokan
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                      <span className="w-3.5 h-0.5 border-t-2 border-dashed border-primary inline-block" />
                      Proyeksi
                    </span>
                  </div>
                </div>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <ComposedChart
                      data={chartRows}
                      margin={{ top: 18, right: 8, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#64748B", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#E2E8F0" }}
                        minTickGap={30}
                      />
                      <YAxis
                        tick={{ fill: "#64748B", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={42}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#FFFFFF",
                          borderColor: "#E2E8F0",
                          borderRadius: "6px",
                          fontSize: "12px",
                          boxShadow: "none",
                        }}
                        formatter={(value, name) => {
                          const num =
                            typeof value === "number" ? value : Number(value);
                          if (!Number.isFinite(num)) return ["-", String(name)];
                          const mapName: Record<string, string> = {
                            demandTon: "Permintaan Aktual",
                            supplyTon: "Pasokan Aktual",
                            predictedDemandTon: "Proyeksi Permintaan",
                          };
                          return [
                            `${formatNumberId(num, 1)} ton`,
                            mapName[String(name)] ?? String(name),
                          ];
                        }}
                      />
                      {anchorLabel && (
                        <ReferenceLine
                          x={anchorLabel}
                          stroke="#CBD5E1"
                          strokeDasharray="4 4"
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="demandTon"
                        stroke="#1D4ED8"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="supplyTon"
                        stroke="#64748B"
                        strokeWidth={1.6}
                        dot={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="predictedDemandTon"
                        stroke="#15803D"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* BOTTOM HALF: Risk Intelligence (Fuzzy Logic + Mock API) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left 5 Cols: Aggregate Fuzzy Risk Factors */}
          <article className="lg:col-span-5 bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldAlert
                    className="w-4 h-4 text-primary"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-foreground">
                    Skor Risiko Rantai Pasok (Fuzzy Logic)
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Defuzzifikasi centroid 3 faktor dari feed cuaca &amp; pasar
                </p>
              </div>
              <Badge
                variant="secondary"
                className={`rounded-full text-xs shrink-0 ${aggMeta.badgeClass}`}
              >
                {formatNumberId(aggregateRisk.riskScore, 1)} • {aggMeta.label}
              </Badge>
            </div>

            {/* 3 Risk Factor Bars */}
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Risiko Cuaca (Rata-rata 6 Wilayah Jatim)
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {avgWeatherScore} / 100
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      avgWeatherScore >= 70
                        ? "bg-destructive"
                        : avgWeatherScore >= 45
                          ? "bg-warning"
                          : "bg-primary"
                    }`}
                    style={{ width: `${Math.min(100, avgWeatherScore)}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Volatilitas Harga Pasar (14 Hari)
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatPercentId(priceVolatilityPct, 1)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      priceVolatilityPct >= 20
                        ? "bg-destructive"
                        : priceVolatilityPct >= 10
                          ? "bg-warning"
                          : "bg-primary"
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round(priceVolatilityPct * 3))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    Tingkat Keterlambatan Logistik
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatPercentId(avgDelayPct, 1)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      avgDelayPct >= 20
                        ? "bg-destructive"
                        : avgDelayPct >= 10
                          ? "bg-warning"
                          : "bg-primary"
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round(avgDelayPct * 3))}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-sm border border-border bg-background p-3.5 flex flex-col gap-1.5 mt-auto">
              <p className="text-xs font-semibold text-foreground">
                Rekomendasi Mitigasi Fuzzy Engine
              </p>
              <p className="text-xs leading-5 text-on-surface-subtle">
                {aggregateRisk.recommendedAction}
              </p>
            </div>
          </article>

          {/* Right 7 Cols: Supplier Fuzzy Risk Table */}
          <article className="lg:col-span-7 bg-card border border-border rounded-lg overflow-hidden flex flex-col">
            <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Peta Skor Risiko Fuzzy per Pemasok
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Dihitung real-time dari cuaca wilayah sentra, volatilitas
                  komoditas, dan tingkat keterlambatan pemasok.
                </p>
              </div>
            </div>

            {/* Desktop Table (>= 768px) */}
            <div className="hidden md:block">
              <Table>
                <TableHeader className="bg-surface-subtle">
                  <TableRow className="border-border hover:bg-surface-subtle">
                    <TableHead className="text-xs font-medium text-on-surface-subtle">
                      Pemasok
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle">
                      Wilayah &amp; Hujan
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                      Skor Fuzzy
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle">
                      Faktor Pemicu Utama
                    </TableHead>
                    <TableHead className="text-xs font-medium text-on-surface-subtle">
                      Kategori
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {supplierRiskRows.map((row) => {
                    const meta = RISK_CATEGORY_META[row.evaluation.category];
                    return (
                      <TableRow
                        key={row.supplierId}
                        className="border-border hover:bg-surface-subtle/60"
                      >
                        <TableCell className="font-medium text-foreground">
                          {row.supplierName}
                        </TableCell>
                        <TableCell className="text-xs text-on-surface-subtle tabular-nums whitespace-nowrap">
                          {row.region} ({row.rainfallMm} mm)
                        </TableCell>
                        <TableCell
                          className={`text-right font-semibold tabular-nums ${meta.textClass}`}
                        >
                          {formatNumberId(row.evaluation.riskScore, 1)}
                        </TableCell>
                        <TableCell className="text-xs text-on-surface-subtle max-w-[260px] whitespace-normal">
                          {row.evaluation.primaryDrivers[0]}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={`rounded-full text-[11px] ${meta.badgeClass}`}
                          >
                            {row.evaluation.category}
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
              {supplierRiskRows.map((row) => {
                const meta = RISK_CATEGORY_META[row.evaluation.category];
                return (
                  <div key={row.supplierId} className="p-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {row.supplierName}
                      </span>
                      <Badge
                        variant="secondary"
                        className={`rounded-full text-[11px] tabular-nums shrink-0 ${meta.badgeClass}`}
                      >
                        Skor {formatNumberId(row.evaluation.riskScore, 1)} •{" "}
                        {row.evaluation.category}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {row.region} • Curah hujan {row.rainfallMm} mm • OTD{" "}
                      {formatPercentId(row.onTimeRate, 1)}
                    </p>
                    <p className="text-xs text-on-surface-subtle">
                      {row.evaluation.primaryDrivers[0]}
                    </p>
                  </div>
                );
              })}
            </div>
          </article>
        </section>
      </div>
    </AppShell>
  );
}
