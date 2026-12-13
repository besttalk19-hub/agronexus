export const AGRO_IMAGES = {
  terasering: "/images/landing/agro_terasering_kontur_1797144970510.jpg",
  koperasi: "/images/landing/agro_koperasi_panen_1797144973221.jpg",
  logistik: "/images/landing/agro_gudang_logistik_1797144973280.jpg",
  manufaktur: "/images/landing/agro_manufaktur_mutu_1797144972445.jpg",
  konvensional: "/images/landing/agro_konvensional_lapangan_1797144975669.jpg",
} as const;

export interface EcosystemAngle {
  id: string;
  index: string;
  role: string;
  title: string;
  description: string;
  caption: string;
  locationLabel: string;
  image: string;
  imageAlt: string;
  keyOutputs: string[];
  metricLabel: string;
  metricValue: string;
  metricContext: string;
}

export const ECOSYSTEM_ANGLES: EcosystemAngle[] = [
  {
    id: "pemasok-koperasi",
    index: "01",
    role: "Hulu & Koperasi Tani",
    title: "Pemasok & Koperasi",
    description:
      "Kelola katalog kapasitas panen 9 komoditas utama & hortikultura secara real-time, terima Purchase Order (PO) lengkap dengan preferensi kendaraan pembeli, dan bangun reputasi ketepatan kirim berbasis data historis.",
    caption:
      "Sortasi & grading mutu hasil panen jagung, gabah, dan hortikultura di sentra koperasi.",
    locationLabel: "Sentra Produksi · Blitar, Kediri, Malang & Lamongan",
    image: AGRO_IMAGES.koperasi,
    imageAlt:
      "Koperasi pertanian Indonesia menyortir hasil panen jagung dan gabah",
    keyOutputs: [
      "Katalog kapasitas & standar Grade (A, B+, B) terkelola dinamis",
      "Penerimaan RFQ & PO B2B lengkap dengan preferensi pengiriman",
      "Self-reported tracking & skor reputasi ketepatan kirim (OTD)",
    ],
    metricLabel: "Ketepatan Jadwal Panen",
    metricValue: "96,4%",
    metricContext:
      "Rata-rata ketepatan pemenuhan PO terverifikasi per kuartal",
  },
  {
    id: "distributor-agregator",
    index: "02",
    role: "Agregasi & Distribusi",
    title: "Distributor & Agregator",
    description:
      "Pantau ketersediaan stok lintas gudang, serap surplus panen secara cepat melalui bursa antarperusahaan, dan tekan risiko penyusutan komoditas hortikultura selama masa simpan.",
    caption:
      "Silo penyimpanan terkontrol kelembapan dan paletisasi stok terkalibrasi.",
    locationLabel: "Hub Logistik · Koridor Distribusi Jawa Timur",
    image: AGRO_IMAGES.logistik,
    imageAlt:
      "Gudang logistik pertanian modern dengan silo dan tumpukan karung rapi",
    keyOutputs: [
      "Kendali Safety Stock & Reorder Point otomatis",
      "Penyaluran cepat lewat Bursa Surplus Exchange",
      "Pemantauan risiko susut & umur simpan komoditas segar",
    ],
    metricLabel: "Penurunan Susut Stok",
    metricValue: "-42%",
    metricContext:
      "Pengurangan susut pascapanen pada siklus simpan 90 hari",
  },
  {
    id: "agroindustri-manufaktur",
    index: "03",
    role: "Hilir & Pengolahan",
    title: "Agroindustri & Manufaktur",
    description:
      "Optimalkan biaya pengadaan bahan baku lintas pemasok dengan Linear Programming dan uji ketahanan kontrak menggunakan simulasi Business Digital Twin sebelum eksekusi PO.",
    caption:
      "Inspeksi kadar air dan standar mutu bahan baku di laboratorium agroindustri.",
    locationLabel: "Fasilitas Pengolahan · Standar Mutu Industri",
    image: AGRO_IMAGES.manufaktur,
    imageAlt:
      "Inspeksi mutu kadar air komoditas di fasilitas laboratorium agroindustri",
    keyOutputs: [
      "Alokasi pembelian biaya minimum (Linear Programming)",
      "Konfirmasi Goods Receipt & evaluasi mutu pemasok 1–5",
      "Dashboard KPI pengadaan & kepatuhan Audit Log UU PDP",
    ],
    metricLabel: "Efisiensi Biaya Pengadaan",
    metricValue: "14,8%",
    metricContext:
      "Penghematan total biaya landed-cost dibanding pengadaan manual",
  },
  {
    id: "digital-twin-analitik",
    index: "04",
    role: "Pemodelan & Simulasi",
    title: "Business Digital Twin & Analitik Prediktif",
    description:
      "Jalankan simulasi what-if Monte Carlo 1.000 iterasi terhadap anomali cuaca, prediksi harga 9 komoditas termasuk hortikultura via Holt-Winters, serta penanganan Cold Start & Upload CSV Data Historis.",
    caption:
      "Pemetaan wilayah produksi untuk proyeksi harga, risiko iklim, dan ketahanan stok.",
    locationLabel: "Pemodelan DSS · 9 Komoditas + Cold Start CSV",
    image: AGRO_IMAGES.terasering,
    imageAlt:
      "Lanskap terasering pertanian dataran tinggi Indonesia saat kabut pagi",
    keyOutputs: [
      "Simulasi Monte Carlo 1.000 iterasi distribusi biaya & stockout",
      "Deteksi dini gangguan cuaca & volatilitas via Fuzzy Logic",
      "Time Series 90 hari + penanganan Cold Start & Upload CSV Excel",
    ],
    metricLabel: "Peningkatan Akurasi Model",
    metricValue: "+25,4%",
    metricContext:
      "Rata-rata keunggulan MAE/RMSE vs Naive Baseline pada 9 komoditas utama",
  },
];

export interface ComparisonScenario {
  id: string;
  label: string;
  summary: string;
  conventionalMetrics: {
    procurementCostIndex: string;
    spoilageRate: string;
    otifRate: string;
    forecastDeviation: string;
    headlineNote: string;
  };
  agroNexusMetrics: {
    procurementCostIndex: string;
    spoilageRate: string;
    otifRate: string;
    forecastDeviation: string;
    headlineNote: string;
  };
  deltas: {
    costSaving: string;
    spoilageReduction: string;
    otifGain: string;
    accuracyGain: string;
  };
}

export const COMPARISON_SCENARIOS: ComparisonScenario[] = [
  {
    id: "panen-raya",
    label: "Musim Panen Raya",
    summary:
      "Lonjakan volume pasokan serentak pada gabah, jagung, dan hortikultura yang kerap memicu penumpukan stok dan penurunan mutu gudang.",
    conventionalMetrics: {
      procurementCostIndex: "Rp 6.840 / kg",
      spoilageRate: "11,4%",
      otifRate: "76,0%",
      forecastDeviation: "±19,5%",
      headlineNote:
        "Negosiasi manual terpisah, gudang penuh, dan risiko penyusutan tinggi.",
    },
    agroNexusMetrics: {
      procurementCostIndex: "Rp 5.910 / kg",
      spoilageRate: "4,2%",
      otifRate: "96,8%",
      forecastDeviation: "±4,8%",
      headlineNote:
        "Alokasi Linear Programming menyerap surplus panen tepat jadwal dengan biaya terendah.",
    },
    deltas: {
      costSaving: "-13,6% Biaya",
      spoilageReduction: "-7,2 pp Susut",
      otifGain: "+20,8 pp OTD",
      accuracyGain: "4x Lebih Presisi",
    },
  },
  {
    id: "anomali-cuaca",
    label: "Anomali Cuaca / Hujan Ekstrem",
    summary:
      "Keterlambatan panen lintas sentra produksi Jawa Timur dan lonjakan harga bahan baku secara mendadak.",
    conventionalMetrics: {
      procurementCostIndex: "Rp 8.420 / kg",
      spoilageRate: "14,8%",
      otifRate: "64,5%",
      forecastDeviation: "±28,0%",
      headlineNote:
        "Pembelian darurat di pasar spot tanpa peringatan dini risiko wilayah.",
    },
    agroNexusMetrics: {
      procurementCostIndex: "Rp 7.050 / kg",
      spoilageRate: "5,6%",
      otifRate: "93,4%",
      forecastDeviation: "±6,4%",
      headlineNote:
        "Fuzzy Logic mendeteksi risiko dini; Digital Twin mengalihkan porsi PO ke pemasok cadangan.",
    },
    deltas: {
      costSaving: "-16,3% Biaya",
      spoilageReduction: "-9,2 pp Susut",
      otifGain: "+28,9 pp OTD",
      accuracyGain: "4,4x Lebih Presisi",
    },
  },
  {
    id: "lonjakan-permintaan",
    label: "Lonjakan Permintaan Industri",
    summary:
      "Peningkatan mendadak target produksi pabrik yang menuntut pengamanan bahan baku secara paralel.",
    conventionalMetrics: {
      procurementCostIndex: "Rp 7.590 / kg",
      spoilageRate: "9,6%",
      otifRate: "71,2%",
      forecastDeviation: "±22,1%",
      headlineNote:
        "Kekurangan bahan baku akibat Reorder Point statis dan kapasitas mitra tidak terpetakan.",
    },
    agroNexusMetrics: {
      procurementCostIndex: "Rp 6.540 / kg",
      spoilageRate: "3,8%",
      otifRate: "97,2%",
      forecastDeviation: "±5,1%",
      headlineNote:
        "Smart Business Matching & Surplus Exchange menutup celah volume dalam 24 jam.",
    },
    deltas: {
      costSaving: "-13,8% Biaya",
      spoilageReduction: "-5,8 pp Susut",
      otifGain: "+26,0 pp OTD",
      accuracyGain: "4,3x Lebih Presisi",
    },
  },
];

export type ModuleCategory = "semua" | "analitik" | "optimasi" | "ekosistem";

export interface CoreModule {
  id: string;
  number: string;
  title: string;
  shortDesc: string;
  category: Exclude<ModuleCategory, "semua">;
  categoryLabel: string;
  scienceMethod: string;
  inputs: string[];
  deliverable: string;
  featured?: boolean;
}

export const CORE_MODULES: CoreModule[] = [
  {
    id: "smart-business-matching",
    number: "01",
    title: "Smart Business Matching",
    shortDesc: "Rekomendasi mitra berbasis harga, mutu, kapasitas, & kinerja.",
    category: "ekosistem",
    categoryLabel: "Ekosistem B2B",
    scienceMethod: "Min-Max Normalization & Weighted Scoring (MCDA)",
    inputs: [
      "Bobot dinamis Harga, Mutu, Kapasitas, & OTD",
      "Filter 9 komoditas utama, hortikultura, & standar Grade",
      "Perbandingan berdampingan hingga 3 mitra pemasok",
    ],
    deliverable:
      "Daftar peringkat pemasok terverifikasi (skor 0–100) siap dikirimi RFQ/PO dalam satu klik.",
    featured: true,
  },
  {
    id: "predictive-intelligence",
    number: "02",
    title: "Predictive Intelligence",
    shortDesc:
      "Prediksi harga & permintaan 30 hari + Cold Start & Upload CSV Historis.",
    category: "analitik",
    categoryLabel: "Analitik & Prediksi",
    scienceMethod: "Holt-Winters Time Series & CSV Auto-Forecast",
    inputs: [
      "Data historis 60 hari untuk 9 komoditas (pangan & hortikultura)",
      "Unggah CSV historis aktual (koma/titik koma Excel, min. 14 hari)",
      "Penanganan Cold Start otomatis untuk komoditas baru tanpa data",
    ],
    deliverable:
      "Proyeksi harga & permintaan 30 hari lengkap dengan interval kepercayaan 90% dan metrik MAE/RMSE.",
    featured: true,
  },
  {
    id: "smart-procurement",
    number: "03",
    title: "Smart Procurement",
    shortDesc:
      "Optimasi alokasi pembelian biaya minimum via Linear Programming.",
    category: "optimasi",
    categoryLabel: "Optimasi & Risiko",
    scienceMethod: "Linear Programming (Minimum Cost Allocation)",
    inputs: [
      "Target volume pengadaan & plafon anggaran maksimal",
      "Harga satuan, grade minimum, & kapasitas tersedia tiap pemasok",
      "Preferensi kendaraan & catatan koordinasi logistik pembeli",
    ],
    deliverable:
      "Komposisi split tonase PO lintas pemasok dengan total biaya terendah dan estimasi penghematan.",
  },
  {
    id: "inventory-intelligence",
    number: "04",
    title: "Inventory Intelligence",
    shortDesc: "Pengendalian Safety Stock, Reorder Point, & risiko susut.",
    category: "optimasi",
    categoryLabel: "Optimasi & Risiko",
    scienceMethod: "Dynamic Safety Stock & Perishable Spoilage Model",
    inputs: [
      "Stok gudang terkini & laju konsumsi harian pabrik",
      "Lead time pengiriman & sisa umur simpan komoditas",
      "Pembaruan saldo otomatis saat konfirmasi Goods Receipt",
    ],
    deliverable:
      "Status otomatis (Aman / Perlu Restock / Kritis Susut) dengan rekomendasi volume restock cepat.",
  },
  {
    id: "risk-intelligence",
    number: "05",
    title: "Risk Intelligence",
    shortDesc: "Deteksi gangguan cuaca, harga, & logistik dengan Fuzzy Logic.",
    category: "optimasi",
    categoryLabel: "Optimasi & Risiko",
    scienceMethod: "Fuzzy Logic Inference & Centroid Defuzzification",
    inputs: [
      "Feed cuaca 6 wilayah sentra Jawa Timur (curah hujan & risiko)",
      "Volatilitas harga 14 hari & pemicu simulasi lonjakan pasar",
      "Tingkat keterlambatan logistik historis tiap pemasok",
    ],
    deliverable:
      "Skor risiko 0–100 per koridor & pemasok disertai faktor pemicu utama dan langkah mitigasi.",
  },
  {
    id: "surplus-exchange",
    number: "06",
    title: "Surplus Exchange",
    shortDesc: "Bursa penyaluran kelebihan stok antarperusahaan.",
    category: "ekosistem",
    categoryLabel: "Ekosistem B2B",
    scienceMethod: "Direct B2B Surplus-to-PO Clearing",
    inputs: [
      "Penawaran kelebihan panen dari Supplier maupun Pembeli",
      "Diskon terhadap harga referensi pasar & batas waktu berlaku",
      "Lokasi sentra & standar grade mutu komoditas",
    ],
    deliverable:
      "Penyerapan surplus panen yang otomatis membentuk Purchase Order resmi sebelum terjadi penyusutan.",
  },
  {
    id: "business-digital-twin",
    number: "07",
    title: "Business Digital Twin",
    shortDesc:
      "Simulasi skenario what-if 1.000 iterasi Monte Carlo sebelum eksekusi.",
    category: "analitik",
    categoryLabel: "Analitik & Prediksi",
    scienceMethod: "Monte Carlo Stochastic Simulation (1.000 Iterations)",
    inputs: [
      "Slider perubahan harga (-20% s/d +50%) & keterlambatan kirim",
      "Intensitas gangguan cuaca & fluktuasi permintaan pasar",
      "Baseline harga referensi (tetap aktif meski komoditas Cold Start)",
    ],
    deliverable:
      "Histogram distribusi probabilitas biaya (P50/P95), risiko stockout %, dampak margin, & rekomendasi mitigasi.",
    featured: true,
  },
  {
    id: "business-intelligence",
    number: "08",
    title: "Business Intelligence",
    shortDesc: "Dashboard evaluasi KPI pengadaan, kinerja pemasok, & Audit Log.",
    category: "analitik",
    categoryLabel: "Analitik & Prediksi",
    scienceMethod: "Executive KPI Aggregation & UU PDP Audit Trail",
    inputs: [
      "Realisasi PO aktif, total nilai pengadaan, & rata-rata OTD",
      "Hasil penilaian Goods Receipt & rating kualitas pemasok",
      "Log kronologis aktivitas pengguna & verifikasi mitra Admin",
    ],
    deliverable:
      "Ringkasan KPI terpadu bagi Pembeli, Supplier, dan Admin untuk pengambilan keputusan berbasis bukti.",
  },
];

export interface CommodityFinish {
  id: string;
  name: string;
  grade: string;
  swatchHex: string;
  accentHex: string;
  basePricePerKg: number;
  shelfLifeDays: number;
  typicalSpoilagePct: number;
  regionHint: string;
}

export const COMMODITY_FINISHES: CommodityFinish[] = [
  {
    id: "beras-medium",
    name: "Beras Medium",
    grade: "Grade A · Kadar Air ≤ 14%",
    swatchHex: "#C5A25D",
    accentHex: "#8C6B2A",
    basePricePerKg: 11800,
    shelfLifeDays: 180,
    typicalSpoilagePct: 5.8,
    regionHint: "Lamongan · Kediri · Blitar",
  },
  {
    id: "jagung-pipil",
    name: "Jagung Pipilan Kering",
    grade: "Grade A · Aflatoksin Terkendali",
    swatchHex: "#D4822A",
    accentHex: "#9A5414",
    basePricePerKg: 5200,
    shelfLifeDays: 120,
    typicalSpoilagePct: 7.4,
    regionHint: "Blitar · Kediri · Malang",
  },
  {
    id: "kopi-robusta",
    name: "Kopi Robusta Asalan",
    grade: "Grade A · Biji Kering Sortasi",
    swatchHex: "#5C3A28",
    accentHex: "#3D2417",
    basePricePerKg: 48000,
    shelfLifeDays: 365,
    typicalSpoilagePct: 4.2,
    regionHint: "Jember · Malang · Blitar",
  },
  {
    id: "hortikultura-segar",
    name: "Hortikultura (Jeruk/Bawang/Tomat)",
    grade: "Grade A / B+ · Rantai Segar",
    swatchHex: "#2F6F4E",
    accentHex: "#1B4B33",
    basePricePerKg: 14500,
    shelfLifeDays: 14,
    typicalSpoilagePct: 16.5,
    regionHint: "Malang · Batu · Kediri · Jember",
  },
];

export interface BusinessRoleOption {
  id: "pemasok" | "distributor" | "agroindustri";
  label: string;
  shortRole: string;
  efficiencyMultiplier: number;
  recommendedModules: string[];
}

export const BUSINESS_ROLES: BusinessRoleOption[] = [
  {
    id: "pemasok",
    label: "Pemasok & Koperasi",
    shortRole: "Hulu",
    efficiencyMultiplier: 0.11,
    recommendedModules: [
      "Smart Business Matching",
      "Predictive Intelligence",
      "Surplus Exchange",
      "Business Intelligence",
    ],
  },
  {
    id: "distributor",
    label: "Distributor & Agregator",
    shortRole: "Logistik",
    efficiencyMultiplier: 0.135,
    recommendedModules: [
      "Inventory Intelligence",
      "Surplus Exchange",
      "Risk Intelligence",
      "Smart Business Matching",
    ],
  },
  {
    id: "agroindustri",
    label: "Agroindustri & Manufaktur",
    shortRole: "Hilir",
    efficiencyMultiplier: 0.158,
    recommendedModules: [
      "Smart Procurement",
      "Business Digital Twin",
      "Predictive Intelligence",
      "Risk Intelligence",
    ],
  },
];

export interface OptimizationMode {
  id: "lp" | "fuzzy" | "montecarlo";
  label: string;
  engine: string;
  costBonus: number;
  spoilageFactor: number;
  safetyStockMultiplier: number;
  description: string;
}

export const OPTIMIZATION_MODES: OptimizationMode[] = [
  {
    id: "lp",
    label: "Biaya Minimum",
    engine: "Linear Programming",
    costBonus: 1.15,
    spoilageFactor: 0.42,
    safetyStockMultiplier: 0.12,
    description:
      "Menekan total biaya pembelian dan ongkos kirim dengan memecah PO ke kombinasi pemasok optimal.",
  },
  {
    id: "fuzzy",
    label: "Mitigasi Cuaca",
    engine: "Fuzzy Logic Risk",
    costBonus: 0.96,
    spoilageFactor: 0.36,
    safetyStockMultiplier: 0.17,
    description:
      "Menyeimbangkan diversifikasi wilayah tanam dan buffer stok untuk meredam gangguan cuaca ekstrem.",
  },
  {
    id: "montecarlo",
    label: "Simulasi Ketahanan",
    engine: "Monte Carlo Digital Twin",
    costBonus: 1.06,
    spoilageFactor: 0.34,
    safetyStockMultiplier: 0.14,
    description:
      "Menguji 1.000 iterasi fluktuasi harga & lead time sebelum persetujuan Purchase Order.",
  },
];

export interface TransactionStep {
  step: number;
  title: string;
  subtitle: string;
  description: string;
  poweredBy: string;
  artifactOutput: string;
}

export const TRANSACTION_STEPS: TransactionStep[] = [
  {
    step: 1,
    title: "Cari Mitra",
    subtitle: "Pemetaan & Verifikasi Pemasok",
    description:
      "Temukan koperasi, distributor, atau pemasok bahan baku terverifikasi Admin yang sesuai dengan 9 komoditas utama & hortikultura, standar Grade, kapasitas pasokan, dan rekam jejak pengiriman.",
    poweredBy: "Smart Business Matching · Risk Intelligence",
    artifactOutput:
      "Shortlist mitra terverifikasi lengkap dengan skor kecocokan 0–100 & perbandingan berdampingan.",
  },
  {
    step: 2,
    title: "Permintaan Penawaran (RFQ)",
    subtitle: "Negosiasi Berbasis Referensi Harga",
    description:
      "Tentukan volume, target tanggal tiba, preferensi kendaraan (Armada Supplier, Diambil Pembeli, atau Ekspedisi Luar), serta catatan koordinasi logistik berdasarkan proyeksi harga pasar.",
    poweredBy: "Predictive Intelligence · Time Series & CSV",
    artifactOutput:
      "Permintaan penawaran terstruktur lengkap dengan patokan harga referensi & proyeksi 30 hari.",
  },
  {
    step: 3,
    title: "Purchase Order (PO)",
    subtitle: "Alokasi Volume Biaya Minimum",
    description:
      "Terbitkan Purchase Order secara digital ke database Supabase setelah mesin Linear Programming dan Business Digital Twin memvalidasi pembagian volume paling hemat dan aman.",
    poweredBy: "Smart Procurement · Business Digital Twin",
    artifactOutput:
      "Dokumen PO B2B resmi dengan rincian alokasi per pemasok, preferensi armada, & jadwal penerimaan.",
  },
  {
    step: 4,
    title: "Pengiriman & Penerimaan",
    subtitle: "Pelacakan Mandiri & Goods Receipt",
    description:
      "Pemasok mengonfirmasi PO dan memperbarui detail armada secara mandiri (Self-Reported Tracking); pembeli mengonfirmasi Goods Receipt aktual sehingga saldo gudang langsung diperbarui.",
    poweredBy: "Inventory Intelligence · Surplus Exchange",
    artifactOutput:
      "Berita acara penerimaan (Goods Receipt), log berat & grade aktual, dan pembaruan Safety Stock.",
  },
  {
    step: 5,
    title: "Evaluasi Kinerja",
    subtitle: "Audit KPI & Umpan Balik Berkelanjutan",
    description:
      "Berikan rating 1–5 dan catatan mutu pada setiap penyelesaian PO untuk memperbarui reputasi pemasok serta mencatat jejak audit kepatuhan UU PDP secara transparan.",
    poweredBy: "Business Intelligence · Audit Log UU PDP",
    artifactOutput:
      "Scorecard evaluasi pemasok & catatan Audit Log permanen untuk kontrak periode berikutnya.",
  },
];
