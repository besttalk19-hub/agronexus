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
import { evaluateInventoryItem } from "@/lib/engines/inventory-engine";
import type {
  AuditEntityType,
  AuditLogEntry,
  Commodity,
  ExternalCommodityPriceFeed,
  ForecastMetrics,
  ForecastPoint,
  InventoryEvaluationResult,
  InventoryItem,
  InventoryStatus,
  MockSimulationState,
  Organization,
  OrganizationType,
  PriceHistoryPoint,
  PublicUserAccount,
  PurchaseOrder,
  PurchaseOrderGoodsReceipt,
  PurchaseOrderShipment,
  PurchaseOrderStatus,
  SupplierCatalog,
  SurplusListing,
  SurplusStatus,
  UserAccount,
  UserRole,
  VerificationStatus,
  WeatherRiskFeed,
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
  const store = getStore();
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
  store.auditLogs.unshift(log);
  return structuredClone(log);
}

export async function listAuditLogs(filters?: {
  entityType?: AuditEntityType;
  actorRole?: UserRole;
  limit?: number;
}): Promise<AuditLogEntry[]> {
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
  const store = getStore();
  const normalized = email.trim().toLowerCase();
  const matched = store.users.find(
    (u) => u.email.toLowerCase() === normalized && u.password === password
  );
  if (!matched) return null;
  return toPublicUser(matched);
}

export async function getUserById(
  userId: string
): Promise<PublicUserAccount | null> {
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
  const store = getStore();
  const normalizedEmail = payload.email.trim().toLowerCase();

  const existing = store.users.find(
    (u) => u.email.toLowerCase() === normalizedEmail
  );
  if (existing) {
    throw new Error("Email sudah terdaftar di ekosistem AgroNexus.");
  }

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
  const store = getStore();
  const org = store.organizations.find((o) => o.id === orgId);
  if (!org) {
    throw new Error(`Organisasi dengan id "${orgId}" tidak ditemukan.`);
  }

  org.verificationStatus = decision;
  if (decision === "verified") {
    org.verifiedAt = nowIso();
    org.rejectionReason = undefined;
  } else {
    org.rejectionReason =
      rejectionReason?.trim() || "Dokumen legalitas belum memenuhi persyaratan.";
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

const PRODUCTION_HUB_REGIONS = new Set([
  "blitar",
  "kediri",
  "lamongan",
  "malang",
  "jember",
]);

export async function getWeatherFeeds(
  region?: string
): Promise<{
  simulation: MockSimulationState;
  feeds: WeatherRiskFeed[];
}> {
  const store = getStore();
  const sim = store.mockSimulationState;

  const feeds = store.weatherFeeds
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

  return {
    simulation: structuredClone(sim),
    feeds,
  };
}

export async function getExternalCommodityPrices(
  commodityId?: string
): Promise<{
  simulation: MockSimulationState;
  prices: ExternalCommodityPriceFeed[];
}> {
  const store = getStore();
  const sim = store.mockSimulationState;

  const prices: ExternalCommodityPriceFeed[] = store.commodities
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
    simulation: structuredClone(sim),
    prices,
  };
}

/* ============================================================================
 * Master Commodities Service
 * ========================================================================== */

export async function listCommodities(): Promise<Commodity[]> {
  return structuredClone(getStore().commodities);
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
  const store = getStore();
  const code = payload.code.trim().toUpperCase();

  if (store.commodities.some((c) => c.code.toUpperCase() === code)) {
    throw new Error(`Kode komoditas "${code}" sudah digunakan.`);
  }

  const commodity: Commodity = {
    id: makeId("cmd"),
    code,
    name: payload.name.trim(),
    unit: payload.unit?.trim() || "kg",
    grades:
      payload.grades && payload.grades.length > 0
        ? payload.grades
        : ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: Math.round(payload.referencePricePerKg),
    shelfLifeDays: Math.max(1, Math.round(payload.shelfLifeDays)),
  };

  store.commodities.push(commodity);

  await appendAuditLog({
    actor,
    action: "CREATE_COMMODITY",
    entityType: "commodity",
    entityId: commodity.id,
    summary: `Menambahkan komoditas master baru "${commodity.name}" (${commodity.code}) dengan harga referensi Rp ${commodity.referencePricePerKg.toLocaleString("id-ID")}/${commodity.unit}.`,
  });

  return structuredClone(commodity);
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
  return structuredClone(rows);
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
}

export async function createPurchaseOrder(
  payload: CreatePurchaseOrderPayload,
  actor?: ActorContext | null
): Promise<PurchaseOrder> {
  const store = getStore();
  const buyerOrg = store.organizations.find((o) => o.id === payload.buyerOrgId);
  const supplierOrg = store.organizations.find(
    (o) => o.id === payload.supplierOrgId
  );
  const commodity = store.commodities.find((c) => c.id === payload.commodityId);

  const volumeTon = Math.max(0.1, Number(payload.volumeTon));
  const pricePerKg = Math.max(100, Math.round(Number(payload.pricePerKg)));
  const totalValue = Math.round(volumeTon * 1000 * pricePerKg);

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
    grade: payload.grade || "Grade A",
    volumeTon,
    pricePerKg,
    totalValue,
    status: "diajukan",
    createdAt: nowIso(),
    targetDate: payload.targetDate,
  };

  store.purchaseOrders.unshift(order);

  await appendAuditLog({
    actor,
    action: "CREATE_PURCHASE_ORDER",
    entityType: "order",
    entityId: order.id,
    summary: `Mengajukan ${order.poNumber} (${order.volumeTon} ton ${order.commodityName} ${order.grade}) ke ${order.supplierName}.`,
    metadata: {
      poNumber: order.poNumber,
      totalValue: order.totalValue,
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
      method: incoming?.method ?? order.shipment?.method ?? "Armada Sendiri",
      carrierNote:
        incoming?.carrierNote ??
        order.shipment?.carrierNote ??
        "Armada mitra siap berangkat",
      estimatedArrival:
        incoming?.estimatedArrival ??
        order.shipment?.estimatedArrival ??
        order.targetDate,
      dispatchedAt: incoming?.dispatchedAt ?? order.shipment?.dispatchedAt ?? nowIso(),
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

    // Reflect received stock in buyer inventory if tracked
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

      // Gently update supplier catalog rating average
      const matchingCatalog = store.supplierCatalogs.find(
        (c) =>
          c.supplierId === order.supplierOrgId &&
          c.commodityId === order.commodityId
      );
      if (matchingCatalog) {
        matchingCatalog.rating = Number(
          ((matchingCatalog.rating * 4 + order.goodsReceipt.rating) / 5).toFixed(1)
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

/* ============================================================================
 * Surplus Exchange Service
 * ========================================================================== */

export async function listSurplusListings(filters?: {
  status?: SurplusStatus;
  commodityId?: string;
  region?: string;
}): Promise<SurplusListing[]> {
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
  const store = getStore();
  let evaluations = store.inventoryItems.map((item) =>
    evaluateInventoryItem(item)
  );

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
    catalog.grade = patch.grade.trim();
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
  const store = getStore();
  const sim = store.mockSimulationState;
  const priceMultiplier = sim.priceSpikeActive ? 1.2 : 1;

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
    simulation: structuredClone(sim),
    history: structuredClone(history),
    forecasts,
    metrics: structuredClone(metrics),
  };
}
