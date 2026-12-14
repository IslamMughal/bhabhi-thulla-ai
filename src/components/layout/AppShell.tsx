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
} from "lucide-react";
import { useEffect, useState } from "react";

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

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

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
