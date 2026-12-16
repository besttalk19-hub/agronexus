import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const seedModulePath = path.join(rootDir, "web", "src", "data", "seed-data.ts");
const seed = await import(pathToFileURL(seedModulePath).href);

function sqlStr(val) {
  if (val === undefined || val === null) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sqlNum(val) {
  if (val === undefined || val === null || Number.isNaN(Number(val))) {
    return "NULL";
  }
  return String(Number(val));
}

function sqlBool(val) {
  return val ? "TRUE" : "FALSE";
}

function sqlJsonb(val) {
  if (val === undefined || val === null) return "NULL";
  const serialized = JSON.stringify(val).replace(/'/g, "''");
  return `'${serialized}'::jsonb`;
}

const SCHEMA_DDL = `-- ============================================================================
-- AgroNexus — Skema Database PostgreSQL (Supabase) + Seed Data Awal
-- ============================================================================
-- Cara penggunaan di Supabase Dashboard:
--   1. Buka SQL Editor di proyek Supabase Anda.
--   2. Copy-paste seluruh isi file database/schema.sql ini dan klik "Run".
--   3. Skrip ini bersifat idempotent (CREATE TABLE IF NOT EXISTS + ON CONFLICT DO NOTHING)
--      sehingga aman dijalankan berulang kali tanpa menghapus data yang sudah ada.
-- ============================================================================

-- 1. Organisasi Mitra (Koperasi, Supplier, Distributor, Agroindustri, Manufaktur)
CREATE TABLE IF NOT EXISTS public.organizations (
  id text PRIMARY KEY,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('koperasi', 'supplier', 'distributor', 'agroindustri', 'manufaktur')),
  region text NOT NULL,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('verified', 'pending', 'rejected')),
  document_summary text NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT now(),
  contact_email text,
  nib_number text,
  verified_at timestamptz,
  rejection_reason text
);

-- 2. Akun Pengguna Portal (Pembeli, Supplier, Admin)
CREATE TABLE IF NOT EXISTS public.user_accounts (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password text NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('buyer', 'supplier', 'admin')),
  org_id text NOT NULL,
  org_name text NOT NULL,
  region text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Master Komoditas & Standar Grade
CREATE TABLE IF NOT EXISTS public.commodities (
  id text PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  unit text NOT NULL DEFAULT 'kg',
  grades jsonb NOT NULL DEFAULT '["Grade A","Grade B","Grade C"]'::jsonb,
  reference_price_per_kg integer NOT NULL,
  shelf_life_days integer NOT NULL
);

-- 4. Katalog Pemasok & Kapasitas Bulanan
CREATE TABLE IF NOT EXISTS public.supplier_catalogs (
  id text PRIMARY KEY,
  supplier_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  supplier_name text NOT NULL,
  region text NOT NULL,
  distance_km integer NOT NULL,
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON DELETE CASCADE,
  commodity_name text NOT NULL,
  grade text NOT NULL,
  price_per_kg integer NOT NULL,
  monthly_capacity_ton double precision NOT NULL,
  available_ton double precision NOT NULL,
  on_time_rate double precision NOT NULL,
  quality_score double precision NOT NULL,
  rating double precision NOT NULL
);

-- 5. Purchase Orders (RFQ -> PO -> Self-Reported Shipment -> Goods Receipt)
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id text PRIMARY KEY,
  po_number text NOT NULL UNIQUE,
  buyer_org_id text NOT NULL,
  buyer_name text NOT NULL,
  supplier_org_id text NOT NULL,
  supplier_name text NOT NULL,
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON DELETE RESTRICT,
  commodity_name text NOT NULL,
  grade text NOT NULL,
  volume_ton double precision NOT NULL,
  price_per_kg integer NOT NULL,
  total_value bigint NOT NULL,
  admin_fee integer NOT NULL DEFAULT 150000,
  status text NOT NULL DEFAULT 'diajukan' CHECK (status IN ('diajukan', 'dikonfirmasi', 'dikirim', 'diterima', 'dievaluasi')),
  created_at timestamptz NOT NULL DEFAULT now(),
  target_date date NOT NULL,
  shipment jsonb,
  goods_receipt jsonb
);
ALTER TABLE public.purchase_orders ADD COLUMN IF NOT EXISTS admin_fee integer NOT NULL DEFAULT 150000;

-- 6. Inventori Gudang (Inventory Intelligence)
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id text PRIMARY KEY,
  org_id text NOT NULL,
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON DELETE RESTRICT,
  commodity_name text NOT NULL,
  current_stock_ton double precision NOT NULL,
  daily_usage_ton double precision NOT NULL,
  lead_time_days integer NOT NULL,
  safety_stock_ton double precision NOT NULL,
  reorder_point_ton double precision NOT NULL,
  days_until_spoilage integer NOT NULL,
  status text NOT NULL CHECK (status IN ('aman', 'perlu_restock', 'kritis_susut')),
  days_of_cover double precision,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Bursa Surplus (Surplus Exchange)
CREATE TABLE IF NOT EXISTS public.surplus_listings (
  id text PRIMARY KEY,
  seller_org_id text NOT NULL,
  seller_name text NOT NULL,
  region text NOT NULL,
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON DELETE RESTRICT,
  commodity_name text NOT NULL,
  grade text NOT NULL,
  volume_ton double precision NOT NULL,
  normal_price_per_kg integer NOT NULL,
  surplus_price_per_kg integer NOT NULL,
  valid_until timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'tersedia' CHECK (status IN ('tersedia', 'terjual')),
  buyer_org_id text,
  buyer_name text,
  claimed_at timestamptz
);

-- 8. Histori Harga, Permintaan & Pasokan (60 Hari)
CREATE TABLE IF NOT EXISTS public.price_history (
  date date NOT NULL,
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON DELETE CASCADE,
  actual_price integer NOT NULL,
  demand_ton double precision NOT NULL,
  supply_ton double precision NOT NULL,
  PRIMARY KEY (date, commodity_id)
);

-- 9. Proyeksi Time Series Harga & Permintaan (30 Hari)
CREATE TABLE IF NOT EXISTS public.forecasts (
  date date NOT NULL,
  commodity_id text NOT NULL REFERENCES public.commodities(id) ON DELETE CASCADE,
  predicted_price integer NOT NULL,
  lower_bound integer NOT NULL,
  upper_bound integer NOT NULL,
  predicted_demand_ton double precision NOT NULL,
  PRIMARY KEY (date, commodity_id)
);

-- 10. Metrik Evaluasi Model Forecasting (MAE, RMSE, Baseline Improvement)
CREATE TABLE IF NOT EXISTS public.forecast_metrics (
  commodity_id text PRIMARY KEY REFERENCES public.commodities(id) ON DELETE CASCADE,
  model_name text NOT NULL,
  mae integer NOT NULL,
  rmse integer NOT NULL,
  baseline_improvement_pct double precision NOT NULL
);

-- 11. Feed Risiko Cuaca Regional (6 Wilayah Jawa Timur)
CREATE TABLE IF NOT EXISTS public.weather_feeds (
  region text PRIMARY KEY,
  rainfall_mm double precision NOT NULL,
  temperature_c double precision NOT NULL,
  condition text NOT NULL,
  weather_risk_score double precision NOT NULL,
  alert_message text NOT NULL
);

-- 12. Status Simulasi Mock API Admin (Singleton Row: id = 1)
CREATE TABLE IF NOT EXISTS public.mock_simulation_state (
  id integer PRIMARY KEY CHECK (id = 1),
  extreme_weather_active boolean NOT NULL DEFAULT FALSE,
  price_spike_active boolean NOT NULL DEFAULT FALSE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Audit Log Keamanan & Aktivitas Data (Kepatuhan UU PDP)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id text PRIMARY KEY,
  timestamp timestamptz NOT NULL DEFAULT now(),
  actor_id text NOT NULL,
  actor_name text NOT NULL,
  actor_role text NOT NULL CHECK (actor_role IN ('buyer', 'supplier', 'admin')),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  summary text NOT NULL,
  metadata jsonb
);

-- Indeks Kueri Operasional
CREATE INDEX IF NOT EXISTS idx_organizations_status ON public.organizations (verification_status);
CREATE INDEX IF NOT EXISTS idx_supplier_catalogs_commodity ON public.supplier_catalogs (commodity_id);
CREATE INDEX IF NOT EXISTS idx_supplier_catalogs_supplier ON public.supplier_catalogs (supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_buyer ON public.purchase_orders (buyer_org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier ON public.purchase_orders (supplier_org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON public.purchase_orders (status);
CREATE INDEX IF NOT EXISTS idx_inventory_items_org ON public.inventory_items (org_id);
CREATE INDEX IF NOT EXISTS idx_surplus_listings_status ON public.surplus_listings (status);
CREATE INDEX IF NOT EXISTS idx_price_history_commodity_date ON public.price_history (commodity_id, date);
CREATE INDEX IF NOT EXISTS idx_forecasts_commodity_date ON public.forecasts (commodity_id, date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs (timestamp DESC);
`;

function buildInsertBlock(table, columns, valueTuples, conflictTarget) {
  if (valueTuples.length === 0) return "";
  const valuesSql = valueTuples.map((t) => `  (${t.join(", ")})`).join(",\n");
  return `INSERT INTO public.${table} (${columns.join(", ")})\nVALUES\n${valuesSql}\nON CONFLICT (${conflictTarget}) DO NOTHING;\n`;
}

const seedBlocks = [];

seedBlocks.push(`-- ============================================================================
-- Seed Data Awal AgroNexus (Idempotent: ON CONFLICT DO NOTHING)
-- ============================================================================
`);

// 1. organizations
seedBlocks.push(
  buildInsertBlock(
    "organizations",
    [
      "id",
      "name",
      "type",
      "region",
      "verification_status",
      "document_summary",
      "registered_at",
      "contact_email",
      "nib_number",
      "verified_at",
      "rejection_reason",
    ],
    seed.SEED_ORGANIZATIONS.map((o) => [
      sqlStr(o.id),
      sqlStr(o.name),
      sqlStr(o.type),
      sqlStr(o.region),
      sqlStr(o.verificationStatus),
      sqlStr(o.documentSummary),
      sqlStr(o.registeredAt),
      sqlStr(o.contactEmail ?? null),
      sqlStr(o.nibNumber ?? null),
      sqlStr(o.verifiedAt ?? null),
      sqlStr(o.rejectionReason ?? null),
    ]),
    "id"
  )
);

// 2. user_accounts
seedBlocks.push(
  buildInsertBlock(
    "user_accounts",
    [
      "id",
      "email",
      "password",
      "full_name",
      "role",
      "org_id",
      "org_name",
      "region",
      "created_at",
    ],
    seed.SEED_USERS.map((u) => [
      sqlStr(u.id),
      sqlStr(u.email),
      sqlStr(u.password),
      sqlStr(u.fullName),
      sqlStr(u.role),
      sqlStr(u.orgId),
      sqlStr(u.orgName),
      sqlStr(u.region),
      sqlStr(u.createdAt),
    ]),
    "id"
  )
);

// 3. commodities
seedBlocks.push(
  buildInsertBlock(
    "commodities",
    [
      "id",
      "code",
      "name",
      "unit",
      "grades",
      "reference_price_per_kg",
      "shelf_life_days",
    ],
    seed.SEED_COMMODITIES.map((c) => [
      sqlStr(c.id),
      sqlStr(c.code),
      sqlStr(c.name),
      sqlStr(c.unit),
      sqlJsonb(c.grades),
      sqlNum(c.referencePricePerKg),
      sqlNum(c.shelfLifeDays),
    ]),
    "id"
  )
);

// 4. supplier_catalogs
seedBlocks.push(
  buildInsertBlock(
    "supplier_catalogs",
    [
      "id",
      "supplier_id",
      "supplier_name",
      "region",
      "distance_km",
      "commodity_id",
      "commodity_name",
      "grade",
      "price_per_kg",
      "monthly_capacity_ton",
      "available_ton",
      "on_time_rate",
      "quality_score",
      "rating",
    ],
    seed.SEED_SUPPLIER_CATALOGS.map((c) => [
      sqlStr(c.id),
      sqlStr(c.supplierId),
      sqlStr(c.supplierName),
      sqlStr(c.region),
      sqlNum(c.distanceKm),
      sqlStr(c.commodityId),
      sqlStr(c.commodityName),
      sqlStr(c.grade),
      sqlNum(c.pricePerKg),
      sqlNum(c.monthlyCapacityTon),
      sqlNum(c.availableTon),
      sqlNum(c.onTimeRate),
      sqlNum(c.qualityScore),
      sqlNum(c.rating),
    ]),
    "id"
  )
);

// 5. purchase_orders
seedBlocks.push(
  buildInsertBlock(
    "purchase_orders",
    [
      "id",
      "po_number",
      "buyer_org_id",
      "buyer_name",
      "supplier_org_id",
      "supplier_name",
      "commodity_id",
      "commodity_name",
      "grade",
      "volume_ton",
      "price_per_kg",
      "total_value",
      "admin_fee",
      "status",
      "created_at",
      "target_date",
      "shipment",
      "goods_receipt",
    ],
    seed.SEED_PURCHASE_ORDERS.map((po) => [
      sqlStr(po.id),
      sqlStr(po.poNumber),
      sqlStr(po.buyerOrgId),
      sqlStr(po.buyerName),
      sqlStr(po.supplierOrgId),
      sqlStr(po.supplierName),
      sqlStr(po.commodityId),
      sqlStr(po.commodityName),
      sqlStr(po.grade),
      sqlNum(po.volumeTon),
      sqlNum(po.pricePerKg),
      sqlNum(po.totalValue),
      sqlNum(po.adminFee ?? 150000),
      sqlStr(po.status),
      sqlStr(po.createdAt),
      sqlStr(po.targetDate),
      sqlJsonb(po.shipment ?? null),
      sqlJsonb(po.goodsReceipt ?? null),
    ]),
    "id"
  )
);

// 6. inventory_items
seedBlocks.push(
  buildInsertBlock(
    "inventory_items",
    [
      "id",
      "org_id",
      "commodity_id",
      "commodity_name",
      "current_stock_ton",
      "daily_usage_ton",
      "lead_time_days",
      "safety_stock_ton",
      "reorder_point_ton",
      "days_until_spoilage",
      "status",
      "days_of_cover",
      "updated_at",
    ],
    seed.SEED_INVENTORY_ITEMS.map((i) => [
      sqlStr(i.id),
      sqlStr(i.orgId),
      sqlStr(i.commodityId),
      sqlStr(i.commodityName),
      sqlNum(i.currentStockTon),
      sqlNum(i.dailyUsageTon),
      sqlNum(i.leadTimeDays),
      sqlNum(i.safetyStockTon),
      sqlNum(i.reorderPointTon),
      sqlNum(i.daysUntilSpoilage),
      sqlStr(i.status),
      sqlNum(i.daysOfCover ?? null),
      sqlStr(i.updatedAt ?? "2026-12-08T07:30:00+07:00"),
    ]),
    "id"
  )
);

// 7. surplus_listings
seedBlocks.push(
  buildInsertBlock(
    "surplus_listings",
    [
      "id",
      "seller_org_id",
      "seller_name",
      "region",
      "commodity_id",
      "commodity_name",
      "grade",
      "volume_ton",
      "normal_price_per_kg",
      "surplus_price_per_kg",
      "valid_until",
      "status",
      "buyer_org_id",
      "buyer_name",
      "claimed_at",
    ],
    seed.SEED_SURPLUS_LISTINGS.map((s) => [
      sqlStr(s.id),
      sqlStr(s.sellerOrgId),
      sqlStr(s.sellerName),
      sqlStr(s.region),
      sqlStr(s.commodityId),
      sqlStr(s.commodityName),
      sqlStr(s.grade),
      sqlNum(s.volumeTon),
      sqlNum(s.normalPricePerKg),
      sqlNum(s.surplusPricePerKg),
      sqlStr(s.validUntil),
      sqlStr(s.status),
      sqlStr(s.buyerOrgId ?? null),
      sqlStr(s.buyerName ?? null),
      sqlStr(s.claimedAt ?? null),
    ]),
    "id"
  )
);

// 8. price_history (300 rows)
seedBlocks.push(
  buildInsertBlock(
    "price_history",
    ["date", "commodity_id", "actual_price", "demand_ton", "supply_ton"],
    seed.SEED_PRICE_HISTORY.map((h) => [
      sqlStr(h.date),
      sqlStr(h.commodityId),
      sqlNum(h.actualPrice),
      sqlNum(h.demandTon),
      sqlNum(h.supplyTon),
    ]),
    "date, commodity_id"
  )
);

// 9. forecasts (150 rows)
seedBlocks.push(
  buildInsertBlock(
    "forecasts",
    [
      "date",
      "commodity_id",
      "predicted_price",
      "lower_bound",
      "upper_bound",
      "predicted_demand_ton",
    ],
    seed.SEED_FORECASTS.map((f) => [
      sqlStr(f.date),
      sqlStr(f.commodityId),
      sqlNum(f.predictedPrice),
      sqlNum(f.lowerBound),
      sqlNum(f.upperBound),
      sqlNum(f.predictedDemandTon),
    ]),
    "date, commodity_id"
  )
);

// 10. forecast_metrics
seedBlocks.push(
  buildInsertBlock(
    "forecast_metrics",
    [
      "commodity_id",
      "model_name",
      "mae",
      "rmse",
      "baseline_improvement_pct",
    ],
    seed.SEED_FORECAST_METRICS.map((m) => [
      sqlStr(m.commodityId),
      sqlStr(m.modelName),
      sqlNum(m.mae),
      sqlNum(m.rmse),
      sqlNum(m.baselineImprovementPct),
    ]),
    "commodity_id"
  )
);

// 11. weather_feeds
seedBlocks.push(
  buildInsertBlock(
    "weather_feeds",
    [
      "region",
      "rainfall_mm",
      "temperature_c",
      "condition",
      "weather_risk_score",
      "alert_message",
    ],
    seed.SEED_WEATHER_FEEDS.map((w) => [
      sqlStr(w.region),
      sqlNum(w.rainfallMm),
      sqlNum(w.temperatureC),
      sqlStr(w.condition),
      sqlNum(w.weatherRiskScore),
      sqlStr(w.alertMessage),
    ]),
    "region"
  )
);

// 12. mock_simulation_state (singleton id = 1)
const sim = seed.SEED_MOCK_SIMULATION_STATE;
seedBlocks.push(
  buildInsertBlock(
    "mock_simulation_state",
    ["id", "extreme_weather_active", "price_spike_active", "updated_at"],
    [
      [
        "1",
        sqlBool(sim.extremeWeatherActive),
        sqlBool(sim.priceSpikeActive),
        sqlStr(sim.updatedAt),
      ],
    ],
    "id"
  )
);

// 13. audit_logs
seedBlocks.push(
  buildInsertBlock(
    "audit_logs",
    [
      "id",
      "timestamp",
      "actor_id",
      "actor_name",
      "actor_role",
      "action",
      "entity_type",
      "entity_id",
      "summary",
      "metadata",
    ],
    seed.SEED_AUDIT_LOGS.map((a) => [
      sqlStr(a.id),
      sqlStr(a.timestamp),
      sqlStr(a.actorId),
      sqlStr(a.actorName),
      sqlStr(a.actorRole),
      sqlStr(a.action),
      sqlStr(a.entityType),
      sqlStr(a.entityId),
      sqlStr(a.summary),
      sqlJsonb(a.metadata ?? null),
    ]),
    "id"
  )
);

const seedSqlContent = seedBlocks.join("\n");
const combinedSchemaSql = `${SCHEMA_DDL}\n${seedSqlContent}`;

const schemaOut = path.join(__dirname, "schema.sql");
const seedOut = path.join(__dirname, "seed.sql");

fs.writeFileSync(schemaOut, combinedSchemaSql, "utf8");
fs.writeFileSync(seedOut, seedSqlContent, "utf8");

console.log(
  JSON.stringify(
    {
      schemaSqlBytes: Buffer.byteLength(combinedSchemaSql, "utf8"),
      seedSqlBytes: Buffer.byteLength(seedSqlContent, "utf8"),
      tables: 13,
      totalSeedRows:
        seed.SEED_ORGANIZATIONS.length +
        seed.SEED_USERS.length +
        seed.SEED_COMMODITIES.length +
        seed.SEED_SUPPLIER_CATALOGS.length +
        seed.SEED_PURCHASE_ORDERS.length +
        seed.SEED_INVENTORY_ITEMS.length +
        seed.SEED_SURPLUS_LISTINGS.length +
        seed.SEED_PRICE_HISTORY.length +
        seed.SEED_FORECASTS.length +
        seed.SEED_FORECAST_METRICS.length +
        seed.SEED_WEATHER_FEEDS.length +
        1 +
        seed.SEED_AUDIT_LOGS.length,
    },
    null,
    2
  )
);
