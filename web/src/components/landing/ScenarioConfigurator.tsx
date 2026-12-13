"use client";

import { useMemo, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import {
  BUSINESS_ROLES,
  COMMODITY_FINISHES,
  OPTIMIZATION_MODES,
  type BusinessRoleOption,
  type CommodityFinish,
  type OptimizationMode,
} from "@/data/landing-data";

export interface ConfiguredScenarioSummary {
  roleId: BusinessRoleOption["id"];
  roleLabel: string;
  commodityName: string;
  volumeTons: number;
  optimizationLabel: string;
  monthlySavingLabel: string;
}

interface ScenarioConfiguratorProps {
  onApplyScenario: (summary: ConfiguredScenarioSummary) => void;
}

function formatRupiahMillions(amountRp: number): string {
  if (amountRp >= 1_000_000_000) {
    return `Rp ${(amountRp / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  return `Rp ${Math.round(amountRp / 1_000_000).toLocaleString("id-ID")} Jt`;
}

export function ScenarioConfigurator({
  onApplyScenario,
}: ScenarioConfiguratorProps) {
  const [commodityId, setCommodityId] = useState<string>(
    COMMODITY_FINISHES[0].id
  );
  const [roleId, setRoleId] =
    useState<BusinessRoleOption["id"]>("agroindustri");
  const [volumeTons, setVolumeTons] = useState<number>(450);
  const [modeId, setModeId] = useState<OptimizationMode["id"]>("lp");

  const commodity: CommodityFinish =
    COMMODITY_FINISHES.find((c) => c.id === commodityId) ??
    COMMODITY_FINISHES[0];
  const role: BusinessRoleOption =
    BUSINESS_ROLES.find((r) => r.id === roleId) ?? BUSINESS_ROLES[2];
  const mode: OptimizationMode =
    OPTIMIZATION_MODES.find((m) => m.id === modeId) ?? OPTIMIZATION_MODES[0];

  const projection = useMemo(() => {
    const monthlySpendRp = volumeTons * 1000 * commodity.basePricePerKg;
    const efficiencyPct = Math.min(
      22,
      role.efficiencyMultiplier * mode.costBonus * 100
    );
    const monthlySavingRp = monthlySpendRp * (efficiencyPct / 100);
    const safetyStockTons = Math.max(
      8,
      Math.round(volumeTons * mode.safetyStockMultiplier)
    );
    const reducedSpoilagePct = Math.max(
      1.4,
      Number((commodity.typicalSpoilagePct * mode.spoilageFactor).toFixed(1))
    );
    const supplierSplit =
      mode.id === "lp"
        ? [52, 31, 17]
        : mode.id === "fuzzy"
          ? [38, 34, 28]
          : [44, 33, 23];

    return {
      monthlySpendRp,
      efficiencyPct: efficiencyPct.toFixed(1).replace(".", ","),
      monthlySavingLabel: formatRupiahMillions(monthlySavingRp),
      safetyStockTons,
      reducedSpoilagePct: reducedSpoilagePct.toFixed(1).replace(".", ","),
      supplierSplit,
    };
  }, [commodity, role, mode, volumeTons]);

  const handleReset = () => {
    setCommodityId(COMMODITY_FINISHES[0].id);
    setRoleId("agroindustri");
    setVolumeTons(450);
    setModeId("lp");
  };

  return (
    <section
      id="konfigurator"
      className="bg-white text-[#0F1712] py-20 lg:py-28 border-t border-[#E2E6E0]"
    >
      <div className="max-w-[1280px] mx-auto px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-10 border-b border-[#E2E6E0]">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#15803D] mb-2">
              Konfigurator Skenario · Kalibrasi Komoditas &amp; Digital Twin
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#0F1712] text-balance">
              Rancang Arsitektur Pengadaan Sesuai Komoditas Anda
            </h2>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#4F5E55] hover:text-[#0F1712] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Parameter</span>
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left: Interactive Configurator Controls */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            {/* 1. Commodity Material / Finish Swatches */}
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-3">
                <span className="text-sm font-semibold text-[#0F1712]">
                  01. Pilih Komoditas Utama
                </span>
                <span className="text-xs text-[#5E6D64] font-mono">
                  {commodity.grade}
                </span>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                role="radiogroup"
                aria-label="Pilih komoditas utama"
              >
                {COMMODITY_FINISHES.map((item) => {
                  const selected = item.id === commodity.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCommodityId(item.id)}
                      className={`p-3.5 rounded-lg border text-left transition-colors duration-150 flex items-center gap-3 cursor-pointer ${
                        selected
                          ? "border-[#0F1712] bg-[#F6F7F4]"
                          : "border-[#DCE1DA] bg-white hover:border-[#A4B3A8]"
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-full shrink-0 border border-black/15"
                        style={{
                          background: `linear-gradient(135deg, ${item.swatchHex} 0%, ${item.accentHex} 100%)`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-[#0F1712] truncate">
                          {item.name}
                        </span>
                        <span className="block text-xs text-[#64736A] font-mono tabular-nums">
                          Rp {item.basePricePerKg.toLocaleString("id-ID")}/kg
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Role Selector */}
            <div>
              <span className="block text-sm font-semibold text-[#0F1712] mb-3">
                02. Peran Pelaku Usaha
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-[#F1F4EF] rounded-md border border-[#E2E6E0]">
                {BUSINESS_ROLES.map((item) => {
                  const selected = item.id === role.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRoleId(item.id)}
                      className={`px-3 py-2.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                        selected
                          ? "bg-white text-[#0F1712]"
                          : "text-[#4D5C53] hover:text-[#0F1712]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Monthly Volume Slider */}
            <div>
              <div className="flex items-baseline justify-between gap-4 mb-3">
                <label
                  htmlFor="volume-slider"
                  className="text-sm font-semibold text-[#0F1712]"
                >
                  03. Volume Transaksi Bulanan
                </label>
                <span className="font-mono text-base font-medium text-[#15803D] tabular-nums">
                  {volumeTons.toLocaleString("id-ID")} Ton / bln
                </span>
              </div>
              <input
                id="volume-slider"
                type="range"
                min={50}
                max={2500}
                step={50}
                value={volumeTons}
                onChange={(e) => setVolumeTons(Number(e.target.value))}
                className="agro-range w-full"
              />
              <div className="mt-2 flex justify-between text-xs font-mono text-[#6D7C73] tabular-nums">
                <span>50 Ton</span>
                <span>1.250 Ton</span>
                <span>2.500 Ton</span>
              </div>
            </div>

            {/* 4. Optimization Engine Mode */}
            <div>
              <span className="block text-sm font-semibold text-[#0F1712] mb-3">
                04. Fokus Mesin Optimasi DSS
              </span>
              <div className="space-y-2.5">
                {OPTIMIZATION_MODES.map((item) => {
                  const selected = item.id === mode.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setModeId(item.id)}
                      className={`w-full text-left p-4 rounded-lg border transition-colors duration-150 cursor-pointer ${
                        selected
                          ? "border-[#15803D] bg-[#F3F8F4]"
                          : "border-[#E2E6E0] bg-white hover:border-[#B2C0B6]"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-semibold text-[#0F1712]">
                          {item.label}
                        </span>
                        <span className="font-mono text-xs text-[#15803D]">
                          {item.engine}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#4F5D54] leading-relaxed">
                        {item.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Live Tonal Blueprint & Real-Time DSS Output */}
          <div className="lg:col-span-7 rounded-lg bg-[#0E1410] text-[#F4F5F2] p-7 sm:p-9 flex flex-col justify-between border border-[#1E2B22]">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-white/10">
                <div>
                  <p className="text-xs font-mono text-[#9AC5A8]">
                    Pratinjau Arsitektur · {commodity.regionHint}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-semibold text-white">
                    {commodity.name} — {role.label}
                  </h3>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: commodity.swatchHex }}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-xs text-[#CFD8D1]">
                    Umur Simpan {commodity.shelfLifeDays} Hari
                  </span>
                </div>
              </div>

              {/* Reactive Topographic Allocation & Confidence Visualization */}
              <div className="my-7 rounded-md bg-[#141D17] border border-white/8 p-5">
                <div className="flex items-center justify-between text-xs text-[#9AA99F] mb-4">
                  <span>
                    Distribusi Alokasi PO Multi-Pemasok ({mode.engine})
                  </span>
                  <span className="font-mono text-[#E2E8E4] tabular-nums">
                    {volumeTons.toLocaleString("id-ID")} Ton
                  </span>
                </div>

                {/* Live Stacked Allocation Bar */}
                <div className="h-3 w-full rounded-sm overflow-hidden flex gap-1 bg-white/5">
                  {projection.supplierSplit.map((pct, i) => (
                    <div
                      key={i}
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          i === 0
                            ? commodity.swatchHex
                            : i === 1
                              ? "#3E8E5A"
                              : "#6D8C78",
                      }}
                    />
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-4 text-xs">
                  {projection.supplierSplit.map((pct, i) => (
                    <div key={i} className="flex flex-col gap-0.5">
                      <span className="text-[#8E9E93]">
                        {i === 0
                          ? "Koperasi Primer"
                          : i === 1
                            ? "Agregator Regional"
                            : "Cadangan Surplus"}
                      </span>
                      <span className="font-mono text-sm font-medium text-white tabular-nums">
                        {pct}% · {Math.round((volumeTons * pct) / 100)} Ton
                      </span>
                    </div>
                  ))}
                </div>

                {/* Reactive Topographic Price Envelope SVG */}
                <svg
                  viewBox="0 0 600 120"
                  className="w-full h-24 mt-6"
                  role="img"
                  aria-label="Kurva proyeksi stabilitas biaya dan rentang kepercayaan Digital Twin"
                >
                  <defs>
                    <linearGradient
                      id="agroConfidenceFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={commodity.swatchHex}
                        stopOpacity="0.32"
                      />
                      <stop
                        offset="100%"
                        stopColor={commodity.swatchHex}
                        stopOpacity="0.02"
                      />
                    </linearGradient>
                  </defs>
                  <line
                    x1="0"
                    y1="30"
                    x2="600"
                    y2="30"
                    stroke="rgba(255,255,255,0.06)"
                  />
                  <line
                    x1="0"
                    y1="65"
                    x2="600"
                    y2="65"
                    stroke="rgba(255,255,255,0.06)"
                  />
                  <line
                    x1="0"
                    y1="100"
                    x2="600"
                    y2="100"
                    stroke="rgba(255,255,255,0.06)"
                  />

                  <path
                    d={
                      mode.id === "lp"
                        ? "M 0 68 Q 140 50, 290 56 T 600 42 L 600 84 Q 440 94, 290 88 T 0 96 Z"
                        : mode.id === "fuzzy"
                          ? "M 0 62 Q 160 44, 310 52 T 600 36 L 600 76 Q 430 82, 310 78 T 0 88 Z"
                          : "M 0 66 Q 150 48, 300 46 T 600 32 L 600 72 Q 440 78, 300 74 T 0 90 Z"
                    }
                    fill="url(#agroConfidenceFill)"
                  />

                  <path
                    d="M 0 58 C 90 22, 170 86, 260 36 C 350 14, 430 78, 520 30 L 600 48"
                    fill="none"
                    stroke="rgba(255,255,255,0.28)"
                    strokeWidth="1.4"
                    strokeDasharray="4 4"
                  />

                  <path
                    d={
                      mode.id === "lp"
                        ? "M 0 80 Q 150 68, 300 70 T 600 60"
                        : mode.id === "fuzzy"
                          ? "M 0 74 Q 160 62, 310 64 T 600 54"
                          : "M 0 77 Q 150 64, 300 58 T 600 50"
                    }
                    fill="none"
                    stroke={commodity.swatchHex}
                    strokeWidth="2.4"
                  />
                </svg>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#8C9B91]">
                  <span>Garis Putus: Fluktuasi Harga Pasar Spot</span>
                  <span>
                    Kurva Solid: Proyeksi Biaya AgroNexus ({mode.label})
                  </span>
                </div>
              </div>

              {/* Live Projected Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-5 border-y border-white/10">
                <div>
                  <p className="text-xs text-[#94A499]">
                    Estimasi Efisiensi / Bulan
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-medium text-[#4ADE80] tabular-nums">
                    {projection.monthlySavingLabel}
                  </p>
                  <p className="mt-1 text-xs text-[#7E8E83] tabular-nums">
                    Hemat {projection.efficiencyPct}% biaya landed-cost
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#94A499]">
                    Rekomendasi Safety Stock
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-medium text-white tabular-nums">
                    {projection.safetyStockTons.toLocaleString("id-ID")} Ton
                  </p>
                  <p className="mt-1 text-xs text-[#7E8E83]">
                    Buffer optimal berbasis Reorder Point
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#94A499]">
                    Proyeksi Susut Gudang
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-medium text-white tabular-nums">
                    {projection.reducedSpoilagePct}%
                  </p>
                  <p className="mt-1 text-xs text-[#7E8E83] tabular-nums">
                    Turun dari rata-rata{" "}
                    {commodity.typicalSpoilagePct.toString().replace(".", ",")}%
                  </p>
                </div>
              </div>

              {/* Active Recommended Modules */}
              <div className="mt-5">
                <p className="text-xs text-[#94A499] mb-2">
                  Modul Prioritas untuk {role.label}
                </p>
                <p className="text-sm text-[#DFE6E1] leading-relaxed">
                  {role.recommendedModules.join("  ·  ")}
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#97A69C] max-w-xs">
                Konfigurasi ini dapat langsung digunakan saat mendaftarkan
                organisasi Anda di AgroNexus.
              </p>
              <button
                type="button"
                onClick={() =>
                  onApplyScenario({
                    roleId: role.id,
                    roleLabel: role.label,
                    commodityName: commodity.name,
                    volumeTons,
                    optimizationLabel: `${mode.label} (${mode.engine})`,
                    monthlySavingLabel: projection.monthlySavingLabel,
                  })
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Terapkan Skenario &amp; Daftar</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
