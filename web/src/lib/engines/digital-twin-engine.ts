import type {
  DigitalTwinHistogramBin,
  DigitalTwinInput,
  DigitalTwinMitigation,
  DigitalTwinResult,
} from "@/types/agronexus";

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rng: () => number): number {
  let u1 = rng();
  let u2 = rng();
  if (u1 <= 1e-10) u1 = 1e-10;
  if (u2 <= 1e-10) u2 = 1e-10;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatCompactIdr(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${Math.round(amount / 1_000_000)} Jt`;
  }
  return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((p / 100) * (sorted.length - 1)))
  );
  return sorted[idx];
}

/**
 * Business Digital Twin — Simulasi Monte Carlo Stokastik (default 1.000 iterasi).
 * Menguji ketahanan biaya pengadaan, probabilitas stockout, dan dampak margin
 * terhadap shock harga, keterlambatan kirim, risiko cuaca, dan fluktuasi permintaan.
 */
export function runMonteCarloSimulation(
  input: DigitalTwinInput,
  iterations = 1000
): DigitalTwinResult {
  const n = Math.max(100, Math.min(10000, Math.round(iterations)));
  const baselineVolumeTon = Math.max(1, input.baselineVolumeTon);
  const baselinePricePerKg = Math.max(100, input.baselinePricePerKg);
  const baselineMarginPct = input.baselineMarginPct ?? 18;
  const baseLeadTimeDays = Math.max(1, input.leadTimeDays ?? 4);
  const baseDailyUsageTon = Math.max(
    0.2,
    input.dailyUsageTon ?? baselineVolumeTon / 14
  );
  const currentStockTon = Math.max(
    0,
    input.currentStockTon ?? baseDailyUsageTon * (baseLeadTimeDays + 2.5)
  );

  const weatherNorm = Math.min(100, Math.max(0, input.weatherRiskScore)) / 100;
  const priceShockRatio = input.priceIncreasePct / 100;
  const demandShiftRatio = input.demandFluctuationPct / 100;
  const delayDays = Math.max(0, input.deliveryDelayDays);

  const baselineTotalCostIdr = Math.round(
    baselineVolumeTon * 1000 * baselinePricePerKg
  );
  const baselineRevenueIdr =
    baselineTotalCostIdr / Math.max(0.05, 1 - baselineMarginPct / 100);

  const baselineCoverDays = currentStockTon / baseDailyUsageTon;
  const baselineStockoutProb =
    baselineCoverDays < baseLeadTimeDays
      ? round1(
          Math.min(
            85,
            ((baseLeadTimeDays - baselineCoverDays) / baseLeadTimeDays) * 70 + 10
          )
        )
      : round1(Math.max(2, 12 - (baselineCoverDays - baseLeadTimeDays) * 2.5));

  const deterministicSeed =
    input.seed ??
    Math.round(
      baselineVolumeTon * 13 +
        baselinePricePerKg * 7 +
        input.priceIncreasePct * 31 +
        delayDays * 97 +
        input.weatherRiskScore * 53 +
        input.demandFluctuationPct * 19 +
        20261208
    );

  const rng = createSeededRng(deterministicSeed);

  const costs: number[] = new Array(n);
  let totalCostSum = 0;
  let stockoutCount = 0;
  let fulfillmentDaysSum = 0;
  let marginSum = 0;

  // Volatility scales with weather severity and parameter shocks
  const priceStd = 0.035 + weatherNorm * 0.055 + Math.abs(priceShockRatio) * 0.12;
  const demandStd =
    0.045 + Math.abs(demandShiftRatio) * 0.18 + weatherNorm * 0.03;
  const delayStd = 0.8 + delayDays * 0.25 + weatherNorm * 1.4;

  for (let i = 0; i < n; i++) {
    const zPrice = sampleStandardNormal(rng);
    const zDemand = sampleStandardNormal(rng);
    const zDelay = sampleStandardNormal(rng);

    // Weather compounds effective spot price & delivery time
    const weatherPricePressure = weatherNorm * 0.06;
    const simulatedPriceMultiplier = Math.max(
      0.65,
      1 + priceShockRatio + weatherPricePressure + zPrice * priceStd
    );

    const simulatedDemandMultiplier = Math.max(
      0.5,
      1 + demandShiftRatio + zDemand * demandStd
    );

    const effectiveVolumeTon = baselineVolumeTon * simulatedDemandMultiplier;
    const effectivePricePerKg = baselinePricePerKg * simulatedPriceMultiplier;

    const weatherExtraDelay = weatherNorm * 2.2;
    const simulatedLeadTime = Math.max(
      1,
      baseLeadTimeDays + delayDays + weatherExtraDelay + zDelay * delayStd
    );
    fulfillmentDaysSum += simulatedLeadTime;

    const simulatedDailyUsage = baseDailyUsageTon * simulatedDemandMultiplier;
    const requiredBufferTon = simulatedDailyUsage * simulatedLeadTime;
    const isStockout = requiredBufferTon > currentStockTon;
    if (isStockout) {
      stockoutCount++;
    }

    // Emergency spot procurement / logistics surcharge when stockout occurs
    const expeditePenaltyIdr = isStockout
      ? Math.max(0, requiredBufferTon - currentStockTon) *
        1000 *
        effectivePricePerKg *
        0.12
      : 0;

    const iterCostIdr =
      effectiveVolumeTon * 1000 * effectivePricePerKg + expeditePenaltyIdr;
    costs[i] = iterCostIdr;
    totalCostSum += iterCostIdr;

    const iterRevenueIdr = baselineRevenueIdr * simulatedDemandMultiplier;
    const stockoutRevenueLoss = isStockout ? iterRevenueIdr * 0.045 : 0;
    const netRevenueIdr = Math.max(1, iterRevenueIdr - stockoutRevenueLoss);
    const iterMarginPct = ((netRevenueIdr - iterCostIdr) / netRevenueIdr) * 100;
    marginSum += iterMarginPct;
  }

  const sortedCosts = [...costs].sort((a, b) => a - b);
  const meanTotalCostIdr = Math.round(totalCostSum / n);
  const p50TotalCostIdr = Math.round(percentile(sortedCosts, 50));
  const p95TotalCostIdr = Math.round(percentile(sortedCosts, 95));
  const minTotalCostIdr = Math.round(sortedCosts[0]);
  const maxTotalCostIdr = Math.round(sortedCosts[n - 1]);

  const costDeltaIdr = meanTotalCostIdr - baselineTotalCostIdr;
  const costDeltaPct = round1((costDeltaIdr / baselineTotalCostIdr) * 100);
  const stockoutProbabilityPct = round1((stockoutCount / n) * 100);
  const projectedMarginPct = round1(marginSum / n);
  const marginImpactPct = round1(projectedMarginPct - baselineMarginPct);
  const avgFulfillmentDays = round1(fulfillmentDaysSum / n);

  // Build 12 histogram bins ready for Recharts BarChart
  const binCount = 12;
  const span = Math.max(1, maxTotalCostIdr - minTotalCostIdr);
  const binWidth = span / binCount;
  const binCounts = new Array<number>(binCount).fill(0);

  for (let i = 0; i < n; i++) {
    const idx = Math.min(
      binCount - 1,
      Math.floor((costs[i] - minTotalCostIdr) / binWidth)
    );
    binCounts[idx]++;
  }

  const histogram: DigitalTwinHistogramBin[] = binCounts.map((count, idx) => {
    const binMin = Math.round(minTotalCostIdr + idx * binWidth);
    const binMax = Math.round(minTotalCostIdr + (idx + 1) * binWidth);
    const midpointIdr = Math.round((binMin + binMax) / 2);
    return {
      binLabel: formatCompactIdr(midpointIdr),
      minCostIdr: binMin,
      maxCostIdr: binMax,
      midpointIdr,
      count,
      probabilityPct: round1((count / n) * 100),
    };
  });

  // Dynamic mitigations (2-3 actionable recommendations)
  const mitigations: DigitalTwinMitigation[] = [];

  if (costDeltaPct >= 8 || input.priceIncreasePct >= 10) {
    mitigations.push({
      priority: "tinggi",
      title: "Kunci Kontrak Forward & Split Pengadaan",
      action:
        "Pecah 60% volume ke kontrak harga tetap 30 hari dengan 2 pemasok termurah dan gunakan Bursa Surplus untuk menutup selisih harga spot.",
      estimatedImpact: `Berpotensi menahan lonjakan biaya hingga ${round1(Math.min(costDeltaPct * 0.45, 11))}% dari skenario terburuk (P95).`,
    });
  }

  if (stockoutProbabilityPct >= 25 || delayDays >= 3) {
    const extraBufferTon = round1(baseDailyUsageTon * Math.max(2, delayDays * 0.7));
    mitigations.push({
      priority: stockoutProbabilityPct >= 45 ? "tinggi" : "sedang",
      title: "Tingkatkan Safety Stock & Multi-Wilayah",
      action: `Tambahkan cadangan stok sekitar ${extraBufferTon} ton dan alihkan minimal 35% pesanan ke pemasok berjarak lebih dekat (Lamongan/Kediri).`,
      estimatedImpact: `Menurunkan probabilitas stockout dari ${stockoutProbabilityPct}% menjadi di bawah ${round1(Math.max(8, stockoutProbabilityPct * 0.45))}%.`,
    });
  }

  if (input.weatherRiskScore >= 55) {
    mitigations.push({
      priority: "sedang",
      title: "Diversifikasi Sentra Panen & Pengeringan Mekanis",
      action:
        "Prioritaskan pemasok bersilo/pengering mekanis di luar zona curah hujan ekstrem untuk menjaga mutu kadar air dan kontinuitas kirim.",
      estimatedImpact:
        "Mengurangi deviasi keterlambatan logistik hingga 1,5–2,5 hari dan menekan risiko susut pascapanen.",
    });
  }

  if (mitigations.length < 2) {
    mitigations.push({
      priority: "rendah",
      title: "Pertahankan Buffer Stok & Evaluasi Pemasok Berkala",
      action:
        "Kondisi simulasi masih terkendali; jadwalkan restock otomatis pada Reorder Point dan lakukan evaluasi ketepatan kirim tiap siklus PO.",
      estimatedImpact: `Menjaga proyeksi margin stabil di kisaran ${round1(Math.max(projectedMarginPct, baselineMarginPct - 1.5))}%.`,
    });
  }

  return {
    iterations: n,
    baseline: {
      totalCostIdr: baselineTotalCostIdr,
      stockoutProbabilityPct: baselineStockoutProb,
      projectedMarginPct: round1(baselineMarginPct),
      avgFulfillmentDays: round1(baseLeadTimeDays),
    },
    simulated: {
      meanTotalCostIdr,
      p50TotalCostIdr,
      p95TotalCostIdr,
      minTotalCostIdr,
      maxTotalCostIdr,
      costDeltaIdr,
      costDeltaPct,
      stockoutProbabilityPct,
      projectedMarginPct,
      marginImpactPct,
      avgFulfillmentDays,
    },
    histogram,
    mitigations: mitigations.slice(0, 3),
  };
}
