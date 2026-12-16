"use client";

import { useMemo, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatIdr } from "@/lib/format";
import {
  PLATFORM_ADMIN_FEE_IDR,
  type BuyerDeliveryPreference,
  type PurchaseOrder,
  type SupplierCatalog,
} from "@/types/agronexus";

export interface CreateOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  catalogs: SupplierCatalog[];
  initialCatalogId?: string;
  initialVolumeTon?: number;
  onCreated?: (order: PurchaseOrder) => void;
}

interface CreateOrderFormProps {
  catalogs: SupplierCatalog[];
  initialCatalogId?: string;
  initialVolumeTon?: number;
  onClose: () => void;
  onCreated?: (order: PurchaseOrder) => void;
}

function CreateOrderForm({
  catalogs,
  initialCatalogId,
  initialVolumeTon,
  onClose,
  onCreated,
}: CreateOrderFormProps) {
  const defaultCatalogId =
    initialCatalogId && catalogs.some((c) => c.id === initialCatalogId)
      ? initialCatalogId
      : (catalogs[0]?.id ?? "");

  const [selectedCatalogId, setSelectedCatalogId] =
    useState<string>(defaultCatalogId);
  const [volumeTon, setVolumeTon] = useState<string>(
    initialVolumeTon && initialVolumeTon > 0 ? String(initialVolumeTon) : "15"
  );
  const [targetDate, setTargetDate] = useState<string>("2026-12-16");
  const [requestedMethod, setRequestedMethod] =
    useState<BuyerDeliveryPreference>("Armada Supplier");
  const [buyerLogisticsNote, setBuyerLogisticsNote] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeCatalog = useMemo(
    () => catalogs.find((c) => c.id === selectedCatalogId) ?? catalogs[0],
    [catalogs, selectedCatalogId]
  );

  const numericVolume = Math.max(0, Number(volumeTon) || 0);
  const estimatedTotal = activeCatalog
    ? Math.round(numericVolume * 1000 * activeCatalog.pricePerKg)
    : 0;
  const adminFee = PLATFORM_ADMIN_FEE_IDR;
  const estimatedGrandTotal = estimatedTotal + adminFee;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeCatalog) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (numericVolume <= 0) {
      setErrorMsg("Volume pengadaan harus lebih dari 0 ton.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierOrgId: activeCatalog.supplierId,
          supplierName: activeCatalog.supplierName,
          commodityId: activeCatalog.commodityId,
          commodityName: activeCatalog.commodityName,
          grade: activeCatalog.grade,
          volumeTon: numericVolume,
          pricePerKg: activeCatalog.pricePerKg,
          targetDate,
          requestedMethod,
          buyerLogisticsNote: buyerLogisticsNote.trim() || undefined,
        }),
      });

      const payload = (await response.json()) as {
        order?: PurchaseOrder;
        error?: string;
      };

      if (!response.ok || !payload.order) {
        setErrorMsg(payload.error || "Gagal membuat Purchase Order.");
        return;
      }

      setSuccessMsg(
        `Berhasil mengajukan ${payload.order.poNumber} ke ${payload.order.supplierName}.`
      );
      onCreated?.(payload.order);
      setTimeout(() => {
        onClose();
      }, 700);
    } catch {
      setErrorMsg("Gagal terhubung ke server pengadaan.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-sm border border-destructive/30 bg-error-container px-3 py-2 text-xs text-on-error-container">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-sm border border-primary/30 bg-primary-container px-3 py-2 text-xs text-on-primary-container">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="po-catalog" className="text-xs font-medium">
            Pemasok &amp; Komoditas
          </Label>
          <Select
            value={activeCatalog?.id ?? ""}
            onValueChange={setSelectedCatalogId}
          >
            <SelectTrigger
              id="po-catalog"
              className="w-full h-10 rounded-sm bg-card border-border text-sm"
            >
              <SelectValue placeholder="Pilih katalog pemasok" />
            </SelectTrigger>
            <SelectContent>
              {catalogs.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.commodityName} ({cat.grade}) — {cat.supplierName} (
                  {formatIdr(cat.pricePerKg)}/kg)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activeCatalog && (
          <div className="rounded-sm border border-border bg-background p-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <p className="text-muted-foreground">Wilayah</p>
              <p className="font-medium text-foreground mt-0.5">
                {activeCatalog.region} ({activeCatalog.distanceKm} km)
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Tersedia</p>
              <p className="font-medium text-foreground tabular-nums mt-0.5">
                {activeCatalog.availableTon} ton
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Harga Kontrak</p>
              <p className="font-medium text-primary tabular-nums mt-0.5">
                {formatIdr(activeCatalog.pricePerKg)}/kg
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="po-volume" className="text-xs font-medium">
              Volume Pengadaan (Ton)
            </Label>
            <Input
              id="po-volume"
              type="number"
              step="0.5"
              min="0.5"
              required
              value={volumeTon}
              onChange={(e) => setVolumeTon(e.target.value)}
              className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="po-target-date" className="text-xs font-medium">
              Target Tanggal Tiba
            </Label>
            <Input
              id="po-target-date"
              type="date"
              required
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="h-10 rounded-sm bg-card border-border text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="po-delivery-pref" className="text-xs font-medium">
            Preferensi Pengiriman / Kendaraan
          </Label>
          <Select
            value={requestedMethod}
            onValueChange={(v) =>
              setRequestedMethod(v as BuyerDeliveryPreference)
            }
          >
            <SelectTrigger
              id="po-delivery-pref"
              className="w-full h-10 rounded-sm bg-card border-border text-sm"
            >
              <SelectValue placeholder="Pilih preferensi pengiriman" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Armada Supplier">Armada Supplier</SelectItem>
              <SelectItem value="Diambil Pembeli">Diambil Pembeli</SelectItem>
              <SelectItem value="Ekspedisi Luar">Ekspedisi Luar</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="po-logistics-note" className="text-xs font-medium">
            Catatan Pengiriman &amp; Kontak Koordinasi Pembeli
          </Label>
          <Input
            id="po-logistics-note"
            type="text"
            value={buyerLogisticsNote}
            onChange={(e) => setBuyerLogisticsNote(e.target.value)}
            placeholder="Alamat gudang tujuan, jadwal bongkar muat, atau no. WA PIC"
            className="h-10 rounded-sm bg-card border-border text-sm"
          />
        </div>

        <div className="rounded-sm border border-border bg-surface-subtle px-3.5 py-3 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-on-surface-subtle">Subtotal Komoditas</span>
            <span className="font-medium text-foreground tabular-nums">
              {formatIdr(estimatedTotal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-on-surface-subtle">
              Biaya Admin Platform (Flat / PO)
            </span>
            <span className="font-medium text-foreground tabular-nums">
              {formatIdr(adminFee)}
            </span>
          </div>
          <div className="border-t border-border pt-2 mt-0.5 flex items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              Total Tagihan PO
            </span>
            <span className="text-base font-semibold text-primary tabular-nums">
              {formatIdr(estimatedGrandTotal)}
            </span>
          </div>
        </div>

        <DialogFooter className="pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-sm border-border"
          >
            Batal
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !activeCatalog}
            className="rounded-sm bg-primary hover:bg-primary-hover text-primary-foreground"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Mengajukan PO...</span>
              </>
            ) : (
              <span>Ajukan Purchase Order</span>
            )}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

export function CreateOrderDialog({
  open,
  onOpenChange,
  catalogs,
  initialCatalogId,
  initialVolumeTon,
  onCreated,
}: CreateOrderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] bg-card border-border rounded-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-foreground">
            Buat Permintaan Penawaran (RFQ) / Purchase Order
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Pilih penawaran pemasok terverifikasi dan tentukan tonase serta
            tanggal target penerimaan.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <CreateOrderForm
            key={`${initialCatalogId ?? "default"}-${initialVolumeTon ?? "15"}-${catalogs.length}`}
            catalogs={catalogs}
            initialCatalogId={initialCatalogId}
            initialVolumeTon={initialVolumeTon}
            onClose={() => onOpenChange(false)}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
