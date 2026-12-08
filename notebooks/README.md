# Notebooks — Pipeline Time Series Forecasting AgroNexus

Folder ini berisi notebook Python siap pakai untuk **Google Colab**: [`agronexus_forecasting.ipynb`](./agronexus_forecasting.ipynb).

Notebook ini menjalankan pipeline **Predictive Intelligence** AgroNexus secara end-to-end: menarik data historis 60 hari dari tabel `price_history` di Supabase, melatih dan mengevaluasi model **Holt-Winters Exponential Smoothing (`statsmodels`)** melawan **Naive Baseline (Moving Average 7 Hari)**, menghasilkan proyeksi harga dan permintaan **30 hari ke depan** beserta interval kepercayaan 90% dan grafik `matplotlib`, lalu menyinkronkan hasilnya kembali ke tabel `forecasts`, `forecast_metrics`, dan `audit_logs` di Supabase.

---

## Panduan 4 Langkah Menjalankan di Google Colab

1. **Buka Notebook di Google Colab**
   - Buka [Google Colab](https://colab.research.google.com/), pilih tab **GitHub**, masukkan URL repositori `https://github.com/besttalk19-hub/agronexus`, lalu klik `notebooks/agronexus_forecasting.ipynb` (atau unggah file `.ipynb` secara langsung lewat **File → Upload notebook**).
2. **Masukkan Kredensial lewat Colab Secrets**
   - Klik ikon **Kunci (Secrets)** pada panel kiri Google Colab, lalu tambahkan 2 secret berikut dan aktifkan toggle **Notebook access**:
     - `SUPABASE_URL` — URL proyek Supabase Anda (contoh: `https://xxxx.supabase.co`)
     - `SUPABASE_SERVICE_ROLE_KEY` — *Service Role / Secret Key* proyek Supabase Anda
   - *(Opsional)* Jika dijalankan tanpa kredensial, cukup tekan `Enter` kosong pada prompt interaktif untuk mencoba mode offline menggunakan CSV lokal.
3. **Jalankan Semua Sel (*Run All*)**
   - Klik menu **Runtime → Run all** (`Ctrl + F9`).
   - Tunggu seluruh sel selesai mengeksekusi instalasi library, pembacaan data historis, evaluasi validasi 14 hari (MAE, RMSE, `% vs Baseline`), pembuatan grafik 5 komoditas (`agronexus_forecast_30d.png`), hingga proses `upsert` ke Supabase.
4. **Verifikasi Pembaruan di Website AgroNexus**
   - Muat ulang halaman **`/buyer/analytics`** di aplikasi web AgroNexus — grafik proyeksi 30 hari dan strip metrik evaluasi (`Model: Holt-Winters Exponential Smoothing (Colab)`, `MAE`, `RMSE`) otomatis menampilkan hasil terbaru dari Supabase.
   - Buka halaman **`/admin/mock-api`** (bagian **Audit Log**) untuk melihat catatan aktivitas `Pipeline Colab Forecasting (Python)` yang baru saja tercatat.
