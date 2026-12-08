"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, CheckCircle2, MapPin, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AppShell } from "./AppShell";
import type {
  Organization,
  PublicUserAccount,
  UserRole,
} from "@/types/agronexus";

interface PortalPlaceholderProps {
  role: UserRole;
  title: string;
  subtitle: string;
  plannedModules: { name: string; description: string }[];
}

const DEFAULT_GREETING: Record<UserRole, string> = {
  buyer: "Koperasi Tani Makmur",
  supplier: "Koperasi Agribisnis Blitar",
  admin: "Pengelola AgroNexus",
};

export function PortalPlaceholder({
  role,
  title,
  subtitle,
  plannedModules,
}: PortalPlaceholderProps) {
  const [user, setUser] = useState<PublicUserAccount | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: PublicUserAccount | null;
          organization?: Organization | null;
        };
        if (active) {
          setUser(data.user ?? null);
          setOrganization(data.organization ?? null);
        }
      } finally {
        if (active) setLoaded(true);
      }
    }
    loadMe();
    return () => {
      active = false;
    };
  }, []);

  const displayOrg = user?.orgName ?? DEFAULT_GREETING[role];
  const displayName = user?.fullName ?? "Pengguna Demo";
  const displayRegion = user?.region ?? "Surabaya";

  return (
    <AppShell role={role} title={title} subtitle={subtitle}>
      <div className="max-w-5xl flex flex-col gap-4">
        {/* Welcome Organization Banner */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-sm bg-primary-container text-primary flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Selamat datang di workspace aktif
                </p>
                <h2 className="text-lg font-semibold tracking-tight text-foreground mt-0.5">
                  {displayOrg}
                </h2>
                <p className="text-sm text-on-surface-subtle mt-0.5">
                  Masuk sebagai <strong className="text-foreground">{displayName}</strong>
                  {user?.email ? ` (${user.email})` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="secondary"
                className="rounded-full bg-primary-container text-on-primary-container border-0 text-xs gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {organization?.verificationStatus === "pending"
                    ? "Menunggu Verifikasi"
                    : "Sesi Aktif"}
                </span>
              </Badge>
              <Badge
                variant="outline"
                className="rounded-full border-border text-on-surface-subtle text-xs gap-1"
              >
                <MapPin className="w-3 h-3" aria-hidden="true" />
                <span>{displayRegion}</span>
              </Badge>
            </div>
          </div>

          {loaded && !user && (
            <div className="rounded-sm border border-border bg-background px-3.5 py-2.5 text-xs text-on-surface-subtle flex flex-wrap items-center justify-between gap-2">
              <span>
                Anda membuka halaman ini tanpa sesi login aktif. Masuk untuk
                menguji sesi autentikasi penuh.
              </span>
              <Link
                href="/login"
                className="font-medium text-primary hover:text-primary-hover underline underline-offset-4"
              >
                Masuk ke Akun
              </Link>
            </div>
          )}
        </section>

        {/* Placeholder Status Card */}
        <section className="bg-card border border-border rounded-lg p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-foreground">
              Kerangka Portal Siap — Tahap 4A Selesai
            </h3>
          </div>
          <p className="text-sm text-on-surface-subtle">
            Alur autentikasi (Login, HTTP-only cookie, redirect sesuai peran,
            dan Logout) serta Layout Shell responsif (Sidebar Desktop + Mobile
            Bottom Nav) telah aktif. Modul operasional berikut siap dibangun
            pada tahap selanjutnya:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plannedModules.map((mod) => (
              <div
                key={mod.name}
                className="rounded-sm border border-border bg-background p-3.5 flex flex-col gap-1"
              >
                <p className="text-sm font-semibold text-foreground">
                  {mod.name}
                </p>
                <p className="text-xs leading-5 text-on-surface-subtle">
                  {mod.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
