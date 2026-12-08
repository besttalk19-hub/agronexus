# Database & Seed Data — AgroNexus

Folder ini menyimpan aset basis data untuk pendekatan **Local-First** sebelum migrasi ke Supabase (PostgreSQL) pada tahap lanjutan:

- **Data Sintetis Lokal (`*.json` / `*.csv`)**: Dataset sintetis koperasi, pemasok, komoditas pertanian, permintaan agroindustri, logistik, dan histori harga untuk menggerakkan Mock API serta mesin analitik secara lokal.
- **Skema Relasional (`schema.sql`)**: Definisi tabel, relasi, indeks, dan kebijakan Row Level Security (RLS) untuk deployment Supabase pada tahap berikutnya.
