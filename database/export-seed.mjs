import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const seedDir = path.join(__dirname, "seed");
const seedModulePath = path.join(rootDir, "web", "src", "data", "seed-data.ts");
const seed = await import(pathToFileURL(seedModulePath).href);

fs.mkdirSync(seedDir, { recursive: true });

function escapeCsvCell(val) {
  if (val === undefined || val === null) return "";
  const str = Array.isArray(val)
    ? val.join("|")
    : typeof val === "object"
      ? JSON.stringify(val)
      : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows, columns) {
  const header = columns.join(",");
  const lines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col])).join(",")
  );
  return `${header}\r\n${lines.join("\r\n")}\r\n`;
}

function writeDataset(baseName, rows, columns) {
  fs.writeFileSync(
    path.join(seedDir, `${baseName}.json`),
    `${JSON.stringify(rows, null, 2)}\n`,
    "utf8"
  );
  fs.writeFileSync(
    path.join(seedDir, `${baseName}.csv`),
    toCsv(rows, columns),
    "utf8"
  );
}

writeDataset("organizations", seed.SEED_ORGANIZATIONS, [
  "id",
  "name",
  "type",
  "region",
  "verificationStatus",
  "documentSummary",
  "registeredAt",
  "contactEmail",
  "nibNumber",
  "verifiedAt",
  "rejectionReason",
]);

writeDataset("commodities", seed.SEED_COMMODITIES, [
  "id",
  "code",
  "name",
  "unit",
  "grades",
  "referencePricePerKg",
  "shelfLifeDays",
]);

writeDataset("supplier_catalogs", seed.SEED_SUPPLIER_CATALOGS, [
  "id",
  "supplierId",
  "supplierName",
  "region",
  "distanceKm",
  "commodityId",
  "commodityName",
  "grade",
  "pricePerKg",
  "monthlyCapacityTon",
  "availableTon",
  "onTimeRate",
  "qualityScore",
  "rating",
]);

writeDataset("purchase_orders", seed.SEED_PURCHASE_ORDERS, [
  "id",
  "poNumber",
  "buyerOrgId",
  "buyerName",
  "supplierOrgId",
  "supplierName",
  "commodityId",
  "commodityName",
  "grade",
  "volumeTon",
  "pricePerKg",
  "totalValue",
  "adminFee",
  "grandTotal",
  "status",
  "createdAt",
  "targetDate",
  "shipment",
  "goodsReceipt",
]);

writeDataset("inventory_items", seed.SEED_INVENTORY_ITEMS, [
  "id",
  "orgId",
  "commodityId",
  "commodityName",
  "currentStockTon",
  "dailyUsageTon",
  "leadTimeDays",
  "safetyStockTon",
  "reorderPointTon",
  "daysUntilSpoilage",
  "status",
  "daysOfCover",
  "updatedAt",
]);

writeDataset("surplus_listings", seed.SEED_SURPLUS_LISTINGS, [
  "id",
  "sellerOrgId",
  "sellerName",
  "region",
  "commodityId",
  "commodityName",
  "grade",
  "volumeTon",
  "normalPricePerKg",
  "surplusPricePerKg",
  "validUntil",
  "status",
  "buyerOrgId",
  "buyerName",
  "claimedAt",
]);

writeDataset("price_history", seed.SEED_PRICE_HISTORY, [
  "date",
  "commodityId",
  "actualPrice",
  "demandTon",
  "supplyTon",
]);

writeDataset("forecasts", seed.SEED_FORECASTS, [
  "date",
  "commodityId",
  "predictedPrice",
  "lowerBound",
  "upperBound",
  "predictedDemandTon",
]);

writeDataset("forecast_metrics", seed.SEED_FORECAST_METRICS, [
  "commodityId",
  "modelName",
  "mae",
  "rmse",
  "baselineImprovementPct",
]);

writeDataset("weather_feeds", seed.SEED_WEATHER_FEEDS, [
  "region",
  "rainfallMm",
  "temperatureC",
  "condition",
  "weatherRiskScore",
  "alertMessage",
]);

writeDataset("audit_logs", seed.SEED_AUDIT_LOGS, [
  "id",
  "timestamp",
  "actorId",
  "actorName",
  "actorRole",
  "action",
  "entityType",
  "entityId",
  "summary",
  "metadata",
]);

const bundle = {
  generatedAt: "2026-12-08T08:00:00+07:00",
  organizations: seed.SEED_ORGANIZATIONS,
  commodities: seed.SEED_COMMODITIES,
  supplierCatalogs: seed.SEED_SUPPLIER_CATALOGS,
  purchaseOrders: seed.SEED_PURCHASE_ORDERS,
  inventoryItems: seed.SEED_INVENTORY_ITEMS,
  surplusListings: seed.SEED_SURPLUS_LISTINGS,
  priceHistory: seed.SEED_PRICE_HISTORY,
  forecasts: seed.SEED_FORECASTS,
  forecastMetrics: seed.SEED_FORECAST_METRICS,
  weatherFeeds: seed.SEED_WEATHER_FEEDS,
  mockSimulationState: seed.SEED_MOCK_SIMULATION_STATE,
  auditLogs: seed.SEED_AUDIT_LOGS,
};

fs.writeFileSync(
  path.join(seedDir, "agronexus_seed_bundle.json"),
  `${JSON.stringify(bundle, null, 2)}\n`,
  "utf8"
);

console.log(
  JSON.stringify(
    {
      commodities: seed.SEED_COMMODITIES.length,
      supplierCatalogs: seed.SEED_SUPPLIER_CATALOGS.length,
      priceHistory: seed.SEED_PRICE_HISTORY.length,
      forecasts: seed.SEED_FORECASTS.length,
      forecastMetrics: seed.SEED_FORECAST_METRICS.length,
    },
    null,
    2
  )
);
