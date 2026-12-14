"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  exportBackupJson,
  getAppSettings,
  importBackupJson,
  saveAppSettings,
} from "@/lib/db/bhabhi-db";
import { AppSettings, DEFAULT_RULE_CONFIG } from "@/types/game";
import { CheckCircle2, Download, Upload, BookOpen } from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>({
    id: "default",
    defaultRulesConfig: { ...DEFAULT_RULE_CONFIG },
    showStrategyHints: true,
    lastSyncedAt: null,
    userDisplayName: "You",
  });
  const [savedToast, setSavedToast] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  useEffect(() => {
    getAppSettings().then(setSettings);
  }, []);

  const handleSave = async () => {
    await saveAppSettings(settings);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bhabhi-thulla-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importBackupJson(text);
      setImportStatus(
        `Imported ${res.friendsImported} friend(s) and ${res.gamesImported} game(s).`
      );
      const latest = await getAppSettings();
      setSettings(latest);
    } catch (err) {
      setImportStatus(
        err instanceof Error ? err.message : "Failed to import backup."
      );
    }
  };

  return (
    <AppShell
      title="Settings & Rules"
      subtitle="Configurable house rules, strategy hints & local backup"
    >
      <div className="space-y-4">
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Profile &amp; Strategy</h2>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-emerald-100">
              Your Display Name
            </label>
            <input
              type="text"
              value={settings.userDisplayName}
              onChange={(e) =>
                setSettings((s) => ({ ...s, userDisplayName: e.target.value }))
              }
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
            />
          </div>

          <label className="flex items-center justify-between gap-2 text-xs text-emerald-100 cursor-pointer pt-1">
            <span>Show Advisory Strategy Hints on Your Turn</span>
            <input
              type="checkbox"
              checked={settings.showStrategyHints}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  showStrategyHints: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-amber-400"
            />
          </label>
        </section>

        {/* Configurable Open Questions (Section 16) */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">
            Configurable Local Rules (Section 16)
          </h2>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-emerald-100">
              Default Turn Direction (OQ-03)
            </label>
            <select
              value={settings.defaultRulesConfig.turnDirection}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  defaultRulesConfig: {
                    ...s.defaultRulesConfig,
                    turnDirection: e.target.value as
                      | "RIGHT_TO_LEFT"
                      | "LEFT_TO_RIGHT",
                  },
                }))
              }
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
            >
              <option value="RIGHT_TO_LEFT">
                Right-to-Left (Confirmed default)
              </option>
              <option value="LEFT_TO_RIGHT">Left-to-Right</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-emerald-100">
              Fallback Starter if Designated Starter Became Safe (OQ-05 / OQ-06)
            </label>
            <select
              value={settings.defaultRulesConfig.fallbackStarterRule}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  defaultRulesConfig: {
                    ...s.defaultRulesConfig,
                    fallbackStarterRule: e.target.value as
                      | "NEXT_ACTIVE_AFTER_DESIGNATED"
                      | "NEXT_ACTIVE_AFTER_ROUND_STARTER",
                  },
                }))
              }
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
            >
              <option value="NEXT_ACTIVE_AFTER_DESIGNATED">
                Next active player after the safe winner
              </option>
              <option value="NEXT_ACTIVE_AFTER_ROUND_STARTER">
                Next active player after previous round starter
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-emerald-100">
              Voluntary Transfer Timing Window (OQ-07)
            </label>
            <select
              value={settings.defaultRulesConfig.transferTiming}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  defaultRulesConfig: {
                    ...s.defaultRulesConfig,
                    transferTiming: e.target.value as
                      | "ANY_PRE_ROUND"
                      | "AFTER_PILE_PICKUP_ONLY",
                  },
                }))
              }
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
            >
              <option value="ANY_PRE_ROUND">
                Any pre-round pause (Confirmed)
              </option>
              <option value="AFTER_PILE_PICKUP_ONLY">
                Only after a Thulla pile pickup
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-emerald-100">
              Max Completed Transfers per Pre-Round Window (OQ-08)
            </label>
            <select
              value={settings.defaultRulesConfig.maxTransfersPerPreRound}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  defaultRulesConfig: {
                    ...s.defaultRulesConfig,
                    maxTransfersPerPreRound: Number(e.target.value),
                  },
                }))
              }
              className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white"
            >
              <option value={1}>1 transfer per pre-round (Recommended)</option>
              <option value={99}>Multiple transfers allowed</option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            <CheckCircle2 className="h-4 w-4" />
            {savedToast ? "Settings Saved!" : "Save Settings"}
          </button>
        </section>

        {/* Backup & Restore */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Local Backup &amp; Sync</h2>
          <p className="text-xs text-emerald-200/75">
            All games and friends are saved offline in IndexedDB. Export JSON
            anytime to back up or transfer devices.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-[#071f15] py-2.5 text-xs font-bold text-emerald-100"
            >
              <Download className="h-4 w-4" />
              Export Backup
            </button>
            <label className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-[#071f15] py-2.5 text-xs font-bold text-emerald-100 cursor-pointer">
              <Upload className="h-4 w-4" />
              Import Backup
              <input
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </label>
          </div>
          {importStatus && (
            <p className="text-xs text-amber-200 font-semibold">
              {importStatus}
            </p>
          )}
        </section>

        {/* Confirmed Rules Quick Reference */}
        <section className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/75 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
            <BookOpen className="h-4 w-4 text-amber-300" />
            <span>Confirmed Rules Summary</span>
          </div>
          <ul className="space-y-1 text-[11px] text-emerald-100/80 list-disc pl-4">
            <li>Rank order (strongest to weakest): A, K, Q, J, 10..2.</li>
            <li>
              Round 1: Ace of Spades starts, Spades priority, no Thulla awarded;
              all Round 1 cards go to waste.
            </li>
            <li>
              Normal round: must follow required suit if holding one; first
              off-suit play triggers Thulla and ends the round immediately.
            </li>
            <li>
              Thulla recipient takes the entire round pile and starts next
              round.
            </li>
            <li>
              Last-card safety is finalized only after round resolution (a
              same-round Thulla keeps that player active).
            </li>
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
