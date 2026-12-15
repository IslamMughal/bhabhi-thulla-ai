"use client";

import { Flame, ShieldCheck, Sparkles, Trophy, Wind } from "lucide-react";

export interface TableFeedbackEvent {
  id: string;
  kind: "THULLA" | "WASTE" | "SAFE" | "TRANSFER" | "GAME_OVER";
  title: string;
  subtitle?: string;
}

export function GameFeedbackOverlay({
  event,
}: {
  event: TableFeedbackEvent | null;
}) {
  if (!event) return null;

  const styleMap: Record<
    TableFeedbackEvent["kind"],
    { border: string; bg: string; icon: React.ReactNode; titleColor: string }
  > = {
    THULLA: {
      border: "border-rose-400/70",
      bg: "bg-gradient-to-r from-rose-950/95 via-rose-900/95 to-amber-950/95",
      icon: <Flame className="h-5 w-5 text-rose-300" />,
      titleColor: "text-rose-200",
    },
    WASTE: {
      border: "border-emerald-400/60",
      bg: "bg-gradient-to-r from-emerald-950/95 to-teal-950/95",
      icon: <Wind className="h-5 w-5 text-emerald-300" />,
      titleColor: "text-emerald-200",
    },
    SAFE: {
      border: "border-amber-400/75",
      bg: "bg-gradient-to-r from-emerald-900/95 via-emerald-800/95 to-amber-900/95",
      icon: <ShieldCheck className="h-5 w-5 text-amber-300" />,
      titleColor: "text-amber-200",
    },
    TRANSFER: {
      border: "border-sky-400/60",
      bg: "bg-gradient-to-r from-slate-900/95 to-emerald-950/95",
      icon: <Sparkles className="h-5 w-5 text-sky-300" />,
      titleColor: "text-sky-200",
    },
    GAME_OVER: {
      border: "border-amber-400",
      bg: "bg-gradient-to-r from-amber-950/95 via-emerald-950/95 to-rose-950/95",
      icon: <Trophy className="h-5 w-5 text-amber-300" />,
      titleColor: "text-amber-200",
    },
  };

  const theme = styleMap[event.kind];

  return (
    <div
      key={event.id}
      className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4"
    >
      <div
        className={`animate-banner-pop flex items-center gap-3 rounded-2xl border ${theme.border} ${theme.bg} px-4 py-2.5 shadow-2xl backdrop-blur-md`}
      >
        <div className="rounded-xl bg-black/30 p-1.5">{theme.icon}</div>
        <div>
          <div className={`text-xs font-black tracking-wide ${theme.titleColor}`}>
            {event.title}
          </div>
          {event.subtitle && (
            <div className="text-[11px] text-slate-100/90">
              {event.subtitle}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
