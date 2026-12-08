-- ============================================================================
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
  status text NOT NULL DEFAULT 'diajukan' CHECK (status IN ('diajukan', 'dikonfirmasi', 'dikirim', 'diterima', 'dievaluasi')),
  created_at timestamptz NOT NULL DEFAULT now(),
  target_date date NOT NULL,
  shipment jsonb,
  goods_receipt jsonb
);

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

-- ============================================================================
-- Seed Data Awal AgroNexus (Idempotent: ON CONFLICT DO NOTHING)
-- ============================================================================

INSERT INTO public.organizations (id, name, type, region, verification_status, document_summary, registered_at, contact_email, nib_number, verified_at, rejection_reason)
VALUES
  ('org-buyer-makmur', 'Koperasi Tani Makmur', 'koperasi', 'Surabaya', 'verified', 'NIB 0220108451123, Akta Pendirian Koperasi No. 41/BH/XVI.24, NPWP Aktif, Gudang Kering 450 Ton', '2026-08-10T09:00:00+07:00', 'koperasi.makmur@agronexus.id', '0220108451123', '2026-08-11T14:20:00+07:00', NULL),
  ('org-buyer-pangan', 'PT Pangan Nusantara Jaya', 'agroindustri', 'Surabaya', 'verified', 'NIB 0220209114502, Izin Usaha Industri Pengolahan Pangan, Sertifikat ISO 22000', '2026-08-14T10:30:00+07:00', 'pengadaan@pangannusantara.co.id', '0220209114502', '2026-08-15T11:45:00+07:00', NULL),
  ('org-buyer-boga', 'CV Boga Agro Sentosa', 'manufaktur', 'Malang', 'verified', 'NIB 0220307718821, SIUP Menengah, Sertifikat Halal & BPOM Unit Pengolahan', '2026-08-22T13:10:00+07:00', 'procurement@bogaagrosentosa.id', '0220307718821', '2026-08-23T16:00:00+07:00', NULL),
  ('org-sup-blitar', 'Koperasi Agribisnis Blitar', 'koperasi', 'Blitar', 'verified', 'NIB 0220405519204, Akta Koperasi Pertanian, Sertifikat Prima-3, Kapasitas Silo 320 Ton', '2026-08-15T08:40:00+07:00', 'supplier.blitar@agronexus.id', '0220405519204', '2026-08-16T10:15:00+07:00', NULL),
  ('org-sup-kediri', 'UD Sumber Tani Kediri', 'supplier', 'Kediri', 'verified', 'NIB 0220506631098, Surat Keterangan Domisili Usaha, Fasilitas Pengeringan Jagung & Kedelai', '2026-08-18T11:20:00+07:00', 'niaga@sumbertanikediri.id', '0220506631098', '2026-08-19T09:50:00+07:00', NULL),
  ('org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'koperasi', 'Lamongan', 'verified', 'NIB 0220604127745, Akta KUD, Unit Penggilingan Padi Modern Kapasitas 180 Ton/Bulan', '2026-08-25T09:45:00+07:00', 'operasional@mitrapanenlamongan.id', '0220604127745', '2026-08-26T15:30:00+07:00', NULL),
  ('org-sup-jember', 'PT Agro Perkebunan Jember', 'distributor', 'Jember', 'verified', 'NIB 0220709983410, Izin Distribusi Komoditas Perkebunan, Sertifikat Uji Kadar Air Kopi', '2026-09-02T14:00:00+07:00', 'sales@agroperkebunanjember.co.id', '0220709983410', '2026-09-03T11:00:00+07:00', NULL),
  ('org-sup-malang', 'Gapoktan Sejahtera Malang', 'supplier', 'Malang', 'verified', 'NIB 0220803142655, SK Dinas Pertanian Kab. Malang, Cold Storage Hortikultura 65 Ton', '2026-09-05T08:15:00+07:00', 'admin@gapoktansejahtera.id', '0220803142655', '2026-09-06T13:40:00+07:00', NULL),
  ('org-pend-tuban', 'Koperasi Tani Pesisir Tuban', 'koperasi', 'Tuban', 'pending', 'NIB 0220911240089, Akta Koperasi Tahun 2025, Surat Kepemilikan Gudang 120 Ton (Menunggu Verifikasi)', '2026-12-06T15:20:00+07:00', 'pengurus@tanipesisirtuban.id', '0220911240089', NULL, NULL),
  ('org-pend-banyuwangi', 'CV Hortikultura Osing Banyuwangi', 'supplier', 'Banyuwangi', 'pending', 'NIB 0220911887321, NPWP Badan, Sertifikat Pascapanen Cabai & Kopi (Menunggu Verifikasi)', '2026-12-07T10:05:00+07:00', 'legal@hortikulturaosing.id', '0220911887321', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_accounts (id, email, password, full_name, role, org_id, org_name, region, created_at)
VALUES
  ('usr-buyer-01', 'koperasi.makmur@agronexus.id', 'demo123', 'Hendra Wijaya', 'buyer', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'Surabaya', '2026-08-12T08:30:00+07:00'),
  ('usr-supplier-01', 'supplier.blitar@agronexus.id', 'demo123', 'Slamet Raharjo', 'supplier', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', '2026-08-15T09:15:00+07:00'),
  ('usr-admin-01', 'admin@agronexus.id', 'demo123', 'Nadia Kusuma', 'admin', 'org-admin-agronexus', 'Pengelola AgroNexus', 'Surabaya', '2026-08-01T08:00:00+07:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.commodities (id, code, name, unit, grades, reference_price_per_kg, shelf_life_days)
VALUES
  ('cmd-jagung', 'JPK-01', 'Jagung Pipilan Kering', 'kg', '["Grade A","Grade B","Grade C"]'::jsonb, 5200, 120),
  ('cmd-beras', 'BRM-02', 'Beras Medium', 'kg', '["Grade A","Grade B","Grade C"]'::jsonb, 11800, 180),
  ('cmd-kedelai', 'KDL-03', 'Kedelai Lokal', 'kg', '["Grade A","Grade B","Grade C"]'::jsonb, 10400, 150),
  ('cmd-cabai', 'CMB-04', 'Cabai Merah Besar', 'kg', '["Grade A","Grade B","Grade C"]'::jsonb, 32000, 9),
  ('cmd-kopi', 'KPR-05', 'Kopi Robusta Asalan', 'kg', '["Grade A","Grade B","Grade C"]'::jsonb, 48000, 365)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.supplier_catalogs (id, supplier_id, supplier_name, region, distance_km, commodity_id, commodity_name, grade, price_per_kg, monthly_capacity_ton, available_ton, on_time_rate, quality_score, rating)
VALUES
  ('cat-01', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', 158, 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade A', 5050, 140, 82, 96.4, 94, 4.8),
  ('cat-02', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'Kediri', 124, 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade A', 5150, 110, 64, 94.1, 91, 4.6),
  ('cat-03', 'org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'Lamongan', 48, 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade B', 4920, 95, 55, 92.8, 86, 4.5),
  ('cat-04', 'org-sup-malang', 'Gapoktan Sejahtera Malang', 'Malang', 92, 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade A', 5280, 75, 40, 95.2, 93, 4.7),
  ('cat-05', 'org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'Lamongan', 48, 'cmd-beras', 'Beras Medium', 'Grade A', 11550, 180, 112, 97.2, 95, 4.9),
  ('cat-06', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'Kediri', 124, 'cmd-beras', 'Beras Medium', 'Grade A', 11700, 120, 70, 93.5, 90, 4.6),
  ('cat-07', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', 158, 'cmd-beras', 'Beras Medium', 'Grade B', 11380, 90, 52, 95.8, 88, 4.7),
  ('cat-08', 'org-sup-jember', 'PT Agro Perkebunan Jember', 'Jember', 198, 'cmd-beras', 'Beras Medium', 'Grade A', 11900, 135, 88, 91.4, 92, 4.5),
  ('cat-09', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'Kediri', 124, 'cmd-kedelai', 'Kedelai Lokal', 'Grade A', 10200, 80, 46, 94.8, 93, 4.7),
  ('cat-10', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', 158, 'cmd-kedelai', 'Kedelai Lokal', 'Grade A', 10350, 65, 38, 96.1, 95, 4.8),
  ('cat-11', 'org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'Lamongan', 48, 'cmd-kedelai', 'Kedelai Lokal', 'Grade B', 9950, 70, 34, 91.9, 85, 4.4),
  ('cat-12', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', 158, 'cmd-cabai', 'Cabai Merah Besar', 'Grade A', 31200, 45, 24, 95.6, 94, 4.8),
  ('cat-13', 'org-sup-malang', 'Gapoktan Sejahtera Malang', 'Malang', 92, 'cmd-cabai', 'Cabai Merah Besar', 'Grade A', 31800, 52, 30, 96.8, 96, 4.9),
  ('cat-14', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'Kediri', 124, 'cmd-cabai', 'Cabai Merah Besar', 'Grade B', 29800, 38, 19, 90.5, 84, 4.4),
  ('cat-15', 'org-sup-jember', 'PT Agro Perkebunan Jember', 'Jember', 198, 'cmd-cabai', 'Cabai Merah Besar', 'Grade A', 32400, 40, 22, 92, 91, 4.6),
  ('cat-16', 'org-sup-jember', 'PT Agro Perkebunan Jember', 'Jember', 198, 'cmd-kopi', 'Kopi Robusta Asalan', 'Grade A', 46800, 70, 42, 96, 96, 4.9),
  ('cat-17', 'org-sup-malang', 'Gapoktan Sejahtera Malang', 'Malang', 92, 'cmd-kopi', 'Kopi Robusta Asalan', 'Grade A', 47500, 55, 31, 94.7, 93, 4.7),
  ('cat-18', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', 158, 'cmd-kopi', 'Kopi Robusta Asalan', 'Grade B', 45900, 42, 25, 95.1, 89, 4.6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.purchase_orders (id, po_number, buyer_org_id, buyer_name, supplier_org_id, supplier_name, commodity_id, commodity_name, grade, volume_ton, price_per_kg, total_value, status, created_at, target_date, shipment, goods_receipt)
VALUES
  ('po-01', 'PO-2026-1201', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade A', 25, 5050, 126250000, 'diajukan', '2026-12-08T08:45:00+07:00', '2026-12-13', NULL, NULL),
  ('po-02', 'PO-2026-1202', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-malang', 'Gapoktan Sejahtera Malang', 'cmd-cabai', 'Cabai Merah Besar', 'Grade A', 8, 31800, 254400000, 'diajukan', '2026-12-08T09:30:00+07:00', '2026-12-10', NULL, NULL),
  ('po-03', 'PO-2026-1198', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'cmd-kedelai', 'Kedelai Lokal', 'Grade A', 14, 10350, 144900000, 'dikonfirmasi', '2026-12-06T11:15:00+07:00', '2026-12-11', NULL, NULL),
  ('po-04', 'PO-2026-1195', 'org-buyer-pangan', 'PT Pangan Nusantara Jaya', 'org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'cmd-beras', 'Beras Medium', 'Grade A', 35, 11550, 404250000, 'dikonfirmasi', '2026-12-05T14:20:00+07:00', '2026-12-10', NULL, NULL),
  ('po-05', 'PO-2026-1191', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'cmd-cabai', 'Cabai Merah Besar', 'Grade A', 6, 31200, 187200000, 'dikirim', '2026-12-04T09:00:00+07:00', '2026-12-09', '{"method":"Armada Sendiri","carrierNote":"Truk Fuso Box AG 8421 KB — Supir Pak Darmanto (Kontrol Ventilasi)","estimatedArrival":"2026-12-09T11:00:00+07:00","dispatchedAt":"2026-12-08T05:30:00+07:00"}'::jsonb, NULL),
  ('po-06', 'PO-2026-1188', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade A', 30, 5150, 154500000, 'dikirim', '2026-12-03T10:40:00+07:00', '2026-12-09', '{"method":"Ekspedisi Luar","carrierNote":"PT Trans Logistik Jatim — Resi TLJ-992841 (Muatan Terpal Ganda)","estimatedArrival":"2026-12-09T15:00:00+07:00","dispatchedAt":"2026-12-07T19:00:00+07:00"}'::jsonb, NULL),
  ('po-07', 'PO-2026-1182', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'cmd-beras', 'Beras Medium', 'Grade A', 28, 11550, 323400000, 'diterima', '2026-11-29T08:10:00+07:00', '2026-12-05', '{"method":"Armada Sendiri","carrierNote":"Truk Tronton S 9104 UK — Tiba di Gudang Rungkut Surabaya","estimatedArrival":"2026-12-05T13:00:00+07:00","dispatchedAt":"2026-12-05T07:15:00+07:00","actualArrival":"2026-12-05T12:25:00+07:00"}'::jsonb, '{"actualVolumeTon":27.9,"actualGrade":"Grade A","rating":5,"notes":"Kadar air 13,5%, karung rapi, susut timbang dalam batas wajar 0,35%.","receivedAt":"2026-12-05T14:00:00+07:00"}'::jsonb),
  ('po-08', 'PO-2026-1174', 'org-buyer-makmur', 'Koperasi Tani Makmur', 'org-sup-jember', 'PT Agro Perkebunan Jember', 'cmd-kopi', 'Kopi Robusta Asalan', 'Grade A', 10, 46800, 468000000, 'dievaluasi', '2026-11-21T09:50:00+07:00', '2026-11-28', '{"method":"Ekspedisi Luar","carrierNote":"CV Cargo Pantura — Resi CGP-441029","estimatedArrival":"2026-11-28T10:00:00+07:00","dispatchedAt":"2026-11-27T08:00:00+07:00","actualArrival":"2026-11-28T09:15:00+07:00"}'::jsonb, '{"actualVolumeTon":10,"actualGrade":"Grade A","rating":4.9,"notes":"Mutu biji konsisten, kadar air 12,1%, pengiriman lebih cepat dari jadwal.","receivedAt":"2026-11-28T11:30:00+07:00"}'::jsonb),
  ('po-09', 'PO-2026-1169', 'org-buyer-boga', 'CV Boga Agro Sentosa', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade A', 20, 5050, 101000000, 'dievaluasi', '2026-11-18T13:05:00+07:00', '2026-11-24', '{"method":"Diambil Pembeli","carrierNote":"Armada CV Boga Agro Sentosa N 8812 BC","estimatedArrival":"2026-11-24T14:00:00+07:00","dispatchedAt":"2026-11-24T09:00:00+07:00","actualArrival":"2026-11-24T13:30:00+07:00"}'::jsonb, '{"actualVolumeTon":20,"actualGrade":"Grade A","rating":4.8,"notes":"Proses muat cepat di silo Blitar, kadar air 13,8% sesuai spesifikasi pabrik.","receivedAt":"2026-11-24T15:10:00+07:00"}'::jsonb),
  ('po-10', 'PO-2026-1162', 'org-buyer-pangan', 'PT Pangan Nusantara Jaya', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'cmd-kedelai', 'Kedelai Lokal', 'Grade A', 18, 10200, 183600000, 'dievaluasi', '2026-11-12T10:00:00+07:00', '2026-11-18', '{"method":"Armada Sendiri","carrierNote":"Truk Colt Diesel AG 7319 EE","estimatedArrival":"2026-11-18T16:00:00+07:00","dispatchedAt":"2026-11-18T08:00:00+07:00","actualArrival":"2026-11-18T15:40:00+07:00"}'::jsonb, '{"actualVolumeTon":17.8,"actualGrade":"Grade A","rating":4.6,"notes":"Biji bersih dan seragam, keterlambatan bongkar minor di gerbang pabrik.","receivedAt":"2026-11-18T17:00:00+07:00"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.inventory_items (id, org_id, commodity_id, commodity_name, current_stock_ton, daily_usage_ton, lead_time_days, safety_stock_ton, reorder_point_ton, days_until_spoilage, status, days_of_cover, updated_at)
VALUES
  ('inv-01', 'org-buyer-makmur', 'cmd-jagung', 'Jagung Pipilan Kering', 34, 6.5, 4, 13, 39, 68, 'perlu_restock', 5.2, '2026-12-08T07:30:00+07:00'),
  ('inv-02', 'org-buyer-makmur', 'cmd-beras', 'Beras Medium', 78, 7.2, 3, 10.8, 32.4, 112, 'aman', 10.8, '2026-12-08T07:30:00+07:00'),
  ('inv-03', 'org-buyer-makmur', 'cmd-kedelai', 'Kedelai Lokal', 9.5, 3.4, 5, 10.2, 27.2, 84, 'perlu_restock', 2.8, '2026-12-08T07:30:00+07:00'),
  ('inv-04', 'org-buyer-makmur', 'cmd-cabai', 'Cabai Merah Besar', 3.2, 1.8, 3, 4, 9.4, 3, 'kritis_susut', 1.8, '2026-12-08T07:30:00+07:00'),
  ('inv-05', 'org-buyer-makmur', 'cmd-kopi', 'Kopi Robusta Asalan', 29, 1.6, 5, 4, 12, 245, 'aman', 18.1, '2026-12-08T07:30:00+07:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.surplus_listings (id, seller_org_id, seller_name, region, commodity_id, commodity_name, grade, volume_ton, normal_price_per_kg, surplus_price_per_kg, valid_until, status, buyer_org_id, buyer_name, claimed_at)
VALUES
  ('srp-01', 'org-sup-malang', 'Gapoktan Sejahtera Malang', 'Malang', 'cmd-cabai', 'Cabai Merah Besar', 'Grade A', 4.5, 32000, 26800, '2026-12-10T18:00:00+07:00', 'tersedia', NULL, NULL, NULL),
  ('srp-02', 'org-sup-blitar', 'Koperasi Agribisnis Blitar', 'Blitar', 'cmd-jagung', 'Jagung Pipilan Kering', 'Grade B', 18, 5200, 4650, '2026-12-14T17:00:00+07:00', 'tersedia', NULL, NULL, NULL),
  ('srp-03', 'org-sup-lamongan', 'KUD Mitra Panen Lamongan', 'Lamongan', 'cmd-beras', 'Beras Medium', 'Grade B', 12, 11800, 10750, '2026-12-16T17:00:00+07:00', 'tersedia', NULL, NULL, NULL),
  ('srp-04', 'org-sup-kediri', 'UD Sumber Tani Kediri', 'Kediri', 'cmd-kedelai', 'Kedelai Lokal', 'Grade A', 7.5, 10400, 9400, '2026-12-07T18:00:00+07:00', 'terjual', 'org-buyer-pangan', 'PT Pangan Nusantara Jaya', '2026-12-06T16:10:00+07:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.price_history (date, commodity_id, actual_price, demand_ton, supply_ton)
VALUES
  ('2026-10-10', 'cmd-jagung', 5100, 145.6, 166.4),
  ('2026-10-11', 'cmd-jagung', 5150, 153.9, 158.5),
  ('2026-10-12', 'cmd-jagung', 5100, 153.2, 156.2),
  ('2026-10-13', 'cmd-jagung', 5120, 153.4, 163.1),
  ('2026-10-14', 'cmd-jagung', 5130, 160.4, 156.2),
  ('2026-10-15', 'cmd-jagung', 5100, 157.7, 154.3),
  ('2026-10-16', 'cmd-jagung', 5090, 151.3, 143.5),
  ('2026-10-17', 'cmd-jagung', 5070, 153.5, 144.2),
  ('2026-10-18', 'cmd-jagung', 5090, 151.5, 142.9),
  ('2026-10-19', 'cmd-jagung', 5100, 140.2, 141),
  ('2026-10-20', 'cmd-jagung', 5080, 139.7, 139),
  ('2026-10-21', 'cmd-jagung', 5090, 133.6, 134.6),
  ('2026-10-22', 'cmd-jagung', 5110, 137.9, 141),
  ('2026-10-23', 'cmd-jagung', 5130, 132.9, 140),
  ('2026-10-24', 'cmd-jagung', 5110, 133, 147.4),
  ('2026-10-25', 'cmd-jagung', 5050, 132.2, 141.8),
  ('2026-10-26', 'cmd-jagung', 5030, 139.6, 149.7),
  ('2026-10-27', 'cmd-jagung', 5040, 139.4, 158.9),
  ('2026-10-28', 'cmd-jagung', 5000, 138.2, 160.5),
  ('2026-10-29', 'cmd-jagung', 4980, 145.7, 158),
  ('2026-10-30', 'cmd-jagung', 4960, 151.3, 167.9),
  ('2026-10-31', 'cmd-jagung', 4970, 149.4, 160.8),
  ('2026-11-01', 'cmd-jagung', 4980, 158.4, 166.9),
  ('2026-11-02', 'cmd-jagung', 5040, 152.9, 159.9),
  ('2026-11-03', 'cmd-jagung', 5050, 157.9, 164.7),
  ('2026-11-04', 'cmd-jagung', 5120, 153.8, 166.1),
  ('2026-11-05', 'cmd-jagung', 5150, 157.2, 162),
  ('2026-11-06', 'cmd-jagung', 5160, 150.7, 159.4),
  ('2026-11-07', 'cmd-jagung', 5160, 145.8, 158.4),
  ('2026-11-08', 'cmd-jagung', 5210, 145.9, 154.7),
  ('2026-11-09', 'cmd-jagung', 5200, 143.4, 141.9),
  ('2026-11-10', 'cmd-jagung', 5170, 134.8, 141.9),
  ('2026-11-11', 'cmd-jagung', 5170, 139.2, 146.1),
  ('2026-11-12', 'cmd-jagung', 5170, 129.4, 142),
  ('2026-11-13', 'cmd-jagung', 5190, 129.6, 135.5),
  ('2026-11-14', 'cmd-jagung', 5160, 135.9, 133.8),
  ('2026-11-15', 'cmd-jagung', 5150, 136.3, 141.4),
  ('2026-11-16', 'cmd-jagung', 5150, 134.9, 139.5),
  ('2026-11-17', 'cmd-jagung', 5200, 144.3, 144.3),
  ('2026-11-18', 'cmd-jagung', 5180, 149.2, 151.8),
  ('2026-11-19', 'cmd-jagung', 5200, 152.9, 154.7),
  ('2026-11-20', 'cmd-jagung', 5200, 155, 158.5),
  ('2026-11-21', 'cmd-jagung', 5150, 151.6, 160.2),
  ('2026-11-22', 'cmd-jagung', 5140, 158.9, 156),
  ('2026-11-23', 'cmd-jagung', 5140, 159.4, 157.3),
  ('2026-11-24', 'cmd-jagung', 5110, 157.6, 165.6),
  ('2026-11-25', 'cmd-jagung', 5070, 151.6, 166.3),
  ('2026-11-26', 'cmd-jagung', 5060, 154.9, 159.6),
  ('2026-11-27', 'cmd-jagung', 5040, 146.7, 161.5),
  ('2026-11-28', 'cmd-jagung', 5040, 144.4, 167),
  ('2026-11-29', 'cmd-jagung', 5090, 141.3, 162.7),
  ('2026-11-30', 'cmd-jagung', 5140, 135.2, 154.9),
  ('2026-12-01', 'cmd-jagung', 5120, 136.9, 149.7),
  ('2026-12-02', 'cmd-jagung', 5180, 133.3, 146.6),
  ('2026-12-03', 'cmd-jagung', 5240, 130.3, 147.2),
  ('2026-12-04', 'cmd-jagung', 5240, 138, 140.6),
  ('2026-12-05', 'cmd-jagung', 5240, 139.2, 136.5),
  ('2026-12-06', 'cmd-jagung', 5250, 141.5, 145.2),
  ('2026-12-07', 'cmd-jagung', 5300, 139, 144.2),
  ('2026-12-08', 'cmd-jagung', 5280, 149.4, 136.3),
  ('2026-10-10', 'cmd-beras', 11700, 226.5, 228.6),
  ('2026-10-11', 'cmd-beras', 11700, 231.1, 226.5),
  ('2026-10-12', 'cmd-beras', 11650, 226, 220.8),
  ('2026-10-13', 'cmd-beras', 11650, 222.4, 211.3),
  ('2026-10-14', 'cmd-beras', 11650, 216, 202.7),
  ('2026-10-15', 'cmd-beras', 11600, 211.6, 202.4),
  ('2026-10-16', 'cmd-beras', 11550, 210, 202.7),
  ('2026-10-17', 'cmd-beras', 11600, 201, 194.4),
  ('2026-10-18', 'cmd-beras', 11600, 198.7, 193.2),
  ('2026-10-19', 'cmd-beras', 11550, 196.1, 202.4),
  ('2026-10-20', 'cmd-beras', 11600, 200.1, 199.9),
  ('2026-10-21', 'cmd-beras', 11550, 192.2, 210.8),
  ('2026-10-22', 'cmd-beras', 11600, 193.2, 204.6),
  ('2026-10-23', 'cmd-beras', 11550, 196.3, 207.2),
  ('2026-10-24', 'cmd-beras', 11550, 198.7, 215.7),
  ('2026-10-25', 'cmd-beras', 11500, 209.2, 233.6),
  ('2026-10-26', 'cmd-beras', 11550, 213.9, 222.2),
  ('2026-10-27', 'cmd-beras', 11500, 214.3, 236.3),
  ('2026-10-28', 'cmd-beras', 11450, 220.5, 241.2),
  ('2026-10-29', 'cmd-beras', 11500, 220, 240.4),
  ('2026-10-30', 'cmd-beras', 11550, 223.2, 242.5),
  ('2026-10-31', 'cmd-beras', 11500, 224.1, 239.6),
  ('2026-11-01', 'cmd-beras', 11650, 230.7, 238.6),
  ('2026-11-02', 'cmd-beras', 11600, 226.3, 224.5),
  ('2026-11-03', 'cmd-beras', 11750, 223.3, 226.2),
  ('2026-11-04', 'cmd-beras', 11750, 213.4, 222.7),
  ('2026-11-05', 'cmd-beras', 11850, 210.8, 220.1),
  ('2026-11-06', 'cmd-beras', 11800, 205.1, 202.6),
  ('2026-11-07', 'cmd-beras', 11800, 204.9, 197.5),
  ('2026-11-08', 'cmd-beras', 11850, 201.2, 210.6),
  ('2026-11-09', 'cmd-beras', 11850, 196.8, 206.7),
  ('2026-11-10', 'cmd-beras', 11750, 194, 199.8),
  ('2026-11-11', 'cmd-beras', 11800, 190.3, 206.8),
  ('2026-11-12', 'cmd-beras', 11650, 190.6, 206.3),
  ('2026-11-13', 'cmd-beras', 11650, 202.4, 200.3),
  ('2026-11-14', 'cmd-beras', 11700, 204, 208.6),
  ('2026-11-15', 'cmd-beras', 11700, 206.2, 217),
  ('2026-11-16', 'cmd-beras', 11650, 209.3, 223.7),
  ('2026-11-17', 'cmd-beras', 11700, 220, 224.9),
  ('2026-11-18', 'cmd-beras', 11750, 221.1, 225.4),
  ('2026-11-19', 'cmd-beras', 11750, 222.1, 238.3),
  ('2026-11-20', 'cmd-beras', 11700, 222.9, 227.1),
  ('2026-11-21', 'cmd-beras', 11650, 224.3, 240.3),
  ('2026-11-22', 'cmd-beras', 11700, 220.2, 233.1),
  ('2026-11-23', 'cmd-beras', 11650, 222.3, 238.3),
  ('2026-11-24', 'cmd-beras', 11650, 213, 231.3),
  ('2026-11-25', 'cmd-beras', 11600, 211.7, 230.4),
  ('2026-11-26', 'cmd-beras', 11650, 207.6, 232.3),
  ('2026-11-27', 'cmd-beras', 11600, 198.2, 233.1),
  ('2026-11-28', 'cmd-beras', 11650, 202.2, 217.1),
  ('2026-11-29', 'cmd-beras', 11700, 189.9, 220.7),
  ('2026-11-30', 'cmd-beras', 11750, 188.7, 205.4),
  ('2026-12-01', 'cmd-beras', 11850, 197.4, 208.8),
  ('2026-12-02', 'cmd-beras', 11900, 197.2, 194.2),
  ('2026-12-03', 'cmd-beras', 11900, 197.8, 199.9),
  ('2026-12-04', 'cmd-beras', 12000, 205.5, 192.3),
  ('2026-12-05', 'cmd-beras', 12000, 210.4, 204.3),
  ('2026-12-06', 'cmd-beras', 11950, 216.9, 194.1),
  ('2026-12-07', 'cmd-beras', 11900, 213.3, 209.3),
  ('2026-12-08', 'cmd-beras', 11900, 218.2, 204),
  ('2026-10-10', 'cmd-kedelai', 10250, 103.8, 91),
  ('2026-10-11', 'cmd-kedelai', 10100, 103.2, 87.3),
  ('2026-10-12', 'cmd-kedelai', 10050, 101, 84.1),
  ('2026-10-13', 'cmd-kedelai', 10100, 97.2, 84),
  ('2026-10-14', 'cmd-kedelai', 10000, 93.4, 82.4),
  ('2026-10-15', 'cmd-kedelai', 10000, 92.2, 85.8),
  ('2026-10-16', 'cmd-kedelai', 9900, 91.3, 83.5),
  ('2026-10-17', 'cmd-kedelai', 9950, 87.6, 82.8),
  ('2026-10-18', 'cmd-kedelai', 10000, 86.6, 89.4),
  ('2026-10-19', 'cmd-kedelai', 10000, 89.3, 86.8),
  ('2026-10-20', 'cmd-kedelai', 10000, 88.4, 92),
  ('2026-10-21', 'cmd-kedelai', 10000, 92.3, 97.3),
  ('2026-10-22', 'cmd-kedelai', 10050, 90.8, 94.1),
  ('2026-10-23', 'cmd-kedelai', 10000, 92.4, 95.3),
  ('2026-10-24', 'cmd-kedelai', 10050, 95.9, 95.8),
  ('2026-10-25', 'cmd-kedelai', 9950, 102.4, 103.1),
  ('2026-10-26', 'cmd-kedelai', 10000, 99.1, 103.3),
  ('2026-10-27', 'cmd-kedelai', 10050, 103.8, 101.1),
  ('2026-10-28', 'cmd-kedelai', 10050, 105.3, 101.8),
  ('2026-10-29', 'cmd-kedelai', 10050, 104.5, 96.6),
  ('2026-10-30', 'cmd-kedelai', 10200, 104.3, 98.4),
  ('2026-10-31', 'cmd-kedelai', 10150, 102.3, 91.4),
  ('2026-11-01', 'cmd-kedelai', 10300, 100.8, 92.1),
  ('2026-11-02', 'cmd-kedelai', 10300, 95.1, 89.8),
  ('2026-11-03', 'cmd-kedelai', 10400, 94.7, 89.2),
  ('2026-11-04', 'cmd-kedelai', 10500, 93, 85.9),
  ('2026-11-05', 'cmd-kedelai', 10500, 92, 84.7),
  ('2026-11-06', 'cmd-kedelai', 10450, 86.5, 86.2),
  ('2026-11-07', 'cmd-kedelai', 10450, 85.6, 83.5),
  ('2026-11-08', 'cmd-kedelai', 10400, 91.3, 83.9),
  ('2026-11-09', 'cmd-kedelai', 10250, 91.7, 84.9),
  ('2026-11-10', 'cmd-kedelai', 10200, 91.3, 85.7),
  ('2026-11-11', 'cmd-kedelai', 10200, 95.6, 87),
  ('2026-11-12', 'cmd-kedelai', 10150, 97.3, 91.2),
  ('2026-11-13', 'cmd-kedelai', 10100, 96.9, 92.6),
  ('2026-11-14', 'cmd-kedelai', 10050, 100.6, 96.7),
  ('2026-11-15', 'cmd-kedelai', 10150, 103.7, 96.3),
  ('2026-11-16', 'cmd-kedelai', 10150, 105.6, 94.8),
  ('2026-11-17', 'cmd-kedelai', 10200, 104.9, 100.3),
  ('2026-11-18', 'cmd-kedelai', 10250, 103.3, 101.1),
  ('2026-11-19', 'cmd-kedelai', 10250, 105.3, 97.9),
  ('2026-11-20', 'cmd-kedelai', 10250, 98.9, 100.2),
  ('2026-11-21', 'cmd-kedelai', 10200, 100.4, 96.8),
  ('2026-11-22', 'cmd-kedelai', 10150, 95.3, 94.2),
  ('2026-11-23', 'cmd-kedelai', 10100, 94.7, 94.1),
  ('2026-11-24', 'cmd-kedelai', 10200, 90.6, 96.7),
  ('2026-11-25', 'cmd-kedelai', 10200, 89.3, 88.9),
  ('2026-11-26', 'cmd-kedelai', 10200, 89.9, 89.7),
  ('2026-11-27', 'cmd-kedelai', 10250, 91, 89),
  ('2026-11-28', 'cmd-kedelai', 10450, 87.5, 85.8),
  ('2026-11-29', 'cmd-kedelai', 10500, 91.3, 88),
  ('2026-11-30', 'cmd-kedelai', 10500, 89.4, 81.5),
  ('2026-12-01', 'cmd-kedelai', 10550, 93.9, 81),
  ('2026-12-02', 'cmd-kedelai', 10600, 92.6, 87.1),
  ('2026-12-03', 'cmd-kedelai', 10650, 97.7, 85.6),
  ('2026-12-04', 'cmd-kedelai', 10600, 97.8, 83.2),
  ('2026-12-05', 'cmd-kedelai', 10550, 103.6, 84.7),
  ('2026-12-06', 'cmd-kedelai', 10600, 101.1, 90.4),
  ('2026-12-07', 'cmd-kedelai', 10500, 105.8, 94.1),
  ('2026-12-08', 'cmd-kedelai', 10350, 102.7, 96.1),
  ('2026-10-10', 'cmd-cabai', 31400, 61.7, 55),
  ('2026-10-11', 'cmd-cabai', 31700, 62.3, 57),
  ('2026-10-12', 'cmd-cabai', 31100, 62.1, 52.6),
  ('2026-10-13', 'cmd-cabai', 30700, 61.5, 52.1),
  ('2026-10-14', 'cmd-cabai', 30100, 62.8, 53.9),
  ('2026-10-15', 'cmd-cabai', 29800, 60.1, 49.7),
  ('2026-10-16', 'cmd-cabai', 29900, 59.4, 48.9),
  ('2026-10-17', 'cmd-cabai', 29400, 57.3, 49.4),
  ('2026-10-18', 'cmd-cabai', 29700, 55.9, 50.5),
  ('2026-10-19', 'cmd-cabai', 29800, 55.4, 47.5),
  ('2026-10-20', 'cmd-cabai', 30500, 55, 47.4),
  ('2026-10-21', 'cmd-cabai', 29900, 53.6, 48),
  ('2026-10-22', 'cmd-cabai', 29900, 54, 52.4),
  ('2026-10-23', 'cmd-cabai', 29800, 51.9, 53.4),
  ('2026-10-24', 'cmd-cabai', 29500, 55.4, 54.7),
  ('2026-10-25', 'cmd-cabai', 29600, 54.3, 53),
  ('2026-10-26', 'cmd-cabai', 29200, 57.8, 55.5),
  ('2026-10-27', 'cmd-cabai', 28400, 58.5, 58),
  ('2026-10-28', 'cmd-cabai', 28200, 59.1, 56.2),
  ('2026-10-29', 'cmd-cabai', 27700, 59.6, 57.5),
  ('2026-10-30', 'cmd-cabai', 27900, 61.3, 60.4),
  ('2026-10-31', 'cmd-cabai', 28300, 61, 56.7),
  ('2026-11-01', 'cmd-cabai', 29600, 62.6, 58.4),
  ('2026-11-02', 'cmd-cabai', 30100, 61.6, 55.7),
  ('2026-11-03', 'cmd-cabai', 30900, 60.3, 55.2),
  ('2026-11-04', 'cmd-cabai', 31100, 59.6, 56.2),
  ('2026-11-05', 'cmd-cabai', 32000, 60.8, 54),
  ('2026-11-06', 'cmd-cabai', 32400, 57.1, 54.9),
  ('2026-11-07', 'cmd-cabai', 33000, 58.4, 51),
  ('2026-11-08', 'cmd-cabai', 33100, 56.9, 52.3),
  ('2026-11-09', 'cmd-cabai', 32700, 53.4, 49.9),
  ('2026-11-10', 'cmd-cabai', 32200, 55.1, 51.5),
  ('2026-11-11', 'cmd-cabai', 31500, 52, 48.4),
  ('2026-11-12', 'cmd-cabai', 31000, 54.3, 50.8),
  ('2026-11-13', 'cmd-cabai', 31600, 55.3, 51.2),
  ('2026-11-14', 'cmd-cabai', 31200, 56.5, 48.7),
  ('2026-11-15', 'cmd-cabai', 30800, 55.4, 49.6),
  ('2026-11-16', 'cmd-cabai', 30700, 58.7, 54.1),
  ('2026-11-17', 'cmd-cabai', 31300, 58.4, 53.2),
  ('2026-11-18', 'cmd-cabai', 31100, 61, 54.5),
  ('2026-11-19', 'cmd-cabai', 30900, 61.5, 57),
  ('2026-11-20', 'cmd-cabai', 30700, 63.5, 57.7),
  ('2026-11-21', 'cmd-cabai', 30600, 63, 59.7),
  ('2026-11-22', 'cmd-cabai', 30000, 63, 56.8),
  ('2026-11-23', 'cmd-cabai', 30100, 61.3, 57),
  ('2026-11-24', 'cmd-cabai', 29200, 62.2, 58.2),
  ('2026-11-25', 'cmd-cabai', 29300, 60.8, 57),
  ('2026-11-26', 'cmd-cabai', 29400, 57.6, 57.4),
  ('2026-11-27', 'cmd-cabai', 29100, 58.2, 56.1),
  ('2026-11-28', 'cmd-cabai', 30300, 55.2, 55),
  ('2026-11-29', 'cmd-cabai', 29900, 53, 56.8),
  ('2026-11-30', 'cmd-cabai', 30600, 54.8, 53.7),
  ('2026-12-01', 'cmd-cabai', 32300, 52.8, 52.2),
  ('2026-12-02', 'cmd-cabai', 32800, 51.9, 52.2),
  ('2026-12-03', 'cmd-cabai', 33100, 55.8, 48.3),
  ('2026-12-04', 'cmd-cabai', 33900, 54.4, 51),
  ('2026-12-05', 'cmd-cabai', 34100, 56.7, 50.7),
  ('2026-12-06', 'cmd-cabai', 34200, 57.2, 49.3),
  ('2026-12-07', 'cmd-cabai', 33200, 60.1, 51.2),
  ('2026-12-08', 'cmd-cabai', 33000, 61, 50.3),
  ('2026-10-10', 'cmd-kopi', 46100, 64.4, 61.5),
  ('2026-10-11', 'cmd-kopi', 45600, 62.5, 63.6),
  ('2026-10-12', 'cmd-kopi', 45600, 62.3, 63.9),
  ('2026-10-13', 'cmd-kopi', 45500, 58.6, 60.5),
  ('2026-10-14', 'cmd-kopi', 45300, 57.5, 61.1),
  ('2026-10-15', 'cmd-kopi', 45400, 59.1, 64.9),
  ('2026-10-16', 'cmd-kopi', 45400, 58, 65.5),
  ('2026-10-17', 'cmd-kopi', 45300, 60.6, 67.1),
  ('2026-10-18', 'cmd-kopi', 45600, 59.1, 69),
  ('2026-10-19', 'cmd-kopi', 45900, 60, 69.4),
  ('2026-10-20', 'cmd-kopi', 46100, 63.6, 74.2),
  ('2026-10-21', 'cmd-kopi', 46100, 64.6, 72.9),
  ('2026-10-22', 'cmd-kopi', 46400, 67, 74),
  ('2026-10-23', 'cmd-kopi', 46100, 67.7, 74.2),
  ('2026-10-24', 'cmd-kopi', 46500, 70.5, 72.6),
  ('2026-10-25', 'cmd-kopi', 46300, 67.3, 72.3),
  ('2026-10-26', 'cmd-kopi', 46400, 69, 68.5),
  ('2026-10-27', 'cmd-kopi', 46300, 68.6, 69.8),
  ('2026-10-28', 'cmd-kopi', 46500, 69.4, 67.4),
  ('2026-10-29', 'cmd-kopi', 46900, 66.9, 65.6),
  ('2026-10-30', 'cmd-kopi', 46900, 66, 63.9),
  ('2026-10-31', 'cmd-kopi', 47200, 64.1, 62.6),
  ('2026-11-01', 'cmd-kopi', 47500, 60.5, 64.1),
  ('2026-11-02', 'cmd-kopi', 47300, 62, 60.5),
  ('2026-11-03', 'cmd-kopi', 47700, 60.8, 58.9),
  ('2026-11-04', 'cmd-kopi', 47700, 57.6, 62.6),
  ('2026-11-05', 'cmd-kopi', 47400, 58.3, 60.9),
  ('2026-11-06', 'cmd-kopi', 47000, 59.7, 62),
  ('2026-11-07', 'cmd-kopi', 47100, 59.7, 64.5),
  ('2026-11-08', 'cmd-kopi', 46800, 61.5, 66.3),
  ('2026-11-09', 'cmd-kopi', 46700, 64.5, 64.2),
  ('2026-11-10', 'cmd-kopi', 46200, 64.9, 69.8),
  ('2026-11-11', 'cmd-kopi', 46100, 66.5, 69.3),
  ('2026-11-12', 'cmd-kopi', 46500, 66.3, 70.9),
  ('2026-11-13', 'cmd-kopi', 46200, 69.2, 74.2),
  ('2026-11-14', 'cmd-kopi', 46600, 70.2, 73.5),
  ('2026-11-15', 'cmd-kopi', 46600, 68.9, 72.6),
  ('2026-11-16', 'cmd-kopi', 46700, 70.1, 71.8),
  ('2026-11-17', 'cmd-kopi', 46800, 69.4, 73.1),
  ('2026-11-18', 'cmd-kopi', 47200, 66.6, 72.6),
  ('2026-11-19', 'cmd-kopi', 47200, 63.6, 72.1),
  ('2026-11-20', 'cmd-kopi', 47100, 62.1, 69.5),
  ('2026-11-21', 'cmd-kopi', 47600, 61, 66.8),
  ('2026-11-22', 'cmd-kopi', 47500, 59.8, 65.9),
  ('2026-11-23', 'cmd-kopi', 47200, 59.5, 66.2),
  ('2026-11-24', 'cmd-kopi', 47500, 59.7, 60.8),
  ('2026-11-25', 'cmd-kopi', 47800, 58.8, 62.5),
  ('2026-11-26', 'cmd-kopi', 47900, 59.8, 60.8),
  ('2026-11-27', 'cmd-kopi', 48100, 61.6, 59.5),
  ('2026-11-28', 'cmd-kopi', 48200, 61.6, 59),
  ('2026-11-29', 'cmd-kopi', 48200, 63.6, 61.1),
  ('2026-11-30', 'cmd-kopi', 48600, 66, 64.4),
  ('2026-12-01', 'cmd-kopi', 48500, 67.8, 61.6),
  ('2026-12-02', 'cmd-kopi', 48600, 66.7, 66),
  ('2026-12-03', 'cmd-kopi', 48400, 68.1, 64),
  ('2026-12-04', 'cmd-kopi', 48000, 69, 69.9),
  ('2026-12-05', 'cmd-kopi', 47800, 70.4, 68.8),
  ('2026-12-06', 'cmd-kopi', 48000, 68.5, 69.5),
  ('2026-12-07', 'cmd-kopi', 47400, 68.9, 69.4),
  ('2026-12-08', 'cmd-kopi', 47400, 64.8, 72.2)
ON CONFLICT (date, commodity_id) DO NOTHING;

INSERT INTO public.forecasts (date, commodity_id, predicted_price, lower_bound, upper_bound, predicted_demand_ton)
VALUES
  ('2026-12-09', 'cmd-jagung', 5320, 5240, 5400, 151.9),
  ('2026-12-10', 'cmd-jagung', 5320, 5230, 5410, 154.2),
  ('2026-12-11', 'cmd-jagung', 5320, 5230, 5410, 155.7),
  ('2026-12-12', 'cmd-jagung', 5320, 5220, 5420, 156.2),
  ('2026-12-13', 'cmd-jagung', 5320, 5220, 5420, 155.7),
  ('2026-12-14', 'cmd-jagung', 5320, 5210, 5430, 154.2),
  ('2026-12-15', 'cmd-jagung', 5320, 5210, 5430, 152.1),
  ('2026-12-16', 'cmd-jagung', 5320, 5200, 5440, 149.4),
  ('2026-12-17', 'cmd-jagung', 5320, 5190, 5450, 146.5),
  ('2026-12-18', 'cmd-jagung', 5320, 5190, 5450, 143.7),
  ('2026-12-19', 'cmd-jagung', 5310, 5170, 5450, 141.2),
  ('2026-12-20', 'cmd-jagung', 5300, 5160, 5440, 139.4),
  ('2026-12-21', 'cmd-jagung', 5290, 5140, 5440, 138.5),
  ('2026-12-22', 'cmd-jagung', 5280, 5130, 5430, 138.5),
  ('2026-12-23', 'cmd-jagung', 5270, 5110, 5430, 139.6),
  ('2026-12-24', 'cmd-jagung', 5270, 5110, 5430, 141.5),
  ('2026-12-25', 'cmd-jagung', 5270, 5100, 5440, 144.2),
  ('2026-12-26', 'cmd-jagung', 5270, 5100, 5440, 147.4),
  ('2026-12-27', 'cmd-jagung', 5280, 5100, 5460, 150.8),
  ('2026-12-28', 'cmd-jagung', 5300, 5120, 5480, 154.2),
  ('2026-12-29', 'cmd-jagung', 5320, 5130, 5510, 157.1),
  ('2026-12-30', 'cmd-jagung', 5340, 5140, 5540, 159.4),
  ('2026-12-31', 'cmd-jagung', 5360, 5160, 5560, 160.9),
  ('2027-01-01', 'cmd-jagung', 5380, 5170, 5590, 161.4),
  ('2027-01-02', 'cmd-jagung', 5390, 5180, 5600, 160.9),
  ('2027-01-03', 'cmd-jagung', 5400, 5180, 5620, 159.5),
  ('2027-01-04', 'cmd-jagung', 5410, 5180, 5640, 157.3),
  ('2027-01-05', 'cmd-jagung', 5410, 5180, 5640, 154.6),
  ('2027-01-06', 'cmd-jagung', 5400, 5160, 5640, 151.7),
  ('2027-01-07', 'cmd-jagung', 5400, 5160, 5640, 148.9),
  ('2026-12-09', 'cmd-beras', 11950, 11800, 12100, 225.1),
  ('2026-12-10', 'cmd-beras', 11950, 11800, 12100, 225),
  ('2026-12-11', 'cmd-beras', 11900, 11750, 12050, 223.5),
  ('2026-12-12', 'cmd-beras', 11900, 11750, 12050, 220.8),
  ('2026-12-13', 'cmd-beras', 11900, 11750, 12050, 217.2),
  ('2026-12-14', 'cmd-beras', 11900, 11750, 12050, 213.1),
  ('2026-12-15', 'cmd-beras', 11900, 11700, 12100, 208.9),
  ('2026-12-16', 'cmd-beras', 11900, 11700, 12100, 205.1),
  ('2026-12-17', 'cmd-beras', 11900, 11700, 12100, 202),
  ('2026-12-18', 'cmd-beras', 11900, 11700, 12100, 200.1),
  ('2026-12-19', 'cmd-beras', 11900, 11700, 12100, 199.5),
  ('2026-12-20', 'cmd-beras', 11900, 11700, 12100, 200.3),
  ('2026-12-21', 'cmd-beras', 11900, 11650, 12150, 202.6),
  ('2026-12-22', 'cmd-beras', 11900, 11650, 12150, 206),
  ('2026-12-23', 'cmd-beras', 11900, 11650, 12150, 210.3),
  ('2026-12-24', 'cmd-beras', 11900, 11650, 12150, 215.2),
  ('2026-12-25', 'cmd-beras', 11900, 11650, 12150, 220.2),
  ('2026-12-26', 'cmd-beras', 11950, 11700, 12200, 224.8),
  ('2026-12-27', 'cmd-beras', 11950, 11650, 12250, 228.6),
  ('2026-12-28', 'cmd-beras', 12000, 11700, 12300, 231.3),
  ('2026-12-29', 'cmd-beras', 12050, 11750, 12350, 232.6),
  ('2026-12-30', 'cmd-beras', 12050, 11750, 12350, 232.5),
  ('2026-12-31', 'cmd-beras', 12100, 11800, 12400, 231.1),
  ('2027-01-01', 'cmd-beras', 12100, 11800, 12400, 228.4),
  ('2027-01-02', 'cmd-beras', 12100, 11750, 12450, 224.8),
  ('2027-01-03', 'cmd-beras', 12100, 11750, 12450, 220.7),
  ('2027-01-04', 'cmd-beras', 12100, 11750, 12450, 216.5),
  ('2027-01-05', 'cmd-beras', 12100, 11750, 12450, 212.6),
  ('2027-01-06', 'cmd-beras', 12100, 11750, 12450, 209.6),
  ('2027-01-07', 'cmd-beras', 12050, 11700, 12400, 207.6),
  ('2026-12-09', 'cmd-kedelai', 10350, 10150, 10550, 100.6),
  ('2026-12-10', 'cmd-kedelai', 10300, 10100, 10500, 99),
  ('2026-12-11', 'cmd-kedelai', 10300, 10100, 10500, 97.2),
  ('2026-12-12', 'cmd-kedelai', 10300, 10050, 10550, 95.3),
  ('2026-12-13', 'cmd-kedelai', 10300, 10050, 10550, 93.5),
  ('2026-12-14', 'cmd-kedelai', 10300, 10050, 10550, 92),
  ('2026-12-15', 'cmd-kedelai', 10350, 10100, 10600, 91.1),
  ('2026-12-16', 'cmd-kedelai', 10350, 10050, 10650, 90.7),
  ('2026-12-17', 'cmd-kedelai', 10350, 10050, 10650, 91),
  ('2026-12-18', 'cmd-kedelai', 10350, 10050, 10650, 91.9),
  ('2026-12-19', 'cmd-kedelai', 10350, 10050, 10650, 93.4),
  ('2026-12-20', 'cmd-kedelai', 10350, 10000, 10700, 95.4),
  ('2026-12-21', 'cmd-kedelai', 10350, 10000, 10700, 97.6),
  ('2026-12-22', 'cmd-kedelai', 10400, 10050, 10750, 99.9),
  ('2026-12-23', 'cmd-kedelai', 10400, 10050, 10750, 102),
  ('2026-12-24', 'cmd-kedelai', 10450, 10050, 10850, 103.8),
  ('2026-12-25', 'cmd-kedelai', 10450, 10050, 10850, 105.1),
  ('2026-12-26', 'cmd-kedelai', 10500, 10100, 10900, 105.8),
  ('2026-12-27', 'cmd-kedelai', 10550, 10150, 10950, 105.8),
  ('2026-12-28', 'cmd-kedelai', 10600, 10150, 11050, 105.3),
  ('2026-12-29', 'cmd-kedelai', 10650, 10200, 11100, 104.1),
  ('2026-12-30', 'cmd-kedelai', 10650, 10200, 11100, 102.5),
  ('2026-12-31', 'cmd-kedelai', 10650, 10150, 11150, 100.6),
  ('2027-01-01', 'cmd-kedelai', 10650, 10150, 11150, 98.7),
  ('2027-01-02', 'cmd-kedelai', 10650, 10150, 11150, 96.9),
  ('2027-01-03', 'cmd-kedelai', 10600, 10100, 11100, 95.5),
  ('2027-01-04', 'cmd-kedelai', 10600, 10050, 11150, 94.5),
  ('2027-01-05', 'cmd-kedelai', 10550, 10000, 11100, 94.2),
  ('2027-01-06', 'cmd-kedelai', 10550, 10000, 11100, 94.4),
  ('2027-01-07', 'cmd-kedelai', 10500, 9950, 11050, 95.4),
  ('2026-12-09', 'cmd-cabai', 33800, 31900, 35700, 61.9),
  ('2026-12-10', 'cmd-cabai', 33600, 31600, 35600, 62.3),
  ('2026-12-11', 'cmd-cabai', 33500, 31400, 35600, 62.2),
  ('2026-12-12', 'cmd-cabai', 33500, 31300, 35700, 61.8),
  ('2026-12-13', 'cmd-cabai', 33400, 31100, 35700, 61),
  ('2026-12-14', 'cmd-cabai', 33500, 31000, 36000, 60),
  ('2026-12-15', 'cmd-cabai', 33500, 30900, 36100, 58.9),
  ('2026-12-16', 'cmd-cabai', 33500, 30800, 36200, 57.7),
  ('2026-12-17', 'cmd-cabai', 33400, 30600, 36200, 56.7),
  ('2026-12-18', 'cmd-cabai', 33300, 30400, 36200, 55.9),
  ('2026-12-19', 'cmd-cabai', 33200, 30200, 36200, 55.3),
  ('2026-12-20', 'cmd-cabai', 33000, 29900, 36100, 55.2),
  ('2026-12-21', 'cmd-cabai', 32800, 29500, 36100, 55.4),
  ('2026-12-22', 'cmd-cabai', 32600, 29300, 35900, 56.1),
  ('2026-12-23', 'cmd-cabai', 32500, 29000, 36000, 57),
  ('2026-12-24', 'cmd-cabai', 32500, 28900, 36100, 58.3),
  ('2026-12-25', 'cmd-cabai', 32600, 28900, 36300, 59.6),
  ('2026-12-26', 'cmd-cabai', 32900, 29000, 36800, 61),
  ('2026-12-27', 'cmd-cabai', 33300, 29300, 37300, 62.2),
  ('2026-12-28', 'cmd-cabai', 33700, 29500, 37900, 63.3),
  ('2026-12-29', 'cmd-cabai', 34200, 29800, 38600, 64),
  ('2026-12-30', 'cmd-cabai', 34700, 30100, 39300, 64.4),
  ('2026-12-31', 'cmd-cabai', 35100, 30300, 39900, 64.3),
  ('2027-01-01', 'cmd-cabai', 35400, 30500, 40300, 63.9),
  ('2027-01-02', 'cmd-cabai', 35600, 30500, 40700, 63.1),
  ('2027-01-03', 'cmd-cabai', 35600, 30400, 40800, 62.1),
  ('2027-01-04', 'cmd-cabai', 35600, 30300, 40900, 61),
  ('2027-01-05', 'cmd-cabai', 35500, 30000, 41000, 59.8),
  ('2027-01-06', 'cmd-cabai', 35300, 29700, 40900, 58.8),
  ('2027-01-07', 'cmd-cabai', 35200, 29500, 40900, 58),
  ('2026-12-09', 'cmd-kopi', 47000, 46300, 47700, 63.3),
  ('2026-12-10', 'cmd-kopi', 47000, 46300, 47700, 62.1),
  ('2026-12-11', 'cmd-kopi', 47100, 46400, 47800, 61.1),
  ('2026-12-12', 'cmd-kopi', 47200, 46400, 48000, 60.4),
  ('2026-12-13', 'cmd-kopi', 47300, 46500, 48100, 60.1),
  ('2026-12-14', 'cmd-kopi', 47400, 46500, 48300, 60.3),
  ('2026-12-15', 'cmd-kopi', 47500, 46600, 48400, 60.8),
  ('2026-12-16', 'cmd-kopi', 47600, 46600, 48600, 61.8),
  ('2026-12-17', 'cmd-kopi', 47700, 46700, 48700, 63.1),
  ('2026-12-18', 'cmd-kopi', 47800, 46700, 48900, 64.5),
  ('2026-12-19', 'cmd-kopi', 47800, 46700, 48900, 66),
  ('2026-12-20', 'cmd-kopi', 47900, 46700, 49100, 67.5),
  ('2026-12-21', 'cmd-kopi', 47900, 46700, 49100, 68.7),
  ('2026-12-22', 'cmd-kopi', 48000, 46800, 49200, 69.6),
  ('2026-12-23', 'cmd-kopi', 48100, 46800, 49400, 70.2),
  ('2026-12-24', 'cmd-kopi', 48200, 46900, 49500, 70.3),
  ('2026-12-25', 'cmd-kopi', 48400, 47000, 49800, 69.9),
  ('2026-12-26', 'cmd-kopi', 48500, 47100, 49900, 69.2),
  ('2026-12-27', 'cmd-kopi', 48600, 47100, 50100, 68.2),
  ('2026-12-28', 'cmd-kopi', 48700, 47200, 50200, 66.9),
  ('2026-12-29', 'cmd-kopi', 48700, 47100, 50300, 65.6),
  ('2026-12-30', 'cmd-kopi', 48700, 47100, 50300, 64.4),
  ('2026-12-31', 'cmd-kopi', 48700, 47000, 50400, 63.4),
  ('2027-01-01', 'cmd-kopi', 48600, 46900, 50300, 62.7),
  ('2027-01-02', 'cmd-kopi', 48500, 46800, 50200, 62.4),
  ('2027-01-03', 'cmd-kopi', 48400, 46600, 50200, 62.6),
  ('2027-01-04', 'cmd-kopi', 48300, 46500, 50100, 63.2),
  ('2027-01-05', 'cmd-kopi', 48200, 46300, 50100, 64.1),
  ('2027-01-06', 'cmd-kopi', 48200, 46300, 50100, 65.4),
  ('2027-01-07', 'cmd-kopi', 48200, 46200, 50200, 66.8)
ON CONFLICT (date, commodity_id) DO NOTHING;

INSERT INTO public.forecast_metrics (commodity_id, model_name, mae, rmse, baseline_improvement_pct)
VALUES
  ('cmd-jagung', 'SARIMAX + Eksogen Curah Hujan', 98, 126, 24.6),
  ('cmd-beras', 'Prophet Musiman Panen Raya', 145, 188, 21.8),
  ('cmd-kedelai', 'SARIMAX + Kurs & Impor', 172, 224, 19.4),
  ('cmd-cabai', 'Hybrid Gradient Boosting + Weather', 1120, 1490, 31.2),
  ('cmd-kopi', 'SARIMA + Eksogen Global Robusta', 640, 825, 22.9)
ON CONFLICT (commodity_id) DO NOTHING;

INSERT INTO public.weather_feeds (region, rainfall_mm, temperature_c, condition, weather_risk_score, alert_message)
VALUES
  ('Blitar', 34, 27.4, 'Hujan Sedang', 46, 'Curah hujan sore meningkat di sentra Blitar Selatan; pantau kadar air jagung saat penjemuran.'),
  ('Kediri', 22, 28.6, 'Berawan — Hujan Ringan', 32, 'Kondisi relatif kondusif untuk panen dan distribusi kedelai serta jagung.'),
  ('Lamongan', 18, 30.1, 'Cerah Berawan', 24, 'Jalur pantura dan area penggilingan padi Lamongan beroperasi normal.'),
  ('Malang', 48, 23.8, 'Hujan Lebat Lokal', 62, 'Waspada kelembapan tinggi pada pascapanen cabai dataran tinggi Malang.'),
  ('Jember', 29, 27.9, 'Hujan Ringan', 38, 'Pengeringan kopi robusta disarankan menggunakan solar dryer selama 48 jam ke depan.'),
  ('Surabaya', 14, 31.2, 'Cerah Berawan', 20, 'Akses bongkar muat gudang distribusi dan pelabuhan Surabaya lancar.')
ON CONFLICT (region) DO NOTHING;

INSERT INTO public.mock_simulation_state (id, extreme_weather_active, price_spike_active, updated_at)
VALUES
  (1, FALSE, FALSE, '2026-12-08T08:00:00+07:00')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.audit_logs (id, timestamp, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, metadata)
VALUES
  ('aud-01', '2026-12-08T09:30:00+07:00', 'usr-buyer-01', 'Hendra Wijaya', 'buyer', 'CREATE_PURCHASE_ORDER', 'order', 'po-02', 'Mengajukan PO-2026-1202 (8 ton Cabai Merah Besar Grade A) ke Gapoktan Sejahtera Malang.', NULL),
  ('aud-02', '2026-12-08T08:45:00+07:00', 'usr-buyer-01', 'Hendra Wijaya', 'buyer', 'CREATE_PURCHASE_ORDER', 'order', 'po-01', 'Mengajukan PO-2026-1201 (25 ton Jagung Pipilan Kering Grade A) ke Koperasi Agribisnis Blitar.', NULL),
  ('aud-03', '2026-12-08T05:30:00+07:00', 'usr-supplier-01', 'Slamet Raharjo', 'supplier', 'UPDATE_SHIPMENT', 'order', 'po-05', 'Memperbarui status PO-2026-1191 menjadi dikirim via Armada Sendiri (AG 8421 KB).', NULL),
  ('aud-04', '2026-12-07T16:15:00+07:00', 'usr-supplier-01', 'Slamet Raharjo', 'supplier', 'UPDATE_CATALOG', 'catalog', 'cat-01', 'Memperbarui stok tersedia Jagung Pipilan Kering Grade A menjadi 82 ton pada Rp 5.050/kg.', NULL),
  ('aud-05', '2026-12-07T10:05:00+07:00', 'usr-admin-01', 'Nadia Kusuma', 'admin', 'QUEUE_ORGANIZATION_VERIFICATION', 'organization', 'org-pend-banyuwangi', 'Pendaftaran baru CV Hortikultura Osing Banyuwangi masuk antrean verifikasi Admin.', NULL),
  ('aud-06', '2026-12-06T16:10:00+07:00', 'usr-buyer-01', 'Hendra Wijaya', 'buyer', 'CLAIM_SURPLUS', 'surplus', 'srp-04', 'Transaksi Bursa Surplus 7,5 ton Kedelai Lokal Grade A dari UD Sumber Tani Kediri selesai.', NULL),
  ('aud-07', '2026-12-06T15:20:00+07:00', 'usr-admin-01', 'Nadia Kusuma', 'admin', 'QUEUE_ORGANIZATION_VERIFICATION', 'organization', 'org-pend-tuban', 'Pendaftaran baru Koperasi Tani Pesisir Tuban masuk antrean verifikasi Admin.', NULL),
  ('aud-08', '2026-12-05T14:00:00+07:00', 'usr-buyer-01', 'Hendra Wijaya', 'buyer', 'CONFIRM_GOODS_RECEIPT', 'order', 'po-07', 'Konfirmasi Goods Receipt PO-2026-1182 (27,9 ton Beras Medium Grade A, rating 5,0/5).', NULL)
ON CONFLICT (id) DO NOTHING;
