# Database & Seed Data — AgroNexus

Folder `/database` menyimpan skema PostgreSQL Supabase, skrip seed SQL idempotent, dan ekspor data sintetis mentah (JSON & CSV).

## Cara Setup di Supabase (Sekali Klik)

1. Buka **Supabase Dashboard** → menu **SQL Editor** → **New query**.
2. Salin seluruh isi file `database/schema.sql` dan klik **Run**.
   - File `database/schema.sql` sudah mencakup **13 tabel PostgreSQL (`CREATE TABLE IF NOT EXISTS`)**, indeks kueri, sekaligus seluruh **seed data awal (`INSERT INTO ... ON CONFLICT DO NOTHING`)** sehingga aman dijalankan berulang kali.
3. (Opsional) Jika suatu saat Anda hanya ingin menyemai ulang data awal tanpa menjalankan DDL tabel, jalankan `database/seed.sql`.
4. Isi environment variable di `web/.env.local` (gunakan contoh dari `web/.env.example`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-or-secret-key
   AUTH_SECRET=agronexus-local-dev-secret-change-in-production
   ```
5. Jalankan aplikasi di `/web` lalu cek endpoint `GET /api/health` — pastikan mengembalikan `{"storageMode":"supabase","ok":true}`. Jika environment variable belum diisi, aplikasi otomatis berjalan pada mode fallback `local-memory`.

## Daftar 13 Tabel PostgreSQL

1. `organizations` — Organisasi mitra (koperasi, supplier, distributor, agroindustri, manufaktur) beserta status verifikasi Admin.
2. `user_accounts` — Akun portal demo & pendaftar baru (`buyer`, `supplier`, `admin`).
3. `commodities` — Master 5 komoditas pertanian utama, grade (`jsonb`), harga referensi, dan masa simpan.
4. `supplier_catalogs` — Katalog harga penawaran, kapasitas bulanan, stok tersedia, OTD, mutu, dan rating pemasok.
5. `purchase_orders` — Transaksi PO lengkap dengan kolom `shipment` (`jsonb`) dan `goods_receipt` (`jsonb`).
6. `inventory_items` — Data stok gudang, pemakaian harian, lead time, Safety Stock, Reorder Point, dan status susut.
7. `surplus_listings` — Penawaran Bursa Surplus (Surplus Exchange) beserta status penyerapan.
8. `price_history` — 60 hari data historis harga, permintaan, dan pasokan per komoditas (300 baris).
9. `forecasts` — 30 hari proyeksi harga, interval kepercayaan, dan permintaan (150 baris).
10. `forecast_metrics` — Metrik evaluasi model (MAE, RMSE, peningkatan vs baseline).
11. `weather_feeds` — Feed risiko cuaca 6 wilayah sentra Jawa Timur.
12. `mock_simulation_state` — 1 baris konfigurasi (`id = 1`) untuk toggle simulasi Admin (`extreme_weather_active`, `price_spike_active`).
13. `audit_logs` — Jejak audit keamanan dan aktivitas data untuk kepatuhan UU PDP.

## Regenerasi SQL & File Mentah JSON/CSV

- Jalankan `node database/generate-sql.mjs` di root workspace untuk meregenerasi `database/schema.sql` dan `database/seed.sql` langsung dari `web/src/data/seed-data.ts`.
- Seluruh file `.csv` dan `.json` di folder `database/seed/` siap dibuka di Microsoft Excel maupun diimpor manual via fitur Table Import di Supabase.
