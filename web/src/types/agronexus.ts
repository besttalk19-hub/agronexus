export type UserRole = "buyer" | "supplier" | "admin";

export type OrganizationType =
  | "koperasi"
  | "supplier"
  | "distributor"
  | "agroindustri"
  | "manufaktur";

export type VerificationStatus = "verified" | "pending" | "rejected";

export interface UserAccount {
  id: string;
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  orgId: string;
  orgName: string;
  region: string;
  createdAt: string;
}

export type PublicUserAccount = Omit<UserAccount, "password">;

export interface Organization {
  id: string;
  name: string;
  type: OrganizationType;
  region: string;
  verificationStatus: VerificationStatus;
  documentSummary: string;
  registeredAt: string;
  contactEmail?: string;
  nibNumber?: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

export interface Commodity {
  id: string;
  code: string;
  name: string;
  unit: string;
  grades: string[];
  referencePricePerKg: number;
  shelfLifeDays: number;
  historyCount?: number;
  forecastCount?: number;
  hasForecast?: boolean;
}

export interface SupplierCatalog {
  id: string;
  supplierId: string;
  supplierName: string;
  region: string;
  distanceKm: number;
  commodityId: string;
  commodityName: string;
  grade: string;
  pricePerKg: number;
  monthlyCapacityTon: number;
  availableTon: number;
  onTimeRate: number;
  qualityScore: number;
  rating: number;
}

export type PurchaseOrderStatus =
  | "diajukan"
  | "dikonfirmasi"
  | "dikirim"
  | "diterima"
  | "dievaluasi";

export type ShipmentMethod =
  | "Armada Sendiri"
  | "Diambil Pembeli"
  | "Ekspedisi Luar";

export type BuyerDeliveryPreference =
  | "Armada Supplier"
  | "Diambil Pembeli"
  | "Ekspedisi Luar";

export const PLATFORM_ADMIN_FEE_IDR = 150000;

export interface PurchaseOrderShipment {
  method?: ShipmentMethod;
  carrierNote?: string;
  estimatedArrival?: string;
  dispatchedAt?: string;
  actualArrival?: string;
  requestedMethod?: BuyerDeliveryPreference;
  buyerLogisticsNote?: string;
  adminFee?: number;
}

export interface PurchaseOrderGoodsReceipt {
  actualVolumeTon: number;
  actualGrade: string;
  rating: number;
  notes: string;
  receivedAt: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  buyerOrgId: string;
  buyerName: string;
  supplierOrgId: string;
  supplierName: string;
  commodityId: string;
  commodityName: string;
  grade: string;
  volumeTon: number;
  pricePerKg: number;
  totalValue: number;
  adminFee: number;
  grandTotal: number;
  status: PurchaseOrderStatus;
  createdAt: string;
  targetDate: string;
  shipment?: PurchaseOrderShipment;
  goodsReceipt?: PurchaseOrderGoodsReceipt;
}

export type InventoryStatus = "aman" | "perlu_restock" | "kritis_susut";

export interface InventoryItem {
  id: string;
  orgId: string;
  commodityId: string;
  commodityName: string;
  currentStockTon: number;
  dailyUsageTon: number;
  leadTimeDays: number;
  safetyStockTon: number;
  reorderPointTon: number;
  daysUntilSpoilage: number;
  status: InventoryStatus;
  daysOfCover?: number;
  updatedAt?: string;
}

export type SurplusStatus = "tersedia" | "terjual";

export interface SurplusListing {
  id: string;
  sellerOrgId: string;
  sellerName: string;
  region: string;
  commodityId: string;
  commodityName: string;
  grade: string;
  volumeTon: number;
  normalPricePerKg: number;
  surplusPricePerKg: number;
  validUntil: string;
  status: SurplusStatus;
  buyerOrgId?: string;
  buyerName?: string;
  claimedAt?: string;
}

export interface PriceHistoryPoint {
  date: string;
  commodityId: string;
  actualPrice: number;
  demandTon: number;
  supplyTon: number;
}

export interface ForecastPoint {
  date: string;
  commodityId: string;
  predictedPrice: number;
  lowerBound: number;
  upperBound: number;
  predictedDemandTon: number;
}

export interface ForecastMetrics {
  commodityId: string;
  modelName: string;
  mae: number;
  rmse: number;
  baselineImprovementPct: number;
}

export interface WeatherRiskFeed {
  region: string;
  rainfallMm: number;
  temperatureC: number;
  condition: string;
  weatherRiskScore: number;
  alertMessage: string;
}

export interface MockSimulationState {
  extremeWeatherActive: boolean;
  priceSpikeActive: boolean;
  updatedAt: string;
}

export interface DigitalTwinInput {
  commodityId?: string;
  commodityName?: string;
  baselineVolumeTon: number;
  baselinePricePerKg: number;
  baselineMarginPct?: number;
  currentStockTon?: number;
  dailyUsageTon?: number;
  leadTimeDays?: number;
  priceIncreasePct: number;
  deliveryDelayDays: number;
  weatherRiskScore: number;
  demandFluctuationPct: number;
  seed?: number;
}

export interface DigitalTwinHistogramBin {
  binLabel: string;
  minCostIdr: number;
  maxCostIdr: number;
  midpointIdr: number;
  count: number;
  probabilityPct: number;
}

export interface DigitalTwinMitigation {
  priority: "tinggi" | "sedang" | "rendah";
  title: string;
  action: string;
  estimatedImpact: string;
}

export interface DigitalTwinResult {
  iterations: number;
  baseline: {
    totalCostIdr: number;
    stockoutProbabilityPct: number;
    projectedMarginPct: number;
    avgFulfillmentDays: number;
  };
  simulated: {
    meanTotalCostIdr: number;
    p50TotalCostIdr: number;
    p95TotalCostIdr: number;
    minTotalCostIdr: number;
    maxTotalCostIdr: number;
    costDeltaIdr: number;
    costDeltaPct: number;
    stockoutProbabilityPct: number;
    projectedMarginPct: number;
    marginImpactPct: number;
    avgFulfillmentDays: number;
  };
  histogram: DigitalTwinHistogramBin[];
  mitigations: DigitalTwinMitigation[];
}

export type AuditEntityType =
  | "auth"
  | "organization"
  | "commodity"
  | "order"
  | "surplus"
  | "inventory"
  | "catalog"
  | "mock_control";

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}

/* ============================================================================
 * Analytics Engine Support Types
 * ========================================================================== */

export interface MatchingFilters {
  commodityId?: string;
  region?: string;
  grade?: string;
  minAvailableTon?: number;
  maxPricePerKg?: number;
  maxDistanceKm?: number;
}

export interface MatchingWeights {
  price: number;
  quality: number;
  capacity: number;
  onTime: number;
}

export interface MatchingScoreBreakdown {
  priceScore: number;
  qualityScore: number;
  capacityScore: number;
  onTimeScore: number;
}

export interface RankedSupplierResult {
  catalog: SupplierCatalog;
  matchScore: number;
  rank: number;
  breakdown: MatchingScoreBreakdown;
  recommendationTag: "Sangat Cocok" | "Direkomendasikan" | "Alternatif";
}

export interface ProcurementAllocationItem {
  catalogId: string;
  supplierId: string;
  supplierName: string;
  region: string;
  grade: string;
  allocatedTon: number;
  availableTon: number;
  utilizationPct: number;
  pricePerKg: number;
  subtotalCostIdr: number;
  onTimeRate: number;
  qualityScore: number;
}

export interface ProcurementOptimizationResult {
  feasible: boolean;
  reason?: string;
  targetVolumeTon: number;
  allocatedVolumeTon: number;
  unmetVolumeTon: number;
  maxBudgetIdr: number;
  totalOptimalCostIdr: number;
  weightedAvgPricePerKg: number;
  estimatedSavingsIdr: number;
  estimatedSavingsPct: number;
  withinBudget: boolean;
  allocations: ProcurementAllocationItem[];
}

export interface InventoryEvaluationResult {
  item: InventoryItem;
  safetyStockTon: number;
  reorderPointTon: number;
  daysOfCover: number;
  recommendedOrderTon: number;
  spoilageRiskTon: number;
  status: InventoryStatus;
  alerts: string[];
}

export type RiskCategory = "Rendah" | "Sedang" | "Tinggi" | "Kritis";

export interface FuzzyMembershipLevels {
  rendah: number;
  sedang: number;
  tinggi: number;
}

export interface SupplyRiskEvaluation {
  riskScore: number;
  category: RiskCategory;
  memberships: {
    weather: FuzzyMembershipLevels;
    priceVolatility: FuzzyMembershipLevels;
    deliveryDelay: FuzzyMembershipLevels;
  };
  primaryDrivers: string[];
  recommendedAction: string;
}

export interface ExternalCommodityPriceFeed {
  commodityId: string;
  code: string;
  name: string;
  unit: string;
  baseReferencePricePerKg: number;
  currentReferencePricePerKg: number;
  changePct: number;
  spikeActive: boolean;
  updatedAt: string;
}

export interface AdminRevenueOrderItem {
  id: string;
  poNumber: string;
  buyerName: string;
  supplierName: string;
  commodityName: string;
  grade: string;
  volumeTon: number;
  totalValue: number;
  adminFee: number;
  grandTotal: number;
  status: PurchaseOrderStatus;
  createdAt: string;
  revenueStatus: "terealisasi" | "potensi";
}

export interface AdminRevenueSummary {
  feePerPo: number;
  totalPoCount: number;
  realizedCount: number;
  pendingCount: number;
  realizedRevenue: number;
  pendingRevenue: number;
  totalPotentialRevenue: number;
  totalGmv: number;
  totalBilledValue: number;
  orders: AdminRevenueOrderItem[];
}
