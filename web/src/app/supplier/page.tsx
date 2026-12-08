import { PortalPlaceholder } from "@/components/layout/PortalPlaceholder";

export default function SupplierDashboardPlaceholderPage() {
  return (
    <PortalPlaceholder
      role="supplier"
      title="Pesanan Masuk & Pengiriman"
      subtitle="Kelola konfirmasi PO, pembaruan pengiriman, katalog kapasitas, dan bursa surplus"
      plannedModules={[
        {
          name: "Pesanan Masuk & Pelacakan Pengiriman",
          description:
            "Konfirmasi PO masuk dari koperasi/agroindustri dan perbarui status self-reported shipment tracking.",
        },
        {
          name: "Katalog Kapasitas & Evaluasi Kinerja",
          description:
            "Kelola harga per kg, kapasitas bulanan, ketersediaan tonase, dan pantau rating hasil Goods Receipt.",
        },
        {
          name: "Surplus Saya",
          description:
            "Publikasikan kelebihan stok hasil panen ke Bursa Surplus dengan harga khusus batas waktu tertentu.",
        },
      ]}
    />
  );
}
