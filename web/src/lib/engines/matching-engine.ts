import type {
  MatchingFilters,
  MatchingWeights,
  RankedSupplierResult,
  SupplierCatalog,
} from "@/types/agronexus";

export const DEFAULT_MATCHING_WEIGHTS: MatchingWeights = {
  price: 0.35,
  quality: 0.25,
  capacity: 0.2,
  onTime: 0.2,
};

function normalizeWeights(
  weights?: Partial<MatchingWeights>
): MatchingWeights {
  const merged: MatchingWeights = {
    price: Math.max(0, weights?.price ?? DEFAULT_MATCHING_WEIGHTS.price),
    quality: Math.max(0, weights?.quality ?? DEFAULT_MATCHING_WEIGHTS.quality),
    capacity: Math.max(
      0,
      weights?.capacity ?? DEFAULT_MATCHING_WEIGHTS.capacity
    ),
    onTime: Math.max(0, weights?.onTime ?? DEFAULT_MATCHING_WEIGHTS.onTime),
  };

  const sum = merged.price + merged.quality + merged.capacity + merged.onTime;
  if (sum <= 0) {
    return DEFAULT_MATCHING_WEIGHTS;
  }

  return {
    price: merged.price / sum,
    quality: merged.quality / sum,
    capacity: merged.capacity / sum,
    onTime: merged.onTime / sum,
  };
}

function minMaxBenefit(value: number, min: number, max: number): number {
  if (max === min) return 100;
  return ((value - min) / (max - min)) * 100;
}

function minMaxCost(value: number, min: number, max: number): number {
  if (max === min) return 100;
  return ((max - value) / (max - min)) * 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function rankSuppliers(
  catalogs: SupplierCatalog[],
  filters?: MatchingFilters,
  weights?: Partial<MatchingWeights>
): RankedSupplierResult[] {
  const normalizedWeights = normalizeWeights(weights);

  const filtered = catalogs.filter((item) => {
    if (filters?.commodityId && item.commodityId !== filters.commodityId) {
      return false;
    }
    if (
      filters?.region &&
      filters.region !== "all" &&
      item.region.toLowerCase() !== filters.region.toLowerCase()
    ) {
      return false;
    }
    if (
      filters?.grade &&
      filters.grade !== "all" &&
      item.grade.toLowerCase() !== filters.grade.toLowerCase()
    ) {
      return false;
    }
    if (
      filters?.minAvailableTon !== undefined &&
      item.availableTon < filters.minAvailableTon
    ) {
      return false;
    }
    if (
      filters?.maxPricePerKg !== undefined &&
      item.pricePerKg > filters.maxPricePerKg
    ) {
      return false;
    }
    if (
      filters?.maxDistanceKm !== undefined &&
      item.distanceKm > filters.maxDistanceKm
    ) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return [];
  }

  const prices = filtered.map((c) => c.pricePerKg);
  const qualities = filtered.map((c) => c.qualityScore);
  const capacities = filtered.map((c) => c.availableTon);
  const onTimes = filtered.map((c) => c.onTimeRate);

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minQuality = Math.min(...qualities);
  const maxQuality = Math.max(...qualities);
  const minCapacity = Math.min(...capacities);
  const maxCapacity = Math.max(...capacities);
  const minOnTime = Math.min(...onTimes);
  const maxOnTime = Math.max(...onTimes);

  const scored = filtered.map((catalog) => {
    const priceScore = round1(
      minMaxCost(catalog.pricePerKg, minPrice, maxPrice)
    );
    const qualityScore = round1(
      minMaxBenefit(catalog.qualityScore, minQuality, maxQuality)
    );
    const capacityScore = round1(
      minMaxBenefit(catalog.availableTon, minCapacity, maxCapacity)
    );
    const onTimeScore = round1(
      minMaxBenefit(catalog.onTimeRate, minOnTime, maxOnTime)
    );

    const weightedTotal =
      priceScore * normalizedWeights.price +
      qualityScore * normalizedWeights.quality +
      capacityScore * normalizedWeights.capacity +
      onTimeScore * normalizedWeights.onTime;

    const matchScore = round1(Math.min(100, Math.max(0, weightedTotal)));

    const recommendationTag: RankedSupplierResult["recommendationTag"] =
      matchScore >= 75
        ? "Sangat Cocok"
        : matchScore >= 55
          ? "Direkomendasikan"
          : "Alternatif";

    return {
      catalog,
      matchScore,
      rank: 0,
      breakdown: {
        priceScore,
        qualityScore,
        capacityScore,
        onTimeScore,
      },
      recommendationTag,
    };
  });

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (a.catalog.pricePerKg !== b.catalog.pricePerKg) {
      return a.catalog.pricePerKg - b.catalog.pricePerKg;
    }
    return b.catalog.rating - a.catalog.rating;
  });

  return scored.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
