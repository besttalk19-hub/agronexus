---
name: "AgroNexus B2B Supply Chain DSS"
description: "Minimalist, data-dense B2B agricultural supply chain and decision-support design system modeled after shadcn/ui, Linear, and Stripe."
---

## Overview

AgroNexus is an intelligent B2B agricultural supply chain and decision-support platform in Indonesia connecting cooperatives, suppliers, and agro-industries. The visual language is crisp, high-trust, and analytical—modeled strictly after shadcn/ui, Linear, and Stripe. Surfaces are flat and structured using 1px hairline borders rather than shadows, prioritizing scannability, tabular numeric precision, and calm operational clarity.

## Colors

The palette pairs a crisp Slate neutral hierarchy (`#F8FAFC` canvas, `#FFFFFF` cards, `#E2E8F0` hairline borders, `#0F172A` primary ink) with Agricultural Forest Green (`#15803D`) for primary actions and active states. Semantic containers use soft tinted backgrounds paired with high-contrast dark text for status pills and risk indicators.

```yaml
colors:
  canvas: "#F8FAFC"
  on-canvas: "#0F172A"
  surface: "#FFFFFF"
  on-surface: "#0F172A"
  surface-subtle: "#F1F5F9"
  on-surface-subtle: "#475569"
  on-surface-muted: "#64748B"
  outline: "#E2E8F0"
  outline-strong: "#CBD5E1"
  primary: "#15803D"
  on-primary: "#FFFFFF"
  primary-hover: "#166534"
  on-primary-hover: "#FFFFFF"
  primary-container: "#DCFCE7"
  on-primary-container: "#166534"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#B45309"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#B91C1C"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  info-container: "#DBEAFE"
  on-info-container: "#1D4ED8"
```

## Typography

All interface copy, headings, labels, and data tables use **Inter** for maximum legibility at small sizes and clean tabular alignment. Every price, weight, percentage, timestamp, and document ID uses `tabular-nums` and right-alignment inside data tables.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.8px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.3px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop (`1440px`) uses a fixed 240px left sidebar (`#FFFFFF`, `1px` right border `#E2E8F0`), a 64px top header bar (`#FFFFFF`, `1px` bottom border `#E2E8F0`), and a fluid content area with 24px page padding, 16px grid gaps, and 20px card padding. Mobile (`390px`) uses a 56px top app bar, 16px page padding, single-column or 2x2 KPI grids, stacked data cards (no horizontal-scrolling tables), and a fixed 64px bottom navigation bar.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  gap: 16px
  card: 20px
  page: 24px
  section: 32px
```

## Elevation & Depth

Strictly flat architecture with zero drop shadows, zero gradients, zero glassmorphism/blur, and zero neon glows. Depth and separation are conveyed exclusively through surface contrast (`#F8FAFC` canvas vs. `#FFFFFF` cards vs. `#F1F5F9` table headers/hover states) and crisp `1px solid #E2E8F0` hairline borders.

## Shapes

Cards, panels, and containers use `8px` (`DEFAULT`) border radius. Interactive controls including buttons, inputs, selects, and active sidebar navigation items use `6px` (`sm`) border radius. Status pills and badges use `9999px` (`full`) pill radius.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, mechanical, and restrained—using only `color`, `background-color`, `border-color`, and `opacity` with zero decorative loops.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

All visible UI copy, headings, buttons, table headers, and sample data are written in natural, professional Indonesian suited for B2B Indonesian agribusiness operations (koperasi, pemasok, agroindustri). Currency uses `Rp` with dot thousand separators (e.g., `Rp 428.500.000`), decimals use commas (e.g., `94,2%`), and dates use Indonesian abbreviations (e.g., `10 Des 2026`). No decorative emojis, no buzzwords, and no English placeholder text.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

## Do's and Don'ts

- **Do** use `1px solid #E2E8F0` borders for all cards, tables, sidebars, and headers.
- **Do** apply `tabular-nums` and right-alignment to all prices, weights, percentages, and IDs in tables.
- **Don't** use drop shadows (`shadow-*`), gradients (`bg-gradient-*`), glassmorphism (`backdrop-blur`), neon glows, 3D illustrations, stock photos inside dashboard cards, or decorative emojis anywhere.
