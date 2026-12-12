import type {
  ProcurementAllocationItem,
  ProcurementOptimizationResult,
  SupplierCatalog,
} from "@/types/agronexus";

const GRADE_RANK: Record<string, number> = {
  "grade a": 4,
  a: 4,
  "grade b+": 3,
  "b+": 3,
  "grade b": 2,
  b: 2,
  "grade c": 1,
  c: 1,
};

function getGradeRank(grade: string): number {
  return GRADE_RANK[grade.trim().toLowerCase()] ?? 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Optimasi Alokasi Pengadaan Biaya Minimum (LP / Simplex-Optimal Box-Constrained Allocation).
 * Meminimalkan sum(price_i * 1000 * x_i) dengan kendala:
 *   0 <= x_i <= availableTon_i,  sum(x_i) = targetVolumeTon,  grade_i >= minGrade.
 */
export function optimizeProcurement(
  catalogs: SupplierCatalog[],
  targetVolumeTon: number,
  maxBudget: number,
  minGrade?: string
): ProcurementOptimizationResult {
  const safeTarget = Math.max(0, round2(targetVolumeTon));
  const safeBudget = Math.max(0, Math.round(maxBudget));

  if (safeTarget === 0) {
    return {
      feasible: false,
      reason: "Target volume pengadaan harus lebih besar dari 0 ton.",
      targetVolumeTon: 0,
      allocatedVolumeTon: 0,
      unmetVolumeTon: 0,
      maxBudgetIdr: safeBudget,
      totalOptimalCostIdr: 0,
      weightedAvgPricePerKg: 0,
      estimatedSavingsIdr: safeBudget,
      estimatedSavingsPct: 0,
      withinBudget: true,
      allocations: [],
    };
  }

  const requiredRank =
    minGrade && minGrade !== "all" ? getGradeRank(minGrade) : 0;

  const eligible = catalogs
    .filter((item) => item.availableTon > 0 && getGradeRank(item.grade) >= requiredRank)
    .sort((a, b) => {
      if (a.pricePerKg !== b.pricePerKg) return a.pricePerKg - b.pricePerKg;
      if (b.onTimeRate !== a.onTimeRate) return b.onTimeRate - a.onTimeRate;
      return b.qualityScore - a.qualityScore;
    });

  if (eligible.length === 0) {
    return {
      feasible: false,
      reason:
        "Tidak ditemukan pemasok yang memenuhi syarat grade minimum dan ketersediaan stok.",
      targetVolumeTon: safeTarget,
      allocatedVolumeTon: 0,
      unmetVolumeTon: safeTarget,
      maxBudgetIdr: safeBudget,
      totalOptimalCostIdr: 0,
      weightedAvgPricePerKg: 0,
      estimatedSavingsIdr: 0,
      estimatedSavingsPct: 0,
      withinBudget: false,
      allocations: [],
    };
  }

  let remainingTon = safeTarget;
  const allocations: ProcurementAllocationItem[] = [];
  let totalOptimalCostIdr = 0;

  for (const supplier of eligible) {
    if (remainingTon <= 0) break;

    const allocatedTon = round2(Math.min(remainingTon, supplier.availableTon));
    if (allocatedTon <= 0) continue;

    const subtotalCostIdr = Math.round(allocatedTon * 1000 * supplier.pricePerKg);
    totalOptimalCostIdr += subtotalCostIdr;
    remainingTon = round2(Math.max(0, remainingTon - allocatedTon));

    allocations.push({
      catalogId: supplier.id,
      supplierId: supplier.supplierId,
      supplierName: supplier.supplierName,
      region: supplier.region,
      grade: supplier.grade,
      allocatedTon,
      availableTon: supplier.availableTon,
      utilizationPct: round2((allocatedTon / supplier.availableTon) * 100),
      pricePerKg: supplier.pricePerKg,
      subtotalCostIdr,
      onTimeRate: supplier.onTimeRate,
      qualityScore: supplier.qualityScore,
    });
  }

  const allocatedVolumeTon = round2(safeTarget - remainingTon);
  const unmetVolumeTon = round2(remainingTon);
  const weightedAvgPricePerKg =
    allocatedVolumeTon > 0
      ? Math.round(totalOptimalCostIdr / (allocatedVolumeTon * 1000))
      : 0;

  const withinBudget = safeBudget > 0 ? totalOptimalCostIdr <= safeBudget : true;
  const estimatedSavingsIdr =
    safeBudget > 0 ? safeBudget - totalOptimalCostIdr : 0;
  const estimatedSavingsPct =
    safeBudget > 0 ? round2((estimatedSavingsIdr / safeBudget) * 100) : 0;

  const feasible = unmetVolumeTon === 0 && withinBudget;
  let reason: string | undefined;

  if (unmetVolumeTon > 0 && !withinBudget) {
    reason = `Kapasitas pemasok kurang ${unmetVolumeTon} ton dari target dan estimasi biaya melebihi batas anggaran.`;
  } else if (unmetVolumeTon > 0) {
    reason = `Kapasitas seluruh pemasok yang memenuhi grade hanya mencukupi ${allocatedVolumeTon} ton (kurang ${unmetVolumeTon} ton).`;
  } else if (!withinBudget) {
    const deficit = Math.abs(estimatedSavingsIdr).toLocaleString("id-ID");
    reason = `Biaya optimal masih melebihi batas anggaran sebesar Rp ${deficit}. Pertimbangkan penyesuaian grade atau penambahan plafon anggaran.`;
  }

  return {
    feasible,
    reason,
    targetVolumeTon: safeTarget,
    allocatedVolumeTon,
    unmetVolumeTon,
    maxBudgetIdr: safeBudget,
    totalOptimalCostIdr,
    weightedAvgPricePerKg,
    estimatedSavingsIdr,
    estimatedSavingsPct,
    withinBudget,
    allocations,
  };
}
