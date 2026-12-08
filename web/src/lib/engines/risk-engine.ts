import type {
  FuzzyMembershipLevels,
  RiskCategory,
  SupplyRiskEvaluation,
} from "@/types/agronexus";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function trapezoid(x: number, a: number, b: number, c: number, d: number): number {
  if (x <= a || x >= d) {
    if (a === b && x <= b) return 1;
    if (c === d && x >= c) return 1;
    return 0;
  }
  if (x >= b && x <= c) return 1;
  if (x > a && x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

function triangle(x: number, a: number, b: number, c: number): number {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  if (x > a && x < b) return (x - a) / (b - a);
  return (c - x) / (c - b);
}

function fuzzifyWeather(score: number): FuzzyMembershipLevels {
  const x = clamp(score, 0, 100);
  return {
    rendah: round3(trapezoid(x, 0, 0, 25, 45)),
    sedang: round3(triangle(x, 30, 50, 72)),
    tinggi: round3(trapezoid(x, 58, 76, 100, 100)),
  };
}

function fuzzifyPriceVolatility(pct: number): FuzzyMembershipLevels {
  const x = clamp(pct, 0, 100);
  return {
    rendah: round3(trapezoid(x, 0, 0, 5, 11)),
    sedang: round3(triangle(x, 6, 13, 21)),
    tinggi: round3(trapezoid(x, 16, 24, 100, 100)),
  };
}

function fuzzifyDeliveryDelay(pct: number): FuzzyMembershipLevels {
  const x = clamp(pct, 0, 100);
  return {
    rendah: round3(trapezoid(x, 0, 0, 5, 12)),
    sedang: round3(triangle(x, 8, 16, 25)),
    tinggi: round3(trapezoid(x, 20, 30, 100, 100)),
  };
}

type LevelKey = keyof FuzzyMembershipLevels;
const LEVELS: LevelKey[] = ["rendah", "sedang", "tinggi"];
const LEVEL_INDEX: Record<LevelKey, number> = {
  rendah: 0,
  sedang: 1,
  tinggi: 2,
};

/**
 * Evaluasi Risiko Rantai Pasok berbasis Mamdani Fuzzy Logic:
 * - Fuzzifikasi 3 input (Cuaca 0–100, Volatilitas Harga %, Tingkat Keterlambatan %)
 * - Inferensi 27 aturan (min-AND, max-aggregation)
 * - Defuzzifikasi Centroid atas domain 0–100
 */
export function evaluateSupplyRisk(
  weatherScore: number,
  priceVolatilityPct: number,
  delayRatePct: number
): SupplyRiskEvaluation {
  const weather = fuzzifyWeather(weatherScore);
  const priceVolatility = fuzzifyPriceVolatility(priceVolatilityPct);
  const deliveryDelay = fuzzifyDeliveryDelay(delayRatePct);

  const outputActivation = {
    rendah: 0,
    sedang: 0,
    tinggi: 0,
    kritis: 0,
  };

  for (const wLevel of LEVELS) {
    for (const pLevel of LEVELS) {
      for (const dLevel of LEVELS) {
        const strength = Math.min(
          weather[wLevel],
          priceVolatility[pLevel],
          deliveryDelay[dLevel]
        );
        if (strength <= 0) continue;

        const wIdx = LEVEL_INDEX[wLevel];
        const pIdx = LEVEL_INDEX[pLevel];
        const dIdx = LEVEL_INDEX[dLevel];
        const highCount =
          (wIdx === 2 ? 1 : 0) + (pIdx === 2 ? 1 : 0) + (dIdx === 2 ? 1 : 0);
        const weightedSeverity = wIdx * 1.1 + pIdx * 1.0 + dIdx * 0.9;

        if (highCount >= 2 || weightedSeverity >= 4.7) {
          outputActivation.kritis = Math.max(outputActivation.kritis, strength);
        } else if (weightedSeverity >= 3.1 || highCount === 1) {
          outputActivation.tinggi = Math.max(outputActivation.tinggi, strength);
        } else if (weightedSeverity >= 1.5) {
          outputActivation.sedang = Math.max(outputActivation.sedang, strength);
        } else {
          outputActivation.rendah = Math.max(outputActivation.rendah, strength);
        }
      }
    }
  }

  // Centroid Defuzzification over [0..100]
  let numerator = 0;
  let denominator = 0;

  for (let x = 0; x <= 100; x++) {
    const muRendah = Math.min(
      outputActivation.rendah,
      trapezoid(x, 0, 0, 18, 35)
    );
    const muSedang = Math.min(outputActivation.sedang, triangle(x, 25, 45, 65));
    const muTinggi = Math.min(outputActivation.tinggi, triangle(x, 55, 72, 88));
    const muKritis = Math.min(
      outputActivation.kritis,
      trapezoid(x, 78, 88, 100, 100)
    );

    const muAgg = Math.max(muRendah, muSedang, muTinggi, muKritis);
    numerator += x * muAgg;
    denominator += muAgg;
  }

  const riskScore = denominator > 0 ? round1(numerator / denominator) : 0;

  let category: RiskCategory = "Rendah";
  if (riskScore >= 75) {
    category = "Kritis";
  } else if (riskScore >= 55) {
    category = "Tinggi";
  } else if (riskScore >= 32) {
    category = "Sedang";
  }

  const primaryDrivers: string[] = [];
  if (weather.tinggi >= 0.4 || weatherScore >= 60) {
    primaryDrivers.push(
      `Risiko cuaca ekstrem tinggi (skor ${round1(weatherScore)}/100) berpotensi menghambat panen & transportasi.`
    );
  } else if (weather.sedang >= 0.5) {
    primaryDrivers.push(
      `Kondisi cuaca sedang (skor ${round1(weatherScore)}/100) membutuhkan pemantauan kadar air komoditas.`
    );
  }

  if (priceVolatility.tinggi >= 0.4 || priceVolatilityPct >= 18) {
    primaryDrivers.push(
      `Volatilitas harga pasar tinggi (${round1(priceVolatilityPct)}%) menekan stabilitas anggaran pengadaan.`
    );
  } else if (priceVolatility.sedang >= 0.5) {
    primaryDrivers.push(
      `Fluktuasi harga pasar moderat (${round1(priceVolatilityPct)}%) memerlukan penguncian harga bertahap.`
    );
  }

  if (deliveryDelay.tinggi >= 0.4 || delayRatePct >= 20) {
    primaryDrivers.push(
      `Tingkat keterlambatan pengiriman tinggi (${round1(delayRatePct)}%) meningkatkan potensi stockout.`
    );
  } else if (deliveryDelay.sedang >= 0.5) {
    primaryDrivers.push(
      `Risiko keterlambatan logistik moderat (${round1(delayRatePct)}%) perlu cadangan waktu lead time.`
    );
  }

  if (primaryDrivers.length === 0) {
    primaryDrivers.push(
      "Seluruh indikator cuaca, harga pasar, dan ketepatan pengiriman berada pada rentang stabil."
    );
  }

  const recommendedAction =
    category === "Kritis"
      ? "Aktifkan rencana kontinjensi: alihkan minimal 40% alokasi ke pemasok wilayah alternatif dan naikkan Safety Stock segera."
      : category === "Tinggi"
        ? "Lakukan split-order lintas wilayah dan kunci harga kontrak jangka pendek untuk mencegah pembengkakan biaya."
        : category === "Sedang"
          ? "Pantau feed cuaca dan harga harian serta siapkan pemasok cadangan pada komoditas prioritas."
          : "Pertahankan pola pengadaan terjadwal dan evaluasi kinerja pemasok secara berkala.";

  return {
    riskScore,
    category,
    memberships: {
      weather,
      priceVolatility,
      deliveryDelay,
    },
    primaryDrivers,
    recommendedAction,
  };
}
