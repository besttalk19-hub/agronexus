import type {
  InventoryEvaluationResult,
  InventoryItem,
  InventoryStatus,
} from "@/types/agronexus";

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Menghitung ulang Safety Stock, Reorder Point, estimasi hari bertahan,
 * risiko susut (spoilage), rekomendasi pengadaan, dan status inventori.
 */
export function evaluateInventoryItem(
  item: InventoryItem,
  serviceLevelZ = 1.65
): InventoryEvaluationResult {
  const dailyUsage = Math.max(0.1, item.dailyUsageTon);
  const leadTime = Math.max(1, item.leadTimeDays);
  const currentStock = Math.max(0, item.currentStockTon);
  const daysUntilSpoilage = Math.max(0, item.daysUntilSpoilage);

  // Perishable commodities carry tighter variability multiplier
  const perishableFactor = daysUntilSpoilage <= 14 ? 0.65 : 0.5;
  const zRatio = Math.max(0.5, serviceLevelZ / 1.65);

  const safetyStockTon = round1(dailyUsage * leadTime * perishableFactor * zRatio);
  const reorderPointTon = round1(dailyUsage * leadTime + safetyStockTon);
  const daysOfCover = round1(currentStock / dailyUsage);

  const spoilageRiskTon =
    daysUntilSpoilage < daysOfCover
      ? round1((daysOfCover - daysUntilSpoilage) * dailyUsage)
      : 0;

  let status: InventoryStatus = "aman";
  const alerts: string[] = [];

  if (daysUntilSpoilage <= 5 || spoilageRiskTon > 0) {
    status = "kritis_susut";
    if (daysUntilSpoilage <= 5) {
      alerts.push(
        `Masa simpan tinggal ${daysUntilSpoilage} hari — prioritaskan penggunaan FIFO atau tawarkan di Bursa Surplus.`
      );
    }
    if (spoilageRiskTon > 0) {
      alerts.push(
        `Estimasi ${spoilageRiskTon} ton berisiko susut sebelum terserap pemakaian harian.`
      );
    }
  }

  if (currentStock <= safetyStockTon) {
    if (status === "aman") {
      status = "perlu_restock";
    }
    alerts.push(
      `Stok saat ini (${currentStock} ton) berada di bawah Safety Stock (${safetyStockTon} ton).`
    );
  } else if (currentStock <= reorderPointTon) {
    if (status === "aman") {
      status = "perlu_restock";
    }
    alerts.push(
      `Stok (${currentStock} ton) telah menyentuh Reorder Point (${reorderPointTon} ton) — jadwalkan pengadaan ulang.`
    );
  }

  if (alerts.length === 0) {
    alerts.push(
      `Stok mencukupi untuk ${daysOfCover} hari operasional tanpa risiko susut jangka pendek.`
    );
  }

  const targetCoverDays = Math.min(
    leadTime + 7,
    Math.max(leadTime + 2, Math.floor(daysUntilSpoilage * 0.75))
  );
  const idealStockTon = round1(dailyUsage * targetCoverDays + safetyStockTon);
  const recommendedOrderTon =
    currentStock <= reorderPointTon
      ? round1(Math.max(0, idealStockTon - currentStock))
      : 0;

  const updatedItem: InventoryItem = {
    ...item,
    safetyStockTon,
    reorderPointTon,
    daysOfCover,
    status,
  };

  return {
    item: updatedItem,
    safetyStockTon,
    reorderPointTon,
    daysOfCover,
    recommendedOrderTon,
    spoilageRiskTon,
    status,
    alerts,
  };
}

export function recalculateInventoryList(
  items: InventoryItem[],
  serviceLevelZ = 1.65
): InventoryEvaluationResult[] {
  return items.map((item) => evaluateInventoryItem(item, serviceLevelZ));
}
