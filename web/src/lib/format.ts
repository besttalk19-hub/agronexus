import type {
  InventoryStatus,
  PurchaseOrderStatus,
  RiskCategory,
} from "@/types/agronexus";

const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function formatIdr(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = safe < 0 ? "-" : "";
  const formatted = Math.abs(safe).toLocaleString("id-ID");
  return `${sign}Rp ${formatted}`;
}

export function formatCompactIdr(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(".", ",")} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000).toLocaleString("id-ID")} Rb`;
  }
  return `${sign}Rp ${Math.round(abs).toLocaleString("id-ID")}`;
}

export function formatNumberId(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("id-ID", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatPercentId(value: number, fractionDigits = 1): string {
  return `${formatNumberId(value, fractionDigits)}%`;
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return "-";
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const monthName = MONTHS_ID[month - 1] ?? String(month);
  return `${day} ${monthName} ${year}`;
}

export function formatShortDateId(isoDate: string): string {
  if (!isoDate) return "-";
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return isoDate;
  }
  const [, month, day] = parts;
  const monthName = MONTHS_ID[month - 1] ?? String(month);
  return `${day} ${monthName}`;
}

export function formatDateTimeId(isoDateTime: string): string {
  if (!isoDateTime) return "-";
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) return formatDateId(isoDateTime);
  const day = dt.getDate();
  const monthName = MONTHS_ID[dt.getMonth()] ?? "";
  const year = dt.getFullYear();
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${day} ${monthName} ${year}, ${hh}.${mm}`;
}

export const PO_STATUS_META: Record<
  PurchaseOrderStatus,
  { label: string; badgeClass: string; stepIndex: number }
> = {
  diajukan: {
    label: "Diajukan",
    badgeClass: "bg-surface-subtle text-on-surface-subtle border-border",
    stepIndex: 0,
  },
  dikonfirmasi: {
    label: "Dikonfirmasi",
    badgeClass: "bg-info-container text-on-info-container border-0",
    stepIndex: 1,
  },
  dikirim: {
    label: "Dalam Pengiriman",
    badgeClass: "bg-warning-container text-on-warning-container border-0",
    stepIndex: 2,
  },
  diterima: {
    label: "Diterima",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
    stepIndex: 3,
  },
  dievaluasi: {
    label: "Dievaluasi",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
    stepIndex: 4,
  },
};

export const INVENTORY_STATUS_META: Record<
  InventoryStatus,
  { label: string; badgeClass: string }
> = {
  aman: {
    label: "Aman",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
  },
  perlu_restock: {
    label: "Perlu Restock",
    badgeClass: "bg-warning-container text-on-warning-container border-0",
  },
  kritis_susut: {
    label: "Kritis Susut",
    badgeClass: "bg-error-container text-on-error-container border-0",
  },
};

export const RISK_CATEGORY_META: Record<
  RiskCategory,
  { label: string; badgeClass: string; textClass: string; barClass: string }
> = {
  Rendah: {
    label: "Risiko Rendah",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
    textClass: "text-primary",
    barClass: "bg-primary",
  },
  Sedang: {
    label: "Risiko Sedang",
    badgeClass: "bg-warning-container text-on-warning-container border-0",
    textClass: "text-warning",
    barClass: "bg-warning",
  },
  Tinggi: {
    label: "Risiko Tinggi",
    badgeClass: "bg-error-container text-on-error-container border-0",
    textClass: "text-destructive",
    barClass: "bg-destructive",
  },
  Kritis: {
    label: "Risiko Kritis",
    badgeClass: "bg-error-container text-on-error-container border-0",
    textClass: "text-destructive",
    barClass: "bg-destructive",
  },
};
