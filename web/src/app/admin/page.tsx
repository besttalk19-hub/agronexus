import { PortalPlaceholder } from "@/components/layout/PortalPlaceholder";

export default function AdminDashboardPlaceholderPage() {
  return (
    <PortalPlaceholder
      role="admin"
      title="Verifikasi Mitra & Master Komoditas"
      subtitle="Panel tata kelola ekosistem, persetujuan organisasi baru, simulasi Mock API, dan audit log"
      plannedModules={[
        {
          name: "Antrean Verifikasi Organisasi",
          description:
            "Tinjau dokumen legalitas NIB/Akta dan setujui atau tolak pendaftaran mitra baru berstatus pending.",
        },
        {
          name: "Master Komoditas & Harga Referensi",
          description:
            "Kelola daftar komoditas pertanian, standar grade, harga referensi pasar, dan masa simpan.",
        },
        {
          name: "Kontrol Mock API & Audit Log",
          description:
            "Aktifkan skenario Cuaca Ekstrem / Lonjakan Harga +20% untuk pengujian sistem dan pantau seluruh jejak audit.",
        },
      ]}
    />
  );
}
