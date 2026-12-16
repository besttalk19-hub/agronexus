import {
  SEED_AUDIT_LOGS,
  SEED_COMMODITIES,
  SEED_FORECAST_METRICS,
  SEED_FORECASTS,
  SEED_INVENTORY_ITEMS,
  SEED_MOCK_SIMULATION_STATE,
  SEED_ORGANIZATIONS,
  SEED_PRICE_HISTORY,
  SEED_PURCHASE_ORDERS,
  SEED_SUPPLIER_CATALOGS,
  SEED_SURPLUS_LISTINGS,
  SEED_USERS,
  SEED_WEATHER_FEEDS,
} from "@/data/seed-data";
import {
  buildForecastFromHistory,
  MIN_HISTORICAL_CSV_ROWS,
  parseHistoricalCsv,
} from "@/lib/engines/csv-forecast-engine";
import { evaluateInventoryItem } from "@/lib/engines/inventory-engine";
import {
  getSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/services/supabase";
import {
  generateCommodityTimeSeries,
  normalizeGradeLabel,
} from "@/lib/services/time-series-generator";
import {
  PLATFORM_ADMIN_FEE_IDR,
  type AdminRevenueOrderItem,
  type AdminRevenueSummary,
  type AuditEntityType,
  type AuditLogEntry,
  type BuyerDeliveryPreference,
  type Commodity,
  type ExternalCommodityPriceFeed,
  type ForecastMetrics,
  type ForecastPoint,
  type InventoryEvaluationResult,
  type InventoryItem,
  type InventoryStatus,
  type MockSimulationState,
  type Organization,
  type OrganizationType,
  type PriceHistoryPoint,
  type PublicUserAccount,
  type PurchaseOrder,
  type PurchaseOrderGoodsReceipt,
  type PurchaseOrderShipment,
  type PurchaseOrderStatus,
  type SupplierCatalog,
  type SurplusListing,
  type SurplusStatus,
  type UserAccount,
  type UserRole,
  type VerificationStatus,
  type WeatherRiskFeed,
} from "@/types/agronexus";

export interface ActorContext {
  id: string;
  name: string;
  role: UserRole;
  orgId?: string;
  orgName?: string;
}

interface AgroNexusMemoryStore {
  users: UserAccount[];
  organizations: Organization[];
  commodities: Commodity[];
  supplierCatalogs: SupplierCatalog[];
  purchaseOrders: PurchaseOrder[];
  inventoryItems: InventoryItem[];
  surplusListings: SurplusListing[];
  priceHistory: PriceHistoryPoint[];
  forecasts: ForecastPoint[];
  forecastMetrics: ForecastMetrics[];
  weatherFeeds: WeatherRiskFeed[];
  auditLogs: AuditLogEntry[];
  mockSimulationState: MockSimulationState;
}

const globalForStore = globalThis as typeof globalThis & {
  __agronexusStore?: AgroNexusMemoryStore;
};

function createInitialStore(): AgroNexusMemoryStore {
  return {
    users: structuredClone(SEED_USERS),
    organizations: structuredClone(SEED_ORGANIZATIONS),
    commodities: structuredClone(SEED_COMMODITIES),
    supplierCatalogs: structuredClone(SEED_SUPPLIER_CATALOGS),
    purchaseOrders: structuredClone(SEED_PURCHASE_ORDERS),
    inventoryItems: structuredClone(SEED_INVENTORY_ITEMS),
    surplusListings: structuredClone(SEED_SURPLUS_LISTINGS),
    priceHistory: structuredClone(SEED_PRICE_HISTORY),
    forecasts: structuredClone(SEED_FORECASTS),
    forecastMetrics: structuredClone(SEED_FORECAST_METRICS),
    weatherFeeds: structuredClone(SEED_WEATHER_FEEDS),
    auditLogs: structuredClone(SEED_AUDIT_LOGS),
    mockSimulationState: structuredClone(SEED_MOCK_SIMULATION_STATE),
  };
}

function getStore(): AgroNexusMemoryStore {
  if (!globalForStore.__agronexusStore) {
    globalForStore.__agronexusStore = createInitialStore();
  }
  return globalForStore.__agronexusStore;
}

export function resetStoreForDemo(): void {
  globalForStore.__agronexusStore = createInitialStore();
}

function toPublicUser(user: UserAccount): PublicUserAccount {
  const { password: _password, ...safeUser } = user;
  void _password;
  return safeUser;
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

const DEFAULT_SYSTEM_ACTOR: ActorContext = {
  id: "usr-admin-01",
  name: "Nadia Kusuma",
  role: "admin",
  orgId: "org-admin-agronexus",
  orgName: "Pengelola AgroNexus",
};

const PRODUCTION_HUB_REGIONS = new Set([
  "blitar",
  "kediri",
  "lamongan",
  "malang",
  "jember",
]);

const REGION_DISTANCE_KM: Record<string, number> = {
  surabaya: 15,
  sidoarjo: 28,
  gresik: 24,
  lamongan: 48,
  mojokerto: 52,
  pasuruan: 62,
  malang: 92,
  batu: 98,
  tuban: 104,
  kediri: 124,
  blitar: 158,
  jember: 198,
  banyuwangi: 285,
};

function estimateDistanceKm(region: string): number {
  const key = region.trim().toLowerCase();
  for (const [name, km] of Object.entries(REGION_DISTANCE_KM)) {
    if (key.includes(name)) return km;
  }
  return 110;
}

/* ============================================================================
 * PostgreSQL Row Types & Mappers (snake_case <-> camelCase)
 * ========================================================================== */

interface DbOrganizationRow {
  id: string;
  name: string;
  type: OrganizationType;
  region: string;
  verification_status: VerificationStatus;
  document_summary: string;
  registered_at: string;
  contact_email: string | null;
  nib_number: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
}

interface DbUserAccountRow {
  id: string;
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  org_id: string;
  org_name: string;
  region: string;
  created_at: string;
}

interface DbCommodityRow {
  id: string;
  code: string;
  name: string;
  unit: string;
  grades: string[];
  reference_price_per_kg: number;
  shelf_life_days: number;
}

interface DbSupplierCatalogRow {
  id: string;
  supplier_id: string;
  supplier_name: string;
  region: string;
  distance_km: number;
  commodity_id: string;
  commodity_name: string;
  grade: string;
  price_per_kg: number;
  monthly_capacity_ton: number;
  available_ton: number;
  on_time_rate: number;
  quality_score: number;
  rating: number;
}

interface DbPurchaseOrderRow {
  id: string;
  po_number: string;
  buyer_org_id: string;
  buyer_name: string;
  supplier_org_id: string;
  supplier_name: string;
  commodity_id: string;
  commodity_name: string;
  grade: string;
  volume_ton: number;
  price_per_kg: number;
  total_value: number | string;
  admin_fee?: number | null;
  status: PurchaseOrderStatus;
  created_at: string;
  target_date: string;
  shipment: PurchaseOrderShipment | null;
  goods_receipt: PurchaseOrderGoodsReceipt | null;
}

interface DbInventoryItemRow {
  id: string;
  org_id: string;
  commodity_id: string;
  commodity_name: string;
  current_stock_ton: number;
  daily_usage_ton: number;
  lead_time_days: number;
  safety_stock_ton: number;
  reorder_point_ton: number;
  days_until_spoilage: number;
  status: InventoryStatus;
  days_of_cover: number | null;
  updated_at: string;
}

interface DbSurplusListingRow {
  id: string;
  seller_org_id: string;
  seller_name: string;
  region: string;
  commodity_id: string;
  commodity_name: string;
  grade: string;
  volume_ton: number;
  normal_price_per_kg: number;
  surplus_price_per_kg: number;
  valid_until: string;
  status: SurplusStatus;
  buyer_org_id: string | null;
  buyer_name: string | null;
  claimed_at: string | null;
}

interface DbPriceHistoryRow {
  date: string;
  commodity_id: string;
  actual_price: number;
  demand_ton: number;
  supply_ton: number;
}

interface DbForecastRow {
  date: string;
  commodity_id: string;
  predicted_price: number;
  lower_bound: number;
  upper_bound: number;
  predicted_demand_ton: number;
}

interface DbForecastMetricRow {
  commodity_id: string;
  model_name: string;
  mae: number;
  rmse: number;
  baseline_improvement_pct: number;
}

interface DbWeatherFeedRow {
  region: string;
  rainfall_mm: number;
  temperature_c: number;
  condition: string;
  weather_risk_score: number;
  alert_message: string;
}

interface DbMockSimStateRow {
  id: number;
  extreme_weather_active: boolean;
  price_spike_active: boolean;
  updated_at: string;
}

interface DbAuditLogRow {
  id: string;
  timestamp: string;
  actor_id: string;
  actor_name: string;
  actor_role: UserRole;
  action: string;
  entity_type: AuditEntityType;
  entity_id: string;
  summary: string;
  metadata: Record<string, string | number | boolean | null> | null;
}

function mapOrganization(row: DbOrganizationRow): Organization {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    region: row.region,
    verificationStatus: row.verification_status,
    documentSummary: row.document_summary,
    registeredAt: row.registered_at,
    contactEmail: row.contact_email ?? undefined,
    nibNumber: row.nib_number ?? undefined,
    verifiedAt: row.verified_at ?? undefined,
    rejectionReason: row.rejection_reason ?? undefined,
  };
}

function mapUserAccount(row: DbUserAccountRow): UserAccount {
  return {
    id: row.id,
    email: row.email,
    password: row.password,
    fullName: row.full_name,
    role: row.role,
    orgId: row.org_id,
    orgName: row.org_name,
    region: row.region,
    createdAt: row.created_at,
  };
}

function mapCommodity(row: DbCommodityRow): Commodity {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    unit: row.unit,
    grades: Array.isArray(row.grades)
      ? row.grades
      : ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: Number(row.reference_price_per_kg),
    shelfLifeDays: Number(row.shelf_life_days),
  };
}

function mapSupplierCatalog(row: DbSupplierCatalogRow): SupplierCatalog {
  return {
    id: row.id,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    region: row.region,
    distanceKm: Number(row.distance_km),
    commodityId: row.commodity_id,
    commodityName: row.commodity_name,
    grade: row.grade,
    pricePerKg: Number(row.price_per_kg),
    monthlyCapacityTon: Number(row.monthly_capacity_ton),
    availableTon: Number(row.available_ton),
    onTimeRate: Number(row.on_time_rate),
    qualityScore: Number(row.quality_score),
    rating: Number(row.rating),
  };
}

function mapPurchaseOrder(row: DbPurchaseOrderRow): PurchaseOrder {
  const totalValue = Number(row.total_value);
  const rawAdminFee =
    row.admin_fee !== undefined && row.admin_fee !== null
      ? Number(row.admin_fee)
      : row.shipment?.adminFee !== undefined && row.shipment?.adminFee !== null
        ? Number(row.shipment.adminFee)
        : PLATFORM_ADMIN_FEE_IDR;
  const adminFee =
    Number.isFinite(rawAdminFee) && rawAdminFee >= 0
      ? rawAdminFee
      : PLATFORM_ADMIN_FEE_IDR;
  const grandTotal = totalValue + adminFee;

  return {
    id: row.id,
    poNumber: row.po_number,
    buyerOrgId: row.buyer_org_id,
    buyerName: row.buyer_name,
    supplierOrgId: row.supplier_org_id,
    supplierName: row.supplier_name,
    commodityId: row.commodity_id,
    commodityName: row.commodity_name,
    grade: row.grade,
    volumeTon: Number(row.volume_ton),
    pricePerKg: Number(row.price_per_kg),
    totalValue,
    adminFee,
    grandTotal,
    status: row.status,
    createdAt: row.created_at,
    targetDate: String(row.target_date).slice(0, 10),
    shipment: row.shipment ?? undefined,
    goodsReceipt: row.goods_receipt ?? undefined,
  };
}

function mapInventoryItem(row: DbInventoryItemRow): InventoryItem {
  return {
    id: row.id,
    orgId: row.org_id,
    commodityId: row.commodity_id,
    commodityName: row.commodity_name,
    currentStockTon: Number(row.current_stock_ton),
    dailyUsageTon: Number(row.daily_usage_ton),
    leadTimeDays: Number(row.lead_time_days),
    safetyStockTon: Number(row.safety_stock_ton),
    reorderPointTon: Number(row.reorder_point_ton),
    daysUntilSpoilage: Number(row.days_until_spoilage),
    status: row.status,
    daysOfCover:
      row.days_of_cover !== null ? Number(row.days_of_cover) : undefined,
    updatedAt: row.updated_at,
  };
}

function mapSurplusListing(row: DbSurplusListingRow): SurplusListing {
  return {
    id: row.id,
    sellerOrgId: row.seller_org_id,
    sellerName: row.seller_name,
    region: row.region,
    commodityId: row.commodity_id,
    commodityName: row.commodity_name,
    grade: row.grade,
    volumeTon: Number(row.volume_ton),
    normalPricePerKg: Number(row.normal_price_per_kg),
    surplusPricePerKg: Number(row.surplus_price_per_kg),
    validUntil: row.valid_until,
    status: row.status,
    buyerOrgId: row.buyer_org_id ?? undefined,
    buyerName: row.buyer_name ?? undefined,
    claimedAt: row.claimed_at ?? undefined,
  };
}

function mapPriceHistory(row: DbPriceHistoryRow): PriceHistoryPoint {
  return {
    date: String(row.date).slice(0, 10),
    commodityId: row.commodity_id,
    actualPrice: Number(row.actual_price),
    demandTon: Number(row.demand_ton),
    supplyTon: Number(row.supply_ton),
  };
}

function mapForecast(row: DbForecastRow): ForecastPoint {
  return {
    date: String(row.date).slice(0, 10),
    commodityId: row.commodity_id,
    predictedPrice: Number(row.predicted_price),
    lowerBound: Number(row.lower_bound),
    upperBound: Number(row.upper_bound),
    predictedDemandTon: Number(row.predicted_demand_ton),
  };
}

function mapForecastMetric(row: DbForecastMetricRow): ForecastMetrics {
  return {
    commodityId: row.commodity_id,
    modelName: row.model_name,
    mae: Number(row.mae),
    rmse: Number(row.rmse),
    baselineImprovementPct: Number(row.baseline_improvement_pct),
  };
}

function mapWeatherFeed(row: DbWeatherFeedRow): WeatherRiskFeed {
  return {
    region: row.region,
    rainfallMm: Number(row.rainfall_mm),
    temperatureC: Number(row.temperature_c),
    condition: row.condition,
    weatherRiskScore: Number(row.weather_risk_score),
    alertMessage: row.alert_message,
  };
}

function mapAuditLog(row: DbAuditLogRow): AuditLogEntry {
  return {
    id: row.id,
    timestamp: row.timestamp,
    actorId: row.actor_id,
    actorName: row.actor_name,
    actorRole: row.actor_role,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    summary: row.summary,
    metadata: row.metadata ?? undefined,
  };
}

function throwOnDbError(error: { message: string } | null, context: string) {
  if (error) {
    throw new Error(`Supabase error (${context}): ${error.message}`);
  }
}

/* ============================================================================
 * Audit Log Service
 * ========================================================================== */

export async function appendAuditLog(entry: {
  actor?: ActorContext | null;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<AuditLogEntry> {
  const actor = entry.actor ?? DEFAULT_SYSTEM_ACTOR;
  const log: AuditLogEntry = {
    id: makeId("aud"),
    timestamp: nowIso(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    summary: entry.summary,
    metadata: entry.metadata,
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from("audit_logs")
      .insert({
        id: log.id,
        timestamp: log.timestamp,
        actor_id: log.actorId,
        actor_name: log.actorName,
        actor_role: log.actorRole,
        action: log.action,
        entity_type: log.entityType,
        entity_id: log.entityId,
        summary: log.summary,
        metadata: log.metadata ?? null,
      })
      .select("*")
      .single();
    throwOnDbError(error, "appendAuditLog");
    return mapAuditLog(data as DbAuditLogRow);
  }

  const store = getStore();
  store.auditLogs.unshift(log);
  return structuredClone(log);
}

export async function listAuditLogs(filters?: {
  entityType?: AuditEntityType;
  actorRole?: UserRole;
  limit?: number;
}): Promise<AuditLogEntry[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    let query = sb
      .from("audit_logs")
      .select("*")
      .order("timestamp", { ascending: false });

    if (filters?.entityType) {
      query = query.eq("entity_type", filters.entityType);
    }
    if (filters?.actorRole) {
      query = query.eq("actor_role", filters.actorRole);
    }
    if (filters?.limit && filters.limit > 0) {
      query = query.limit(filters.limit);
    }

    const { data, error } = await query;
    throwOnDbError(error, "listAuditLogs");
    return ((data ?? []) as DbAuditLogRow[]).map(mapAuditLog);
  }

  const store = getStore();
  let rows = [...store.auditLogs];
  if (filters?.entityType) {
    rows = rows.filter((r) => r.entityType === filters.entityType);
  }
  if (filters?.actorRole) {
    rows = rows.filter((r) => r.actorRole === filters.actorRole);
  }
  if (filters?.limit && filters.limit > 0) {
    rows = rows.slice(0, filters.limit);
  }
  return structuredClone(rows);
}

/* ============================================================================
 * Auth & Organization Registration / Verification Services
 * ========================================================================== */

export async function authenticateUser(
  email: string,
  password: string
): Promise<PublicUserAccount | null> {
  const normalized = email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from("user_accounts")
      .select("*")
      .ilike("email", normalized)
      .maybeSingle();
    throwOnDbError(error, "authenticateUser");
    if (!data) return null;
    const account = mapUserAccount(data as DbUserAccountRow);
    if (account.password !== password) return null;
    return toPublicUser(account);
  }

  const store = getStore();
  const matched = store.users.find(
    (u) => u.email.toLowerCase() === normalized && u.password === password
  );
  if (!matched) return null;
  return toPublicUser(matched);
}

export async function getUserById(
  userId: string
): Promise<PublicUserAccount | null> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from("user_accounts")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    throwOnDbError(error, "getUserById");
    if (!data) return null;
    return toPublicUser(mapUserAccount(data as DbUserAccountRow));
  }

  const store = getStore();
  const matched = store.users.find((u) => u.id === userId);
  return matched ? toPublicUser(matched) : null;
}

export interface RegisterOrganizationPayload {
  email: string;
  password: string;
  fullName: string;
  role: Extract<UserRole, "buyer" | "supplier">;
  orgName: string;
  orgType: OrganizationType;
  region: string;
  documentSummary: string;
  nibNumber?: string;
}

export async function registerOrganizationAccount(
  payload: RegisterOrganizationPayload
): Promise<{
  user: PublicUserAccount;
  organization: Organization;
}> {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const timestamp = nowIso();
  const orgId = makeId("org");
  const userId = makeId("usr");

  const organization: Organization = {
    id: orgId,
    name: payload.orgName.trim(),
    type: payload.orgType,
    region: payload.region.trim(),
    verificationStatus: "pending",
    documentSummary: payload.documentSummary.trim(),
    registeredAt: timestamp,
    contactEmail: normalizedEmail,
    nibNumber: payload.nibNumber?.trim(),
  };

  const user: UserAccount = {
    id: userId,
    email: normalizedEmail,
    password: payload.password,
    fullName: payload.fullName.trim(),
    role: payload.role,
    orgId,
    orgName: organization.name,
    region: organization.region,
    createdAt: timestamp,
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();

    const { data: existing, error: existingErr } = await sb
      .from("user_accounts")
      .select("id")
      .ilike("email", normalizedEmail)
      .maybeSingle();
    throwOnDbError(existingErr, "registerOrganizationAccount.checkEmail");
    if (existing) {
      throw new Error("Email sudah terdaftar di ekosistem AgroNexus.");
    }

    const { data: orgRow, error: orgErr } = await sb
      .from("organizations")
      .insert({
        id: organization.id,
        name: organization.name,
        type: organization.type,
        region: organization.region,
        verification_status: organization.verificationStatus,
        document_summary: organization.documentSummary,
        registered_at: organization.registeredAt,
        contact_email: organization.contactEmail ?? null,
        nib_number: organization.nibNumber ?? null,
      })
      .select("*")
      .single();
    throwOnDbError(orgErr, "registerOrganizationAccount.insertOrg");

    const { data: userRow, error: userErr } = await sb
      .from("user_accounts")
      .insert({
        id: user.id,
        email: user.email,
        password: user.password,
        full_name: user.fullName,
        role: user.role,
        org_id: user.orgId,
        org_name: user.orgName,
        region: user.region,
        created_at: user.createdAt,
      })
      .select("*")
      .single();
    throwOnDbError(userErr, "registerOrganizationAccount.insertUser");

    await appendAuditLog({
      actor: {
        id: user.id,
        name: user.fullName,
        role: user.role,
        orgId: organization.id,
        orgName: organization.name,
      },
      action: "REGISTER_ORGANIZATION",
      entityType: "organization",
      entityId: organization.id,
      summary: `Pendaftaran organisasi baru "${organization.name}" (${organization.type}, ${organization.region}) masuk antrean verifikasi Admin.`,
      metadata: {
        verificationStatus: "pending",
        role: user.role,
      },
    });

    return {
      user: toPublicUser(mapUserAccount(userRow as DbUserAccountRow)),
      organization: mapOrganization(orgRow as DbOrganizationRow),
    };
  }

  const store = getStore();
  const existing = store.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (existing) {
    throw new Error("Email sudah terdaftar di ekosistem AgroNexus.");
  }

  store.organizations.unshift(organization);
  store.users.push(user);

  await appendAuditLog({
    actor: {
      id: user.id,
      name: user.fullName,
      role: user.role,
      orgId: organization.id,
      orgName: organization.name,
    },
    action: "REGISTER_ORGANIZATION",
    entityType: "organization",
    entityId: organization.id,
    summary: `Pendaftaran organisasi baru "${organization.name}" (${organization.type}, ${organization.region}) masuk antrean verifikasi Admin.`,
    metadata: {
      verificationStatus: "pending",
      role: user.role,
    },
  });

  return {
    user: toPublicUser(user),
    organization: structuredClone(organization),
  };
}

export async function listOrganizations(filters?: {
  verificationStatus?: VerificationStatus;
  type?: OrganizationType;
}): Promise<Organization[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    let query = sb
      .from("organizations")
      .select("*")
      .order("registered_at", { ascending: false });

    if (filters?.verificationStatus) {
      query = query.eq("verification_status", filters.verificationStatus);
    }
    if (filters?.type) {
      query = query.eq("type", filters.type);
    }

    const { data, error } = await query;
    throwOnDbError(error, "listOrganizations");
    return ((data ?? []) as DbOrganizationRow[]).map(mapOrganization);
  }

  const store = getStore();
  let rows = [...store.organizations];
  if (filters?.verificationStatus) {
    rows = rows.filter(
      (o) => o.verificationStatus === filters.verificationStatus
    );
  }
  if (filters?.type) {
    rows = rows.filter((o) => o.type === filters.type);
  }
  return structuredClone(rows);
}

export async function reviewOrganizationVerification(
  orgId: string,
  decision: Extract<VerificationStatus, "verified" | "rejected">,
  actor?: ActorContext | null,
  rejectionReason?: string
): Promise<Organization> {
  const verifiedAt = decision === "verified" ? nowIso() : null;
  const resolvedReason =
    decision === "rejected"
      ? rejectionReason?.trim() || "Dokumen legalitas belum memenuhi persyaratan."
      : null;

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data: existing, error: findErr } = await sb
      .from("organizations")
      .select("id")
      .eq("id", orgId)
      .maybeSingle();
    throwOnDbError(findErr, "reviewOrganizationVerification.find");
    if (!existing) {
      throw new Error(`Organisasi dengan id "${orgId}" tidak ditemukan.`);
    }

    const { data, error } = await sb
      .from("organizations")
      .update({
        verification_status: decision,
        verified_at: verifiedAt,
        rejection_reason: resolvedReason,
      })
      .eq("id", orgId)
      .select("*")
      .single();
    throwOnDbError(error, "reviewOrganizationVerification.update");

    const updated = mapOrganization(data as DbOrganizationRow);

    await appendAuditLog({
      actor,
      action:
        decision === "verified" ? "APPROVE_ORGANIZATION" : "REJECT_ORGANIZATION",
      entityType: "organization",
      entityId: updated.id,
      summary:
        decision === "verified"
          ? `Menyetujui verifikasi organisasi "${updated.name}" (${updated.region}).`
          : `Menolak verifikasi organisasi "${updated.name}": ${updated.rejectionReason}`,
      metadata: { decision },
    });

    return updated;
  }

  const store = getStore();
  const org = store.organizations.find((o) => o.id === orgId);
  if (!org) {
    throw new Error(`Organisasi dengan id "${orgId}" tidak ditemukan.`);
  }

  org.verificationStatus = decision;
  if (decision === "verified") {
    org.verifiedAt = verifiedAt ?? nowIso();
    org.rejectionReason = undefined;
  } else {
    org.rejectionReason = resolvedReason ?? undefined;
  }

  await appendAuditLog({
    actor,
    action:
      decision === "verified" ? "APPROVE_ORGANIZATION" : "REJECT_ORGANIZATION",
    entityType: "organization",
    entityId: org.id,
    summary:
      decision === "verified"
        ? `Menyetujui verifikasi organisasi "${org.name}" (${org.region}).`
        : `Menolak verifikasi organisasi "${org.name}": ${org.rejectionReason}`,
    metadata: { decision },
  });

  return structuredClone(org);
}

/* ============================================================================
 * Admin Mock Control & External Feeds (Weather + Reference Market Prices)
 * ========================================================================== */

export async function getMockSimulationState(): Promise<MockSimulationState> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from("mock_simulation_state")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    throwOnDbError(error, "getMockSimulationState");
    if (!data) {
      return structuredClone(SEED_MOCK_SIMULATION_STATE);
    }
    const row = data as DbMockSimStateRow;
    return {
      extremeWeatherActive: Boolean(row.extreme_weather_active),
      priceSpikeActive: Boolean(row.price_spike_active),
      updatedAt: row.updated_at,
    };
  }

  return structuredClone(getStore().mockSimulationState);
}

export async function updateMockSimulationState(
  patch: {
    extremeWeatherActive?: boolean;
    priceSpikeActive?: boolean;
    reset?: boolean;
  },
  actor?: ActorContext | null
): Promise<MockSimulationState> {
  if (isSupabaseConfigured()) {
    const current = await getMockSimulationState();
    const nextState: MockSimulationState = patch.reset
      ? {
          extremeWeatherActive: false,
          priceSpikeActive: false,
          updatedAt: nowIso(),
        }
      : {
          extremeWeatherActive:
            patch.extremeWeatherActive ?? current.extremeWeatherActive,
          priceSpikeActive: patch.priceSpikeActive ?? current.priceSpikeActive,
          updatedAt: nowIso(),
        };

    const sb = getSupabaseAdminClient();
    const { error } = await sb.from("mock_simulation_state").upsert(
      {
        id: 1,
        extreme_weather_active: nextState.extremeWeatherActive,
        price_spike_active: nextState.priceSpikeActive,
        updated_at: nextState.updatedAt,
      },
      { onConflict: "id" }
    );
    throwOnDbError(error, "updateMockSimulationState");

    await appendAuditLog({
      actor,
      action: patch.reset ? "RESET_MOCK_SIMULATION" : "UPDATE_MOCK_SIMULATION",
      entityType: "mock_control",
      entityId: "mock-simulation-state",
      summary: patch.reset
        ? "Mereset seluruh simulasi Mock API eksternal ke kondisi normal."
        : `Memperbarui simulasi Mock API: Cuaca Ekstrem=${nextState.extremeWeatherActive ? "AKTIF" : "Normal"}, Lonjakan Harga +20%=${nextState.priceSpikeActive ? "AKTIF" : "Normal"}.`,
      metadata: {
        extremeWeatherActive: nextState.extremeWeatherActive,
        priceSpikeActive: nextState.priceSpikeActive,
      },
    });

    return nextState;
  }

  const store = getStore();
  if (patch.reset) {
    store.mockSimulationState = {
      extremeWeatherActive: false,
      priceSpikeActive: false,
      updatedAt: nowIso(),
    };
  } else {
    store.mockSimulationState = {
      extremeWeatherActive:
        patch.extremeWeatherActive ??
        store.mockSimulationState.extremeWeatherActive,
      priceSpikeActive:
        patch.priceSpikeActive ?? store.mockSimulationState.priceSpikeActive,
      updatedAt: nowIso(),
    };
  }

  const state = store.mockSimulationState;
  await appendAuditLog({
    actor,
    action: patch.reset ? "RESET_MOCK_SIMULATION" : "UPDATE_MOCK_SIMULATION",
    entityType: "mock_control",
    entityId: "mock-simulation-state",
    summary: patch.reset
      ? "Mereset seluruh simulasi Mock API eksternal ke kondisi normal."
      : `Memperbarui simulasi Mock API: Cuaca Ekstrem=${state.extremeWeatherActive ? "AKTIF" : "Normal"}, Lonjakan Harga +20%=${state.priceSpikeActive ? "AKTIF" : "Normal"}.`,
    metadata: {
      extremeWeatherActive: state.extremeWeatherActive,
      priceSpikeActive: state.priceSpikeActive,
    },
  });

  return structuredClone(state);
}

function applyWeatherSimulation(
  baseFeeds: WeatherRiskFeed[],
  sim: MockSimulationState,
  region?: string
): WeatherRiskFeed[] {
  return baseFeeds
    .filter((f) =>
      region && region !== "all"
        ? f.region.toLowerCase() === region.toLowerCase()
        : true
    )
    .map((feed) => {
      if (!sim.extremeWeatherActive) {
        return { ...feed };
      }

      const isHub = PRODUCTION_HUB_REGIONS.has(feed.region.toLowerCase());
      const rainfallBoost = isHub ? 95 : 48;
      const riskBoost = isHub ? 44 : 32;
      const nextRainfall = Math.round(feed.rainfallMm + rainfallBoost);
      const nextRisk = Math.min(96, Math.round(feed.weatherRiskScore + riskBoost));

      return {
        ...feed,
        rainfallMm: nextRainfall,
        temperatureC: Number((feed.temperatureC - 2.1).toFixed(1)),
        condition: isHub
          ? "Hujan Ekstrem & Angin Kencang"
          : "Hujan Lebat & Genangan Jalur Logistik",
        weatherRiskScore: nextRisk,
        alertMessage: isHub
          ? `PERINGATAN DINI: Curah hujan ekstrem (${nextRainfall} mm) di sentra ${feed.region} berisiko menghambat panen, pengeringan, dan pengiriman antar-kota.`
          : `SIAGA LOGISTIK: Hujan lebat (${nextRainfall} mm) di ${feed.region} memperlambat proses bongkar muat gudang.`,
      };
    });
}

export async function getWeatherFeeds(region?: string): Promise<{
  simulation: MockSimulationState;
  feeds: WeatherRiskFeed[];
}> {
  const sim = await getMockSimulationState();

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from("weather_feeds")
      .select("*")
      .order("region", { ascending: true });
    throwOnDbError(error, "getWeatherFeeds");
    const baseFeeds = ((data ?? []) as DbWeatherFeedRow[]).map(mapWeatherFeed);
    return {
      simulation: sim,
      feeds: applyWeatherSimulation(baseFeeds, sim, region),
    };
  }

  const store = getStore();
  return {
    simulation: sim,
    feeds: applyWeatherSimulation(store.weatherFeeds, sim, region),
  };
}

export async function getExternalCommodityPrices(
  commodityId?: string
): Promise<{
  simulation: MockSimulationState;
  prices: ExternalCommodityPriceFeed[];
}> {
  const [sim, commodities] = await Promise.all([
    getMockSimulationState(),
    listCommodities(),
  ]);

  const prices: ExternalCommodityPriceFeed[] = commodities
    .filter((c) => (commodityId ? c.id === commodityId : true))
    .map((commodity) => {
      const multiplier = sim.priceSpikeActive ? 1.2 : 1;
      const currentPrice = Math.round(commodity.referencePricePerKg * multiplier);
      return {
        commodityId: commodity.id,
        code: commodity.code,
        name: commodity.name,
        unit: commodity.unit,
        baseReferencePricePerKg: commodity.referencePricePerKg,
        currentReferencePricePerKg: currentPrice,
        changePct: sim.priceSpikeActive ? 20 : 0,
        spikeActive: sim.priceSpikeActive,
        updatedAt: sim.updatedAt,
      };
    });

  return {
    simulation: sim,
    prices,
  };
}

/* ============================================================================
 * Master Commodities Service (with Cold Start Metadata)
 * ========================================================================== */

async function fetchCommodityRowCounts(
  table: "price_history" | "forecasts"
): Promise<Map<string, number>> {
  const sb = getSupabaseAdminClient();
  const counts = new Map<string, number>();
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await sb
      .from(table)
      .select("commodity_id")
      .order("commodity_id", { ascending: true })
      .order("date", { ascending: true })
      .range(from, from + pageSize - 1);
    throwOnDbError(error, `fetchCommodityRowCounts.${table}`);
    const rows = (data ?? []) as { commodity_id: string }[];
    for (const row of rows) {
      counts.set(row.commodity_id, (counts.get(row.commodity_id) ?? 0) + 1);
    }
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return counts;
}

export async function listCommodities(): Promise<Commodity[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const [cmdRes, histCounts, foreCounts] = await Promise.all([
      sb.from("commodities").select("*").order("code", { ascending: true }),
      fetchCommodityRowCounts("price_history"),
      fetchCommodityRowCounts("forecasts"),
    ]);
    throwOnDbError(cmdRes.error, "listCommodities");
    return ((cmdRes.data ?? []) as DbCommodityRow[]).map((row) => {
      const base = mapCommodity(row);
      const historyCount = histCounts.get(base.id) ?? 0;
      const forecastCount = foreCounts.get(base.id) ?? 0;
      return {
        ...base,
        historyCount,
        forecastCount,
        hasForecast:
          historyCount >= MIN_HISTORICAL_CSV_ROWS && forecastCount > 0,
      };
    });
  }

  const store = getStore();
  const histCounts = new Map<string, number>();
  for (const h of store.priceHistory) {
    histCounts.set(h.commodityId, (histCounts.get(h.commodityId) ?? 0) + 1);
  }
  const foreCounts = new Map<string, number>();
  for (const f of store.forecasts) {
    foreCounts.set(f.commodityId, (foreCounts.get(f.commodityId) ?? 0) + 1);
  }

  return store.commodities.map((c) => {
    const historyCount = histCounts.get(c.id) ?? 0;
    const forecastCount = foreCounts.get(c.id) ?? 0;
    return {
      ...structuredClone(c),
      historyCount,
      forecastCount,
      hasForecast:
        historyCount >= MIN_HISTORICAL_CSV_ROWS && forecastCount > 0,
    };
  });
}

export interface CreateCommodityPayload {
  code: string;
  name: string;
  unit?: string;
  grades?: string[];
  referencePricePerKg: number;
  shelfLifeDays: number;
}

export async function createCommodity(
  payload: CreateCommodityPayload,
  actor?: ActorContext | null
): Promise<Commodity> {
  const code = payload.code.trim().toUpperCase();
  const normalizedGrades =
    payload.grades && payload.grades.length > 0
      ? Array.from(
          new Set(
            payload.grades.map((g) => normalizeGradeLabel(g)).filter(Boolean)
          )
        )
      : ["Grade A", "Grade B", "Grade C"];

  const commodity: Commodity = {
    id: makeId("cmd"),
    code,
    name: payload.name.trim(),
    unit: payload.unit?.trim() || "kg",
    grades: normalizedGrades,
    referencePricePerKg: Math.round(payload.referencePricePerKg),
    shelfLifeDays: Math.max(1, Math.round(payload.shelfLifeDays)),
    historyCount: 0,
    forecastCount: 0,
    hasForecast: false,
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data: dup, error: dupErr } = await sb
      .from("commodities")
      .select("id")
      .ilike("code", code)
      .maybeSingle();
    throwOnDbError(dupErr, "createCommodity.checkCode");
    if (dup) {
      throw new Error(`Kode komoditas "${code}" sudah digunakan.`);
    }

    const { data, error } = await sb
      .from("commodities")
      .insert({
        id: commodity.id,
        code: commodity.code,
        name: commodity.name,
        unit: commodity.unit,
        grades: commodity.grades,
        reference_price_per_kg: commodity.referencePricePerKg,
        shelf_life_days: commodity.shelfLifeDays,
      })
      .select("*")
      .single();
    throwOnDbError(error, "createCommodity.insert");

    const inserted: Commodity = {
      ...mapCommodity(data as DbCommodityRow),
      historyCount: 0,
      forecastCount: 0,
      hasForecast: false,
    };

    await appendAuditLog({
      actor,
      action: "CREATE_COMMODITY",
      entityType: "commodity",
      entityId: inserted.id,
      summary: `Menambahkan komoditas master baru "${inserted.name}" (${inserted.code}) dengan harga referensi Rp ${inserted.referencePricePerKg.toLocaleString("id-ID")}/${inserted.unit} (Status: Cold Start — 0 hari data historis).`,
      metadata: {
        code: inserted.code,
        referencePricePerKg: inserted.referencePricePerKg,
        coldStart: true,
      },
    });

    return inserted;
  }

  const store = getStore();
  if (store.commodities.some((c) => c.code.toUpperCase() === code)) {
    throw new Error(`Kode komoditas "${code}" sudah digunakan.`);
  }

  store.commodities.push({
    id: commodity.id,
    code: commodity.code,
    name: commodity.name,
    unit: commodity.unit,
    grades: commodity.grades,
    referencePricePerKg: commodity.referencePricePerKg,
    shelfLifeDays: commodity.shelfLifeDays,
  });

  await appendAuditLog({
    actor,
    action: "CREATE_COMMODITY",
    entityType: "commodity",
    entityId: commodity.id,
    summary: `Menambahkan komoditas master baru "${commodity.name}" (${commodity.code}) dengan harga referensi Rp ${commodity.referencePricePerKg.toLocaleString("id-ID")}/${commodity.unit} (Status: Cold Start — 0 hari data historis).`,
    metadata: {
      code: commodity.code,
      referencePricePerKg: commodity.referencePricePerKg,
      coldStart: true,
    },
  });

  return structuredClone(commodity);
}

export interface SaveCommodityHistoricalPayload {
  commodityId: string;
  mode: "csv" | "prototype_seed";
  csvText?: string;
}

export async function saveCommodityHistoricalData(
  payload: SaveCommodityHistoricalPayload,
  actor?: ActorContext | null
): Promise<{
  commodity: Commodity;
  mode: "csv" | "prototype_seed";
  historyCount: number;
  forecastCount: number;
  metrics: ForecastMetrics;
}> {
  let commodity: Commodity | null = null;

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data, error } = await sb
      .from("commodities")
      .select("*")
      .eq("id", payload.commodityId)
      .maybeSingle();
    throwOnDbError(error, "saveCommodityHistoricalData.findCommodity");
    if (data) {
      commodity = mapCommodity(data as DbCommodityRow);
    }
  } else {
    commodity =
      getStore().commodities.find((c) => c.id === payload.commodityId) ?? null;
  }

  if (!commodity) {
    throw new Error(
      `Komoditas dengan id "${payload.commodityId}" tidak ditemukan.`
    );
  }

  let priceHistory: PriceHistoryPoint[];
  let forecasts: ForecastPoint[];
  let metrics: ForecastMetrics;

  if (payload.mode === "prototype_seed") {
    const generated = generateCommodityTimeSeries(commodity);
    priceHistory = generated.priceHistory;
    forecasts = generated.forecasts;
    metrics = {
      ...generated.metrics,
      modelName: "Simulasi Prototipe (Data Sintetis)",
    };
  } else {
    const parsedHistory = parseHistoricalCsv(
      payload.csvText ?? "",
      commodity.id
    );
    const computed = buildForecastFromHistory(
      parsedHistory,
      commodity.id,
      "Holt-Winters (Data CSV Aktual)"
    );
    priceHistory = computed.priceHistory;
    forecasts = computed.forecasts;
    metrics = computed.metrics;
  }

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();

    // Bersihkan data lama untuk komoditas ini sebelum menyimpan dataset baru
    const [delHistRes, delForeRes] = await Promise.all([
      sb.from("price_history").delete().eq("commodity_id", commodity.id),
      sb.from("forecasts").delete().eq("commodity_id", commodity.id),
    ]);
    throwOnDbError(delHistRes.error, "saveCommodityHistoricalData.clearHistory");
    throwOnDbError(
      delForeRes.error,
      "saveCommodityHistoricalData.clearForecasts"
    );

    const [insHistRes, insForeRes, upMetRes] = await Promise.all([
      sb.from("price_history").upsert(
        priceHistory.map((h) => ({
          date: h.date,
          commodity_id: h.commodityId,
          actual_price: h.actualPrice,
          demand_ton: h.demandTon,
          supply_ton: h.supplyTon,
        })),
        { onConflict: "date,commodity_id" }
      ),
      sb.from("forecasts").upsert(
        forecasts.map((f) => ({
          date: f.date,
          commodity_id: f.commodityId,
          predicted_price: f.predictedPrice,
          lower_bound: f.lowerBound,
          upper_bound: f.upperBound,
          predicted_demand_ton: f.predictedDemandTon,
        })),
        { onConflict: "date,commodity_id" }
      ),
      sb.from("forecast_metrics").upsert(
        {
          commodity_id: metrics.commodityId,
          model_name: metrics.modelName,
          mae: metrics.mae,
          rmse: metrics.rmse,
          baseline_improvement_pct: metrics.baselineImprovementPct,
        },
        { onConflict: "commodity_id" }
      ),
    ]);

    throwOnDbError(insHistRes.error, "saveCommodityHistoricalData.saveHistory");
    throwOnDbError(
      insForeRes.error,
      "saveCommodityHistoricalData.saveForecasts"
    );
    throwOnDbError(upMetRes.error, "saveCommodityHistoricalData.saveMetrics");
  } else {
    const store = getStore();
    store.priceHistory = store.priceHistory.filter(
      (h) => h.commodityId !== commodity!.id
    );
    store.forecasts = store.forecasts.filter(
      (f) => f.commodityId !== commodity!.id
    );
    store.forecastMetrics = store.forecastMetrics.filter(
      (m) => m.commodityId !== commodity!.id
    );

    store.priceHistory.push(...priceHistory);
    store.forecasts.push(...forecasts);
    store.forecastMetrics.push(metrics);
  }

  await appendAuditLog({
    actor,
    action: "UPLOAD_HISTORICAL_CSV",
    entityType: "commodity",
    entityId: commodity.id,
    summary:
      payload.mode === "prototype_seed"
        ? `Mengisi data simulasi prototipe (sintetis) untuk "${commodity.name}" (${priceHistory.length} hari historis & ${forecasts.length} hari proyeksi).`
        : `Mengunggah ${priceHistory.length} baris CSV data historis aktual untuk "${commodity.name}" dan menghitung proyeksi 30 hari (MAE Rp ${metrics.mae.toLocaleString("id-ID")}/kg, RMSE Rp ${metrics.rmse.toLocaleString("id-ID")}/kg).`,
    metadata: {
      mode: payload.mode,
      commodityCode: commodity.code,
      rowCount: priceHistory.length,
      forecastDays: forecasts.length,
      mae: metrics.mae,
      rmse: metrics.rmse,
    },
  });

  return {
    commodity: {
      ...commodity,
      historyCount: priceHistory.length,
      forecastCount: forecasts.length,
      hasForecast:
        priceHistory.length >= MIN_HISTORICAL_CSV_ROWS && forecasts.length > 0,
    },
    mode: payload.mode,
    historyCount: priceHistory.length,
    forecastCount: forecasts.length,
    metrics,
  };
}

/* ============================================================================
 * Purchase Orders Service (Create, Confirm, Self-Reported Shipment, Goods Receipt)
 * ========================================================================== */

export async function listPurchaseOrders(filters?: {
  status?: PurchaseOrderStatus;
  buyerOrgId?: string;
  supplierOrgId?: string;
  commodityId?: string;
}): Promise<PurchaseOrder[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    let query = sb
      .from("purchase_orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (filters?.status) query = query.eq("status", filters.status);
    if (filters?.buyerOrgId) query = query.eq("buyer_org_id", filters.buyerOrgId);
    if (filters?.supplierOrgId) {
      query = query.eq("supplier_org_id", filters.supplierOrgId);
    }
    if (filters?.commodityId) {
      query = query.eq("commodity_id", filters.commodityId);
    }

    const { data, error } = await query;
    throwOnDbError(error, "listPurchaseOrders");
    return ((data ?? []) as DbPurchaseOrderRow[]).map(mapPurchaseOrder);
  }

  const store = getStore();
  let rows = [...store.purchaseOrders];
  if (filters?.status) {
    rows = rows.filter((o) => o.status === filters.status);
  }
  if (filters?.buyerOrgId) {
    rows = rows.filter((o) => o.buyerOrgId === filters.buyerOrgId);
  }
  if (filters?.supplierOrgId) {
    rows = rows.filter((o) => o.supplierOrgId === filters.supplierOrgId);
  }
  if (filters?.commodityId) {
    rows = rows.filter((o) => o.commodityId === filters.commodityId);
  }
  return structuredClone(rows).map((po) => {
    const adminFee =
      typeof po.adminFee === "number" && Number.isFinite(po.adminFee)
        ? po.adminFee
        : po.shipment?.adminFee ?? PLATFORM_ADMIN_FEE_IDR;
    return {
      ...po,
      adminFee,
      grandTotal: po.totalValue + adminFee,
    };
  });
}

export interface CreatePurchaseOrderPayload {
  buyerOrgId: string;
  buyerName?: string;
  supplierOrgId: string;
  supplierName?: string;
  commodityId: string;
  commodityName?: string;
  grade: string;
  volumeTon: number;
  pricePerKg: number;
  targetDate: string;
  requestedMethod?: BuyerDeliveryPreference;
  buyerLogisticsNote?: string;
}

export async function createPurchaseOrder(
  payload: CreatePurchaseOrderPayload,
  actor?: ActorContext | null
): Promise<PurchaseOrder> {
  const volumeTon = Math.max(0.1, Number(payload.volumeTon));
  const pricePerKg = Math.max(100, Math.round(Number(payload.pricePerKg)));
  const totalValue = Math.round(volumeTon * 1000 * pricePerKg);
  const adminFee = PLATFORM_ADMIN_FEE_IDR;
  const grandTotal = totalValue + adminFee;
  const normalizedGrade = normalizeGradeLabel(payload.grade || "Grade A");
  const trimmedLogisticsNote = payload.buyerLogisticsNote?.trim();
  const initialShipment: PurchaseOrderShipment = {
    adminFee,
    ...(payload.requestedMethod
      ? { requestedMethod: payload.requestedMethod }
      : {}),
    ...(trimmedLogisticsNote ? { buyerLogisticsNote: trimmedLogisticsNote } : {}),
  };

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const [orgsRes, cmdRes, countRes] = await Promise.all([
      sb
        .from("organizations")
        .select("id, name")
        .in("id", [payload.buyerOrgId, payload.supplierOrgId]),
      sb
        .from("commodities")
        .select("id, name")
        .eq("id", payload.commodityId)
        .maybeSingle(),
      sb
        .from("purchase_orders")
        .select("id", { count: "exact", head: true }),
    ]);

    const orgList = (orgsRes.data ?? []) as { id: string; name: string }[];
    const buyerOrg = orgList.find((o) => o.id === payload.buyerOrgId);
    const supplierOrg = orgList.find((o) => o.id === payload.supplierOrgId);
    const commodity = cmdRes.data as { id: string; name: string } | null;

    const baseSeq = 1203 + (countRes.count ?? 0);
    const suffix = String(Date.now()).slice(-3);
    const poNumber = `PO-2026-${baseSeq}${suffix.slice(-1)}`;

    const order: PurchaseOrder = {
      id: makeId("po"),
      poNumber,
      buyerOrgId: payload.buyerOrgId,
      buyerName: payload.buyerName || buyerOrg?.name || "Pembeli AgroNexus",
      supplierOrgId: payload.supplierOrgId,
      supplierName: payload.supplierName || supplierOrg?.name || "Pemasok Mitra",
      commodityId: payload.commodityId,
      commodityName: payload.commodityName || commodity?.name || payload.commodityId,
      grade: normalizedGrade,
      volumeTon,
      pricePerKg,
      totalValue,
      adminFee,
      grandTotal,
      status: "diajukan",
      createdAt: nowIso(),
      targetDate: payload.targetDate,
      shipment: initialShipment,
    };

    const baseInsert = {
      id: order.id,
      po_number: order.poNumber,
      buyer_org_id: order.buyerOrgId,
      buyer_name: order.buyerName,
      supplier_org_id: order.supplierOrgId,
      supplier_name: order.supplierName,
      commodity_id: order.commodityId,
      commodity_name: order.commodityName,
      grade: order.grade,
      volume_ton: order.volumeTon,
      price_per_kg: order.pricePerKg,
      total_value: order.totalValue,
      status: order.status,
      created_at: order.createdAt,
      target_date: order.targetDate,
      shipment: initialShipment,
      goods_receipt: null,
    };

    let { data, error } = await sb
      .from("purchase_orders")
      .insert({ ...baseInsert, admin_fee: adminFee })
      .select("*")
      .single();

    if (error && error.message.toLowerCase().includes("admin_fee")) {
      const retry = await sb
        .from("purchase_orders")
        .insert(baseInsert)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    throwOnDbError(error, "createPurchaseOrder.insert");

    const inserted = mapPurchaseOrder(data as DbPurchaseOrderRow);
    await appendAuditLog({
      actor,
      action: "CREATE_PURCHASE_ORDER",
      entityType: "order",
      entityId: inserted.id,
      summary: `Mengajukan ${inserted.poNumber} (${inserted.volumeTon} ton ${inserted.commodityName} ${inserted.grade}) ke ${inserted.supplierName}${inserted.shipment?.requestedMethod ? ` — preferensi kirim: ${inserted.shipment.requestedMethod}` : ""}.`,
      metadata: {
        poNumber: inserted.poNumber,
        totalValue: inserted.totalValue,
        adminFee: inserted.adminFee,
        grandTotal: inserted.grandTotal,
        requestedMethod: inserted.shipment?.requestedMethod ?? null,
      },
    });

    return inserted;
  }

  const store = getStore();
  const buyerOrg = store.organizations.find((o) => o.id === payload.buyerOrgId);
  const supplierOrg = store.organizations.find(
    (o) => o.id === payload.supplierOrgId
  );
  const commodity = store.commodities.find((c) => c.id === payload.commodityId);

  const seq = 1203 + store.purchaseOrders.length;
  const order: PurchaseOrder = {
    id: makeId("po"),
    poNumber: `PO-2026-${seq}`,
    buyerOrgId: payload.buyerOrgId,
    buyerName: payload.buyerName || buyerOrg?.name || "Pembeli AgroNexus",
    supplierOrgId: payload.supplierOrgId,
    supplierName: payload.supplierName || supplierOrg?.name || "Pemasok Mitra",
    commodityId: payload.commodityId,
    commodityName: payload.commodityName || commodity?.name || payload.commodityId,
    grade: normalizedGrade,
    volumeTon,
    pricePerKg,
    totalValue,
    adminFee,
    grandTotal,
    status: "diajukan",
    createdAt: nowIso(),
    targetDate: payload.targetDate,
    shipment: initialShipment,
  };

  store.purchaseOrders.unshift(order);

  await appendAuditLog({
    actor,
    action: "CREATE_PURCHASE_ORDER",
    entityType: "order",
    entityId: order.id,
    summary: `Mengajukan ${order.poNumber} (${order.volumeTon} ton ${order.commodityName} ${order.grade}) ke ${order.supplierName}${order.shipment?.requestedMethod ? ` — preferensi kirim: ${order.shipment.requestedMethod}` : ""}.`,
    metadata: {
      poNumber: order.poNumber,
      totalValue: order.totalValue,
      adminFee: order.adminFee,
      grandTotal: order.grandTotal,
      requestedMethod: order.shipment?.requestedMethod ?? null,
    },
  });

  return structuredClone(order);
}

export interface UpdatePurchaseOrderPayload {
  id: string;
  action?: "confirm" | "update_shipment" | "confirm_receipt";
  status?: PurchaseOrderStatus;
  shipment?: Partial<PurchaseOrderShipment>;
  goodsReceipt?: Omit<PurchaseOrderGoodsReceipt, "receivedAt"> & {
    receivedAt?: string;
  };
}

export async function updatePurchaseOrder(
  payload: UpdatePurchaseOrderPayload,
  actor?: ActorContext | null
): Promise<PurchaseOrder> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data: existingRow, error: findErr } = await sb
      .from("purchase_orders")
      .select("*")
      .eq("id", payload.id)
      .maybeSingle();
    throwOnDbError(findErr, "updatePurchaseOrder.find");
    if (!existingRow) {
      throw new Error(
        `Purchase Order dengan id "${payload.id}" tidak ditemukan.`
      );
    }

    const order = mapPurchaseOrder(existingRow as DbPurchaseOrderRow);
    let logAction = "UPDATE_PURCHASE_ORDER";
    let logSummary = `Memperbarui ${order.poNumber}.`;

    if (payload.action === "confirm" || payload.status === "dikonfirmasi") {
      order.status = "dikonfirmasi";
      logAction = "CONFIRM_PURCHASE_ORDER";
      logSummary = `${order.supplierName} mengonfirmasi pesanan ${order.poNumber} (${order.volumeTon} ton ${order.commodityName}).`;
    } else if (
      payload.action === "update_shipment" ||
      payload.status === "dikirim"
    ) {
      const incoming = payload.shipment;
      order.shipment = {
        adminFee:
          order.shipment?.adminFee ?? order.adminFee ?? PLATFORM_ADMIN_FEE_IDR,
        requestedMethod:
          incoming?.requestedMethod ?? order.shipment?.requestedMethod,
        buyerLogisticsNote:
          incoming?.buyerLogisticsNote ?? order.shipment?.buyerLogisticsNote,
        method: incoming?.method ?? order.shipment?.method ?? "Armada Sendiri",
        carrierNote:
          incoming?.carrierNote ??
          order.shipment?.carrierNote ??
          "Armada mitra siap berangkat",
        estimatedArrival:
          incoming?.estimatedArrival ??
          order.shipment?.estimatedArrival ??
          order.targetDate,
        dispatchedAt:
          incoming?.dispatchedAt ?? order.shipment?.dispatchedAt ?? nowIso(),
        actualArrival: incoming?.actualArrival ?? order.shipment?.actualArrival,
      };
      order.status = "dikirim";
      logAction = "UPDATE_SHIPMENT";
      logSummary = `Pembaruan pengiriman ${order.poNumber} via ${order.shipment.method} (${order.shipment.carrierNote}).`;
    } else if (
      payload.action === "confirm_receipt" ||
      payload.status === "diterima" ||
      payload.status === "dievaluasi"
    ) {
      const receipt = payload.goodsReceipt;
      const receivedAt = receipt?.receivedAt ?? nowIso();

      if (order.shipment) {
        order.shipment.actualArrival = order.shipment.actualArrival ?? receivedAt;
      }

      if (receipt) {
        order.goodsReceipt = {
          actualVolumeTon: Number(receipt.actualVolumeTon),
          actualGrade: receipt.actualGrade || order.grade,
          rating: Math.min(5, Math.max(1, Number(receipt.rating))),
          notes: receipt.notes || "Barang diterima sesuai spesifikasi.",
          receivedAt,
        };
      }

      order.status =
        payload.status === "diterima"
          ? "diterima"
          : order.goodsReceipt?.rating
            ? "dievaluasi"
            : "diterima";

      // Update buyer inventory & supplier rating in Supabase
      if (order.goodsReceipt) {
        const { data: invRow } = await sb
          .from("inventory_items")
          .select("*")
          .eq("org_id", order.buyerOrgId)
          .eq("commodity_id", order.commodityId)
          .maybeSingle();

        if (invRow) {
          const inv = mapInventoryItem(invRow as DbInventoryItemRow);
          inv.currentStockTon = Number(
            (inv.currentStockTon + order.goodsReceipt.actualVolumeTon).toFixed(1)
          );
          const evaluated = evaluateInventoryItem(inv);
          await sb
            .from("inventory_items")
            .update({
              current_stock_ton: evaluated.item.currentStockTon,
              safety_stock_ton: evaluated.safetyStockTon,
              reorder_point_ton: evaluated.reorderPointTon,
              days_of_cover: evaluated.daysOfCover,
              status: evaluated.status,
              updated_at: receivedAt,
            })
            .eq("id", inv.id);
        }

        const { data: catRow } = await sb
          .from("supplier_catalogs")
          .select("id, rating")
          .eq("supplier_id", order.supplierOrgId)
          .eq("commodity_id", order.commodityId)
          .limit(1)
          .maybeSingle();

        if (catRow) {
          const nextRating = Number(
            (
              (Number(catRow.rating) * 4 + order.goodsReceipt.rating) /
              5
            ).toFixed(1)
          );
          await sb
            .from("supplier_catalogs")
            .update({ rating: nextRating })
            .eq("id", catRow.id);
        }
      }

      logAction = "CONFIRM_GOODS_RECEIPT";
      logSummary = `Konfirmasi Goods Receipt ${order.poNumber} (${order.goodsReceipt?.actualVolumeTon ?? order.volumeTon} ton, status: ${order.status}${order.goodsReceipt ? `, rating ${order.goodsReceipt.rating}/5` : ""}).`;
    } else if (payload.status) {
      order.status = payload.status;
      logSummary = `Mengubah status ${order.poNumber} menjadi "${payload.status}".`;
    }

    const { data: updatedRow, error: updErr } = await sb
      .from("purchase_orders")
      .update({
        status: order.status,
        shipment: order.shipment ?? null,
        goods_receipt: order.goodsReceipt ?? null,
      })
      .eq("id", order.id)
      .select("*")
      .single();
    throwOnDbError(updErr, "updatePurchaseOrder.update");

    const updatedOrder = mapPurchaseOrder(updatedRow as DbPurchaseOrderRow);
    await appendAuditLog({
      actor,
      action: logAction,
      entityType: "order",
      entityId: updatedOrder.id,
      summary: logSummary,
      metadata: {
        poNumber: updatedOrder.poNumber,
        status: updatedOrder.status,
      },
    });

    return updatedOrder;
  }

  const store = getStore();
  const order = store.purchaseOrders.find((o) => o.id === payload.id);
  if (!order) {
    throw new Error(`Purchase Order dengan id "${payload.id}" tidak ditemukan.`);
  }

  let logAction = "UPDATE_PURCHASE_ORDER";
  let logSummary = `Memperbarui ${order.poNumber}.`;

  if (payload.action === "confirm" || payload.status === "dikonfirmasi") {
    order.status = "dikonfirmasi";
    logAction = "CONFIRM_PURCHASE_ORDER";
    logSummary = `${order.supplierName} mengonfirmasi pesanan ${order.poNumber} (${order.volumeTon} ton ${order.commodityName}).`;
  } else if (
    payload.action === "update_shipment" ||
    payload.status === "dikirim"
  ) {
    const incoming = payload.shipment;
    order.shipment = {
      adminFee:
        order.shipment?.adminFee ?? order.adminFee ?? PLATFORM_ADMIN_FEE_IDR,
      requestedMethod:
        incoming?.requestedMethod ?? order.shipment?.requestedMethod,
      buyerLogisticsNote:
        incoming?.buyerLogisticsNote ?? order.shipment?.buyerLogisticsNote,
      method: incoming?.method ?? order.shipment?.method ?? "Armada Sendiri",
      carrierNote:
        incoming?.carrierNote ??
        order.shipment?.carrierNote ??
        "Armada mitra siap berangkat",
      estimatedArrival:
        incoming?.estimatedArrival ??
        order.shipment?.estimatedArrival ??
        order.targetDate,
      dispatchedAt:
        incoming?.dispatchedAt ?? order.shipment?.dispatchedAt ?? nowIso(),
      actualArrival: incoming?.actualArrival ?? order.shipment?.actualArrival,
    };
    order.status = "dikirim";
    logAction = "UPDATE_SHIPMENT";
    logSummary = `Pembaruan pengiriman ${order.poNumber} via ${order.shipment.method} (${order.shipment.carrierNote}).`;
  } else if (
    payload.action === "confirm_receipt" ||
    payload.status === "diterima" ||
    payload.status === "dievaluasi"
  ) {
    const receipt = payload.goodsReceipt;
    const receivedAt = receipt?.receivedAt ?? nowIso();

    if (order.shipment) {
      order.shipment.actualArrival = order.shipment.actualArrival ?? receivedAt;
    }

    if (receipt) {
      order.goodsReceipt = {
        actualVolumeTon: Number(receipt.actualVolumeTon),
        actualGrade: receipt.actualGrade || order.grade,
        rating: Math.min(5, Math.max(1, Number(receipt.rating))),
        notes: receipt.notes || "Barang diterima sesuai spesifikasi.",
        receivedAt,
      };
    }

    const nextStatus: PurchaseOrderStatus =
      payload.status === "diterima"
        ? "diterima"
        : order.goodsReceipt?.rating
          ? "dievaluasi"
          : "diterima";
    order.status = nextStatus;

    if (order.goodsReceipt) {
      const inv = store.inventoryItems.find(
        (i) =>
          i.orgId === order.buyerOrgId && i.commodityId === order.commodityId
      );
      if (inv) {
        inv.currentStockTon = Number(
          (inv.currentStockTon + order.goodsReceipt.actualVolumeTon).toFixed(1)
        );
        const evaluated = evaluateInventoryItem(inv);
        Object.assign(inv, evaluated.item, { updatedAt: receivedAt });
      }

      const matchingCatalog = store.supplierCatalogs.find(
        (c) =>
          c.supplierId === order.supplierOrgId &&
          c.commodityId === order.commodityId
      );
      if (matchingCatalog) {
        matchingCatalog.rating = Number(
          (
            (matchingCatalog.rating * 4 + order.goodsReceipt.rating) /
            5
          ).toFixed(1)
        );
      }
    }

    logAction = "CONFIRM_GOODS_RECEIPT";
    logSummary = `Konfirmasi Goods Receipt ${order.poNumber} (${order.goodsReceipt?.actualVolumeTon ?? order.volumeTon} ton, status: ${order.status}${order.goodsReceipt ? `, rating ${order.goodsReceipt.rating}/5` : ""}).`;
  } else if (payload.status) {
    order.status = payload.status;
    logSummary = `Mengubah status ${order.poNumber} menjadi "${payload.status}".`;
  }

  await appendAuditLog({
    actor,
    action: logAction,
    entityType: "order",
    entityId: order.id,
    summary: logSummary,
    metadata: {
      poNumber: order.poNumber,
      status: order.status,
    },
  });

  return structuredClone(order);
}

const REALIZED_REVENUE_STATUSES = new Set<PurchaseOrderStatus>([
  "dikonfirmasi",
  "dikirim",
  "diterima",
  "dievaluasi",
]);

export async function getAdminRevenueSummary(): Promise<AdminRevenueSummary> {
  const allOrders = await listPurchaseOrders();

  let realizedCount = 0;
  let pendingCount = 0;
  let realizedRevenue = 0;
  let pendingRevenue = 0;
  let totalGmv = 0;
  let totalBilledValue = 0;

  const orders: AdminRevenueOrderItem[] = allOrders.map((po) => {
    const isRealized = REALIZED_REVENUE_STATUSES.has(po.status);
    if (isRealized) {
      realizedCount += 1;
      realizedRevenue += po.adminFee;
    } else {
      pendingCount += 1;
      pendingRevenue += po.adminFee;
    }
    totalGmv += po.totalValue;
    totalBilledValue += po.grandTotal;

    return {
      id: po.id,
      poNumber: po.poNumber,
      buyerName: po.buyerName,
      supplierName: po.supplierName,
      commodityName: po.commodityName,
      grade: po.grade,
      volumeTon: po.volumeTon,
      totalValue: po.totalValue,
      adminFee: po.adminFee,
      grandTotal: po.grandTotal,
      status: po.status,
      createdAt: po.createdAt,
      revenueStatus: isRealized ? "terealisasi" : "potensi",
    };
  });

  return {
    feePerPo: PLATFORM_ADMIN_FEE_IDR,
    totalPoCount: allOrders.length,
    realizedCount,
    pendingCount,
    realizedRevenue,
    pendingRevenue,
    totalPotentialRevenue: realizedRevenue + pendingRevenue,
    totalGmv,
    totalBilledValue,
    orders,
  };
}

/* ============================================================================
 * Surplus Exchange Service
 * ========================================================================== */

export async function listSurplusListings(filters?: {
  status?: SurplusStatus;
  commodityId?: string;
  region?: string;
}): Promise<SurplusListing[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    let query = sb
      .from("surplus_listings")
      .select("*")
      .order("valid_until", { ascending: true });

    if (filters?.status) query = query.eq("status", filters.status);
    if (filters?.commodityId) {
      query = query.eq("commodity_id", filters.commodityId);
    }
    if (filters?.region && filters.region !== "all") {
      query = query.ilike("region", filters.region);
    }

    const { data, error } = await query;
    throwOnDbError(error, "listSurplusListings");
    return ((data ?? []) as DbSurplusListingRow[]).map(mapSurplusListing);
  }

  const store = getStore();
  let rows = [...store.surplusListings];
  if (filters?.status) {
    rows = rows.filter((s) => s.status === filters.status);
  }
  if (filters?.commodityId) {
    rows = rows.filter((s) => s.commodityId === filters.commodityId);
  }
  if (filters?.region && filters.region !== "all") {
    rows = rows.filter(
      (s) => s.region.toLowerCase() === filters.region!.toLowerCase()
    );
  }
  return structuredClone(rows);
}

export interface CreateSurplusPayload {
  sellerOrgId: string;
  sellerName?: string;
  region?: string;
  commodityId: string;
  commodityName?: string;
  grade: string;
  volumeTon: number;
  normalPricePerKg: number;
  surplusPricePerKg: number;
  validUntil: string;
}

export async function createSurplusListing(
  payload: CreateSurplusPayload,
  actor?: ActorContext | null
): Promise<SurplusListing> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const [sellerRes, cmdRes] = await Promise.all([
      sb
        .from("organizations")
        .select("id, name, region")
        .eq("id", payload.sellerOrgId)
        .maybeSingle(),
      sb
        .from("commodities")
        .select("id, name")
        .eq("id", payload.commodityId)
        .maybeSingle(),
    ]);

    const seller = sellerRes.data as {
      id: string;
      name: string;
      region: string;
    } | null;
    const commodity = cmdRes.data as { id: string; name: string } | null;

    const listing: SurplusListing = {
      id: makeId("srp"),
      sellerOrgId: payload.sellerOrgId,
      sellerName: payload.sellerName || seller?.name || "Pemasok AgroNexus",
      region: payload.region || seller?.region || "Jawa Timur",
      commodityId: payload.commodityId,
      commodityName: payload.commodityName || commodity?.name || payload.commodityId,
      grade: payload.grade || "Grade A",
      volumeTon: Math.max(0.1, Number(payload.volumeTon)),
      normalPricePerKg: Math.round(Number(payload.normalPricePerKg)),
      surplusPricePerKg: Math.round(Number(payload.surplusPricePerKg)),
      validUntil: payload.validUntil,
      status: "tersedia",
    };

    const { data, error } = await sb
      .from("surplus_listings")
      .insert({
        id: listing.id,
        seller_org_id: listing.sellerOrgId,
        seller_name: listing.sellerName,
        region: listing.region,
        commodity_id: listing.commodityId,
        commodity_name: listing.commodityName,
        grade: listing.grade,
        volume_ton: listing.volumeTon,
        normal_price_per_kg: listing.normalPricePerKg,
        surplus_price_per_kg: listing.surplusPricePerKg,
        valid_until: listing.validUntil,
        status: listing.status,
      })
      .select("*")
      .single();
    throwOnDbError(error, "createSurplusListing.insert");

    const inserted = mapSurplusListing(data as DbSurplusListingRow);
    await appendAuditLog({
      actor,
      action: "CREATE_SURPLUS_LISTING",
      entityType: "surplus",
      entityId: inserted.id,
      summary: `Mempublikasikan penawaran Bursa Surplus ${inserted.volumeTon} ton ${inserted.commodityName} (${inserted.grade}) pada Rp ${inserted.surplusPricePerKg.toLocaleString("id-ID")}/kg.`,
    });

    return inserted;
  }

  const store = getStore();
  const seller = store.organizations.find((o) => o.id === payload.sellerOrgId);
  const commodity = store.commodities.find((c) => c.id === payload.commodityId);

  const listing: SurplusListing = {
    id: makeId("srp"),
    sellerOrgId: payload.sellerOrgId,
    sellerName: payload.sellerName || seller?.name || "Pemasok AgroNexus",
    region: payload.region || seller?.region || "Jawa Timur",
    commodityId: payload.commodityId,
    commodityName: payload.commodityName || commodity?.name || payload.commodityId,
    grade: payload.grade || "Grade A",
    volumeTon: Math.max(0.1, Number(payload.volumeTon)),
    normalPricePerKg: Math.round(Number(payload.normalPricePerKg)),
    surplusPricePerKg: Math.round(Number(payload.surplusPricePerKg)),
    validUntil: payload.validUntil,
    status: "tersedia",
  };

  store.surplusListings.unshift(listing);

  await appendAuditLog({
    actor,
    action: "CREATE_SURPLUS_LISTING",
    entityType: "surplus",
    entityId: listing.id,
    summary: `Mempublikasikan penawaran Bursa Surplus ${listing.volumeTon} ton ${listing.commodityName} (${listing.grade}) pada Rp ${listing.surplusPricePerKg.toLocaleString("id-ID")}/kg.`,
  });

  return structuredClone(listing);
}

export async function claimSurplusListing(
  listingId: string,
  buyer: { buyerOrgId: string; buyerName?: string },
  actor?: ActorContext | null
): Promise<{ listing: SurplusListing; purchaseOrder: PurchaseOrder }> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data: row, error: findErr } = await sb
      .from("surplus_listings")
      .select("*")
      .eq("id", listingId)
      .maybeSingle();
    throwOnDbError(findErr, "claimSurplusListing.find");
    if (!row) {
      throw new Error(`Listing surplus "${listingId}" tidak ditemukan.`);
    }

    const existing = mapSurplusListing(row as DbSurplusListingRow);
    if (existing.status !== "tersedia") {
      throw new Error("Listing surplus ini sudah terjual.");
    }

    const { data: buyerOrg } = await sb
      .from("organizations")
      .select("id, name")
      .eq("id", buyer.buyerOrgId)
      .maybeSingle();
    const buyerName =
      buyer.buyerName ||
      (buyerOrg as { name?: string } | null)?.name ||
      "Pembeli AgroNexus";
    const claimedAt = nowIso();

    const { data: updatedRow, error: updErr } = await sb
      .from("surplus_listings")
      .update({
        status: "terjual",
        buyer_org_id: buyer.buyerOrgId,
        buyer_name: buyerName,
        claimed_at: claimedAt,
      })
      .eq("id", listingId)
      .select("*")
      .single();
    throwOnDbError(updErr, "claimSurplusListing.update");

    const updatedListing = mapSurplusListing(updatedRow as DbSurplusListingRow);
    const purchaseOrder = await createPurchaseOrder(
      {
        buyerOrgId: buyer.buyerOrgId,
        buyerName,
        supplierOrgId: updatedListing.sellerOrgId,
        supplierName: updatedListing.sellerName,
        commodityId: updatedListing.commodityId,
        commodityName: updatedListing.commodityName,
        grade: updatedListing.grade,
        volumeTon: updatedListing.volumeTon,
        pricePerKg: updatedListing.surplusPricePerKg,
        targetDate: updatedListing.validUntil.slice(0, 10),
      },
      actor
    );

    await appendAuditLog({
      actor,
      action: "CLAIM_SURPLUS",
      entityType: "surplus",
      entityId: updatedListing.id,
      summary: `${buyerName} mengajukan pembelian Bursa Surplus ${updatedListing.volumeTon} ton ${updatedListing.commodityName} dari ${updatedListing.sellerName} (otomatis dibuat ${purchaseOrder.poNumber}).`,
      metadata: {
        poNumber: purchaseOrder.poNumber,
        surplusPricePerKg: updatedListing.surplusPricePerKg,
      },
    });

    return {
      listing: updatedListing,
      purchaseOrder,
    };
  }

  const store = getStore();
  const listing = store.surplusListings.find((s) => s.id === listingId);
  if (!listing) {
    throw new Error(`Listing surplus "${listingId}" tidak ditemukan.`);
  }
  if (listing.status !== "tersedia") {
    throw new Error("Listing surplus ini sudah terjual.");
  }

  const buyerOrg = store.organizations.find((o) => o.id === buyer.buyerOrgId);
  const buyerName = buyer.buyerName || buyerOrg?.name || "Pembeli AgroNexus";
  const claimedAt = nowIso();

  listing.status = "terjual";
  listing.buyerOrgId = buyer.buyerOrgId;
  listing.buyerName = buyerName;
  listing.claimedAt = claimedAt;

  const purchaseOrder = await createPurchaseOrder(
    {
      buyerOrgId: buyer.buyerOrgId,
      buyerName,
      supplierOrgId: listing.sellerOrgId,
      supplierName: listing.sellerName,
      commodityId: listing.commodityId,
      commodityName: listing.commodityName,
      grade: listing.grade,
      volumeTon: listing.volumeTon,
      pricePerKg: listing.surplusPricePerKg,
      targetDate: listing.validUntil.slice(0, 10),
    },
    actor
  );

  await appendAuditLog({
    actor,
    action: "CLAIM_SURPLUS",
    entityType: "surplus",
    entityId: listing.id,
    summary: `${buyerName} mengajukan pembelian Bursa Surplus ${listing.volumeTon} ton ${listing.commodityName} dari ${listing.sellerName} (otomatis dibuat ${purchaseOrder.poNumber}).`,
    metadata: {
      poNumber: purchaseOrder.poNumber,
      surplusPricePerKg: listing.surplusPricePerKg,
    },
  });

  return {
    listing: structuredClone(listing),
    purchaseOrder,
  };
}

/* ============================================================================
 * Inventory Intelligence Service
 * ========================================================================== */

export async function listInventoryItems(filters?: {
  orgId?: string;
  commodityId?: string;
  status?: InventoryStatus;
}): Promise<InventoryEvaluationResult[]> {
  let rawItems: InventoryItem[];

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    let query = sb
      .from("inventory_items")
      .select("*")
      .order("commodity_name", { ascending: true });

    if (filters?.orgId) query = query.eq("org_id", filters.orgId);
    if (filters?.commodityId) {
      query = query.eq("commodity_id", filters.commodityId);
    }

    const { data, error } = await query;
    throwOnDbError(error, "listInventoryItems");
    rawItems = ((data ?? []) as DbInventoryItemRow[]).map(mapInventoryItem);
  } else {
    rawItems = getStore().inventoryItems;
  }

  let evaluations = rawItems.map((item) => evaluateInventoryItem(item));
  if (filters?.orgId) {
    evaluations = evaluations.filter((e) => e.item.orgId === filters.orgId);
  }
  if (filters?.commodityId) {
    evaluations = evaluations.filter(
      (e) => e.item.commodityId === filters.commodityId
    );
  }
  if (filters?.status) {
    evaluations = evaluations.filter((e) => e.status === filters.status);
  }

  return structuredClone(evaluations);
}

export async function updateInventoryItem(
  id: string,
  patch: Partial<
    Pick<
      InventoryItem,
      "currentStockTon" | "dailyUsageTon" | "leadTimeDays" | "daysUntilSpoilage"
    >
  >,
  actor?: ActorContext | null
): Promise<InventoryEvaluationResult> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data: existingRow, error: findErr } = await sb
      .from("inventory_items")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    throwOnDbError(findErr, "updateInventoryItem.find");
    if (!existingRow) {
      throw new Error(`Item inventori "${id}" tidak ditemukan.`);
    }

    const item = mapInventoryItem(existingRow as DbInventoryItemRow);
    if (patch.currentStockTon !== undefined) {
      item.currentStockTon = Math.max(0, Number(patch.currentStockTon));
    }
    if (patch.dailyUsageTon !== undefined) {
      item.dailyUsageTon = Math.max(0.1, Number(patch.dailyUsageTon));
    }
    if (patch.leadTimeDays !== undefined) {
      item.leadTimeDays = Math.max(1, Math.round(Number(patch.leadTimeDays)));
    }
    if (patch.daysUntilSpoilage !== undefined) {
      item.daysUntilSpoilage = Math.max(
        0,
        Math.round(Number(patch.daysUntilSpoilage))
      );
    }

    const evaluated = evaluateInventoryItem(item);
    const updatedAt = nowIso();

    const { data: updatedRow, error: updErr } = await sb
      .from("inventory_items")
      .update({
        current_stock_ton: evaluated.item.currentStockTon,
        daily_usage_ton: evaluated.item.dailyUsageTon,
        lead_time_days: evaluated.item.leadTimeDays,
        days_until_spoilage: evaluated.item.daysUntilSpoilage,
        safety_stock_ton: evaluated.safetyStockTon,
        reorder_point_ton: evaluated.reorderPointTon,
        days_of_cover: evaluated.daysOfCover,
        status: evaluated.status,
        updated_at: updatedAt,
      })
      .eq("id", id)
      .select("*")
      .single();
    throwOnDbError(updErr, "updateInventoryItem.update");

    const mapped = mapInventoryItem(updatedRow as DbInventoryItemRow);
    await appendAuditLog({
      actor,
      action: "UPDATE_INVENTORY",
      entityType: "inventory",
      entityId: mapped.id,
      summary: `Memperbarui stok ${mapped.commodityName}: ${mapped.currentStockTon} ton (Safety Stock ${mapped.safetyStockTon} ton, status: ${mapped.status}).`,
      metadata: {
        currentStockTon: mapped.currentStockTon,
        status: mapped.status,
      },
    });

    return {
      ...evaluated,
      item: mapped,
    };
  }

  const store = getStore();
  const item = store.inventoryItems.find((i) => i.id === id);
  if (!item) {
    throw new Error(`Item inventori "${id}" tidak ditemukan.`);
  }

  if (patch.currentStockTon !== undefined) {
    item.currentStockTon = Math.max(0, Number(patch.currentStockTon));
  }
  if (patch.dailyUsageTon !== undefined) {
    item.dailyUsageTon = Math.max(0.1, Number(patch.dailyUsageTon));
  }
  if (patch.leadTimeDays !== undefined) {
    item.leadTimeDays = Math.max(1, Math.round(Number(patch.leadTimeDays)));
  }
  if (patch.daysUntilSpoilage !== undefined) {
    item.daysUntilSpoilage = Math.max(
      0,
      Math.round(Number(patch.daysUntilSpoilage))
    );
  }

  const evaluated = evaluateInventoryItem(item);
  Object.assign(item, evaluated.item, { updatedAt: nowIso() });

  await appendAuditLog({
    actor,
    action: "UPDATE_INVENTORY",
    entityType: "inventory",
    entityId: item.id,
    summary: `Memperbarui stok ${item.commodityName}: ${item.currentStockTon} ton (Safety Stock ${item.safetyStockTon} ton, status: ${item.status}).`,
    metadata: {
      currentStockTon: item.currentStockTon,
      status: item.status,
    },
  });

  return structuredClone({
    ...evaluated,
    item: structuredClone(item),
  });
}

/* ============================================================================
 * Supplier Catalogs Service
 * ========================================================================== */

export async function listSupplierCatalogs(filters?: {
  supplierId?: string;
  commodityId?: string;
  region?: string;
  grade?: string;
}): Promise<SupplierCatalog[]> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    let query = sb
      .from("supplier_catalogs")
      .select("*")
      .order("price_per_kg", { ascending: true });

    if (filters?.supplierId) query = query.eq("supplier_id", filters.supplierId);
    if (filters?.commodityId) {
      query = query.eq("commodity_id", filters.commodityId);
    }
    if (filters?.region && filters.region !== "all") {
      query = query.ilike("region", filters.region);
    }
    if (filters?.grade && filters.grade !== "all") {
      query = query.ilike("grade", filters.grade);
    }

    const { data, error } = await query;
    throwOnDbError(error, "listSupplierCatalogs");
    return ((data ?? []) as DbSupplierCatalogRow[]).map(mapSupplierCatalog);
  }

  const store = getStore();
  let rows = [...store.supplierCatalogs];
  if (filters?.supplierId) {
    rows = rows.filter((c) => c.supplierId === filters.supplierId);
  }
  if (filters?.commodityId) {
    rows = rows.filter((c) => c.commodityId === filters.commodityId);
  }
  if (filters?.region && filters.region !== "all") {
    rows = rows.filter(
      (c) => c.region.toLowerCase() === filters.region!.toLowerCase()
    );
  }
  if (filters?.grade && filters.grade !== "all") {
    rows = rows.filter(
      (c) => c.grade.toLowerCase() === filters.grade!.toLowerCase()
    );
  }
  return structuredClone(rows);
}

export interface CreateSupplierCatalogPayload {
  supplierId: string;
  supplierName?: string;
  region?: string;
  distanceKm?: number;
  commodityId: string;
  commodityName?: string;
  grade: string;
  pricePerKg: number;
  monthlyCapacityTon: number;
  availableTon: number;
  onTimeRate?: number;
  qualityScore?: number;
  rating?: number;
}

export async function createSupplierCatalog(
  payload: CreateSupplierCatalogPayload,
  actor?: ActorContext | null
): Promise<SupplierCatalog> {
  const normalizedGrade = normalizeGradeLabel(payload.grade || "Grade A");
  const pricePerKg = Math.max(100, Math.round(Number(payload.pricePerKg)));
  const monthlyCapacityTon = Math.max(
    1,
    Number(payload.monthlyCapacityTon)
  );
  const availableTon = Math.max(0, Number(payload.availableTon));

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const [orgRes, cmdRes] = await Promise.all([
      sb
        .from("organizations")
        .select("id, name, region")
        .eq("id", payload.supplierId)
        .maybeSingle(),
      sb
        .from("commodities")
        .select("id, name")
        .eq("id", payload.commodityId)
        .maybeSingle(),
    ]);

    throwOnDbError(orgRes.error, "createSupplierCatalog.findOrg");
    throwOnDbError(cmdRes.error, "createSupplierCatalog.findCommodity");

    const supplierOrg = orgRes.data as {
      id: string;
      name: string;
      region: string;
    } | null;
    const commodity = cmdRes.data as { id: string; name: string } | null;

    if (!commodity) {
      throw new Error(`Komoditas "${payload.commodityId}" tidak ditemukan.`);
    }

    const region = payload.region?.trim() || supplierOrg?.region || "Jawa Timur";
    const distanceKm =
      payload.distanceKm !== undefined && Number(payload.distanceKm) > 0
        ? Math.round(Number(payload.distanceKm))
        : estimateDistanceKm(region);

    const catalog: SupplierCatalog = {
      id: makeId("cat"),
      supplierId: payload.supplierId,
      supplierName:
        payload.supplierName?.trim() || supplierOrg?.name || "Pemasok Mitra",
      region,
      distanceKm,
      commodityId: commodity.id,
      commodityName: payload.commodityName?.trim() || commodity.name,
      grade: normalizedGrade,
      pricePerKg,
      monthlyCapacityTon,
      availableTon,
      onTimeRate: payload.onTimeRate ?? 95,
      qualityScore: payload.qualityScore ?? 92,
      rating: payload.rating ?? 4.8,
    };

    const { data, error } = await sb
      .from("supplier_catalogs")
      .insert({
        id: catalog.id,
        supplier_id: catalog.supplierId,
        supplier_name: catalog.supplierName,
        region: catalog.region,
        distance_km: catalog.distanceKm,
        commodity_id: catalog.commodityId,
        commodity_name: catalog.commodityName,
        grade: catalog.grade,
        price_per_kg: catalog.pricePerKg,
        monthly_capacity_ton: catalog.monthlyCapacityTon,
        available_ton: catalog.availableTon,
        on_time_rate: catalog.onTimeRate,
        quality_score: catalog.qualityScore,
        rating: catalog.rating,
      })
      .select("*")
      .single();
    throwOnDbError(error, "createSupplierCatalog.insert");

    const inserted = mapSupplierCatalog(data as DbSupplierCatalogRow);
    await appendAuditLog({
      actor,
      action: "CREATE_CATALOG",
      entityType: "catalog",
      entityId: inserted.id,
      summary: `${inserted.supplierName} menambahkan katalog baru ${inserted.commodityName} (${inserted.grade}) Rp ${inserted.pricePerKg.toLocaleString("id-ID")}/kg, stok ${inserted.availableTon} ton.`,
      metadata: {
        commodityId: inserted.commodityId,
        grade: inserted.grade,
        pricePerKg: inserted.pricePerKg,
        availableTon: inserted.availableTon,
      },
    });

    return inserted;
  }

  const store = getStore();
  const supplierOrg = store.organizations.find(
    (o) => o.id === payload.supplierId
  );
  const commodity = store.commodities.find((c) => c.id === payload.commodityId);
  if (!commodity) {
    throw new Error(`Komoditas "${payload.commodityId}" tidak ditemukan.`);
  }

  const region = payload.region?.trim() || supplierOrg?.region || "Jawa Timur";
  const distanceKm =
    payload.distanceKm !== undefined && Number(payload.distanceKm) > 0
      ? Math.round(Number(payload.distanceKm))
      : estimateDistanceKm(region);

  const catalog: SupplierCatalog = {
    id: makeId("cat"),
    supplierId: payload.supplierId,
    supplierName:
      payload.supplierName?.trim() || supplierOrg?.name || "Pemasok Mitra",
    region,
    distanceKm,
    commodityId: commodity.id,
    commodityName: payload.commodityName?.trim() || commodity.name,
    grade: normalizedGrade,
    pricePerKg,
    monthlyCapacityTon,
    availableTon,
    onTimeRate: payload.onTimeRate ?? 95,
    qualityScore: payload.qualityScore ?? 92,
    rating: payload.rating ?? 4.8,
  };

  store.supplierCatalogs.unshift(catalog);

  await appendAuditLog({
    actor,
    action: "CREATE_CATALOG",
    entityType: "catalog",
    entityId: catalog.id,
    summary: `${catalog.supplierName} menambahkan katalog baru ${catalog.commodityName} (${catalog.grade}) Rp ${catalog.pricePerKg.toLocaleString("id-ID")}/kg, stok ${catalog.availableTon} ton.`,
    metadata: {
      commodityId: catalog.commodityId,
      grade: catalog.grade,
      pricePerKg: catalog.pricePerKg,
      availableTon: catalog.availableTon,
    },
  });

  return structuredClone(catalog);
}

export async function updateSupplierCatalog(
  id: string,
  patch: Partial<
    Pick<
      SupplierCatalog,
      "pricePerKg" | "availableTon" | "monthlyCapacityTon" | "grade"
    >
  >,
  actor?: ActorContext | null
): Promise<SupplierCatalog> {
  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const { data: existingRow, error: findErr } = await sb
      .from("supplier_catalogs")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    throwOnDbError(findErr, "updateSupplierCatalog.find");
    if (!existingRow) {
      throw new Error(`Katalog supplier "${id}" tidak ditemukan.`);
    }

    const current = mapSupplierCatalog(existingRow as DbSupplierCatalogRow);
    const nextPrice =
      patch.pricePerKg !== undefined
        ? Math.max(100, Math.round(Number(patch.pricePerKg)))
        : current.pricePerKg;
    const nextAvail =
      patch.availableTon !== undefined
        ? Math.max(0, Number(patch.availableTon))
        : current.availableTon;
    const nextCap =
      patch.monthlyCapacityTon !== undefined
        ? Math.max(1, Number(patch.monthlyCapacityTon))
        : current.monthlyCapacityTon;
    const nextGrade =
      patch.grade !== undefined && patch.grade.trim()
        ? normalizeGradeLabel(patch.grade)
        : current.grade;

    const { data: updatedRow, error: updErr } = await sb
      .from("supplier_catalogs")
      .update({
        price_per_kg: nextPrice,
        available_ton: nextAvail,
        monthly_capacity_ton: nextCap,
        grade: nextGrade,
      })
      .eq("id", id)
      .select("*")
      .single();
    throwOnDbError(updErr, "updateSupplierCatalog.update");

    const updated = mapSupplierCatalog(updatedRow as DbSupplierCatalogRow);
    await appendAuditLog({
      actor,
      action: "UPDATE_CATALOG",
      entityType: "catalog",
      entityId: updated.id,
      summary: `Memperbarui katalog ${updated.commodityName} (${updated.supplierName}): Rp ${updated.pricePerKg.toLocaleString("id-ID")}/kg, tersedia ${updated.availableTon} ton.`,
      metadata: {
        pricePerKg: updated.pricePerKg,
        availableTon: updated.availableTon,
      },
    });

    return updated;
  }

  const store = getStore();
  const catalog = store.supplierCatalogs.find((c) => c.id === id);
  if (!catalog) {
    throw new Error(`Katalog supplier "${id}" tidak ditemukan.`);
  }

  if (patch.pricePerKg !== undefined) {
    catalog.pricePerKg = Math.max(100, Math.round(Number(patch.pricePerKg)));
  }
  if (patch.availableTon !== undefined) {
    catalog.availableTon = Math.max(0, Number(patch.availableTon));
  }
  if (patch.monthlyCapacityTon !== undefined) {
    catalog.monthlyCapacityTon = Math.max(1, Number(patch.monthlyCapacityTon));
  }
  if (patch.grade !== undefined && patch.grade.trim()) {
    catalog.grade = normalizeGradeLabel(patch.grade);
  }

  await appendAuditLog({
    actor,
    action: "UPDATE_CATALOG",
    entityType: "catalog",
    entityId: catalog.id,
    summary: `Memperbarui katalog ${catalog.commodityName} (${catalog.supplierName}): Rp ${catalog.pricePerKg.toLocaleString("id-ID")}/kg, tersedia ${catalog.availableTon} ton.`,
    metadata: {
      pricePerKg: catalog.pricePerKg,
      availableTon: catalog.availableTon,
    },
  });

  return structuredClone(catalog);
}

/* ============================================================================
 * Time Series History & Forecasts Service
 * ========================================================================== */

export async function getCommodityForecasts(commodityId?: string): Promise<{
  simulation: MockSimulationState;
  history: PriceHistoryPoint[];
  forecasts: ForecastPoint[];
  metrics: ForecastMetrics[];
}> {
  const sim = await getMockSimulationState();
  const priceMultiplier = sim.priceSpikeActive ? 1.2 : 1;

  if (isSupabaseConfigured()) {
    const sb = getSupabaseAdminClient();
    const pageSize = 1000;

    async function fetchAllHistory(): Promise<DbPriceHistoryRow[]> {
      const all: DbPriceHistoryRow[] = [];
      let from = 0;
      while (true) {
        let q = sb
          .from("price_history")
          .select("*")
          .order("date", { ascending: true })
          .order("commodity_id", { ascending: true })
          .range(from, from + pageSize - 1);
        if (commodityId) q = q.eq("commodity_id", commodityId);
        const { data, error } = await q;
        throwOnDbError(error, "getCommodityForecasts.history");
        const batch = (data ?? []) as DbPriceHistoryRow[];
        all.push(...batch);
        if (batch.length < pageSize) break;
        from += pageSize;
      }
      return all;
    }

    async function fetchAllForecasts(): Promise<DbForecastRow[]> {
      const all: DbForecastRow[] = [];
      let from = 0;
      while (true) {
        let q = sb
          .from("forecasts")
          .select("*")
          .order("date", { ascending: true })
          .order("commodity_id", { ascending: true })
          .range(from, from + pageSize - 1);
        if (commodityId) q = q.eq("commodity_id", commodityId);
        const { data, error } = await q;
        throwOnDbError(error, "getCommodityForecasts.forecasts");
        const batch = (data ?? []) as DbForecastRow[];
        all.push(...batch);
        if (batch.length < pageSize) break;
        from += pageSize;
      }
      return all;
    }

    let metQuery = sb.from("forecast_metrics").select("*");
    if (commodityId) {
      metQuery = metQuery.eq("commodity_id", commodityId);
    }

    const [histRows, foreRows, metRes] = await Promise.all([
      fetchAllHistory(),
      fetchAllForecasts(),
      metQuery,
    ]);
    throwOnDbError(metRes.error, "getCommodityForecasts.metrics");

    const history = histRows.map(mapPriceHistory);
    const forecasts = foreRows
      .map(mapForecast)
      .map((f) =>
        sim.priceSpikeActive
          ? {
              ...f,
              predictedPrice: Math.round(f.predictedPrice * priceMultiplier),
              lowerBound: Math.round(f.lowerBound * priceMultiplier),
              upperBound: Math.round(f.upperBound * priceMultiplier),
            }
          : f
      );
    const metrics = ((metRes.data ?? []) as DbForecastMetricRow[]).map(
      mapForecastMetric
    );

    return {
      simulation: sim,
      history,
      forecasts,
      metrics,
    };
  }

  const store = getStore();
  const history = store.priceHistory.filter((h) =>
    commodityId ? h.commodityId === commodityId : true
  );

  const forecasts = store.forecasts
    .filter((f) => (commodityId ? f.commodityId === commodityId : true))
    .map((f) =>
      sim.priceSpikeActive
        ? {
            ...f,
            predictedPrice: Math.round(f.predictedPrice * priceMultiplier),
            lowerBound: Math.round(f.lowerBound * priceMultiplier),
            upperBound: Math.round(f.upperBound * priceMultiplier),
          }
        : { ...f }
    );

  const metrics = store.forecastMetrics.filter((m) =>
    commodityId ? m.commodityId === commodityId : true
  );

  return {
    simulation: sim,
    history: structuredClone(history),
    forecasts,
    metrics: structuredClone(metrics),
  };
}
