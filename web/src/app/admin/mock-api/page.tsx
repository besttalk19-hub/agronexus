"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  CloudRain,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTimeId, formatIdr } from "@/lib/format";
import type {
  AuditLogEntry,
  ExternalCommodityPriceFeed,
  MockSimulationState,
  UserRole,
  WeatherRiskFeed,
} from "@/types/agronexus";

const ROLE_FILTER_OPTIONS: { value: "all" | UserRole; label: string }[] = [
  { value: "all", label: "Semua Peran" },
  { value: "buyer", label: "Pembeli" },
  { value: "supplier", label: "Supplier" },
  { value: "admin", label: "Admin" },
];

const ROLE_BADGE_META: Record<UserRole, { label: string; badgeClass: string }> = {
  buyer: {
    label: "Pembeli",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
  },
  supplier: {
    label: "Supplier",
    badgeClass: "bg-info-container text-on-info-container border-0",
  },
  admin: {
    label: "Admin",
    badgeClass: "bg-warning-container text-on-warning-container border-0",
  },
};

const ACTION_LABELS: Record<string, string> = {
  USER_LOGIN: "Login Akun",
  USER_LOGOUT: "Logout Sesi",
  REGISTER_ORGANIZATION: "Daftar Organisasi Baru",
  QUEUE_ORGANIZATION_VERIFICATION: "Antrean Verifikasi Mitra",
  APPROVE_ORGANIZATION: "Setujui Verifikasi Mitra",
  REJECT_ORGANIZATION: "Tolak Verifikasi Mitra",
  CREATE_COMMODITY: "Tambah Master Komoditas",
  CREATE_PURCHASE_ORDER: "Buat Purchase Order",
  CONFIRM_PURCHASE_ORDER: "Konfirmasi PO",
  UPDATE_SHIPMENT: "Update Pengiriman Mandiri",
  CONFIRM_GOODS_RECEIPT: "Konfirmasi Goods Receipt",
  UPDATE_PURCHASE_ORDER: "Update Purchase Order",
  CREATE_SURPLUS_LISTING: "Publikasi Surplus",
  CLAIM_SURPLUS: "Pembelian Bursa Surplus",
  UPDATE_INVENTORY: "Update Stok Gudang",
  CREATE_CATALOG: "Tambah Katalog Produk",
  UPDATE_CATALOG: "Update Katalog Pemasok",
  UPLOAD_HISTORICAL_CSV: "Unggah CSV Data Historis",
  UPDATE_MOCK_SIMULATION: "Ubah Simulasi Mock API",
  RESET_MOCK_SIMULATION: "Reset Mock API Normal",
};

export default function AdminMockApiAuditPage() {
  const [simState, setSimState] = useState<MockSimulationState>({
    extremeWeatherActive: false,
    priceSpikeActive: false,
    updatedAt: "",
  });
  const [weatherFeeds, setWeatherFeeds] = useState<WeatherRiskFeed[]>([]);
  const [priceFeeds, setPriceFeeds] = useState<ExternalCommodityPriceFeed[]>(
    []
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isToggling, setIsToggling] = useState(false);

  // Audit Log Filters
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [ctrlRes, weatherRes, priceRes, auditRes] = await Promise.all([
        fetch("/api/admin/mock-control", { cache: "no-store" }),
        fetch("/api/external/weather", { cache: "no-store" }),
        fetch("/api/external/prices", { cache: "no-store" }),
        fetch("/api/admin/audit-logs", { cache: "no-store" }),
      ]);

      const [ctrlData, weatherData, priceData, auditData] = await Promise.all([
        ctrlRes.json() as Promise<{ state?: MockSimulationState }>,
        weatherRes.json() as Promise<{ feeds?: WeatherRiskFeed[] }>,
        priceRes.json() as Promise<{ prices?: ExternalCommodityPriceFeed[] }>,
        auditRes.json() as Promise<{ logs?: AuditLogEntry[] }>,
      ]);

      if (ctrlData.state) setSimState(ctrlData.state);
      setWeatherFeeds(weatherData.feeds ?? []);
      setPriceFeeds(priceData.prices ?? []);
      setAuditLogs(auditData.logs ?? []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function updateMockControl(patch: {
    extremeWeatherActive?: boolean;
    priceSpikeActive?: boolean;
    reset?: boolean;
  }) {
    setIsToggling(true);
    setErrorMsg(null);
    setFeedbackMsg(null);

    try {
      const res = await fetch("/api/admin/mock-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = (await res.json()) as {
        state?: MockSimulationState;
        message?: string;
        error?: string;
      };
      if (!res.ok || !payload.state) {
        setErrorMsg(payload.error || "Gagal memperbarui kontrol Mock API.");
        return;
      }

      setSimState(payload.state);
      setFeedbackMsg(
        payload.message || "Status simulasi Mock API berhasil diperbarui."
      );
      await loadAll();
    } catch {
      setErrorMsg("Gagal terhubung ke server kontrol Mock API.");
    } finally {
      setIsToggling(false);
    }
  }

  const peakWeather = useMemo(() => {
    if (weatherFeeds.length === 0) return null;
    return [...weatherFeeds].sort((a, b) => b.rainfallMm - a.rainfallMm)[0];
  }, [weatherFeeds]);

  const jagungFeed = useMemo(
    () => priceFeeds.find((p) => p.commodityId === "cmd-jagung") ?? priceFeeds[0],
    [priceFeeds]
  );

  const cabaiFeed = useMemo(
    () => priceFeeds.find((p) => p.commodityId === "cmd-cabai") ?? priceFeeds[1],
    [priceFeeds]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (roleFilter !== "all" && log.actorRole !== roleFilter) {
        return false;
      }
      if (!q) return true;
      const actionReadable = (ACTION_LABELS[log.action] ?? log.action).toLowerCase();
      return (
        log.actorName.toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        actionReadable.includes(q) ||
        log.entityId.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, roleFilter, searchQuery]);

  return (
    <AppShell
      role="admin"
      title="Kontrol Mock API & Audit Log"
      subtitle="Portal Admin • Pemicu skenario gangguan demo & pencatatan kepatuhan UU PDP"
      headerAction={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => loadAll()}
            className="h-9 px-3 rounded-sm border-border bg-card text-xs font-medium gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Muat Ulang</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isToggling}
            onClick={() => updateMockControl({ reset: true })}
            className="h-9 px-3.5 rounded-sm border-border bg-card text-xs font-medium gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset ke Data Normal</span>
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

        {/* SECTION 1: Panel Kontrol Mock API & Pemicu Skenario Demo */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3.5">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Panel Kontrol Mock API &amp; Pemicu Skenario Demo
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Status adapter data eksternal sintetis yang langsung terhubung
                  ke dashboard risiko dan proyeksi harga Pembeli.
                </p>
              </div>
            </div>
            {simState.updatedAt && (
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Pembaruan terakhir: {formatDateTimeId(simState.updatedAt)}
              </span>
            )}
          </div>

          {/* 2 Adapter Status Cards with Live Data Preview */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <article className="rounded-sm border border-border bg-background p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-sm bg-card border border-border text-primary flex items-center justify-center shrink-0">
                    <CloudRain className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Mock API Cuaca
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono">
                      /api/external/weather
                    </p>
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className={`rounded-full text-[11px] ${
                    simState.extremeWeatherActive
                      ? "bg-error-container text-on-error-container border-0"
                      : "bg-primary-container text-on-primary-container border-0"
                  }`}
                >
                  {simState.extremeWeatherActive
                    ? "Simulasi Ekstrem"
                    : "Aktif — Normal"}
                </Badge>
              </div>

              <div className="rounded-sm border border-border bg-card p-3 text-xs flex flex-col gap-1">
                {peakWeather ? (
                  <>
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-muted-foreground">
                        Curah Hujan Tertinggi ({peakWeather.region})
                      </span>
                      <strong
                        className={
                          peakWeather.weatherRiskScore >= 70
                            ? "text-destructive"
                            : "text-foreground"
                        }
                      >
                        {peakWeather.rainfallMm} mm • Skor{" "}
                        {peakWeather.weatherRiskScore}/100
                      </strong>
                    </div>
                    <p className="text-[11px] text-on-surface-subtle">
                      Kondisi: {peakWeather.condition}. {peakWeather.alertMessage}
                    </p>
                  </>
                ) : (
                  <p className="text-muted-foreground">
                    Memuat preview live cuaca...
                  </p>
                )}
              </div>
            </article>

            <article className="rounded-sm border border-border bg-background p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-sm bg-card border border-border text-primary flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Mock API Harga Pasar
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono">
                      /api/external/prices
                    </p>
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className={`rounded-full text-[11px] ${
                    simState.priceSpikeActive
                      ? "bg-error-container text-on-error-container border-0"
                      : "bg-primary-container text-on-primary-container border-0"
                  }`}
                >
                  {simState.priceSpikeActive
                    ? "Lonjakan +20%"
                    : "Aktif — Normal"}
                </Badge>
              </div>

              <div className="rounded-sm border border-border bg-card p-3 text-xs flex flex-col gap-1.5 tabular-nums">
                {jagungFeed ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {jagungFeed.name}
                      </span>
                      <span className="font-semibold text-foreground">
                        {formatIdr(jagungFeed.currentReferencePricePerKg)}/kg{" "}
                        {jagungFeed.changePct > 0 && (
                          <span className="text-destructive">
                            (+{jagungFeed.changePct}%)
                          </span>
                        )}
                      </span>
                    </div>
                    {cabaiFeed && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">
                          {cabaiFeed.name}
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatIdr(cabaiFeed.currentReferencePricePerKg)}/kg{" "}
                          {cabaiFeed.changePct > 0 && (
                            <span className="text-destructive">
                              (+{cabaiFeed.changePct}%)
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-muted-foreground">
                    Memuat preview live harga pasar...
                  </p>
                )}
              </div>
            </article>
          </div>

          {/* Quick Demo Scenario Triggers */}
          <div className="pt-4 border-t border-border flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Pemicu Skenario Demo Cepat
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  isToggling ||
                  (!simState.extremeWeatherActive && !simState.priceSpikeActive)
                }
                onClick={() => updateMockControl({ reset: true })}
                className="h-8 px-3 rounded-sm border-border text-xs gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset ke Data Normal</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-sm border border-border bg-background p-4 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <label
                    htmlFor="switch-weather"
                    className="text-sm font-semibold text-foreground cursor-pointer"
                  >
                    Simulasi Cuaca Ekstrem Jawa Timur
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Menaikkan curah hujan &amp; skor risiko cuaca di 5 wilayah
                    sentra pertanian (80–96/100).
                  </p>
                </div>
                <Switch
                  id="switch-weather"
                  checked={simState.extremeWeatherActive}
                  disabled={isToggling}
                  onCheckedChange={(checked) =>
                    updateMockControl({ extremeWeatherActive: checked })
                  }
                />
              </div>

              <div className="rounded-sm border border-border bg-background p-4 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <label
                    htmlFor="switch-price"
                    className="text-sm font-semibold text-foreground cursor-pointer"
                  >
                    Simulasi Lonjakan Harga +20%
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Menaikkan seluruh harga referensi pasar dan proyeksi 30 hari
                    sebesar +20% secara real-time.
                  </p>
                </div>
                <Switch
                  id="switch-price"
                  checked={simState.priceSpikeActive}
                  disabled={isToggling}
                  onCheckedChange={(checked) =>
                    updateMockControl({ priceSpikeActive: checked })
                  }
                />
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Audit Log Keamanan & Aktivitas Data — Kepatuhan UU PDP */}
        <section className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <Shield
                className="w-4 h-4 text-primary mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Audit Log Keamanan &amp; Aktivitas Data — Kepatuhan UU PDP
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Pencatatan kronologis seluruh transaksi, verifikasi mitra,
                  akses sesi, dan perubahan konfigurasi ({filteredLogs.length}{" "}
                  entri).
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari aktor atau aktivitas..."
                  className="h-9 pl-8 w-full sm:w-[220px] rounded-sm bg-card border-border text-xs"
                />
              </div>

              <div className="inline-flex bg-background border border-border p-1 rounded-sm overflow-x-auto">
                {ROLE_FILTER_OPTIONS.map((opt) => {
                  const active = roleFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRoleFilter(opt.value)}
                      className={`px-2.5 py-1 rounded-xs text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? "bg-primary-container text-on-primary-container"
                          : "text-on-surface-subtle hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Memuat catatan Audit Log...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              Tidak ditemukan catatan aktivitas yang sesuai pencarian/filter.
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader className="bg-surface-subtle">
                    <TableRow className="border-border hover:bg-surface-subtle">
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Timestamp
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Aktor &amp; Entitas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Peran
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Aktivitas
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Detail
                      </TableHead>
                      <TableHead className="text-xs font-medium text-on-surface-subtle">
                        Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.map((log) => {
                      const roleMeta = ROLE_BADGE_META[log.actorRole];
                      const actionTitle =
                        ACTION_LABELS[log.action] ?? log.action;
                      return (
                        <TableRow
                          key={log.id}
                          className="border-border hover:bg-surface-subtle/60"
                        >
                          <TableCell className="align-top text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                            {formatDateTimeId(log.timestamp)}
                          </TableCell>
                          <TableCell className="align-top">
                            <p className="text-xs font-semibold text-foreground">
                              {log.actorName}
                            </p>
                            <p className="text-[11px] text-muted-foreground font-mono">
                              {log.entityType}:{log.entityId}
                            </p>
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge
                              variant="secondary"
                              className={`rounded-full text-[10px] ${roleMeta.badgeClass}`}
                            >
                              {roleMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="align-top text-xs font-medium text-foreground whitespace-nowrap">
                            {actionTitle}
                          </TableCell>
                          <TableCell className="align-top text-xs text-on-surface-subtle max-w-[340px] whitespace-normal">
                            {log.summary}
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge
                              variant="secondary"
                              className="rounded-full bg-primary-container text-on-primary-container border-0 text-[10px]"
                            >
                              Berhasil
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
                {filteredLogs.map((log) => {
                  const roleMeta = ROLE_BADGE_META[log.actorRole];
                  const actionTitle = ACTION_LABELS[log.action] ?? log.action;
                  return (
                    <div key={log.id} className="p-4 flex flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {actionTitle}
                        </span>
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[10px] shrink-0 ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {log.actorName} • {formatDateTimeId(log.timestamp)}
                      </p>
                      <p className="text-xs text-on-surface-subtle leading-5">
                        {log.summary}
                      </p>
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
