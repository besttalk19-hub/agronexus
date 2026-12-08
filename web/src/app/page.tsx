import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Calculator,
  Cpu,
  Handshake,
  Leaf,
  Package,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

const ECOSYSTEM_CARDS = [
  {
    title: "Pemasok & Koperasi",
    description:
      "Kelola katalog kapasitas, terima PO terstruktur, dan bangun reputasi ketepatan kirim.",
    image: "/images/card-farmers-coop.jpg",
    alt: "Petani dan anggota koperasi memanen gabah di lahan pertanian Indonesia",
  },
  {
    title: "Distributor & Agregator",
    description:
      "Pantau ketersediaan stok, serap surplus panen, dan tekan risiko penyusutan.",
    image: "/images/card-warehouse.jpg",
    alt: "Gudang logistik pertanian dengan karung hasil bumi tertata rapi",
  },
  {
    title: "Agroindustri & Manufaktur",
    description:
      "Optimalkan biaya pengadaan dengan Linear Programming dan simulasi Business Digital Twin.",
    image: "/images/card-agroindustry.jpg",
    alt: "Inspeksi dan sortasi mutu biji komoditas di fasilitas pengolahan agroindustri",
  },
];

const CORE_FEATURES = [
  {
    title: "Smart Business Matching",
    description:
      "Rekomendasi mitra berbasis harga, mutu, kapasitas, dan kinerja pengiriman.",
    icon: Handshake,
  },
  {
    title: "Predictive Intelligence",
    description:
      "Prediksi harga, permintaan, dan pasokan berbasis Time Series Forecasting.",
    icon: TrendingUp,
  },
  {
    title: "Smart Procurement",
    description:
      "Optimasi alokasi pembelian biaya minimum lintas pemasok via Linear Programming.",
    icon: Calculator,
  },
  {
    title: "Inventory Intelligence",
    description:
      "Pengendalian Safety Stock, Reorder Point, dan pemantauan risiko susut.",
    icon: Package,
  },
  {
    title: "Risk Intelligence",
    description:
      "Deteksi dini gangguan cuaca, volatilitas harga, dan logistik dengan Fuzzy Logic.",
    icon: ShieldAlert,
  },
  {
    title: "Surplus Exchange",
    description:
      "Bursa penyaluran kelebihan stok hasil panen antarperusahaan secara cepat.",
    icon: ArrowLeftRight,
  },
  {
    title: "Business Digital Twin",
    description:
      "Simulasi skenario what-if berbasis Monte Carlo sebelum eksekusi pengadaan.",
    icon: Cpu,
  },
  {
    title: "Business Intelligence",
    description:
      "Dashboard evaluasi KPI pengadaan, penghematan biaya, dan kinerja pemasok.",
    icon: BarChart3,
  },
];

const B2B_STEPS = [
  { step: 1, label: "Cari Mitra" },
  { step: 2, label: "Permintaan Penawaran (RFQ)" },
  { step: 3, label: "Purchase Order (PO)" },
  { step: 4, label: "Pengiriman & Penerimaan" },
  { step: 5, label: "Evaluasi Kinerja" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-30 bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-14 lg:h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="w-8 h-8 rounded-sm bg-primary-container text-primary flex items-center justify-center">
              <Leaf className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight text-foreground">
              AgroNexus
            </span>
          </Link>

          <nav
            className="hidden lg:flex items-center gap-6"
            aria-label="Navigasi Utama"
          >
            <a
              href="#tentang"
              className="text-sm font-medium text-on-surface-subtle hover:text-foreground transition-colors"
            >
              Tentang
            </a>
            <a
              href="#8-fitur-utama"
              className="text-sm font-medium text-on-surface-subtle hover:text-foreground transition-colors"
            >
              8 Fitur Utama
            </a>
            <a
              href="#alur-b2b"
              className="text-sm font-medium text-on-surface-subtle hover:text-foreground transition-colors"
            >
              Alur B2B
            </a>
            <a
              href="#untuk-siapa"
              className="text-sm font-medium text-on-surface-subtle hover:text-foreground transition-colors"
            >
              Untuk Siapa
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/register"
              className="inline-flex items-center justify-center h-9 px-3.5 text-sm font-medium text-foreground bg-card hover:bg-surface-subtle border border-border rounded-sm transition-colors whitespace-nowrap"
            >
              Daftar Mitra
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center h-9 px-4 text-sm font-medium text-primary-foreground bg-primary hover:bg-primary-hover rounded-sm transition-colors whitespace-nowrap"
            >
              Masuk
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="tentang" className="bg-card border-b border-border">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col items-start gap-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-medium">
                Ekosistem B2B &amp; Sistem Pendukung Keputusan Agribisnis
              </span>

              <h1 className="text-[28px] leading-[34px] tracking-[-0.5px] lg:text-[40px] lg:leading-[48px] lg:tracking-[-0.8px] font-bold text-foreground text-balance">
                Integrasikan Pengadaan Bahan Baku Pertanian dengan Analitik
                Prediktif &amp; Digital Twin
              </h1>

              <p className="text-sm leading-6 text-on-surface-subtle max-w-2xl text-pretty">
                AgroNexus menghubungkan pemasok, koperasi, distributor, dan
                perusahaan agroindustri dalam satu platform—mengurangi risiko
                fluktuasi harga, ketidakpastian pasokan, dan kerugian
                persediaan.
              </p>

              <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-medium text-primary-foreground bg-primary hover:bg-primary-hover rounded-sm transition-colors"
                >
                  <span>Masuk ke Platform</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#8-fitur-utama"
                  className="inline-flex items-center justify-center h-10 px-5 text-sm font-medium text-foreground bg-card hover:bg-surface-subtle border border-border rounded-sm transition-colors"
                >
                  Pelajari 8 Fitur
                </a>
              </div>

              {/* 3 Metrik Ringkas */}
              <div className="w-full pt-4 mt-2 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 sm:divide-x sm:divide-border">
                <div className="sm:pr-4">
                  <p className="text-sm font-semibold text-foreground tabular-nums">
                    8 Modul Analitik Terpadu
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Dari pencarian mitra hingga evaluasi KPI
                  </p>
                </div>
                <div className="sm:px-4">
                  <p className="text-sm font-semibold text-foreground tabular-nums">
                    6 Pendekatan Data Science
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Time Series, LP, Fuzzy Logic, &amp; Monte Carlo
                  </p>
                </div>
                <div className="sm:pl-4">
                  <p className="text-sm font-semibold text-foreground">
                    End-to-End B2B PO
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    RFQ, pelacakan kirim, &amp; Goods Receipt
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-lg border border-border overflow-hidden bg-card">
                <div className="relative aspect-[4/3] w-full bg-surface-subtle">
                  <Image
                    src="/images/hero-agriculture.jpg"
                    alt="Petani Indonesia memanen padi di lahan persawahan dengan pencahayaan alami"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="object-cover"
                  />
                </div>
                <div className="px-3.5 py-2.5 bg-card border-t border-border flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Koperasi &amp; Agroindustri • Rantai Pasok Terukur
                  </span>
                  <span className="text-[11px] font-medium text-primary tabular-nums">
                    5 Komoditas Inti
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Showcase Ekosistem */}
        <section
          id="untuk-siapa"
          className="max-w-7xl mx-auto px-4 lg:px-6 py-10 lg:py-12"
        >
          <div className="flex flex-col gap-1 mb-6">
            <h2 className="text-xl lg:text-2xl font-semibold tracking-tight text-foreground">
              Menghubungkan Seluruh Rantai Nilai Pertanian
            </h2>
            <p className="text-sm text-on-surface-subtle">
              Dirancang untuk kebutuhan operasional nyata pelaku usaha
              agribisnis B2B di Indonesia.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            {ECOSYSTEM_CARDS.map((card) => (
              <article
                key={card.title}
                className="bg-card border border-border rounded-lg overflow-hidden flex flex-col h-full"
              >
                <div className="relative aspect-video w-full border-b border-border bg-surface-subtle">
                  <Image
                    src={card.image}
                    alt={card.alt}
                    fill
                    sizes="(max-width: 1024px) 100vw, 33vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-5 flex flex-col gap-2 flex-1">
                  <h3 className="text-base font-semibold text-foreground">
                    {card.title}
                  </h3>
                  <p className="text-sm leading-5 text-on-surface-subtle text-pretty">
                    {card.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Grid 8 Fitur Utama */}
        <section
          id="8-fitur-utama"
          className="bg-card border-y border-border py-10 lg:py-12"
        >
          <div className="max-w-7xl mx-auto px-4 lg:px-6">
            <div className="flex flex-col gap-1 mb-6">
              <h2 className="text-xl lg:text-2xl font-semibold tracking-tight text-foreground">
                8 Fitur Utama AgroNexus
              </h2>
              <p className="text-sm text-on-surface-subtle">
                Modul analitik dan eksekusi terintegrasi dari hulu ke hilir
                pengadaan agribisnis.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              {CORE_FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className="bg-card border border-border rounded-lg p-5 flex flex-row sm:flex-col items-start gap-3 h-full"
                  >
                    <span className="w-10 h-10 rounded-sm bg-primary-container text-primary flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <div className="flex flex-col gap-1">
                      <h3 className="text-sm font-semibold text-foreground">
                        {feature.title}
                      </h3>
                      <p className="text-[13px] leading-[18px] text-on-surface-subtle">
                        {feature.description}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Alur Transaksi B2B 5 Langkah + CTA */}
        <section
          id="alur-b2b"
          className="max-w-7xl mx-auto px-4 lg:px-6 py-10 lg:py-12 flex flex-col gap-6"
        >
          <div className="flex flex-col gap-1">
            <h2 className="text-xl lg:text-2xl font-semibold tracking-tight text-foreground">
              Alur Transaksi B2B Terintegrasi
            </h2>
            <p className="text-sm text-on-surface-subtle">
              Siklus pengadaan end-to-end yang tercatat rapi dari pencarian
              mitra hingga evaluasi mutu.
            </p>
          </div>

          <ol className="grid grid-cols-1 lg:grid-cols-5 gap-2.5">
            {B2B_STEPS.map((item) => (
              <li
                key={item.step}
                className="bg-card border border-border rounded-sm px-3.5 py-3 flex items-center gap-2.5"
              >
                <span className="w-6 h-6 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 text-xs font-semibold tabular-nums">
                  {item.step}
                </span>
                <span className="text-[13px] font-medium text-foreground">
                  {item.label}
                </span>
              </li>
            ))}
          </ol>

          {/* Bottom CTA */}
          <div className="bg-card border border-border rounded-lg p-5 lg:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg lg:text-xl font-semibold tracking-tight text-foreground">
                Siap Mengoptimalkan Rantai Pasok Agribisnis Anda?
              </h2>
              <p className="text-sm text-on-surface-subtle">
                Masuk menggunakan akun organisasi Anda atau uji coba alur
                lengkap melalui akun pengujian.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
              <Link
                href="/register"
                className="inline-flex items-center justify-center h-10 px-4 text-sm font-medium text-foreground bg-card hover:bg-surface-subtle border border-border rounded-sm transition-colors"
              >
                Daftar Mitra Baru
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-medium text-primary-foreground bg-primary hover:bg-primary-hover rounded-sm transition-colors"
              >
                <span>Masuk ke Akun Anda</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-card border-t border-border py-5">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p className="text-[13px] text-muted-foreground">
            AgroNexus © 2026 • Kelompok 3 Sistem Pendukung Keputusan Agribisnis
          </p>
          <p className="text-[13px] text-muted-foreground">
            Ekosistem Pengadaan Pertanian B2B Indonesia
          </p>
        </div>
      </footer>
    </div>
  );
}
