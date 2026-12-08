import type {
  AuditLogEntry,
  Commodity,
  ForecastMetrics,
  ForecastPoint,
  InventoryItem,
  MockSimulationState,
  Organization,
  PriceHistoryPoint,
  PurchaseOrder,
  SupplierCatalog,
  SurplusListing,
  UserAccount,
  WeatherRiskFeed,
} from "@/types/agronexus";

export const SEED_USERS: UserAccount[] = [
  {
    id: "usr-buyer-01",
    email: "koperasi.makmur@agronexus.id",
    password: "demo123",
    fullName: "Hendra Wijaya",
    role: "buyer",
    orgId: "org-buyer-makmur",
    orgName: "Koperasi Tani Makmur",
    region: "Surabaya",
    createdAt: "2026-08-12T08:30:00+07:00",
  },
  {
    id: "usr-supplier-01",
    email: "supplier.blitar@agronexus.id",
    password: "demo123",
    fullName: "Slamet Raharjo",
    role: "supplier",
    orgId: "org-sup-blitar",
    orgName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    createdAt: "2026-08-15T09:15:00+07:00",
  },
  {
    id: "usr-admin-01",
    email: "admin@agronexus.id",
    password: "demo123",
    fullName: "Nadia Kusuma",
    role: "admin",
    orgId: "org-admin-agronexus",
    orgName: "Pengelola AgroNexus",
    region: "Surabaya",
    createdAt: "2026-08-01T08:00:00+07:00",
  },
];

export const SEED_ORGANIZATIONS: Organization[] = [
  {
    id: "org-buyer-makmur",
    name: "Koperasi Tani Makmur",
    type: "koperasi",
    region: "Surabaya",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220108451123, Akta Pendirian Koperasi No. 41/BH/XVI.24, NPWP Aktif, Gudang Kering 450 Ton",
    registeredAt: "2026-08-10T09:00:00+07:00",
    contactEmail: "koperasi.makmur@agronexus.id",
    nibNumber: "0220108451123",
    verifiedAt: "2026-08-11T14:20:00+07:00",
  },
  {
    id: "org-buyer-pangan",
    name: "PT Pangan Nusantara Jaya",
    type: "agroindustri",
    region: "Surabaya",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220209114502, Izin Usaha Industri Pengolahan Pangan, Sertifikat ISO 22000",
    registeredAt: "2026-08-14T10:30:00+07:00",
    contactEmail: "pengadaan@pangannusantara.co.id",
    nibNumber: "0220209114502",
    verifiedAt: "2026-08-15T11:45:00+07:00",
  },
  {
    id: "org-buyer-boga",
    name: "CV Boga Agro Sentosa",
    type: "manufaktur",
    region: "Malang",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220307718821, SIUP Menengah, Sertifikat Halal & BPOM Unit Pengolahan",
    registeredAt: "2026-08-22T13:10:00+07:00",
    contactEmail: "procurement@bogaagrosentosa.id",
    nibNumber: "0220307718821",
    verifiedAt: "2026-08-23T16:00:00+07:00",
  },
  {
    id: "org-sup-blitar",
    name: "Koperasi Agribisnis Blitar",
    type: "koperasi",
    region: "Blitar",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220405519204, Akta Koperasi Pertanian, Sertifikat Prima-3, Kapasitas Silo 320 Ton",
    registeredAt: "2026-08-15T08:40:00+07:00",
    contactEmail: "supplier.blitar@agronexus.id",
    nibNumber: "0220405519204",
    verifiedAt: "2026-08-16T10:15:00+07:00",
  },
  {
    id: "org-sup-kediri",
    name: "UD Sumber Tani Kediri",
    type: "supplier",
    region: "Kediri",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220506631098, Surat Keterangan Domisili Usaha, Fasilitas Pengeringan Jagung & Kedelai",
    registeredAt: "2026-08-18T11:20:00+07:00",
    contactEmail: "niaga@sumbertanikediri.id",
    nibNumber: "0220506631098",
    verifiedAt: "2026-08-19T09:50:00+07:00",
  },
  {
    id: "org-sup-lamongan",
    name: "KUD Mitra Panen Lamongan",
    type: "koperasi",
    region: "Lamongan",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220604127745, Akta KUD, Unit Penggilingan Padi Modern Kapasitas 180 Ton/Bulan",
    registeredAt: "2026-08-25T09:45:00+07:00",
    contactEmail: "operasional@mitrapanenlamongan.id",
    nibNumber: "0220604127745",
    verifiedAt: "2026-08-26T15:30:00+07:00",
  },
  {
    id: "org-sup-jember",
    name: "PT Agro Perkebunan Jember",
    type: "distributor",
    region: "Jember",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220709983410, Izin Distribusi Komoditas Perkebunan, Sertifikat Uji Kadar Air Kopi",
    registeredAt: "2026-09-02T14:00:00+07:00",
    contactEmail: "sales@agroperkebunanjember.co.id",
    nibNumber: "0220709983410",
    verifiedAt: "2026-09-03T11:00:00+07:00",
  },
  {
    id: "org-sup-malang",
    name: "Gapoktan Sejahtera Malang",
    type: "supplier",
    region: "Malang",
    verificationStatus: "verified",
    documentSummary:
      "NIB 0220803142655, SK Dinas Pertanian Kab. Malang, Cold Storage Hortikultura 65 Ton",
    registeredAt: "2026-09-05T08:15:00+07:00",
    contactEmail: "admin@gapoktansejahtera.id",
    nibNumber: "0220803142655",
    verifiedAt: "2026-09-06T13:40:00+07:00",
  },
  {
    id: "org-pend-tuban",
    name: "Koperasi Tani Pesisir Tuban",
    type: "koperasi",
    region: "Tuban",
    verificationStatus: "pending",
    documentSummary:
      "NIB 0220911240089, Akta Koperasi Tahun 2025, Surat Kepemilikan Gudang 120 Ton (Menunggu Verifikasi)",
    registeredAt: "2026-12-06T15:20:00+07:00",
    contactEmail: "pengurus@tanipesisirtuban.id",
    nibNumber: "0220911240089",
  },
  {
    id: "org-pend-banyuwangi",
    name: "CV Hortikultura Osing Banyuwangi",
    type: "supplier",
    region: "Banyuwangi",
    verificationStatus: "pending",
    documentSummary:
      "NIB 0220911887321, NPWP Badan, Sertifikat Pascapanen Cabai & Kopi (Menunggu Verifikasi)",
    registeredAt: "2026-12-07T10:05:00+07:00",
    contactEmail: "legal@hortikulturaosing.id",
    nibNumber: "0220911887321",
  },
];

export const SEED_COMMODITIES: Commodity[] = [
  {
    id: "cmd-jagung",
    code: "JPK-01",
    name: "Jagung Pipilan Kering",
    unit: "kg",
    grades: ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: 5200,
    shelfLifeDays: 120,
  },
  {
    id: "cmd-beras",
    code: "BRM-02",
    name: "Beras Medium",
    unit: "kg",
    grades: ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: 11800,
    shelfLifeDays: 180,
  },
  {
    id: "cmd-kedelai",
    code: "KDL-03",
    name: "Kedelai Lokal",
    unit: "kg",
    grades: ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: 10400,
    shelfLifeDays: 150,
  },
  {
    id: "cmd-cabai",
    code: "CMB-04",
    name: "Cabai Merah Besar",
    unit: "kg",
    grades: ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: 32000,
    shelfLifeDays: 9,
  },
  {
    id: "cmd-kopi",
    code: "KPR-05",
    name: "Kopi Robusta Asalan",
    unit: "kg",
    grades: ["Grade A", "Grade B", "Grade C"],
    referencePricePerKg: 48000,
    shelfLifeDays: 365,
  },
];

export const SEED_SUPPLIER_CATALOGS: SupplierCatalog[] = [
  // Jagung Pipilan Kering (ref Rp 5.200/kg)
  {
    id: "cat-01",
    supplierId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    distanceKm: 158,
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade A",
    pricePerKg: 5050,
    monthlyCapacityTon: 140,
    availableTon: 82,
    onTimeRate: 96.4,
    qualityScore: 94,
    rating: 4.8,
  },
  {
    id: "cat-02",
    supplierId: "org-sup-kediri",
    supplierName: "UD Sumber Tani Kediri",
    region: "Kediri",
    distanceKm: 124,
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade A",
    pricePerKg: 5150,
    monthlyCapacityTon: 110,
    availableTon: 64,
    onTimeRate: 94.1,
    qualityScore: 91,
    rating: 4.6,
  },
  {
    id: "cat-03",
    supplierId: "org-sup-lamongan",
    supplierName: "KUD Mitra Panen Lamongan",
    region: "Lamongan",
    distanceKm: 48,
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade B",
    pricePerKg: 4920,
    monthlyCapacityTon: 95,
    availableTon: 55,
    onTimeRate: 92.8,
    qualityScore: 86,
    rating: 4.5,
  },
  {
    id: "cat-04",
    supplierId: "org-sup-malang",
    supplierName: "Gapoktan Sejahtera Malang",
    region: "Malang",
    distanceKm: 92,
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade A",
    pricePerKg: 5280,
    monthlyCapacityTon: 75,
    availableTon: 40,
    onTimeRate: 95.2,
    qualityScore: 93,
    rating: 4.7,
  },

  // Beras Medium (ref Rp 11.800/kg)
  {
    id: "cat-05",
    supplierId: "org-sup-lamongan",
    supplierName: "KUD Mitra Panen Lamongan",
    region: "Lamongan",
    distanceKm: 48,
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade A",
    pricePerKg: 11550,
    monthlyCapacityTon: 180,
    availableTon: 112,
    onTimeRate: 97.2,
    qualityScore: 95,
    rating: 4.9,
  },
  {
    id: "cat-06",
    supplierId: "org-sup-kediri",
    supplierName: "UD Sumber Tani Kediri",
    region: "Kediri",
    distanceKm: 124,
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade A",
    pricePerKg: 11700,
    monthlyCapacityTon: 120,
    availableTon: 70,
    onTimeRate: 93.5,
    qualityScore: 90,
    rating: 4.6,
  },
  {
    id: "cat-07",
    supplierId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    distanceKm: 158,
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade B",
    pricePerKg: 11380,
    monthlyCapacityTon: 90,
    availableTon: 52,
    onTimeRate: 95.8,
    qualityScore: 88,
    rating: 4.7,
  },
  {
    id: "cat-08",
    supplierId: "org-sup-jember",
    supplierName: "PT Agro Perkebunan Jember",
    region: "Jember",
    distanceKm: 198,
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade A",
    pricePerKg: 11900,
    monthlyCapacityTon: 135,
    availableTon: 88,
    onTimeRate: 91.4,
    qualityScore: 92,
    rating: 4.5,
  },

  // Kedelai Lokal (ref Rp 10.400/kg)
  {
    id: "cat-09",
    supplierId: "org-sup-kediri",
    supplierName: "UD Sumber Tani Kediri",
    region: "Kediri",
    distanceKm: 124,
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    grade: "Grade A",
    pricePerKg: 10200,
    monthlyCapacityTon: 80,
    availableTon: 46,
    onTimeRate: 94.8,
    qualityScore: 93,
    rating: 4.7,
  },
  {
    id: "cat-10",
    supplierId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    distanceKm: 158,
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    grade: "Grade A",
    pricePerKg: 10350,
    monthlyCapacityTon: 65,
    availableTon: 38,
    onTimeRate: 96.1,
    qualityScore: 95,
    rating: 4.8,
  },
  {
    id: "cat-11",
    supplierId: "org-sup-lamongan",
    supplierName: "KUD Mitra Panen Lamongan",
    region: "Lamongan",
    distanceKm: 48,
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    grade: "Grade B",
    pricePerKg: 9950,
    monthlyCapacityTon: 70,
    availableTon: 34,
    onTimeRate: 91.9,
    qualityScore: 85,
    rating: 4.4,
  },

  // Cabai Merah Besar (ref Rp 32.000/kg)
  {
    id: "cat-12",
    supplierId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    distanceKm: 158,
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade A",
    pricePerKg: 31200,
    monthlyCapacityTon: 45,
    availableTon: 24,
    onTimeRate: 95.6,
    qualityScore: 94,
    rating: 4.8,
  },
  {
    id: "cat-13",
    supplierId: "org-sup-malang",
    supplierName: "Gapoktan Sejahtera Malang",
    region: "Malang",
    distanceKm: 92,
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade A",
    pricePerKg: 31800,
    monthlyCapacityTon: 52,
    availableTon: 30,
    onTimeRate: 96.8,
    qualityScore: 96,
    rating: 4.9,
  },
  {
    id: "cat-14",
    supplierId: "org-sup-kediri",
    supplierName: "UD Sumber Tani Kediri",
    region: "Kediri",
    distanceKm: 124,
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade B",
    pricePerKg: 29800,
    monthlyCapacityTon: 38,
    availableTon: 19,
    onTimeRate: 90.5,
    qualityScore: 84,
    rating: 4.4,
  },
  {
    id: "cat-15",
    supplierId: "org-sup-jember",
    supplierName: "PT Agro Perkebunan Jember",
    region: "Jember",
    distanceKm: 198,
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade A",
    pricePerKg: 32400,
    monthlyCapacityTon: 40,
    availableTon: 22,
    onTimeRate: 92.0,
    qualityScore: 91,
    rating: 4.6,
  },

  // Kopi Robusta Asalan (ref Rp 48.000/kg)
  {
    id: "cat-16",
    supplierId: "org-sup-jember",
    supplierName: "PT Agro Perkebunan Jember",
    region: "Jember",
    distanceKm: 198,
    commodityId: "cmd-kopi",
    commodityName: "Kopi Robusta Asalan",
    grade: "Grade A",
    pricePerKg: 46800,
    monthlyCapacityTon: 70,
    availableTon: 42,
    onTimeRate: 96.0,
    qualityScore: 96,
    rating: 4.9,
  },
  {
    id: "cat-17",
    supplierId: "org-sup-malang",
    supplierName: "Gapoktan Sejahtera Malang",
    region: "Malang",
    distanceKm: 92,
    commodityId: "cmd-kopi",
    commodityName: "Kopi Robusta Asalan",
    grade: "Grade A",
    pricePerKg: 47500,
    monthlyCapacityTon: 55,
    availableTon: 31,
    onTimeRate: 94.7,
    qualityScore: 93,
    rating: 4.7,
  },
  {
    id: "cat-18",
    supplierId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    distanceKm: 158,
    commodityId: "cmd-kopi",
    commodityName: "Kopi Robusta Asalan",
    grade: "Grade B",
    pricePerKg: 45900,
    monthlyCapacityTon: 42,
    availableTon: 25,
    onTimeRate: 95.1,
    qualityScore: 89,
    rating: 4.6,
  },
];

export const SEED_PURCHASE_ORDERS: PurchaseOrder[] = [
  {
    id: "po-01",
    poNumber: "PO-2026-1201",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade A",
    volumeTon: 25,
    pricePerKg: 5050,
    totalValue: 126250000,
    status: "diajukan",
    createdAt: "2026-12-08T08:45:00+07:00",
    targetDate: "2026-12-13",
  },
  {
    id: "po-02",
    poNumber: "PO-2026-1202",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-malang",
    supplierName: "Gapoktan Sejahtera Malang",
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade A",
    volumeTon: 8,
    pricePerKg: 31800,
    totalValue: 254400000,
    status: "diajukan",
    createdAt: "2026-12-08T09:30:00+07:00",
    targetDate: "2026-12-10",
  },
  {
    id: "po-03",
    poNumber: "PO-2026-1198",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    grade: "Grade A",
    volumeTon: 14,
    pricePerKg: 10350,
    totalValue: 144900000,
    status: "dikonfirmasi",
    createdAt: "2026-12-06T11:15:00+07:00",
    targetDate: "2026-12-11",
  },
  {
    id: "po-04",
    poNumber: "PO-2026-1195",
    buyerOrgId: "org-buyer-pangan",
    buyerName: "PT Pangan Nusantara Jaya",
    supplierOrgId: "org-sup-lamongan",
    supplierName: "KUD Mitra Panen Lamongan",
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade A",
    volumeTon: 35,
    pricePerKg: 11550,
    totalValue: 404250000,
    status: "dikonfirmasi",
    createdAt: "2026-12-05T14:20:00+07:00",
    targetDate: "2026-12-10",
  },
  {
    id: "po-05",
    poNumber: "PO-2026-1191",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade A",
    volumeTon: 6,
    pricePerKg: 31200,
    totalValue: 187200000,
    status: "dikirim",
    createdAt: "2026-12-04T09:00:00+07:00",
    targetDate: "2026-12-09",
    shipment: {
      method: "Armada Sendiri",
      carrierNote: "Truk Fuso Box AG 8421 KB — Supir Pak Darmanto (Kontrol Ventilasi)",
      estimatedArrival: "2026-12-09T11:00:00+07:00",
      dispatchedAt: "2026-12-08T05:30:00+07:00",
    },
  },
  {
    id: "po-06",
    poNumber: "PO-2026-1188",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-kediri",
    supplierName: "UD Sumber Tani Kediri",
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade A",
    volumeTon: 30,
    pricePerKg: 5150,
    totalValue: 154500000,
    status: "dikirim",
    createdAt: "2026-12-03T10:40:00+07:00",
    targetDate: "2026-12-09",
    shipment: {
      method: "Ekspedisi Luar",
      carrierNote: "PT Trans Logistik Jatim — Resi TLJ-992841 (Muatan Terpal Ganda)",
      estimatedArrival: "2026-12-09T15:00:00+07:00",
      dispatchedAt: "2026-12-07T19:00:00+07:00",
    },
  },
  {
    id: "po-07",
    poNumber: "PO-2026-1182",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-lamongan",
    supplierName: "KUD Mitra Panen Lamongan",
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade A",
    volumeTon: 28,
    pricePerKg: 11550,
    totalValue: 323400000,
    status: "diterima",
    createdAt: "2026-11-29T08:10:00+07:00",
    targetDate: "2026-12-05",
    shipment: {
      method: "Armada Sendiri",
      carrierNote: "Truk Tronton S 9104 UK — Tiba di Gudang Rungkut Surabaya",
      estimatedArrival: "2026-12-05T13:00:00+07:00",
      dispatchedAt: "2026-12-05T07:15:00+07:00",
      actualArrival: "2026-12-05T12:25:00+07:00",
    },
    goodsReceipt: {
      actualVolumeTon: 27.9,
      actualGrade: "Grade A",
      rating: 5,
      notes: "Kadar air 13,5%, karung rapi, susut timbang dalam batas wajar 0,35%.",
      receivedAt: "2026-12-05T14:00:00+07:00",
    },
  },
  {
    id: "po-08",
    poNumber: "PO-2026-1174",
    buyerOrgId: "org-buyer-makmur",
    buyerName: "Koperasi Tani Makmur",
    supplierOrgId: "org-sup-jember",
    supplierName: "PT Agro Perkebunan Jember",
    commodityId: "cmd-kopi",
    commodityName: "Kopi Robusta Asalan",
    grade: "Grade A",
    volumeTon: 10,
    pricePerKg: 46800,
    totalValue: 468000000,
    status: "dievaluasi",
    createdAt: "2026-11-21T09:50:00+07:00",
    targetDate: "2026-11-28",
    shipment: {
      method: "Ekspedisi Luar",
      carrierNote: "CV Cargo Pantura — Resi CGP-441029",
      estimatedArrival: "2026-11-28T10:00:00+07:00",
      dispatchedAt: "2026-11-27T08:00:00+07:00",
      actualArrival: "2026-11-28T09:15:00+07:00",
    },
    goodsReceipt: {
      actualVolumeTon: 10,
      actualGrade: "Grade A",
      rating: 4.9,
      notes: "Mutu biji konsisten, kadar air 12,1%, pengiriman lebih cepat dari jadwal.",
      receivedAt: "2026-11-28T11:30:00+07:00",
    },
  },
  {
    id: "po-09",
    poNumber: "PO-2026-1169",
    buyerOrgId: "org-buyer-boga",
    buyerName: "CV Boga Agro Sentosa",
    supplierOrgId: "org-sup-blitar",
    supplierName: "Koperasi Agribisnis Blitar",
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade A",
    volumeTon: 20,
    pricePerKg: 5050,
    totalValue: 101000000,
    status: "dievaluasi",
    createdAt: "2026-11-18T13:05:00+07:00",
    targetDate: "2026-11-24",
    shipment: {
      method: "Diambil Pembeli",
      carrierNote: "Armada CV Boga Agro Sentosa N 8812 BC",
      estimatedArrival: "2026-11-24T14:00:00+07:00",
      dispatchedAt: "2026-11-24T09:00:00+07:00",
      actualArrival: "2026-11-24T13:30:00+07:00",
    },
    goodsReceipt: {
      actualVolumeTon: 20,
      actualGrade: "Grade A",
      rating: 4.8,
      notes: "Proses muat cepat di silo Blitar, kadar air 13,8% sesuai spesifikasi pabrik.",
      receivedAt: "2026-11-24T15:10:00+07:00",
    },
  },
  {
    id: "po-10",
    poNumber: "PO-2026-1162",
    buyerOrgId: "org-buyer-pangan",
    buyerName: "PT Pangan Nusantara Jaya",
    supplierOrgId: "org-sup-kediri",
    supplierName: "UD Sumber Tani Kediri",
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    grade: "Grade A",
    volumeTon: 18,
    pricePerKg: 10200,
    totalValue: 183600000,
    status: "dievaluasi",
    createdAt: "2026-11-12T10:00:00+07:00",
    targetDate: "2026-11-18",
    shipment: {
      method: "Armada Sendiri",
      carrierNote: "Truk Colt Diesel AG 7319 EE",
      estimatedArrival: "2026-11-18T16:00:00+07:00",
      dispatchedAt: "2026-11-18T08:00:00+07:00",
      actualArrival: "2026-11-18T15:40:00+07:00",
    },
    goodsReceipt: {
      actualVolumeTon: 17.8,
      actualGrade: "Grade A",
      rating: 4.6,
      notes: "Biji bersih dan seragam, keterlambatan bongkar minor di gerbang pabrik.",
      receivedAt: "2026-11-18T17:00:00+07:00",
    },
  },
];

export const SEED_INVENTORY_ITEMS: InventoryItem[] = [
  {
    id: "inv-01",
    orgId: "org-buyer-makmur",
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    currentStockTon: 34,
    dailyUsageTon: 6.5,
    leadTimeDays: 4,
    safetyStockTon: 13,
    reorderPointTon: 39,
    daysUntilSpoilage: 68,
    status: "perlu_restock",
    daysOfCover: 5.2,
    updatedAt: "2026-12-08T07:30:00+07:00",
  },
  {
    id: "inv-02",
    orgId: "org-buyer-makmur",
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    currentStockTon: 78,
    dailyUsageTon: 7.2,
    leadTimeDays: 3,
    safetyStockTon: 10.8,
    reorderPointTon: 32.4,
    daysUntilSpoilage: 112,
    status: "aman",
    daysOfCover: 10.8,
    updatedAt: "2026-12-08T07:30:00+07:00",
  },
  {
    id: "inv-03",
    orgId: "org-buyer-makmur",
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    currentStockTon: 9.5,
    dailyUsageTon: 3.4,
    leadTimeDays: 5,
    safetyStockTon: 10.2,
    reorderPointTon: 27.2,
    daysUntilSpoilage: 84,
    status: "perlu_restock",
    daysOfCover: 2.8,
    updatedAt: "2026-12-08T07:30:00+07:00",
  },
  {
    id: "inv-04",
    orgId: "org-buyer-makmur",
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    currentStockTon: 3.2,
    dailyUsageTon: 1.8,
    leadTimeDays: 3,
    safetyStockTon: 4.0,
    reorderPointTon: 9.4,
    daysUntilSpoilage: 3,
    status: "kritis_susut",
    daysOfCover: 1.8,
    updatedAt: "2026-12-08T07:30:00+07:00",
  },
  {
    id: "inv-05",
    orgId: "org-buyer-makmur",
    commodityId: "cmd-kopi",
    commodityName: "Kopi Robusta Asalan",
    currentStockTon: 29,
    dailyUsageTon: 1.6,
    leadTimeDays: 5,
    safetyStockTon: 4.0,
    reorderPointTon: 12.0,
    daysUntilSpoilage: 245,
    status: "aman",
    daysOfCover: 18.1,
    updatedAt: "2026-12-08T07:30:00+07:00",
  },
];

export const SEED_SURPLUS_LISTINGS: SurplusListing[] = [
  {
    id: "srp-01",
    sellerOrgId: "org-sup-malang",
    sellerName: "Gapoktan Sejahtera Malang",
    region: "Malang",
    commodityId: "cmd-cabai",
    commodityName: "Cabai Merah Besar",
    grade: "Grade A",
    volumeTon: 4.5,
    normalPricePerKg: 32000,
    surplusPricePerKg: 26800,
    validUntil: "2026-12-10T18:00:00+07:00",
    status: "tersedia",
  },
  {
    id: "srp-02",
    sellerOrgId: "org-sup-blitar",
    sellerName: "Koperasi Agribisnis Blitar",
    region: "Blitar",
    commodityId: "cmd-jagung",
    commodityName: "Jagung Pipilan Kering",
    grade: "Grade B",
    volumeTon: 18,
    normalPricePerKg: 5200,
    surplusPricePerKg: 4650,
    validUntil: "2026-12-14T17:00:00+07:00",
    status: "tersedia",
  },
  {
    id: "srp-03",
    sellerOrgId: "org-sup-lamongan",
    sellerName: "KUD Mitra Panen Lamongan",
    region: "Lamongan",
    commodityId: "cmd-beras",
    commodityName: "Beras Medium",
    grade: "Grade B",
    volumeTon: 12,
    normalPricePerKg: 11800,
    surplusPricePerKg: 10750,
    validUntil: "2026-12-16T17:00:00+07:00",
    status: "tersedia",
  },
  {
    id: "srp-04",
    sellerOrgId: "org-sup-kediri",
    sellerName: "UD Sumber Tani Kediri",
    region: "Kediri",
    commodityId: "cmd-kedelai",
    commodityName: "Kedelai Lokal",
    grade: "Grade A",
    volumeTon: 7.5,
    normalPricePerKg: 10400,
    surplusPricePerKg: 9400,
    validUntil: "2026-12-07T18:00:00+07:00",
    status: "terjual",
    buyerOrgId: "org-buyer-pangan",
    buyerName: "PT Pangan Nusantara Jaya",
    claimedAt: "2026-12-06T16:10:00+07:00",
  },
];

export const SEED_WEATHER_FEEDS: WeatherRiskFeed[] = [
  {
    region: "Blitar",
    rainfallMm: 34,
    temperatureC: 27.4,
    condition: "Hujan Sedang",
    weatherRiskScore: 46,
    alertMessage:
      "Curah hujan sore meningkat di sentra Blitar Selatan; pantau kadar air jagung saat penjemuran.",
  },
  {
    region: "Kediri",
    rainfallMm: 22,
    temperatureC: 28.6,
    condition: "Berawan — Hujan Ringan",
    weatherRiskScore: 32,
    alertMessage:
      "Kondisi relatif kondusif untuk panen dan distribusi kedelai serta jagung.",
  },
  {
    region: "Lamongan",
    rainfallMm: 18,
    temperatureC: 30.1,
    condition: "Cerah Berawan",
    weatherRiskScore: 24,
    alertMessage:
      "Jalur pantura dan area penggilingan padi Lamongan beroperasi normal.",
  },
  {
    region: "Malang",
    rainfallMm: 48,
    temperatureC: 23.8,
    condition: "Hujan Lebat Lokal",
    weatherRiskScore: 62,
    alertMessage:
      "Waspada kelembapan tinggi pada pascapanen cabai dataran tinggi Malang.",
  },
  {
    region: "Jember",
    rainfallMm: 29,
    temperatureC: 27.9,
    condition: "Hujan Ringan",
    weatherRiskScore: 38,
    alertMessage:
      "Pengeringan kopi robusta disarankan menggunakan solar dryer selama 48 jam ke depan.",
  },
  {
    region: "Surabaya",
    rainfallMm: 14,
    temperatureC: 31.2,
    condition: "Cerah Berawan",
    weatherRiskScore: 20,
    alertMessage:
      "Akses bongkar muat gudang distribusi dan pelabuhan Surabaya lancar.",
  },
];

export const SEED_MOCK_SIMULATION_STATE: MockSimulationState = {
  extremeWeatherActive: false,
  priceSpikeActive: false,
  updatedAt: "2026-12-08T08:00:00+07:00",
};

export const SEED_FORECAST_METRICS: ForecastMetrics[] = [
  {
    commodityId: "cmd-jagung",
    modelName: "SARIMAX + Eksogen Curah Hujan",
    mae: 98,
    rmse: 126,
    baselineImprovementPct: 24.6,
  },
  {
    commodityId: "cmd-beras",
    modelName: "Prophet Musiman Panen Raya",
    mae: 145,
    rmse: 188,
    baselineImprovementPct: 21.8,
  },
  {
    commodityId: "cmd-kedelai",
    modelName: "SARIMAX + Kurs & Impor",
    mae: 172,
    rmse: 224,
    baselineImprovementPct: 19.4,
  },
  {
    commodityId: "cmd-cabai",
    modelName: "Hybrid Gradient Boosting + Weather",
    mae: 1120,
    rmse: 1490,
    baselineImprovementPct: 31.2,
  },
  {
    commodityId: "cmd-kopi",
    modelName: "SARIMA + Eksogen Global Robusta",
    mae: 640,
    rmse: 825,
    baselineImprovementPct: 22.9,
  },
];

export const SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "aud-01",
    timestamp: "2026-12-08T09:30:00+07:00",
    actorId: "usr-buyer-01",
    actorName: "Hendra Wijaya",
    actorRole: "buyer",
    action: "CREATE_PURCHASE_ORDER",
    entityType: "order",
    entityId: "po-02",
    summary:
      "Mengajukan PO-2026-1202 (8 ton Cabai Merah Besar Grade A) ke Gapoktan Sejahtera Malang.",
  },
  {
    id: "aud-02",
    timestamp: "2026-12-08T08:45:00+07:00",
    actorId: "usr-buyer-01",
    actorName: "Hendra Wijaya",
    actorRole: "buyer",
    action: "CREATE_PURCHASE_ORDER",
    entityType: "order",
    entityId: "po-01",
    summary:
      "Mengajukan PO-2026-1201 (25 ton Jagung Pipilan Kering Grade A) ke Koperasi Agribisnis Blitar.",
  },
  {
    id: "aud-03",
    timestamp: "2026-12-08T05:30:00+07:00",
    actorId: "usr-supplier-01",
    actorName: "Slamet Raharjo",
    actorRole: "supplier",
    action: "UPDATE_SHIPMENT",
    entityType: "order",
    entityId: "po-05",
    summary:
      "Memperbarui status PO-2026-1191 menjadi dikirim via Armada Sendiri (AG 8421 KB).",
  },
  {
    id: "aud-04",
    timestamp: "2026-12-07T16:15:00+07:00",
    actorId: "usr-supplier-01",
    actorName: "Slamet Raharjo",
    actorRole: "supplier",
    action: "UPDATE_CATALOG",
    entityType: "catalog",
    entityId: "cat-01",
    summary:
      "Memperbarui stok tersedia Jagung Pipilan Kering Grade A menjadi 82 ton pada Rp 5.050/kg.",
  },
  {
    id: "aud-05",
    timestamp: "2026-12-07T10:05:00+07:00",
    actorId: "usr-admin-01",
    actorName: "Nadia Kusuma",
    actorRole: "admin",
    action: "QUEUE_ORGANIZATION_VERIFICATION",
    entityType: "organization",
    entityId: "org-pend-banyuwangi",
    summary:
      "Pendaftaran baru CV Hortikultura Osing Banyuwangi masuk antrean verifikasi Admin.",
  },
  {
    id: "aud-06",
    timestamp: "2026-12-06T16:10:00+07:00",
    actorId: "usr-buyer-01",
    actorName: "Hendra Wijaya",
    actorRole: "buyer",
    action: "CLAIM_SURPLUS",
    entityType: "surplus",
    entityId: "srp-04",
    summary:
      "Transaksi Bursa Surplus 7,5 ton Kedelai Lokal Grade A dari UD Sumber Tani Kediri selesai.",
  },
  {
    id: "aud-07",
    timestamp: "2026-12-06T15:20:00+07:00",
    actorId: "usr-admin-01",
    actorName: "Nadia Kusuma",
    actorRole: "admin",
    action: "QUEUE_ORGANIZATION_VERIFICATION",
    entityType: "organization",
    entityId: "org-pend-tuban",
    summary:
      "Pendaftaran baru Koperasi Tani Pesisir Tuban masuk antrean verifikasi Admin.",
  },
  {
    id: "aud-08",
    timestamp: "2026-12-05T14:00:00+07:00",
    actorId: "usr-buyer-01",
    actorName: "Hendra Wijaya",
    actorRole: "buyer",
    action: "CONFIRM_GOODS_RECEIPT",
    entityType: "order",
    entityId: "po-07",
    summary:
      "Konfirmasi Goods Receipt PO-2026-1182 (27,9 ton Beras Medium Grade A, rating 5,0/5).",
  },
];

/* ============================================================================
 * Deterministic Time Series Generator (60-Day History + 30-Day Forecast)
 * Base Date: 2026-12-08 -> History: 2026-10-10..2026-12-08, Forecast: 2026-12-09..2027-01-07
 * ========================================================================== */

interface CommodityTimeSeriesProfile {
  commodityId: string;
  basePrice: number;
  volatilityPct: number;
  trendPerDayPct: number;
  baseDemandTon: number;
  baseSupplyTon: number;
  phaseOffset: number;
  priceStep: number;
}

const COMMODITY_TS_PROFILES: CommodityTimeSeriesProfile[] = [
  {
    commodityId: "cmd-jagung",
    basePrice: 5200,
    volatilityPct: 0.032,
    trendPerDayPct: 0.0005,
    baseDemandTon: 145,
    baseSupplyTon: 152,
    phaseOffset: 0.4,
    priceStep: 10,
  },
  {
    commodityId: "cmd-beras",
    basePrice: 11800,
    volatilityPct: 0.022,
    trendPerDayPct: 0.00035,
    baseDemandTon: 210,
    baseSupplyTon: 218,
    phaseOffset: 1.2,
    priceStep: 50,
  },
  {
    commodityId: "cmd-kedelai",
    basePrice: 10400,
    volatilityPct: 0.038,
    trendPerDayPct: 0.0006,
    baseDemandTon: 96,
    baseSupplyTon: 92,
    phaseOffset: 2.1,
    priceStep: 50,
  },
  {
    commodityId: "cmd-cabai",
    basePrice: 32000,
    volatilityPct: 0.115,
    trendPerDayPct: 0.0014,
    baseDemandTon: 58,
    baseSupplyTon: 54,
    phaseOffset: 0.9,
    priceStep: 100,
  },
  {
    commodityId: "cmd-kopi",
    basePrice: 48000,
    volatilityPct: 0.029,
    trendPerDayPct: 0.00075,
    baseDemandTon: 64,
    baseSupplyTon: 67,
    phaseOffset: 3.0,
    priceStep: 100,
  },
];

function addDaysIso(baseIsoDate: string, deltaDays: number): string {
  const [year, month, day] = baseIsoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function deterministicNoise(seedInt: number): number {
  const x = Math.sin(seedInt * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function buildSeedTimeSeries(): {
  priceHistory: PriceHistoryPoint[];
  forecasts: ForecastPoint[];
} {
  const anchorDate = "2026-12-08";
  const historyDays = 60;
  const forecastDays = 30;
  const priceHistory: PriceHistoryPoint[] = [];
  const forecasts: ForecastPoint[] = [];

  for (let pIdx = 0; pIdx < COMMODITY_TS_PROFILES.length; pIdx++) {
    const profile = COMMODITY_TS_PROFILES[pIdx];
    let lastActualPrice = profile.basePrice;

    for (let i = 0; i < historyDays; i++) {
      const offsetFromAnchor = i - (historyDays - 1); // -59 .. 0
      const date = addDaysIso(anchorDate, offsetFromAnchor);
      const seasonalWave =
        Math.sin((i / 14) * Math.PI + profile.phaseOffset) * 0.65 +
        Math.cos((i / 7) * Math.PI + profile.phaseOffset * 0.5) * 0.35;
      const noise = deterministicNoise((pIdx + 1) * 1000 + i) * 0.35;
      const trendFactor = 1 + profile.trendPerDayPct * offsetFromAnchor;
      const rawPrice =
        profile.basePrice *
        trendFactor *
        (1 + profile.volatilityPct * (seasonalWave * 0.7 + noise * 0.5));
      const actualPrice = roundToStep(rawPrice, profile.priceStep);
      lastActualPrice = actualPrice;

      const demandWave = Math.sin((i / 10) * Math.PI + profile.phaseOffset) * 0.08;
      const supplyWave = Math.cos((i / 12) * Math.PI + profile.phaseOffset) * 0.09;
      const demandTon = Number(
        (
          profile.baseDemandTon *
          (1 + demandWave + deterministicNoise((pIdx + 1) * 2000 + i) * 0.03)
        ).toFixed(1)
      );
      const supplyTon = Number(
        (
          profile.baseSupplyTon *
          (1 + supplyWave + deterministicNoise((pIdx + 1) * 3000 + i) * 0.04)
        ).toFixed(1)
      );

      priceHistory.push({
        date,
        commodityId: profile.commodityId,
        actualPrice,
        demandTon,
        supplyTon,
      });
    }

    for (let d = 1; d <= forecastDays; d++) {
      const date = addDaysIso(anchorDate, d);
      const seasonalWave =
        Math.sin(((historyDays - 1 + d) / 14) * Math.PI + profile.phaseOffset) *
          0.6 +
        Math.cos(((historyDays - 1 + d) / 7) * Math.PI + profile.phaseOffset * 0.5) *
          0.25;
      const projectedBase =
        lastActualPrice * (1 + profile.trendPerDayPct * d * 1.15);
      const rawPredicted =
        projectedBase * (1 + profile.volatilityPct * 0.45 * seasonalWave);
      const predictedPrice = roundToStep(rawPredicted, profile.priceStep);

      const horizonSpreadPct =
        profile.volatilityPct * (0.45 + (d / forecastDays) * 0.95);
      const lowerBound = roundToStep(
        predictedPrice * (1 - horizonSpreadPct),
        profile.priceStep
      );
      const upperBound = roundToStep(
        predictedPrice * (1 + horizonSpreadPct),
        profile.priceStep
      );

      const predictedDemandTon = Number(
        (
          profile.baseDemandTon *
          (1 +
            0.0018 * d +
            Math.sin(((historyDays + d) / 10) * Math.PI + profile.phaseOffset) *
              0.07)
        ).toFixed(1)
      );

      forecasts.push({
        date,
        commodityId: profile.commodityId,
        predictedPrice,
        lowerBound,
        upperBound,
        predictedDemandTon,
      });
    }
  }

  return { priceHistory, forecasts };
}

const generatedTimeSeries = buildSeedTimeSeries();

export const SEED_PRICE_HISTORY: PriceHistoryPoint[] =
  generatedTimeSeries.priceHistory;

export const SEED_FORECASTS: ForecastPoint[] = generatedTimeSeries.forecasts;
