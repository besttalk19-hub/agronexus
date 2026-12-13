"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  CORE_MODULES,
  type CoreModule,
  type ModuleCategory,
} from "@/data/landing-data";

interface CoreModulesSectionProps {
  onSelectForConfigurator?: (moduleTitle: string) => void;
}

const FILTER_TABS: { id: ModuleCategory; label: string }[] = [
  { id: "semua", label: "Semua Modul (8)" },
  { id: "analitik", label: "Analitik & Prediksi" },
  { id: "optimasi", label: "Optimasi & Risiko" },
  { id: "ekosistem", label: "Ekosistem B2B" },
];

export function CoreModulesSection({
  onSelectForConfigurator,
}: CoreModulesSectionProps) {
  const [activeFilter, setActiveFilter] = useState<ModuleCategory>("semua");
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    CORE_MODULES[0].id
  );

  const visibleModules =
    activeFilter === "semua"
      ? CORE_MODULES
      : CORE_MODULES.filter((mod) => mod.category === activeFilter);

  const activeModule: CoreModule =
    visibleModules.find((m) => m.id === selectedModuleId) ?? visibleModules[0];

  const handleFilterChange = (category: ModuleCategory) => {
    setActiveFilter(category);
    const nextList =
      category === "semua"
        ? CORE_MODULES
        : CORE_MODULES.filter((m) => m.category === category);
    if (!nextList.some((m) => m.id === selectedModuleId) && nextList[0]) {
      setSelectedModuleId(nextList[0].id);
    }
  };

  return (
    <section
      id="8-fitur-utama"
      className="bg-[#F6F7F4] text-[#0F1712] py-20 lg:py-28 border-t border-[#E2E6E0]"
    >
      <div className="max-w-[1280px] mx-auto px-6 lg:px-10">
        {/* Editorial Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-[#DCE1DA]">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#15803D] mb-2">
              8 Modul Analitik Terpadu · 9 Komoditas &amp; Cold Start CSV
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#0F1712] text-balance">
              8 Fitur Utama AgroNexus
            </h2>
            <p className="mt-3 text-base text-[#4B5850] leading-relaxed">
              Setiap modul bekerja di atas satu basis data transaksi B2B
              Supabase—mengubah catatan panen, unggahan CSV historis, dan
              kapasitas gudang menjadi keputusan pengadaan yang terukur.
            </p>
          </div>

          {/* Functional Segmented Filter Bar */}
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-[#E9EDE7] rounded-md self-start lg:self-auto"
            role="tablist"
            aria-label="Filter kategori fitur AgroNexus"
          >
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeFilter === tab.id}
                onClick={() => handleFilterChange(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === tab.id
                    ? "bg-white text-[#0F1712]"
                    : "text-[#4F5D54] hover:text-[#0F1712]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Asymmetric Grid + Architectural Detail Inspector */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* 8 Modules Grid */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {visibleModules.map((mod) => {
              const isSelected = activeModule.id === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setSelectedModuleId(mod.id)}
                  aria-pressed={isSelected}
                  className={`text-left p-6 rounded-lg border transition-colors duration-150 flex flex-col justify-between min-h-[172px] cursor-pointer ${
                    isSelected
                      ? "bg-[#0F1712] text-white border-[#0F1712]"
                      : "bg-white text-[#0F1712] border-[#DCE1DA] hover:border-[#9EB0A3]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span
                        className={`font-mono tabular-nums ${
                          isSelected ? "text-[#4ADE80]" : "text-[#15803D]"
                        }`}
                      >
                        {mod.number}.
                      </span>
                      <span
                        className={
                          isSelected ? "text-[#A8B8AD]" : "text-[#627067]"
                        }
                      >
                        {mod.categoryLabel}
                      </span>
                    </div>

                    <h3
                      className={`mt-3 font-display text-lg font-semibold tracking-tight ${
                        isSelected ? "text-white" : "text-[#0F1712]"
                      }`}
                    >
                      {mod.title}
                    </h3>

                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        isSelected ? "text-[#C8D3CB]" : "text-[#4B5850]"
                      }`}
                    >
                      {mod.shortDesc}
                    </p>
                  </div>

                  <p
                    className={`mt-5 pt-3 border-t text-xs font-mono ${
                      isSelected
                        ? "border-white/15 text-[#9AC5A8]"
                        : "border-[#ECEFE9] text-[#5B6960]"
                    }`}
                  >
                    {mod.scienceMethod}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Sticky Architectural Inspector for Selected Module */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#DCE1DA] rounded-lg p-7">
            <div className="flex items-center justify-between gap-4 text-xs">
              <span className="font-mono text-[#15803D] tabular-nums">
                Spesifikasi Modul {activeModule.number}
              </span>
              <span className="text-[#5E6D64]">
                {activeModule.categoryLabel}
              </span>
            </div>

            <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#0F1712]">
              {activeModule.title}
            </h3>

            <p className="mt-2.5 text-sm text-[#4B5850] leading-relaxed">
              {activeModule.shortDesc}
            </p>

            <div className="mt-6 pt-5 border-t border-[#E5E9E3]">
              <p className="text-xs font-medium text-[#64736A]">
                Pendekatan Data Science
              </p>
              <p className="mt-1 font-mono text-sm font-medium text-[#0F1712]">
                {activeModule.scienceMethod}
              </p>
            </div>

            <div className="mt-5 pt-5 border-t border-[#E5E9E3]">
              <p className="text-xs font-medium text-[#64736A] mb-2.5">
                Variabel Masukan Utama
              </p>
              <ul className="space-y-2">
                {activeModule.inputs.map((inp) => (
                  <li
                    key={inp}
                    className="text-sm text-[#2C3730] flex items-baseline gap-2.5"
                  >
                    <span
                      className="text-[#15803D] font-mono text-xs"
                      aria-hidden="true"
                    >
                      —
                    </span>
                    <span>{inp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 pt-5 border-t border-[#E5E9E3]">
              <p className="text-xs font-medium text-[#64736A]">
                Keluaran Keputusan B2B
              </p>
              <p className="mt-1.5 text-sm text-[#1F2B23] leading-relaxed">
                {activeModule.deliverable}
              </p>
            </div>

            <a
              href="#konfigurator"
              onClick={() => onSelectForConfigurator?.(activeModule.title)}
              className="mt-7 w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors duration-150 whitespace-nowrap"
            >
              <span>Simulasikan di Konfigurator</span>
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </aside>
        </div>
      </div>
    </section>
  );
}
