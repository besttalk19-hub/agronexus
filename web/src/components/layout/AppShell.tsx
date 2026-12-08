"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Building2,
  ClipboardList,
  Cpu,
  FileText,
  Handshake,
  Home,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { PublicUserAccount, UserRole } from "@/types/agronexus";

export interface NavMenuItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: LucideIcon;
}

const ROLE_MENUS: Record<UserRole, NavMenuItem[]> = {
  buyer: [
    {
      label: "Ringkasan",
      shortLabel: "Ringkasan",
      href: "/buyer",
      icon: LayoutDashboard,
    },
    {
      label: "Cari Mitra",
      shortLabel: "Cari Mitra",
      href: "/buyer/matching",
      icon: Handshake,
    },
    {
      label: "Pengadaan & PO",
      shortLabel: "Pengadaan",
      href: "/buyer/procurement",
      icon: FileText,
    },
    {
      label: "Inventori & Surplus",
      shortLabel: "Inventori",
      href: "/buyer/inventory",
      icon: Package,
    },
    {
      label: "Prediksi & Risiko",
      shortLabel: "Prediksi",
      href: "/buyer/analytics",
      icon: TrendingUp,
    },
    {
      label: "Digital Twin",
      shortLabel: "Digital Twin",
      href: "/buyer/digital-twin",
      icon: Cpu,
    },
  ],
  supplier: [
    {
      label: "Pesanan Masuk",
      shortLabel: "Pesanan",
      href: "/supplier",
      icon: ClipboardList,
    },
    {
      label: "Katalog & Evaluasi",
      shortLabel: "Katalog",
      href: "/supplier/catalog",
      icon: Store,
    },
    {
      label: "Surplus Saya",
      shortLabel: "Surplus",
      href: "/supplier/surplus",
      icon: ArrowLeftRight,
    },
  ],
  admin: [
    {
      label: "Verifikasi & Komoditas",
      shortLabel: "Verifikasi",
      href: "/admin",
      icon: ShieldCheck,
    },
    {
      label: "Mock API & Audit Log",
      shortLabel: "Mock & Audit",
      href: "/admin/mock-api",
      icon: SlidersHorizontal,
    },
  ],
};

const ROLE_META: Record<
  UserRole,
  {
    portalLabel: string;
    badgeLabel: string;
    fallbackOrg: string;
    badgeClass: string;
  }
> = {
  buyer: {
    portalLabel: "Portal Pembeli",
    badgeLabel: "Pembeli",
    fallbackOrg: "Koperasi Tani Makmur",
    badgeClass: "bg-primary-container text-on-primary-container border-0",
  },
  supplier: {
    portalLabel: "Portal Supplier",
    badgeLabel: "Supplier",
    fallbackOrg: "Koperasi Agribisnis Blitar",
    badgeClass: "bg-info-container text-on-info-container border-0",
  },
  admin: {
    portalLabel: "Portal Admin",
    badgeLabel: "Admin",
    fallbackOrg: "Pengelola AgroNexus",
    badgeClass: "bg-warning-container text-on-warning-container border-0",
  },
};

export interface AppShellProps {
  role: UserRole;
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}

const SESSION_CACHE_KEY = "agronexus_session_user";
let memoryCachedSessionUser: PublicUserAccount | null = null;

function readSessionCache(): PublicUserAccount | null {
  if (memoryCachedSessionUser) return memoryCachedSessionUser;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicUserAccount;
    if (parsed && parsed.id && parsed.orgName) {
      memoryCachedSessionUser = parsed;
      return parsed;
    }
  } catch {
    // Ignore storage read failures
  }
  return null;
}

function writeSessionCache(user: PublicUserAccount | null): void {
  memoryCachedSessionUser = user;
  if (typeof window === "undefined") return;
  try {
    if (user) {
      window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(SESSION_CACHE_KEY);
    }
  } catch {
    // Ignore storage write failures
  }
}

export function AppShell({
  role,
  title,
  subtitle,
  headerAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [sessionUser, setSessionUser] = useState<PublicUserAccount | null>(
    () => memoryCachedSessionUser
  );
  const [sessionChecked, setSessionChecked] = useState<boolean>(
    () => memoryCachedSessionUser !== null
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const navItems = ROLE_MENUS[role];
  const meta = ROLE_META[role];
  const mobileBottomItems = navItems.slice(0, 4);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      const cached = readSessionCache();
      if (active && cached) {
        setSessionUser(cached);
        setSessionChecked(true);
      }

      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: PublicUserAccount | null;
        };
        if (!active) return;
        if (data.authenticated && data.user) {
          writeSessionCache(data.user);
          setSessionUser(data.user);
        } else {
          writeSessionCache(null);
          setSessionUser(null);
        }
      } catch {
        // Keep cached or role fallback labels if offline
      } finally {
        if (active) setSessionChecked(true);
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    writeSessionCache(null);
    setSessionUser(null);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });
    } catch {
      // Proceed to login even if network interrupted
    } finally {
      setIsDrawerOpen(false);
      setIsLoggingOut(false);
      if (typeof window !== "undefined") {
        const loginUrl = new URL("/login", window.location.origin).toString();
        window.location.assign(loginUrl);
      }
    }
  }

  function isNavActive(href: string): boolean {
    const roleRoot = `/${role}`;
    if (href === roleRoot) {
      return pathname === roleRoot;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const orgName = sessionUser?.orgName ?? meta.fallbackOrg;
  const userName =
    sessionUser?.fullName ?? (sessionChecked ? "Pengguna Demo" : "Memuat sesi...");

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Desktop Fixed Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-[240px] bg-sidebar border-r border-sidebar-border z-30">
        <div className="h-16 px-4 border-b border-sidebar-border flex items-center gap-2.5 shrink-0">
          <Link href={`/${role}`} className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-sm bg-primary-container text-primary flex items-center justify-center shrink-0">
              <Leaf className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground tracking-tight leading-tight">
                AgroNexus
              </p>
              <p className="text-[11px] font-medium text-muted-foreground truncate">
                {meta.portalLabel}
              </p>
            </div>
          </Link>
        </div>

        <nav
          className="flex-1 overflow-y-auto p-3 flex flex-col gap-1"
          aria-label={`Navigasi ${meta.portalLabel}`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-sm text-sm transition-colors ${
                  active
                    ? "bg-primary-container text-on-primary-container font-medium"
                    : "text-on-surface-subtle hover:bg-surface-subtle hover:text-foreground font-normal"
                }`}
              >
                <Icon
                  className="w-4 h-4 shrink-0"
                  strokeWidth={active ? 2.1 : 1.8}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer: Active Organization + Role Badge + Logout */}
        <div className="p-3 border-t border-sidebar-border flex flex-col gap-2.5 bg-card">
          <div className="rounded-sm border border-border bg-background p-2.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Organisasi Aktif</span>
              </span>
              <Badge
                variant="secondary"
                className={`rounded-full text-[10px] px-2 py-0 h-5 ${meta.badgeClass}`}
              >
                {meta.badgeLabel}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-foreground truncate">
              {orgName}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {userName}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full h-9 rounded-sm border-border bg-card hover:bg-surface-subtle text-foreground text-xs font-medium justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isLoggingOut ? "Keluar..." : "Keluar"}</span>
          </Button>
        </div>
      </aside>

      {/* Main Layout Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[240px]">
        {/* Mobile Top App Bar (56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-card border-b border-border px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sheet open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Buka menu navigasi"
                  className="h-9 w-9 rounded-sm border-border bg-card shrink-0"
                >
                  <Menu className="w-4 h-4" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[272px] p-0 bg-card border-r border-border gap-0"
              >
                <SheetHeader className="h-14 px-4 border-b border-border flex-row items-center gap-2.5 space-y-0">
                  <span className="w-7 h-7 rounded-sm bg-primary-container text-primary flex items-center justify-center shrink-0">
                    <Leaf className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 text-left">
                    <SheetTitle className="text-sm font-bold text-foreground leading-tight">
                      AgroNexus
                    </SheetTitle>
                    <SheetDescription className="text-[11px] text-muted-foreground">
                      {meta.portalLabel}
                    </SheetDescription>
                  </div>
                </SheetHeader>

                <nav
                  className="flex-1 overflow-y-auto p-3 flex flex-col gap-1"
                  aria-label="Menu Mobile"
                >
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isNavActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsDrawerOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-sm text-sm transition-colors ${
                          active
                            ? "bg-primary-container text-on-primary-container font-medium"
                            : "text-on-surface-subtle hover:bg-surface-subtle hover:text-foreground"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  <Link
                    href="/"
                    onClick={() => setIsDrawerOpen(false)}
                    className="mt-2 pt-2 border-t border-border flex items-center gap-2.5 px-3 py-2 rounded-sm text-sm text-on-surface-subtle hover:bg-surface-subtle hover:text-foreground"
                  >
                    <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Beranda Publik</span>
                  </Link>
                </nav>

                <div className="p-3 border-t border-border flex flex-col gap-2.5">
                  <div className="rounded-sm border border-border bg-background p-2.5 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Organisasi Aktif
                      </span>
                      <Badge
                        variant="secondary"
                        className={`rounded-full text-[10px] px-2 py-0 h-5 ${meta.badgeClass}`}
                      >
                        {meta.badgeLabel}
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold text-foreground truncate">
                      {orgName}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {userName}
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full h-9 rounded-sm border-border text-xs font-medium justify-center gap-2"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isLoggingOut ? "Keluar..." : "Keluar"}</span>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate leading-tight">
                {title}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {orgName}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            {headerAction ? (
              headerAction
            ) : (
              <Badge
                variant="secondary"
                className={`rounded-full text-[11px] ${meta.badgeClass}`}
              >
                {meta.badgeLabel}
              </Badge>
            )}
          </div>
        </header>

        {/* Desktop Top Header Bar (64px) */}
        <header className="hidden lg:flex sticky top-0 z-20 h-16 bg-card border-b border-border px-6 items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold tracking-tight text-foreground truncate leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          {headerAction && (
            <div className="shrink-0 flex items-center gap-2">
              {headerAction}
            </div>
          )}
        </header>

        {/* Fluid Page Content Area */}
        <main className="flex-1 p-4 pb-20 lg:p-6 lg:pb-6">{children}</main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (64px) */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-card border-t border-border px-1"
      >
        <div
          className={`h-full grid ${
            mobileBottomItems.length === 4
              ? "grid-cols-4"
              : mobileBottomItems.length === 3
                ? "grid-cols-4"
                : "grid-cols-3"
          }`}
        >
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon
                  className="w-4 h-4 shrink-0"
                  strokeWidth={active ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </Link>
            );
          })}

          {mobileBottomItems.length < 4 && (
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Menu</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
