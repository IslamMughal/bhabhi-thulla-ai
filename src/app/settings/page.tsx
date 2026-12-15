"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  exportBackupJson,
  getAppSettings,
  importBackupJson,
  saveAppSettings,
} from "@/lib/db/bhabhi-db";
import {
  checkCloudDbStatus,
  CloudStatusResponse,
  generatePrivateSyncKey,
  syncWithCloud,
} from "@/lib/sync/cloud-sync";
import {
  AppSettings,
  DEFAULT_RULE_CONFIG,
  SyncConflict,
} from "@/types/game";
import {
  CheckCircle2,
  Download,
  Upload,
  BookOpen,
  Cloud,
  Copy,
  RefreshCw,
  KeyRound,
  AlertTriangle,
} from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>({
    id: "default",
    defaultRulesConfig: { ...DEFAULT_RULE_CONFIG },
    showStrategyHints: true,
    lastSyncedAt: null,
    userDisplayName: "You",
    cloudSyncKey: "",
    pendingSync: false,
    lastSyncError: null,
  });
  const [savedToast, setSavedToast] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudStatusResponse | null>(
    null
  );
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    getAppSettings().then(setSettings);
    checkCloudDbStatus().then(setCloudStatus);
  }, []);

  const handleSave = async () => {
    await saveAppSettings(settings);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleGenerateKey = async () => {
    const newKey = generatePrivateSyncKey();
    const updated = { ...settings, cloudSyncKey: newKey };
    setSettings(updated);
    await saveAppSettings(updated);
  };

  const handleCopyKey = async () => {
    if (!settings.cloudSyncKey) return;
    await navigator.clipboard.writeText(settings.cloudSyncKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 1800);
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setSyncMessage(null);
    setConflicts([]);
    await saveAppSettings(settings);

    const res = await syncWithCloud(settings.cloudSyncKey);
    setSyncing(false);

    if (res.ok) {
      const refreshed = await getAppSettings();
      setSettings(refreshed);
      setConflicts(res.conflicts ?? []);
      setSyncMessage(
        `Synced ${res.friendsCount ?? 0} friend(s) and ${
          res.gamesCount ?? 0
        } game(s) with Neon Postgres.`
      );
    } else {
      setSyncMessage(res.error ?? "Cloud sync failed.");
    }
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
      subtitle="Cloud storage sync, configurable house rules & backup"
    >
      <div className="space-y-4">
        {/* Cloud Storage Sync Section */}
        <section className="rounded-2xl border border-amber-400/35 bg-[#0b2e1f]/95 p-4 space-y-3 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-amber-300" />
              <h2 className="text-sm font-bold text-white">
                Free Cloud Database Sync (Neon Postgres)
              </h2>
            </div>
            {cloudStatus && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  cloudStatus.connected
                    ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
                }`}
              >
                {cloudStatus.connected
                  ? "Connected"
                  : cloudStatus.configured
                    ? "Unreachable"
                    : "Setup Needed"}
              </span>
            )}
          </div>

          <p className="text-xs text-emerald-100/80">
            Save your friends, game history, and statistics to free cloud
            PostgreSQL (Neon) and share them across your laptop and phone using
            one private Sync Key.
          </p>

          {cloudStatus && !cloudStatus.configured && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] text-amber-100 space-y-1">
              <div className="font-bold text-amber-200">
                Server Database Not Attached Yet
              </div>
              <p>
                In your Vercel Dashboard project, open{" "}
                <strong>Storage → Connect Store / Marketplace → Neon</strong>{" "}
                (Free plan) to auto-inject <code>DATABASE_URL</code>, then
                redeploy.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-emerald-100">
              Private Cloud Sync Key (8+ characters — use same key on all
              devices)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="e.g. BT-XXXX-XXXX or your secret passphrase"
                value={settings.cloudSyncKey ?? ""}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, cloudSyncKey: e.target.value }))
                }
                className="flex-1 rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs font-mono text-white placeholder:text-emerald-200/40"
              />
              <button
                type="button"
                onClick={handleGenerateKey}
                title="Generate random Sync Key"
                className="rounded-xl border border-emerald-600 bg-[#071f15] px-2.5 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-950"
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleCopyKey}
                disabled={!settings.cloudSyncKey}
                title="Copy Sync Key"
                className="rounded-xl border border-emerald-600 bg-[#071f15] px-2.5 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-950 disabled:opacity-40"
              >
                {copiedKey ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-200/75">
            <span>
              Last synced:{" "}
              <strong className="text-white">
                {settings.lastSyncedAt
                  ? new Date(settings.lastSyncedAt).toLocaleString()
                  : "Never"}
              </strong>
            </span>
            {settings.pendingSync && (
              <span className="text-amber-300 font-semibold">
                Pending changes
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={syncing || (settings.cloudSyncKey?.trim().length ?? 0) < 8}
            onClick={handleSyncNow}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing with Cloud..." : "Save Key & Sync Now"}
          </button>

          {syncMessage && (
            <p className="text-xs font-semibold text-amber-200">
              {syncMessage}
            </p>
          )}

          {conflicts.length > 0 && (
            <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 p-2.5 text-[11px] text-amber-100 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                {conflicts.length} Sync Conflict(s) Detected
              </div>
              {conflicts.map((c) => (
                <p key={c.id}>
                  Game {c.id}: {c.reason} (Local {c.localEventCount} events vs
                  Cloud {c.cloudEventCount} events)
                </p>
              ))}
            </div>
          )}
        </section>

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
          <h2 className="text-sm font-bold text-white">JSON File Backup</h2>
          <p className="text-xs text-emerald-200/75">
            All games and friends are also saved offline in IndexedDB. Export
            JSON anytime for manual backup.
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
