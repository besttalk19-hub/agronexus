"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { TRANSACTION_STEPS } from "@/data/landing-data";

interface TransactionFlowSectionProps {
  onOpenAuth: (mode: "login" | "register") => void;
}

export function TransactionFlowSection({
  onOpenAuth,
}: TransactionFlowSectionProps) {
  const [activeStep, setActiveStep] = useState<number>(1);
  const current =
    TRANSACTION_STEPS.find((s) => s.step === activeStep) ??
    TRANSACTION_STEPS[0];

  return (
    <section
      id="alur-b2b"
      className="bg-[#F6F7F4] text-[#0F1712] pt-20 lg:pt-28 pb-20 lg:pb-24 border-t border-[#E2E6E0]"
    >
      <div className="max-w-[1280px] mx-auto px-6 lg:px-10">
        {/* Section Header */}
        <div className="max-w-2xl pb-10 border-b border-[#DCE1DA]">
          <p className="text-xs font-medium text-[#15803D] mb-2">
            End-to-End B2B Purchase Order · 5 Tahap Terintegrasi
          </p>
          <h2 className="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#0F1712] text-balance">
            Alur Transaksi B2B Terintegrasi
          </h2>
          <p className="mt-3 text-base text-[#4B5850] leading-relaxed">
            Pilih setiap tahap untuk menelusuri modul analitik dan dokumen
            transaksi yang terotomatisasi di dalam AgroNexus.
          </p>
        </div>

        {/* Interactive 5-Step Process Rail */}
        <div
          className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          role="tablist"
          aria-label="Tahapan alur transaksi B2B AgroNexus"
        >
          {TRANSACTION_STEPS.map((item) => {
            const isSelected = item.step === activeStep;
            return (
              <button
                key={item.step}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveStep(item.step)}
                className={`text-left p-5 rounded-lg border transition-colors duration-150 flex flex-col justify-between min-h-[124px] cursor-pointer ${
                  isSelected
                    ? "bg-[#0F1712] text-white border-[#0F1712]"
                    : "bg-white text-[#0F1712] border-[#DCE1DA] hover:border-[#9EB0A3]"
                }`}
              >
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isSelected ? "text-[#4ADE80]" : "text-[#15803D]"
                  }`}
                >
                  0{item.step} / 05
                </span>
                <div className="mt-4">
                  <p className="font-display text-sm font-semibold leading-snug">
                    {item.title}
                  </p>
                  <p
                    className={`mt-1 text-xs ${
                      isSelected ? "text-[#A8B8AD]" : "text-[#5E6D64]"
                    }`}
                  >
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Expanded Stage Specification Band */}
        <div className="mt-6 bg-white border border-[#DCE1DA] rounded-lg p-7 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs text-[#15803D] tabular-nums">
              Tahap 0{current.step} · {current.subtitle}
            </p>
            <h3 className="mt-2 font-display text-2xl font-semibold text-[#0F1712]">
              {current.title}
            </h3>
            <p className="mt-3 text-base text-[#46544B] leading-relaxed max-w-2xl">
              {current.description}
            </p>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-[#E5E9E3] lg:pl-8 space-y-5">
            <div>
              <p className="text-xs font-medium text-[#64736A]">
                Modul Pendukung Aktif
              </p>
              <p className="mt-1 font-mono text-sm font-medium text-[#0F1712]">
                {current.poweredBy}
              </p>
            </div>
            <div className="pt-4 border-t border-[#ECEFE9]">
              <p className="text-xs font-medium text-[#64736A]">
                Dokumen &amp; Keluaran Transaksi
              </p>
              <p className="mt-1 text-sm text-[#2A362E] leading-relaxed">
                {current.artifactOutput}
              </p>
            </div>
          </div>
        </div>

        {/* Closing Conversion Band */}
        <div className="mt-16 rounded-lg bg-[#0C110E] text-[#F4F5F2] p-8 sm:p-12 lg:p-14 border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#9AC5A8] mb-2">
              Mulai Transformasi Pengadaan Agribisnis
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white text-balance">
              Siap Mengoptimalkan Rantai Pasok Agribisnis Anda?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#B7C4BA] leading-relaxed">
              Hubungkan pemasok, koperasi, distributor, dan unit pengolahan Anda
              dengan 8 modul analitik prediktif dan alur PO B2B terpadu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Masuk ke Akun Anda</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="inline-flex items-center justify-center px-5 py-3.5 text-sm font-medium text-[#E6ECE7] hover:text-white border border-white/20 hover:border-white/40 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Daftar Mitra Baru
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
