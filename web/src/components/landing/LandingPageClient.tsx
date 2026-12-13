"use client";

import { useState } from "react";
import { AuthModal } from "./AuthModal";
import { CoreModulesSection } from "./CoreModulesSection";
import { HeroContoursWebGL } from "./HeroContoursWebGL";
import { Navbar } from "./Navbar";
import { PinnedEcosystemScroll } from "./PinnedEcosystemScroll";
import {
  ScenarioConfigurator,
  type ConfiguredScenarioSummary,
} from "./ScenarioConfigurator";
import { SupplyChainComparisonSlider } from "./SupplyChainComparisonSlider";
import { TransactionFlowSection } from "./TransactionFlowSection";

export function LandingPageClient() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [configuredScenario, setConfiguredScenario] =
    useState<ConfiguredScenarioSummary | null>(null);

  const handleOpenAuth = (mode: "login" | "register") => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleApplyScenario = (summary: ConfiguredScenarioSummary) => {
    setConfiguredScenario(summary);
    setAuthMode("register");
    setAuthModalOpen(true);
  };

  return (
    <div className="landing-scope min-h-screen flex flex-col bg-[#0C110E] text-[#F4F5F2]">
      <Navbar onOpenAuth={handleOpenAuth} />

      <main className="flex-1">
        <HeroContoursWebGL onOpenAuth={handleOpenAuth} />
        <PinnedEcosystemScroll />
        <SupplyChainComparisonSlider />
        <CoreModulesSection />
        <ScenarioConfigurator onApplyScenario={handleApplyScenario} />
        <TransactionFlowSection onOpenAuth={handleOpenAuth} />
      </main>

      <footer className="bg-[#0C110E] text-[#98A89D] border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-6 lg:px-10 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-[#F4F5F2]">
            <span className="font-display font-semibold tracking-tight">
              AgroNexus
            </span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span className="text-[#98A89D]">
              Ekosistem B2B &amp; Sistem Pendukung Keputusan Agribisnis
            </span>
          </div>

          <p className="text-center sm:text-right text-[#8A9A8F]">
            AgroNexus © 2026 • Kelompok 3 Sistem Pendukung Keputusan Agribisnis
          </p>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        scenarioSummary={configuredScenario}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
