import type {
  Commodity,
  ForecastMetrics,
  ForecastPoint,
  PriceHistoryPoint,
} from "@/types/agronexus";

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicNoise(seedInt: number): number {
  const x = Math.sin(seedInt * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function addDaysIso(baseIsoDate: string, deltaDays: number): string {
  const [year, month, day] = baseIsoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function roundToStep(value: number, step: number): number {
  return Math.max(step, Math.round(value / step) * step);
}

/**
 * Normalisasi label grade lintas format ("A" -> "Grade A", "B+" -> "Grade B+").
 */
export function normalizeGradeLabel(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return "Grade A";
  if (/^grade\s+/i.test(cleaned)) {
    const suffix = cleaned.replace(/^grade\s+/i, "").trim().toUpperCase();
    return `Grade ${suffix}`;
  }
  if (/^(a|b\+|b|c)$/i.test(cleaned)) {
    return `Grade ${cleaned.toUpperCase()}`;
  }
  return cleaned;
}

/**
 * Men-generate 60 hari histori harga/permintaan/pasokan, 30 hari proyeksi
 * (dengan interval kepercayaan 90%), dan 1 baris metrik evaluasi awal
 * secara otomatis ketika Admin menambahkan komoditas baru.
 */
export function generateCommodityTimeSeries(
  commodity: Commodity,
  anchorIsoDate = "2026-12-08"
): {
  priceHistory: PriceHistoryPoint[];
  forecasts: ForecastPoint[];
  metrics: ForecastMetrics;
} {
  const seedBase = hashString(`${commodity.id}:${commodity.code}:${commodity.name}`);
  const basePrice = Math.max(500, Math.round(commodity.referencePricePerKg));
  const priceStep = basePrice < 8000 ? 10 : basePrice < 25000 ? 50 : 100;

  // Komoditas mudah busuk (shelf life pendek) cenderung lebih volatil
  const volatilityPct =
    commodity.shelfLifeDays <= 14
      ? 0.068
      : commodity.shelfLifeDays <= 45
        ? 0.045
        : 0.032;
  const trendPerDayPct = 0.00055 + ((seedBase % 5) * 0.00012);
  const phaseOffset = ((seedBase % 360) / 180) * Math.PI;

  const baseDemandTon = 55 + (seedBase % 65);
  const baseSupplyTon = baseDemandTon + ((seedBase % 13) - 6);

  const historyDays = 60;
  const forecastDays = 30;
  const priceHistory: PriceHistoryPoint[] = [];
  const forecasts: ForecastPoint[] = [];

  let lastActualPrice = basePrice;

  for (let i = 0; i < historyDays; i++) {
    const offsetFromAnchor = i - (historyDays - 1); // -59 .. 0
    const date = addDaysIso(anchorIsoDate, offsetFromAnchor);

    const seasonalWave =
      Math.sin((i / 14) * Math.PI + phaseOffset) * 0.65 +
      Math.cos((i / 7) * Math.PI + phaseOffset * 0.5) * 0.35;
    const noise = deterministicNoise((seedBase % 997) * 100 + i) * 0.32;
    const trendFactor = 1 + trendPerDayPct * offsetFromAnchor;

    const rawPrice =
      basePrice *
      trendFactor *
      (1 + volatilityPct * (seasonalWave * 0.65 + noise * 0.45));
    const actualPrice = roundToStep(rawPrice, priceStep);
    lastActualPrice = actualPrice;

    const demandWave = Math.sin((i / 10) * Math.PI + phaseOffset) * 0.08;
    const supplyWave = Math.cos((i / 12) * Math.PI + phaseOffset) * 0.09;
    const demandTon = Number(
      Math.max(
        5,
        baseDemandTon *
          (1 + demandWave + deterministicNoise((seedBase % 503) * 200 + i) * 0.03)
      ).toFixed(1)
    );
    const supplyTon = Number(
      Math.max(
        5,
        baseSupplyTon *
          (1 + supplyWave + deterministicNoise((seedBase % 401) * 300 + i) * 0.04)
      ).toFixed(1)
    );

    priceHistory.push({
      date,
      commodityId: commodity.id,
      actualPrice,
      demandTon,
      supplyTon,
    });
  }

  for (let d = 1; d <= forecastDays; d++) {
    const date = addDaysIso(anchorIsoDate, d);
    const seasonalWave =
      Math.sin(((historyDays - 1 + d) / 14) * Math.PI + phaseOffset) * 0.6 +
      Math.cos(((historyDays - 1 + d) / 7) * Math.PI + phaseOffset * 0.5) * 0.25;
    const projectedBase =
      lastActualPrice * (1 + trendPerDayPct * d * 1.1);
    const rawPredicted =
      projectedBase * (1 + volatilityPct * 0.45 * seasonalWave);
    const predictedPrice = roundToStep(rawPredicted, priceStep);

    const horizonSpreadPct =
      volatilityPct * (0.45 + (d / forecastDays) * 0.9);
    const lowerBound = roundToStep(
      predictedPrice * (1 - horizonSpreadPct),
      priceStep
    );
    const upperBound = roundToStep(
      predictedPrice * (1 + horizonSpreadPct),
      priceStep
    );

    const predictedDemandTon = Number(
      Math.max(
        5,
        baseDemandTon *
          (1 +
            0.0015 * d +
            Math.sin(((historyDays + d) / 10) * Math.PI + phaseOffset) * 0.07)
      ).toFixed(1)
    );

    forecasts.push({
      date,
      commodityId: commodity.id,
      predictedPrice,
      lowerBound,
      upperBound,
      predictedDemandTon,
    });
  }

  const mae = Math.max(
    priceStep,
    roundToStep(basePrice * (volatilityPct * 0.42), Math.max(10, priceStep / 2))
  );
  const rmse = Math.max(mae + priceStep, Math.round(mae * 1.28));
  const baselineImprovementPct = Number(
    (20.5 + (seedBase % 75) / 10).toFixed(1)
  );

  const metrics: ForecastMetrics = {
    commodityId: commodity.id,
    modelName: "Holt-Winters (Auto-Init)",
    mae,
    rmse,
    baselineImprovementPct,
  };

  return { priceHistory, forecasts, metrics };
}
