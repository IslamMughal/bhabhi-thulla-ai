"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import {
  deleteFriendProfile,
  listFriends,
  upsertFriend,
} from "@/lib/db/bhabhi-db";
import { FriendProfile } from "@/types/game";
import { Edit2, Plus, Trash2, Users } from "lucide-react";

export default function FriendsPage() {
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const refresh = async () => {
    const data = await listFriends();
    setFriends(data);
  };

  useEffect(() => {
    refresh();
    const onSynced = () => {
      refresh();
    };
    window.addEventListener("bhabhi-cloud-synced", onSynced);
    return () => window.removeEventListener("bhabhi-cloud-synced", onSynced);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await upsertFriend({
      id: editingId ?? `friend-${Date.now()}`,
      name: name.trim(),
      avatar: (avatar.trim() || name.trim()[0]).toUpperCase(),
      notes: notes.trim(),
    });
    setName("");
    setAvatar("");
    setNotes("");
    setEditingId(null);
    await refresh();
  };

  const handleEdit = (f: FriendProfile) => {
    setEditingId(f.id);
    setName(f.name);
    setAvatar(f.avatar);
    setNotes(f.notes);
  };

  const handleDelete = async (id: string) => {
    await deleteFriendProfile(id);
    if (editingId === id) {
      setEditingId(null);
      setName("");
      setAvatar("");
      setNotes("");
    }
    await refresh();
  };

  return (
    <AppShell
      title="Friends"
      subtitle="Reusable profiles independent of table seating"
    >
      <div className="space-y-4">
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/90 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-amber-300" />
            {editingId ? "Edit Friend Profile" : "Add New Friend"}
          </h2>

          <div className="grid grid-cols-4 gap-2">
            <input
              type="text"
              placeholder="Friend name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="col-span-3 rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white placeholder:text-emerald-200/40"
              required
            />
            <input
              type="text"
              maxLength={2}
              placeholder="Initial"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              className="col-span-1 rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-center text-xs font-bold text-amber-300 placeholder:text-emerald-200/40"
            />
          </div>

          <input
            type="text"
            placeholder="Playing style notes (optional)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-emerald-700 bg-[#071f15] px-3 py-2 text-xs text-white placeholder:text-emerald-200/40"
          />

          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName("");
                  setAvatar("");
                  setNotes("");
                }}
                className="rounded-xl border border-emerald-700 bg-[#071f15] px-4 py-2 text-xs font-semibold text-emerald-200"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
            >
              {editingId ? "Save Changes" : "Save Friend"}
            </button>
          </div>
        </form>

        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-200/75 px-1">
            Saved Friends ({friends.length})
          </h2>
          {friends.length === 0 ? (
            <div className="rounded-2xl border border-emerald-800/60 bg-[#0b2e1f]/60 p-6 text-center text-xs text-emerald-200/75 space-y-2">
              <Users className="h-7 w-7 mx-auto text-emerald-400/70" />
              <p>No friends added yet. Add your regular card group above!</p>
            </div>
          ) : (
            friends.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-800/70 bg-[#0b2e1f]/85 p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-sm font-extrabold text-amber-300">
                    {f.avatar || f.name[0]}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {f.name}
                    </div>
                    {f.notes && (
                      <div className="text-[11px] text-emerald-200/75 truncate">
                        {f.notes}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleEdit(f)}
                    className="rounded-xl p-2 text-emerald-200 hover:bg-emerald-900/60"
                    aria-label={`Edit ${f.name}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(f.id)}
                    className="rounded-xl p-2 text-rose-300 hover:bg-rose-950/60"
                    aria-label={`Delete ${f.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <p className="text-[11px] text-emerald-200/60 px-1">
          Note: Deleting a friend profile does not alter display-name snapshots
          saved inside past game records.
        </p>
      </div>
    </AppShell>
  );
}
