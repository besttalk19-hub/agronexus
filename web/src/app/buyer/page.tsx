import { PortalPlaceholder } from "@/components/layout/PortalPlaceholder";

export default function BuyerDashboardPlaceholderPage() {
  return (
    <PortalPlaceholder
      role="buyer"
      title="Ringkasan Pengadaan & BI"
      subtitle="Dashboard pengadaan bahan baku, KPI pemasok, dan analitik keputusan"
      plannedModules={[
        {
          name: "Ringkasan Pengadaan & BI",
          description:
            "KPI total nilai PO, penghematan pengadaan, ketepatan kirim pemasok, dan peringatan stok kritis.",
        },
        {
          name: "Smart Business Matching",
          description:
            "Peringkat pemasok interaktif berbasis bobot Harga, Kualitas, Kapasitas, dan Ketepatan Kirim.",
        },
        {
          name: "Smart Procurement & Pelacakan PO",
          description:
            "Optimasi split tonase biaya minimum (Linear Programming), pembuatan PO, dan konfirmasi Goods Receipt.",
        },
        {
          name: "Inventori, Bursa Surplus, Prediksi & Digital Twin",
          description:
            "Kontrol Safety Stock, serap surplus, peramalan harga 30 hari, risiko Fuzzy Logic, dan simulasi Monte Carlo.",
        },
      ]}
    />
  );
}
