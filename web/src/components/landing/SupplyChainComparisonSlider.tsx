"use client";

import { useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { AGRO_IMAGES, COMPARISON_SCENARIOS } from "@/data/landing-data";
import { SafeImage } from "./SafeImage";

export function SupplyChainComparisonSlider() {
  const [scenarioId, setScenarioId] = useState(COMPARISON_SCENARIOS[0].id);
  const [sliderPos, setSliderPos] = useState(52);
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const scenario =
    COMPARISON_SCENARIOS.find((s) => s.id === scenarioId) ??
    COMPARISON_SCENARIOS[0];

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.min(92, Math.max(8, pct)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDragging(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSliderPos((prev) => Math.max(8, prev - 4));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSliderPos((prev) => Math.min(92, prev + 4));
    }
  };

  const metricRows = [
    {
      label: "Biaya Pengadaan Rata-Rata",
      before: scenario.conventionalMetrics.procurementCostIndex,
      after: scenario.agroNexusMetrics.procurementCostIndex,
      delta: scenario.deltas.costSaving,
    },
    {
      label: "Risiko Susut Persediaan",
      before: scenario.conventionalMetrics.spoilageRate,
      after: scenario.agroNexusMetrics.spoilageRate,
      delta: scenario.deltas.spoilageReduction,
    },
    {
      label: "Ketepatan Kirim (OTD)",
      before: scenario.conventionalMetrics.otifRate,
      after: scenario.agroNexusMetrics.otifRate,
      delta: scenario.deltas.otifGain,
    },
    {
      label: "Deviasi Prediksi Harga 30 Hari",
      before: scenario.conventionalMetrics.forecastDeviation,
      after: scenario.agroNexusMetrics.forecastDeviation,
      delta: scenario.deltas.accuracyGain,
    },
  ];

  return (
    <section
      id="komparasi"
      className="bg-[#111814] text-[#F4F5F2] border-t border-white/10 py-20 lg:py-28"
    >
      <div className="max-w-[1280px] mx-auto px-6 lg:px-10">
        {/* Header & Scenario Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#9AC5A8] mb-2">
              Komparasi Kinerja · Konvensional vs AgroNexus DSS
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white text-balance">
              Geser untuk Membandingkan Ketahanan Rantai Pasok
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#B8C4BC] leading-relaxed">
              {scenario.summary}
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-white/5 border border-white/10 rounded-md self-start lg:self-auto"
            role="tablist"
            aria-label="Pilih skenario perbandingan"
          >
            {COMPARISON_SCENARIOS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={scenarioId === item.id}
                onClick={() => setScenarioId(item.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  scenarioId === item.id
                    ? "bg-[#15803D] text-white"
                    : "text-[#B2C0B6] hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Split Comparison Viewport */}
        <div
          ref={stageRef}
          role="slider"
          tabIndex={0}
          aria-label="Penggeser perbandingan kinerja Pengadaan Konvensional dan AgroNexus"
          aria-valuemin={8}
          aria-valuemax={92}
          aria-valuenow={Math.round(sliderPos)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onKeyDown={handleKeyDown}
          className="relative aspect-[16/10] sm:aspect-[16/8.5] w-full rounded-lg overflow-hidden border border-white/12 select-none touch-none cursor-ew-resize bg-[#0C110E]"
        >
          {/* Base Layer (Left): Pengadaan Konvensional */}
          <div className="absolute inset-0">
            <SafeImage
              src={AGRO_IMAGES.konvensional}
              alt="Pengadaan pertanian konvensional di tempat penampungan tradisional"
              fallbackTitle="Pengadaan Konvensional"
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/35" />

            <div
              className="absolute inset-0 pointer-events-none"
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
            >
              <div className="absolute top-3.5 left-3.5 sm:top-7 sm:left-7 max-w-[44%] sm:max-w-xs">
                <p className="text-[11px] sm:text-xs font-mono text-[#E2B981]">
                  Sisi Kiri · Tanpa DSS
                </p>
                <p className="mt-0.5 sm:mt-1 font-display text-sm sm:text-xl font-semibold text-white leading-snug">
                  Pengadaan Konvensional
                </p>
              </div>

              <div className="hidden sm:block absolute bottom-7 left-7 max-w-sm pr-6">
                <p className="text-sm text-[#E4E8E5] leading-relaxed">
                  {scenario.conventionalMetrics.headlineNote}
                </p>
              </div>
            </div>
          </div>

          {/* Revealed Layer (Right): AgroNexus Prediktif & Linear Programming */}
          <div
            className="absolute inset-0"
            style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }}
          >
            <SafeImage
              src={AGRO_IMAGES.logistik}
              alt="Gudang logistik modern dan silo terukur dengan AgroNexus"
              fallbackTitle="AgroNexus DSS Terintegrasi"
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08120C]/90 via-[#08120C]/25 to-[#08120C]/35" />

            <div className="absolute top-3.5 right-3.5 sm:top-7 sm:right-7 text-right max-w-[44%] sm:max-w-xs pointer-events-none">
              <p className="text-[11px] sm:text-xs font-mono text-[#6EE799]">
                Sisi Kanan · AgroNexus
              </p>
              <p className="mt-0.5 sm:mt-1 font-display text-sm sm:text-xl font-semibold text-white leading-snug">
                Analitik Prediktif &amp; LP
              </p>
            </div>

            <div className="hidden sm:block absolute bottom-7 right-7 text-right max-w-sm pointer-events-none pl-6">
              <p className="text-sm text-[#EAF2EC] leading-relaxed">
                {scenario.agroNexusMetrics.headlineNote}
              </p>
            </div>
          </div>

          {/* Vertical Hairline & Draggable Tactile Handle */}
          <div
            className="absolute top-0 bottom-0 w-px bg-white/85 pointer-events-none"
            style={{ left: `${sliderPos}%` }}
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0C110E] border border-white/80 text-white flex items-center justify-center">
              <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Mobile Comparative Headline Notes */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:hidden">
          <div className="rounded-md border border-white/10 bg-[#0C110E]/70 p-3.5">
            <p className="text-[11px] font-mono text-[#E2B981]">
              Tanpa DSS · Pengadaan Konvensional
            </p>
            <p className="mt-1 text-xs text-[#D6DDD8] leading-relaxed">
              {scenario.conventionalMetrics.headlineNote}
            </p>
          </div>
          <div className="rounded-md border border-[#15803D]/40 bg-[#0F1B14] p-3.5">
            <p className="text-[11px] font-mono text-[#6EE799]">
              AgroNexus DSS · Analitik Prediktif &amp; LP
            </p>
            <p className="mt-1 text-xs text-[#EAF2EC] leading-relaxed">
              {scenario.agroNexusMetrics.headlineNote}
            </p>
          </div>
        </div>

        {/* 4-Column Tabular Comparative Metrics Strip */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-white/10">
          {metricRows.map((row) => (
            <div
              key={row.label}
              className="py-6 sm:px-5 first:sm:pl-0 last:sm:pr-0 border-b lg:border-b-0 lg:border-r last:border-r-0 border-white/10"
            >
              <p className="text-xs text-[#98A89D]">{row.label}</p>
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <span className="font-mono text-xs text-[#8C9890] line-through tabular-nums">
                  {row.before}
                </span>
                <span className="font-mono text-2xl font-medium text-white tabular-nums">
                  {row.after}
                </span>
              </div>
              <p className="mt-2 font-mono text-xs text-[#4ADE80] tabular-nums">
                {row.delta}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
