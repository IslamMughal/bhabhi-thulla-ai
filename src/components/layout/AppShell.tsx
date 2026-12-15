"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  PlusCircle,
  Users,
  History,
  BarChart3,
  Settings,
  WifiOff,
  Cloud,
  CloudOff,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAppSettings } from "@/lib/db/bhabhi-db";
import { syncWithCloud } from "@/lib/sync/cloud-sync";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/game/new", label: "New", icon: PlusCircle },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/history", label: "History", icon: History },
  { href: "/statistics", label: "Stats", icon: BarChart3 },
  { href: "/settings", label: "Rules", icon: Settings },
];

export function AppShell({
  title,
  subtitle,
  rightAction,
  hideBottomNav = false,
  children,
}: {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  hideBottomNav?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isOnline, setIsOnline] = useState(true);
  const [syncState, setSyncState] = useState<
    "unconfigured" | "synced" | "pending" | "syncing"
  >("unconfigured");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runAutoSync = useCallback(async () => {
    const settings = await getAppSettings();
    const hasKey = (settings.cloudSyncKey ?? "").trim().length >= 8;
    if (!hasKey) {
      setSyncState("unconfigured");
      return;
    }

    if (!navigator.onLine) {
      setSyncState("pending");
      return;
    }

    setSyncState("syncing");
    const res = await syncWithCloud();
    setSyncState(res.ok ? "synced" : "pending");
  }, []);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    runAutoSync();

    const onOnline = () => {
      setIsOnline(true);
      runAutoSync();
    };
    const onOffline = () => setIsOnline(false);
    const onLocalChange = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        runAutoSync();
      }, 1200);
    };
    const onSynced = () => setSyncState("synced");

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("bhabhi-local-change", onLocalChange);
    window.addEventListener("bhabhi-cloud-synced", onSynced);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("bhabhi-local-change", onLocalChange);
      window.removeEventListener("bhabhi-cloud-synced", onSynced);
    };
  }, [runAutoSync]);

  return (
    <div className="min-h-dvh flex flex-col bg-[#071f15] text-slate-50">
      <header className="sticky top-0 z-30 border-b border-emerald-800/60 bg-[#082419]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="text-base font-bold tracking-tight text-amber-300 hover:text-amber-200 truncate"
              >
                {title}
              </Link>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                  <WifiOff className="h-3 w-3" />
                  Offline
                </span>
              )}
              {syncState === "synced" && (
                <Link
                  href="/settings"
                  title="Cloud synced with Neon Postgres"
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200"
                >
                  <Cloud className="h-3 w-3" />
                  Cloud
                </Link>
              )}
              {syncState === "syncing" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Sync
                </span>
              )}
              {syncState === "pending" && (
                <Link
                  href="/settings"
                  title="Local changes waiting to sync to cloud"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200"
                >
                  <CloudOff className="h-3 w-3" />
                  Pending
                </Link>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-emerald-200/75 truncate">{subtitle}</p>
            )}
          </div>
          {rightAction && <div className="shrink-0">{rightAction}</div>}
        </div>
      </header>

      <main
        className={`mx-auto w-full max-w-2xl flex-1 px-3 py-4 ${
          hideBottomNav ? "pb-6" : "pb-24"
        }`}
      >
        {children}
      </main>

      {!hideBottomNav && (
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 inset-x-0 z-30 border-t border-emerald-800/70 bg-[#082419]/95 backdrop-blur-md"
        >
          <div className="mx-auto grid max-w-2xl grid-cols-6">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "text-amber-300"
                      : "text-emerald-200/70 hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
