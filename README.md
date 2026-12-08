# AgroNexus — Intelligent B2B Agricultural Ecosystem

**AgroNexus** adalah platform rantai pasok B2B dan sistem pendukung keputusan (*Decision Support System*) agribisnis cerdas di Indonesia yang menghubungkan koperasi, pemasok, dan agroindustri.

Proyek ini dibangun dengan pendekatan **Local-First**: aplikasi web Next.js menggunakan data sintetis lokal dan Mock API terlebih dahulu melalui *Data Service Layer* terabstraksi, sebelum dihubungkan ke Supabase (PostgreSQL) pada tahap lanjutan.

## Struktur Monorepo

```text
agronexus/
├── _stitch_design/          # Referensi sistem desain dan komponen kanonis UI
├── database/
│   └── seed/                # Data sintetis lokal (JSON/CSV) dan schema.sql untuk Supabase
├── notebooks/               # Notebook Google Colab pipeline Time Series Forecasting (Python)
└── web/                     # Aplikasi web Next.js (App Router, TypeScript, Tailwind CSS, shadcn/ui)
    ├── public/
    │   └── images/          # Aset foto pertanian asli
    └── src/
        ├── app/             # Routing App Router, layout Inter (lang="id"), dan design tokens CSS
        ├── components/
        │   ├── layout/      # Komponen kerangka navigasi (Sidebar, Topbar, Mobile Bottom Nav)
        │   └── ui/          # Komponen dasar shadcn/ui (Slate, flat 1px hairline border)
        ├── lib/
        │   ├── engines/     # Mesin analitik: Matching, Linear Programming, Fuzzy Logic, Monte Carlo
        │   └── services/    # Data Service Layer (abstraksi data lokal -> Supabase)
        └── types/           # Definisi TypeScript interfaces
```

## Menjalankan Aplikasi Web (Lokal)

```bash
cd web
npm install
npm run dev
```

Untuk memverifikasi kompilasi produksi:

```bash
cd web
npm run build
```
