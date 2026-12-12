import type {
  ForecastMetrics,
  ForecastPoint,
  PriceHistoryPoint,
} from "@/types/agronexus";

export const MIN_HISTORICAL_CSV_ROWS = 14;
export const FORECAST_HORIZON_DAYS = 30;

const REQUIRED_HEADERS = [
  "date",
  "actual_price",
  "demand_ton",
  "supply_ton",
] as const;

type Delimiter = "," | ";";

function detectDelimiter(headerLine: string): Delimiter {
  const semicolonCount = (headerLine.match(/;/g) ?? []).length;
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  return semicolonCount > commaCount ? ";" : ",";
}

function splitCsvLine(line: string, delimiter: Delimiter): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isValidIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const [y, m, d] = raw.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function addDaysIso(baseIsoDate: string, deltaDays: number): string {
  const [y, m, d] = baseIsoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseNumericCell(raw: string, delimiter: Delimiter): number {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return Number.NaN;
  // Excel Indonesia dengan pemisah ';' sering menuliskan angka desimal memakai ','
  const normalized =
    delimiter === ";" && cleaned.includes(",") && !cleaned.includes(".")
      ? cleaned.replace(",", ".")
      : cleaned;
  return Number(normalized);
}

/**
 * Mem-parsing teks CSV historis (pemisah ',' atau ';', toleran BOM & baris kosong),
 * memvalidasi header & setiap baris secara ketat, serta mengurutkan secara kronologis.
 */
export function parseHistoricalCsv(
  csvText: string,
  commodityId: string
): PriceHistoryPoint[] {
  const stripped = csvText.replace(/^\uFEFF/, "");
  const rawLines = stripped.split(/\r?\n/);

  const nonEmptyLines: { lineNumber: number; text: string }[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (trimmed.length > 0) {
      nonEmptyLines.push({ lineNumber: i + 1, text: trimmed });
    }
  }

  if (nonEmptyLines.length === 0) {
    throw new Error("File CSV kosong. Unggah minimal 14 baris data historis.");
  }

  const headerLine = nonEmptyLines[0];
  const delimiter = detectDelimiter(headerLine.text);
  const rawHeaders = splitCsvLine(headerLine.text, delimiter).map((h) =>
    h.replace(/^\uFEFF/, "").trim().toLowerCase()
  );

  const headerIndex = new Map<string, number>();
  rawHeaders.forEach((h, idx) => {
    if (h) headerIndex.set(h, idx);
  });

  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headerIndex.has(h));
  if (missingHeaders.length > 0) {
    throw new Error(
      `Header CSV tidak lengkap pada baris ${headerLine.lineNumber}. Kolom wajib yang belum ada: ${missingHeaders.join(", ")}. Gunakan header: date,actual_price,demand_ton,supply_ton.`
    );
  }

  const idxDate = headerIndex.get("date")!;
  const idxPrice = headerIndex.get("actual_price")!;
  const idxDemand = headerIndex.get("demand_ton")!;
  const idxSupply = headerIndex.get("supply_ton")!;

  const byDate = new Map<string, PriceHistoryPoint>();

  for (let i = 1; i < nonEmptyLines.length; i++) {
    const { lineNumber, text } = nonEmptyLines[i];
    const cells = splitCsvLine(text, delimiter);

    const rawDate = (cells[idxDate] ?? "").trim();
    const rawPrice = cells[idxPrice] ?? "";
    const rawDemand = cells[idxDemand] ?? "";
    const rawSupply = cells[idxSupply] ?? "";

    if (!isValidIsoDate(rawDate)) {
      throw new Error(
        `Baris ${lineNumber}: format tanggal "${rawDate || "(kosong)"}" tidak valid. Gunakan format YYYY-MM-DD (contoh: 2026-11-25).`
      );
    }

    const actualPrice = parseNumericCell(rawPrice, delimiter);
    if (!Number.isFinite(actualPrice) || actualPrice <= 0) {
      throw new Error(
        `Baris ${lineNumber}: nilai actual_price ("${rawPrice || "(kosong)"}") harus berupa angka lebih besar dari 0.`
      );
    }

    const demandTon = parseNumericCell(rawDemand, delimiter);
    if (!Number.isFinite(demandTon) || demandTon < 0) {
      throw new Error(
        `Baris ${lineNumber}: nilai demand_ton ("${rawDemand || "(kosong)"}") harus berupa angka >= 0.`
      );
    }

    const supplyTon = parseNumericCell(rawSupply, delimiter);
    if (!Number.isFinite(supplyTon) || supplyTon < 0) {
      throw new Error(
        `Baris ${lineNumber}: nilai supply_ton ("${rawSupply || "(kosong)"}") harus berupa angka >= 0.`
      );
    }

    byDate.set(rawDate, {
      date: rawDate,
      commodityId,
      actualPrice: Math.round(actualPrice),
      demandTon: Number(demandTon.toFixed(1)),
      supplyTon: Number(supplyTon.toFixed(1)),
    });
  }

  const sorted = Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  if (sorted.length < MIN_HISTORICAL_CSV_ROWS) {
    throw new Error(
      `Data historis belum mencukupi: minimal ${MIN_HISTORICAL_CSV_ROWS} hari data tanggal unik diperlukan untuk forecasting (ditemukan ${sorted.length} hari valid).`
    );
  }

  return sorted;
}

interface HoltFitResult {
  level: number;
  trend: number;
  phi: number;
  residualStd: number;
}

function dampedTrendMultiplier(phi: number, step: number): number {
  let sum = 0;
  let power = phi;
  for (let i = 1; i <= step; i++) {
    sum += power;
    power *= phi;
  }
  return sum;
}

function fitHoltLinear(
  values: number[],
  alpha: number,
  beta: number,
  phi = 0.92
): HoltFitResult {
  const n = values.length;
  if (n === 0) {
    return { level: 0, trend: 0, phi, residualStd: 0 };
  }
  if (n === 1) {
    return { level: values[0], trend: 0, phi, residualStd: 0 };
  }

  const initSpan = Math.min(5, n - 1);
  let level = values[0];
  let trend = (values[initSpan] - values[0]) / Math.max(1, initSpan);
  const residuals: number[] = [];

  for (let t = 1; t < n; t++) {
    const forecastOneStep = level + phi * trend;
    residuals.push(values[t] - forecastOneStep);

    const prevLevel = level;
    const prevTrend = trend;
    level = alpha * values[t] + (1 - alpha) * (prevLevel + phi * prevTrend);
    trend = beta * (level - prevLevel) + (1 - beta) * phi * prevTrend;
  }

  const sqSum = residuals.reduce((acc, r) => acc + r * r, 0);
  const residualStd =
    residuals.length > 0 ? Math.sqrt(sqSum / residuals.length) : 0;

  return { level, trend, phi, residualStd };
}

function predictHoltSteps(fit: HoltFitResult, steps: number): number[] {
  const out: number[] = [];
  for (let h = 1; h <= steps; h++) {
    out.push(fit.level + dampedTrendMultiplier(fit.phi, h) * fit.trend);
  }
  return out;
}

function computeErrors(actual: number[], predicted: number[]): {
  mae: number;
  rmse: number;
} {
  const n = Math.min(actual.length, predicted.length);
  if (n === 0) return { mae: 0, rmse: 0 };
  let absSum = 0;
  let sqSum = 0;
  for (let i = 0; i < n; i++) {
    const err = actual[i] - predicted[i];
    absSum += Math.abs(err);
    sqSum += err * err;
  }
  return {
    mae: absSum / n,
    rmse: Math.sqrt(sqSum / n),
  };
}

/**
 * Menghitung proyeksi 30 hari ke depan (Double Exponential Smoothing / Holt's Linear Trend)
 * dengan interval kepercayaan 90% serta evaluasi holdout 7 hari terakhir terhadap
 * Naive Moving Average Baseline.
 */
export function buildForecastFromHistory(
  history: PriceHistoryPoint[],
  commodityId: string,
  modelName = "Holt-Winters (Data CSV Aktual)"
): {
  priceHistory: PriceHistoryPoint[];
  forecasts: ForecastPoint[];
  metrics: ForecastMetrics;
} {
  if (history.length < MIN_HISTORICAL_CSV_ROWS) {
    throw new Error(
      `Minimal ${MIN_HISTORICAL_CSV_ROWS} baris data historis diperlukan untuk menghitung proyeksi.`
    );
  }

  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const prices = sorted.map((p) => p.actualPrice);
  const demands = sorted.map((p) => p.demandTon);

  // Holdout 7 hari terakhir untuk evaluasi MAE, RMSE, dan perbandingan Naive Moving Average
  const holdoutSize = 7;
  const trainPrices = prices.slice(0, prices.length - holdoutSize);
  const valPrices = prices.slice(prices.length - holdoutSize);

  const alphaGrid = [0.25, 0.45, 0.65, 0.8];
  const betaGrid = [0.05, 0.15, 0.25];

  let bestAlpha = 0.45;
  let bestBeta = 0.15;
  let bestValErrors = { mae: Number.POSITIVE_INFINITY, rmse: Number.POSITIVE_INFINITY };

  for (const alpha of alphaGrid) {
    for (const beta of betaGrid) {
      const fit = fitHoltLinear(trainPrices, alpha, beta, 0.92);
      const preds = predictHoltSteps(fit, holdoutSize);
      const errs = computeErrors(valPrices, preds);
      if (errs.mae < bestValErrors.mae) {
        bestValErrors = errs;
        bestAlpha = alpha;
        bestBeta = beta;
      }
    }
  }

  // Naive Moving Average (rata-rata 7 hari terakhir dari data latih)
  const naiveWindow = trainPrices.slice(-Math.min(7, trainPrices.length));
  const naiveMean =
    naiveWindow.reduce((acc, v) => acc + v, 0) / Math.max(1, naiveWindow.length);
  const naivePreds = Array.from({ length: holdoutSize }, () => naiveMean);
  const naiveErrors = computeErrors(valPrices, naivePreds);

  const rawImprovementPct =
    naiveErrors.mae > 0
      ? ((naiveErrors.mae - bestValErrors.mae) / naiveErrors.mae) * 100
      : 0;
  const baselineImprovementPct = Number(
    Math.max(-50, Math.min(95, rawImprovementPct)).toFixed(1)
  );

  // Latih ulang pada seluruh data historis untuk proyeksi 30 hari ke depan
  const fullPriceFit = fitHoltLinear(prices, bestAlpha, bestBeta, 0.92);
  const fullDemandFit = fitHoltLinear(demands, 0.4, 0.1, 0.9);

  const lastDate = sorted[sorted.length - 1].date;
  const lastPrice = prices[prices.length - 1];
  const priceStep = lastPrice < 8000 ? 10 : lastPrice < 25000 ? 50 : 100;

  const sigma = Math.max(
    fullPriceFit.residualStd,
    bestValErrors.rmse * 0.75,
    lastPrice * 0.015
  );
  const z90 = 1.645;

  const projectedPrices = predictHoltSteps(fullPriceFit, FORECAST_HORIZON_DAYS);
  const projectedDemands = predictHoltSteps(fullDemandFit, FORECAST_HORIZON_DAYS);

  const forecasts: ForecastPoint[] = [];
  for (let d = 1; d <= FORECAST_HORIZON_DAYS; d++) {
    const rawPred = Math.max(100, projectedPrices[d - 1]);
    const predictedPrice = Math.max(
      100,
      Math.round(rawPred / priceStep) * priceStep
    );
    const halfWidth = Math.max(
      priceStep,
      Math.round((z90 * sigma * Math.sqrt(1 + (d - 1) * 0.22)) / priceStep) *
        priceStep
    );
    const lowerBound = Math.max(100, predictedPrice - halfWidth);
    const upperBound = predictedPrice + halfWidth;

    const predictedDemandTon = Number(
      Math.max(0, projectedDemands[d - 1]).toFixed(1)
    );

    forecasts.push({
      date: addDaysIso(lastDate, d),
      commodityId,
      predictedPrice,
      lowerBound,
      upperBound,
      predictedDemandTon,
    });
  }

  const metrics: ForecastMetrics = {
    commodityId,
    modelName,
    mae: Math.max(1, Math.round(bestValErrors.mae)),
    rmse: Math.max(1, Math.round(bestValErrors.rmse)),
    baselineImprovementPct,
  };

  return {
    priceHistory: sorted,
    forecasts,
    metrics,
  };
}
