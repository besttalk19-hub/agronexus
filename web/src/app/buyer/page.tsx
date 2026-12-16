"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Info,
  Plus,
  Sparkles,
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
import { CreateOrderDialog } from "@/components/buyer/CreateOrderDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  formatCompactIdr,
  formatDateId,
  formatIdr,
  formatNumberId,
  formatPercentId,
  formatShortDateId,
  PO_STATUS_META,
  RISK_CATEGORY_META,
} from "@/lib/format";
import type {
  Commodity,
  ForecastMetrics,
  ForecastPoint,
  InventoryEvaluationResult,
  PriceHistoryPoint,
  PublicUserAccount,
  PurchaseOrder,
  SupplierCatalog,
  SurplusListing,
  WeatherRiskFeed,
} from "@/types/agronexus";

interface ChartDatum {
  date: string;
  label: string;
  actualPrice: number | null;
  predictedPrice: number | null;
  confidenceRange: [number, number] | null;
}

interface PriorityAlertItem {
  id: string;
  badge: string;
  badgeClass: string;
  source: string;
  message: string;
  href: string;
  actionLabel: string;
}

export default function BuyerOverviewPage() {
  const [commodities, setCommodities] = useState<Commodity[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [catalogs, setCatalogs] = useState<SupplierCatalog[]>([]);
  const [inventoryEvals, setInventoryEvals] = useState<
    InventoryEvaluationResult[]
  >([]);
  const [weatherFeeds, setWeatherFeeds] = useState<WeatherRiskFeed[]>([]);
  const [extremeWeatherActive, setExtremeWeatherActive] = useState(false);
  const [surplusListings, setSurplusListings] = useState<SurplusListing[]>([]);
  const [historyPoints, setHistoryPoints] = useState<PriceHistoryPoint[]>([]);
  const [forecastPoints, setForecastPoints] = useState<ForecastPoint[]>([]);
  const [forecastMetrics, setForecastMetrics] = useState<ForecastMetrics[]>([]);
  const [priceSpikeActive, setPriceSpikeActive] = useState(false);

  const [selectedCommodityFilter, setSelectedCommodityFilter] =
    useState<string>("all");
  const [chartCommodityId, setChartCommodityId] = useState<string>("cmd-jagung");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDashboardData() {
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

        const [
          ordersRes,
          forecastsRes,
          inventoryRes,
          weatherRes,
          surplusRes,
          catalogsRes,
          commoditiesRes,
        ] = await Promise.all([
          fetch(`/api/orders?buyerOrgId=${encodeURIComponent(buyerOrgId)}`, {
            cache: "no-store",
          }),
          fetch("/api/forecasts", { cache: "no-store" }),
          fetch(`/api/inventory?orgId=${encodeURIComponent(buyerOrgId)}`, {
            cache: "no-store",
          }),
          fetch("/api/external/weather", { cache: "no-store" }),
          fetch("/api/surplus", { cache: "no-store" }),
          fetch("/api/catalogs", { cache: "no-store" }),
          fetch("/api/admin/commodities", { cache: "no-store" }),
        ]);

        const [
          ordersData,
          forecastsData,
          inventoryData,
          weatherData,
          surplusData,
          catalogsData,
          commoditiesData,
        ] = await Promise.all([
          ordersRes.json() as Promise<{ orders?: PurchaseOrder[] }>,
          forecastsRes.json() as Promise<{
            history?: PriceHistoryPoint[];
            forecasts?: ForecastPoint[];
            metrics?: ForecastMetrics[];
            priceSpikeActive?: boolean;
          }>,
          inventoryRes.json() as Promise<{
            evaluations?: InventoryEvaluationResult[];
          }>,
          weatherRes.json() as Promise<{
            feeds?: WeatherRiskFeed[];
            extremeWeatherActive?: boolean;
          }>,
          surplusRes.json() as Promise<{ listings?: SurplusListing[] }>,
          catalogsRes.json() as Promise<{ catalogs?: SupplierCatalog[] }>,
          commoditiesRes.json() as Promise<{ commodities?: Commodity[] }>,
        ]);

        if (!active) return;
        setOrders(ordersData.orders ?? []);
        setHistoryPoints(forecastsData.history ?? []);
        setForecastPoints(forecastsData.forecasts ?? []);
        setForecastMetrics(forecastsData.metrics ?? []);
        setPriceSpikeActive(Boolean(forecastsData.priceSpikeActive));
        setInventoryEvals(inventoryData.evaluations ?? []);
        setWeatherFeeds(weatherData.feeds ?? []);
        setExtremeWeatherActive(Boolean(weatherData.extremeWeatherActive));
        setSurplusListings(surplusData.listings ?? []);
        setCatalogs(catalogsData.catalogs ?? []);
        setCommodities(commoditiesData.commodities ?? []);
        setLoadError(null);
      } catch {
        if (active) {
          setLoadError(
            "Sebagian data dashboard gagal dimuat. Coba muat ulang halaman beberapa saat lagi."
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadDashboardData();
    return () => {
      active = false;
    };
  }, [refreshTick]);

  // Sync chart tab when top filter selects a specific commodity
  function handleCommodityFilterChange(value: string) {
    setSelectedCommodityFilter(value);
    if (value !== "all") {
      setChartCommodityId(value);
    }
  }

  const filteredOrders = useMemo(() => {
    if (selectedCommodityFilter === "all") return orders;
    return orders.filter((o) => o.commodityId === selectedCommodityFilter);
  }, [orders, selectedCommodityFilter]);

  const filteredCatalogs = useMemo(() => {
    if (selectedCommodityFilter === "all") return catalogs;
    return catalogs.filter((c) => c.commodityId === selectedCommodityFilter);
  }, [catalogs, selectedCommodityFilter]);

  // KPI calculations
  const activeOrdersCount = useMemo(
    () => filteredOrders.filter((o) => o.status !== "dievaluasi").length,
    [filteredOrders]
  );

  const awaitingConfirmationCount = useMemo(
    () => filteredOrders.filter((o) => o.status === "diajukan").length,
    [filteredOrders]
  );

  const totalProcurementValue = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + o.totalValue, 0),
    [filteredOrders]
  );

  const avgOnTimeRate = useMemo(() => {
    const source = filteredCatalogs.length > 0 ? filteredCatalogs : catalogs;
    if (source.length === 0) return 94.5;
    const sum = source.reduce((acc, c) => acc + c.onTimeRate, 0);
    return Math.round((sum / source.length) * 10) / 10;
  }, [filteredCatalogs, catalogs]);

  const supplyRiskEval = useMemo(() => {
    const avgWeather =
      weatherFeeds.length > 0
        ? weatherFeeds.reduce((acc, f) => acc + f.weatherRiskScore, 0) /
          weatherFeeds.length
        : 35;

    // Estimate recent price volatility from active commodity history
    const targetHistory = historyPoints.filter(
      (h) => h.commodityId === chartCommodityId
    );
    let volatilityPct = priceSpikeActive ? 22 : 7.5;
    if (targetHistory.length >= 14) {
      const recent = targetHistory.slice(-14).map((p) => p.actualPrice);
      const minP = Math.min(...recent);
      const maxP = Math.max(...recent);
      const computed = minP > 0 ? ((maxP - minP) / minP) * 100 : 8;
      volatilityPct = priceSpikeActive ? Math.max(20, computed + 12) : computed;
    }

    const delayRatePct = Math.max(0, 100 - avgOnTimeRate);
    return evaluateSupplyRisk(avgWeather, volatilityPct, delayRatePct);
  }, [weatherFeeds, historyPoints, chartCommodityId, avgOnTimeRate, priceSpikeActive]);

  // Build Recharts dataset: last 30 historical days + 14 forecast days
  const activeChartCommodity = useMemo(
    () => commodities.find((c) => c.id === chartCommodityId),
    [commodities, chartCommodityId]
  );

  const {
    chartData,
    activeMetric,
    latestPrice,
    anchorDateLabel,
    hasChartHistory,
  } = useMemo(() => {
    const hist = historyPoints
      .filter((h) => h.commodityId === chartCommodityId)
      .slice(-30);
    const fore = forecastPoints
      .filter((f) => f.commodityId === chartCommodityId)
      .slice(0, 14);
    const metric = forecastMetrics.find(
      (m) => m.commodityId === chartCommodityId
    );

    const rows: ChartDatum[] = hist.map((pt, idx) => {
      const isLastHist = idx === hist.length - 1;
      return {
        date: pt.date,
        label: formatShortDateId(pt.date),
        actualPrice: pt.actualPrice,
        predictedPrice: isLastHist ? pt.actualPrice : null,
        confidenceRange: isLastHist ? [pt.actualPrice, pt.actualPrice] : null,
      };
    });

    for (const fp of fore) {
      rows.push({
        date: fp.date,
        label: formatShortDateId(fp.date),
        actualPrice: null,
        predictedPrice: fp.predictedPrice,
        confidenceRange: [fp.lowerBound, fp.upperBound],
      });
    }

    const lastHist = hist[hist.length - 1];
    return {
      chartData: rows,
      activeMetric: metric,
      latestPrice: lastHist?.actualPrice ?? 0,
      anchorDateLabel: lastHist ? formatShortDateId(lastHist.date) : undefined,
      hasChartHistory: hist.length > 0,
    };
  }, [historyPoints, forecastPoints, forecastMetrics, chartCommodityId]);

  // Dynamic Priority Alerts
  const priorityAlerts = useMemo<PriorityAlertItem[]>(() => {
    const alerts: PriorityAlertItem[] = [];

    const criticalInv = inventoryEvals
      .filter((e) => e.status !== "aman")
      .sort((a, b) => a.daysOfCover - b.daysOfCover);

    if (criticalInv[0]) {
      const top = criticalInv[0];
      alerts.push({
        id: `inv-${top.item.id}`,
        badge: top.status === "kritis_susut" ? "Kritis Susut" : "Perlu Restock",
        badgeClass:
          top.status === "kritis_susut"
            ? "bg-error-container text-on-error-container border-0"
            : "bg-warning-container text-on-warning-container border-0",
        source: "Inventori",
        message: `${top.item.commodityName}: stok ${formatNumberId(top.item.currentStockTon, 1)} ton (tahan ${formatNumberId(top.daysOfCover, 1)} hari, Safety Stock ${formatNumberId(top.safetyStockTon, 1)} ton).`,
        href: "/buyer/inventory",
        actionLabel: "Kelola Stok",
      });
    }

    const worstWeather = [...weatherFeeds].sort(
      (a, b) => b.weatherRiskScore - a.weatherRiskScore
    )[0];
    if (worstWeather) {
      alerts.push({
        id: `weather-${worstWeather.region}`,
        badge: extremeWeatherActive
          ? "Cuaca Ekstrem"
          : worstWeather.weatherRiskScore >= 55
            ? "Risiko Kirim"
            : "Pantauan Cuaca",
        badgeClass:
          worstWeather.weatherRiskScore >= 70
            ? "bg-error-container text-on-error-container border-0"
            : "bg-warning-container text-on-warning-container border-0",
        source: `Cuaca ${worstWeather.region}`,
        message: worstWeather.alertMessage,
        href: "/buyer/analytics",
        actionLabel: "Lihat Risiko",
      });
    }

    const bestSurplus = surplusListings
      .filter((s) => s.status === "tersedia")
      .sort(
        (a, b) =>
          (b.normalPricePerKg - b.surplusPricePerKg) / b.normalPricePerKg -
          (a.normalPricePerKg - a.surplusPricePerKg) / a.normalPricePerKg
      )[0];

    if (bestSurplus) {
      const discountPct = Math.round(
        ((bestSurplus.normalPricePerKg - bestSurplus.surplusPricePerKg) /
          bestSurplus.normalPricePerKg) *
          100
      );
      alerts.push({
        id: `surplus-${bestSurplus.id}`,
        badge: `Diskon ${discountPct}%`,
        badgeClass: "bg-primary-container text-on-primary-container border-0",
        source: "Bursa Surplus",
        message: `Tersedia ${formatNumberId(bestSurplus.volumeTon, 1)} ton ${bestSurplus.commodityName} (${bestSurplus.sellerName}) pada ${formatIdr(bestSurplus.surplusPricePerKg)}/kg.`,
        href: "/buyer/inventory",
        actionLabel: "Serap Surplus",
      });
    }

    return alerts;
  }, [inventoryEvals, weatherFeeds, extremeWeatherActive, surplusListings]);

  const riskMeta = RISK_CATEGORY_META[supplyRiskEval.category];
  const recentOrders = filteredOrders.slice(0, 6);

  return (
    <AppShell
      role="buyer"
      title="Ringkasan Pengadaan"
      subtitle="Portal Pembeli • Evaluasi KPI pengadaan, proyeksi harga, dan peringatan prioritas"
      headerAction={
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <Select
              value={selectedCommodityFilter}
              onValueChange={handleCommodityFilterChange}
            >
              <SelectTrigger
                aria-label="Filter Komoditas"
                className="h-9 w-[190px] rounded-sm bg-card border-border text-xs"
              >
                <SelectValue placeholder="Semua Komoditas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Komoditas</SelectItem>
                {commodities.map((cmd) => (
                  <SelectItem key={cmd.id} value={cmd.id}>
                    {cmd.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            onClick={() => setCreateOrderOpen(true)}
            className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Buat RFQ / PO</span>
          </Button>
        </div>
      }
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-4">
        {/* Mobile Commodity Filter */}
        <div className="sm:hidden">
          <Select
            value={selectedCommodityFilter}
            onValueChange={handleCommodityFilterChange}
          >
            <SelectTrigger
              aria-label="Filter Komoditas"
              className="h-9 w-full rounded-sm bg-card border-border text-xs"
            >
              <SelectValue placeholder="Semua Komoditas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Komoditas</SelectItem>
              {commodities.map((cmd) => (
                <SelectItem key={cmd.id} value={cmd.id}>
                  {cmd.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Load Error Banner */}
        {loadError && (
          <div className="rounded-lg border border-destructive/30 bg-error-container px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-on-error-container">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Active Mock Simulation Banner */}
        {(extremeWeatherActive || priceSpikeActive) && (
          <div className="rounded-lg border border-destructive/30 bg-error-container px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-on-error-container">
            <div className="flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Simulasi Gangguan Mock API Aktif:{" "}
                {[
                  extremeWeatherActive ? "Cuaca Ekstrem Jawa Timur" : null,
                  priceSpikeActive ? "Lonjakan Harga Pasar +20%" : null,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
            </div>
            <Link
              href="/buyer/analytics"
              className="font-semibold underline underline-offset-4"
            >
              Analisis Dampak Risiko
            </Link>
          </div>
        )}

        {/* Row 1: 4 KPI Cards */}
        <section
          aria-label="Indikator Kinerja Utama"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
        >
          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              PO Aktif
            </span>
            <div>
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : activeOrdersCount}
              </p>
              <p className="text-xs text-on-surface-subtle mt-1 tabular-nums">
                {awaitingConfirmationCount} menunggu konfirmasi
              </p>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Total Nilai Pengadaan
            </span>
            <div>
              <p className="text-xl lg:text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : formatCompactIdr(totalProcurementValue)}
              </p>
              <p className="text-xs text-on-surface-subtle mt-1 tabular-nums">
                {formatIdr(totalProcurementValue)} ({filteredOrders.length} PO)
              </p>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Rata-rata Ketepatan Kirim (OTD)
            </span>
            <div>
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading ? "—" : formatPercentId(avgOnTimeRate, 1)}
              </p>
              <p className="text-xs text-primary font-medium mt-1">
                Target SLA: &ge; 90,0%
              </p>
            </div>
          </article>

          <article className="bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Indeks Risiko Pasokan (Fuzzy)
            </span>
            <div className="flex flex-col items-start gap-1.5">
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {isLoading
                  ? "—"
                  : `${formatNumberId(supplyRiskEval.riskScore, 1)} / 100`}
              </p>
              <Badge
                variant="secondary"
                className={`rounded-full text-[11px] ${riskMeta.badgeClass}`}
              >
                {riskMeta.label}
              </Badge>
            </div>
          </article>
        </section>

        {/* Row 2: Split 65/35 — Recharts Forecast + Priority Alerts */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left 8 Cols: Price Trend & Forecast */}
          <article className="lg:col-span-8 bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
            <div className="flex flex-col gap-3 border-b border-border pb-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Tren &amp; Prediksi Harga Komoditas
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    {!isLoading && !hasChartHistory ? (
                      <Badge
                        variant="secondary"
                        className="rounded-full bg-warning-container text-on-warning-container border-0 text-[11px]"
                      >
                        Cold Start (0 hari historis)
                      </Badge>
                    ) : (
                      <>
                        {activeMetric && (
                          <Badge
                            variant="outline"
                            className="rounded-full border-border text-[11px] font-medium text-on-surface-subtle tabular-nums"
                          >
                            MAE: {formatIdr(activeMetric.mae)}/kg
                          </Badge>
                        )}
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-surface-subtle text-on-surface-subtle border-0 text-[11px]"
                        >
                          {activeMetric?.modelName?.includes("CSV")
                            ? "Data CSV Aktual"
                            : "Data Sintetis"}
                        </Badge>
                        {activeMetric && (
                          <span className="text-xs text-muted-foreground">
                            {activeMetric.modelName}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-[11px] text-muted-foreground">
                    {hasChartHistory ? "Harga Terkini" : "Harga Referensi"}
                  </p>
                  <p className="text-base font-semibold text-foreground tabular-nums">
                    {latestPrice > 0
                      ? `${formatIdr(latestPrice)}/kg`
                      : activeChartCommodity
                        ? `${formatIdr(activeChartCommodity.referencePricePerKg)}/${activeChartCommodity.unit}`
                        : "—"}
                  </p>
                </div>
              </div>

              {/* Commodity Switcher Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {commodities.map((cmd) => {
                  const active = chartCommodityId === cmd.id;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => setChartCommodityId(cmd.id)}
                      className={`px-3 py-1.5 rounded-sm text-xs font-medium whitespace-nowrap border transition-colors ${
                        active
                          ? "bg-primary-container text-on-primary-container border-primary/25"
                          : "bg-background text-on-surface-subtle border-border hover:bg-surface-subtle hover:text-foreground"
                      }`}
                    >
                      {cmd.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chart Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-on-surface-subtle">
                  <span className="w-4 h-0.5 bg-foreground inline-block" />
                  <span>Historis 30 Hari</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-primary font-medium">
                  <span className="w-4 h-0.5 border-t-2 border-dashed border-primary inline-block" />
                  <span>Proyeksi 14 Hari</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="w-3 h-3 rounded-xs bg-primary-container border border-primary/20 inline-block" />
                  <span>Interval Kepercayaan</span>
                </span>
              </div>
              <Link
                href="/buyer/analytics"
                className="text-xs font-medium text-primary hover:text-primary-hover inline-flex items-center gap-1"
              >
                <span>Lihat 90 Hari</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Recharts ComposedChart or Cold Start Card */}
            <div className="min-h-[260px] w-full">
              {isLoading ? (
                <div className="h-[260px] flex items-center justify-center text-xs text-muted-foreground">
                  Memuat data grafik harga...
                </div>
              ) : hasChartHistory && chartData.length > 0 ? (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <ComposedChart
                      data={chartData}
                      margin={{ top: 24, right: 12, left: 6, bottom: 4 }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#64748B", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "#E2E8F0" }}
                        minTickGap={24}
                      />
                      <YAxis
                        tick={{ fill: "#64748B", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        width={58}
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
                              "Rentang Prediksi",
                            ];
                          }
                          const num =
                            typeof value === "number" ? value : Number(value);
                          if (!Number.isFinite(num)) return ["-", String(name)];
                          const label =
                            name === "actualPrice"
                              ? "Harga Aktual"
                              : "Prediksi Harga";
                          return [`${formatIdr(num)}/kg`, label];
                        }}
                      />
                      {anchorDateLabel && (
                        <ReferenceLine
                          x={anchorDateLabel}
                          stroke="#CBD5E1"
                          strokeDasharray="4 4"
                          label={{
                            value: "Hari Ini",
                            position: "top",
                            fill: "#0F172A",
                            fontSize: 11,
                          }}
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
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="predictedPrice"
                        stroke="#15803D"
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        dot={false}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-background p-5 flex flex-col justify-between gap-4 min-h-[260px]">
                  <div className="flex items-start gap-3">
                    <span className="w-9 h-9 rounded-sm bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                      <Info className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-sm font-semibold text-foreground">
                        Data Historis Belum Tersedia (Cold Start)
                      </h3>
                      <p className="text-xs leading-5 text-on-surface-subtle max-w-prose">
                        Komoditas ini sudah aktif untuk pencarian mitra (Smart
                        Business Matching), katalog supplier, dan transaksi PO.
                        Modul Prediksi Harga (Time Series Forecasting) akan
                        aktif otomatis setelah Admin mengunggah data historis
                        CSV (minimal 14 hari) atau data transaksi harian
                        terkumpul.
                      </p>
                    </div>
                  </div>
                  <div className="rounded-sm border border-border bg-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <p className="text-muted-foreground">
                        Harga Referensi Saat Ini (
                        {activeChartCommodity?.name ?? "Komoditas"})
                      </p>
                      <p className="text-base font-semibold text-foreground tabular-nums mt-0.5">
                        {activeChartCommodity
                          ? `${formatIdr(activeChartCommodity.referencePricePerKg)}/${activeChartCommodity.unit}`
                          : "—"}
                      </p>
                    </div>
                    <Link
                      href="/buyer/matching"
                      className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium"
                    >
                      <span>Cari Mitra Pemasok</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </article>

          {/* Right 4 Cols: Priority Alerts */}
          <article className="lg:col-span-4 bg-card border border-border rounded-lg p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="text-base font-semibold text-foreground">
                Peringatan Prioritas
              </h2>
              <Badge
                variant="secondary"
                className="rounded-full bg-surface-subtle text-on-surface-subtle border-0 text-xs tabular-nums"
              >
                {priorityAlerts.length}
              </Badge>
            </div>

            <div className="flex flex-col divide-y divide-border flex-1">
              {priorityAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant="secondary"
                      className={`rounded-full text-[11px] ${alert.badgeClass}`}
                    >
                      {alert.badge}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      {alert.source.startsWith("Cuaca") ? (
                        <CloudRain className="w-3 h-3" aria-hidden="true" />
                      ) : alert.source === "Bursa Surplus" ? (
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      )}
                      {alert.source}
                    </span>
                  </div>
                  <p className="text-[13px] leading-5 text-foreground">
                    {alert.message}
                  </p>
                  <Link
                    href={alert.href}
                    className="text-xs font-medium text-primary hover:text-primary-hover inline-flex items-center gap-1 self-start"
                  >
                    <span>{alert.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </article>
        </section>

        {/* Row 3: Recent Purchase Orders (Table Desktop / Stacked Cards Mobile) */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Purchase Order Terbaru
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Menampilkan {recentOrders.length} transaksi terbaru dari total{" "}
                {filteredOrders.length} PO
              </p>
            </div>
            <Link
              href="/buyer/procurement"
              className="text-xs font-medium text-primary hover:text-primary-hover inline-flex items-center gap-1"
            >
              <span>Kelola Semua di Pengadaan &amp; PO</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2.5">
              <p className="text-sm font-semibold text-foreground">
                Belum ada Purchase Order untuk organisasi Anda
              </p>
              <p className="text-xs text-muted-foreground max-w-md">
                Cari pemasok terverifikasi melalui Smart Business Matching atau
                ajukan PO baru langsung dari tombol di bawah.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                <Button
                  type="button"
                  onClick={() => setCreateOrderOpen(true)}
                  className="h-9 px-3.5 rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buat RFQ / PO</span>
                </Button>
                <Link
                  href="/buyer/matching"
                  className="inline-flex items-center justify-center h-9 px-3.5 rounded-sm border border-border bg-card hover:bg-surface-subtle text-foreground text-xs font-medium"
                >
                  Cari Mitra Pemasok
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
                        Nomor PO
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Pemasok
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Komoditas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Volume
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle text-right">
                        Total Tagihan PO
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Target Tiba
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
                    {recentOrders.map((po) => {
                      const statusMeta = PO_STATUS_META[po.status];
                      return (
                        <TableRow
                          key={po.id}
                          className="border-border hover:bg-surface-subtle/60"
                        >
                          <TableCell className="font-medium text-foreground tabular-nums">
                            {po.poNumber}
                          </TableCell>
                          <TableCell className="text-foreground">
                            {po.supplierName}
                          </TableCell>
                          <TableCell className="text-on-surface-subtle">
                            {po.commodityName} ({po.grade})
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumberId(po.volumeTon, 1)} ton
                          </TableCell>
                          <TableCell className="text-right font-medium text-foreground tabular-nums">
                            <span>{formatIdr(po.grandTotal)}</span>
                            <span className="block text-[11px] font-normal text-muted-foreground">
                              Subtotal {formatIdr(po.totalValue)} + Admin{" "}
                              {formatIdr(po.adminFee)}
                            </span>
                          </TableCell>
                          <TableCell className="text-on-surface-subtle tabular-nums">
                            {formatDateId(po.targetDate)}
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
                            <Link
                              href={`/buyer/procurement?poId=${po.id}`}
                              className="text-xs font-medium text-primary hover:text-primary-hover"
                            >
                              Lacak
                            </Link>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards (< 768px) */}
              <div className="md:hidden flex flex-col divide-y divide-border">
                {recentOrders.map((po) => {
                  const statusMeta = PO_STATUS_META[po.status];
                  return (
                    <div key={po.id} className="p-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {po.poNumber}
                        </span>
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-foreground">
                        {po.supplierName}
                      </p>
                      <p className="text-xs text-on-surface-subtle tabular-nums">
                        {po.commodityName} ({po.grade}) •{" "}
                        {formatNumberId(po.volumeTon, 1)} ton • Target{" "}
                        {formatDateId(po.targetDate)}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <div className="tabular-nums">
                          <span className="text-sm font-semibold text-foreground block">
                            {formatIdr(po.grandTotal)}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            Subtotal {formatIdr(po.totalValue)} + Admin{" "}
                            {formatIdr(po.adminFee)}
                          </span>
                        </div>
                        <Link
                          href={`/buyer/procurement?poId=${po.id}`}
                          className="text-xs font-medium text-primary hover:text-primary-hover inline-flex items-center gap-1"
                        >
                          <span>Lacak PO</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      <CreateOrderDialog
        open={createOrderOpen}
        onOpenChange={setCreateOrderOpen}
        catalogs={catalogs}
        onCreated={() => {
          setRefreshTick((n) => n + 1);
        }}
      />
    </AppShell>
  );
}
