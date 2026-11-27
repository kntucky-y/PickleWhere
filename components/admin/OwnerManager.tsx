"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { useConfirm } from "@/components/shared/ui/ConfirmDialog";
import { buttonClass } from "@/components/shared/ui/Button";
import { StatusBadge, ownerStatus } from "@/components/admin/StatusBadge";

type Owner = {
  _id: string;
  name: string;
  email: string;
  isActive: boolean;
  courtId?: { _id: string; name: string } | null;
};

/**
 * Manage-only owners list. Owner accounts are created by owners themselves via
 * the one-time invite link sent on application approval — admins don't set
 * passwords here, they only view / disable / remove existing owners.
 *
 * Disabling or removing an owner only revokes their OPERATOR access; the same
 * person keeps their player account and can still book courts.
 */
export function OwnerManager({
  initial,
  archived = [],
}: {
  initial: Owner[];
  archived?: Owner[];
}) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [owners, setOwners] = useState(initial);
  const [archivedOwners, setArchivedOwners] = useState(archived);
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const visible = q
    ? owners.filter((o) =>
        [o.name, o.email, o.courtId?.name].some((v) => v?.toLowerCase().includes(q))
      )
    : owners;

  // Suspending has knock-on effects the old one-click pill never mentioned:
  // the owner's courts stop taking online bookings and stay off after a restore.
  async function toggleActive(o: Owner) {
    const disabling = o.isActive;
    if (disabling) {
      const ok = await confirm({
        title: `Suspend ${o.name}'s access?`,
        description:
          `They can't sign in to manage ${o.courtId?.name ?? "their court"}, and their courts stop taking online bookings ` +
          `(they stay listed, as discovery only). Their player account still works. Restoring access later doesn't ` +
          `turn online booking back on by itself. We email them either way.`,
        confirmLabel: "Suspend access",
        tone: "danger",
      });
      if (ok === null) return;
    }
    try {
      await axios.patch(`/api/owners/${o._id}`, { isActive: !o.isActive });
      setOwners((os) => os.map((x) => (x._id === o._id ? { ...x, isActive: !o.isActive } : x)));
      toast.success(
        disabling
          ? "Operator access suspended — their court is now discovery-only. Their player account still works."
          : "Owner re-enabled. Re-open online booking from the court's profile."
      );
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Update failed.");
    }
  }

  // Remove = revoke operator access only. The account is DEMOTED to a player
  // (not deleted/archived), so they keep their player login and can still book;
  // the court is detached and becomes discovery-only, ready to reassign.
  async function removeOwner(o: Owner) {
    const ok = await confirm({
      title: `Remove ${o.name} as a court owner?`,
      description:
        `They keep their player account and can still book courts — they only lose operator access, ` +
        `and ${o.courtId?.name ?? "their court"} becomes unclaimed (discovery-only). We email them to say so.`,
      confirmLabel: "Remove owner",
      tone: "danger",
    });
    if (ok === null) return;
    try {
      await axios.delete(`/api/owners/${o._id}`);
      setOwners((os) => os.filter((x) => x._id !== o._id));
      toast.success("Owner removed — their player account is kept; the court is now unclaimed.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Remove failed.");
    }
  }

  // Restore a previously-archived owner (legacy soft-deletes) back to the list.
  async function restore(o: Owner) {
    try {
      await axios.patch(`/api/owners/${o._id}`, { isArchived: false, isActive: true });
      setArchivedOwners((os) => os.filter((x) => x._id !== o._id));
      setOwners((os) => [...os, { ...o, isActive: true }]);
      toast.success("Owner restored. Re-open online booking from the court's profile.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Restore failed.");
    }
  }

  return (
    <div className="space-y-3">
      <p className="font-body-md text-sm text-on-surface-variant rounded-xl border-2 border-dashed border-outline-variant p-3">
        <Icon name="info" className="text-court-green align-middle mr-1" /> Owners create their own
        accounts via the invite link sent when you approve their{" "}
        <a href="/admin/applications" className="text-court-green underline">application</a>. Removing
        an owner only revokes operator access — they keep their player account.
      </p>

      {owners.length > 0 && (
        <div className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2.5">
          <Icon name="search" className="text-on-surface-variant" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search owners by name, email, or court…"
            className="w-full bg-transparent border-none focus:ring-0 outline-none font-body-md text-body-md"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear search" className="text-on-surface-variant hover:text-deep-ink">
              <Icon name="close" className="text-base" />
            </button>
          )}
        </div>
      )}

      {owners.length === 0 ? (
        <p className="font-body-md text-on-surface-variant rounded-2xl border-2 border-dashed border-outline-variant p-6 text-center">
          No owners yet — approve an application to onboard one.
        </p>
      ) : visible.length === 0 ? (
        <p className="font-body-md text-on-surface-variant rounded-2xl border-2 border-dashed border-outline-variant p-6 text-center">
          No owners match &ldquo;{query}&rdquo;.
        </p>
      ) : (
        visible.map((o) => (
          <div key={o._id} className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-headline-md text-[16px] uppercase">{o.name}</div>
              <div className="font-body-md text-sm text-on-surface-variant">{o.email}</div>
              <div className="font-label-bold text-label-bold text-court-green uppercase mt-1">
                {o.courtId?.name ?? "No court linked"}
              </div>
            </div>
            {/* Status is a read-only label; what you can do sits beside it as buttons.
                The status pill used to BE the suspend toggle. */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <StatusBadge status={ownerStatus(o.isActive)} />
              <button onClick={() => toggleActive(o)} className={buttonClass("outline", "sm")}>
                <Icon name={o.isActive ? "lock" : "lock_reset"} className="text-base" />
                {o.isActive ? "Suspend access" : "Restore access"}
              </button>
              <button onClick={() => removeOwner(o)} className={buttonClass("dangerOutline", "sm")}>
                Remove owner
              </button>
            </div>
          </div>
        ))
      )}

      {/* Archived (former) owners — legacy soft-deletes, restorable. */}
      {archivedOwners.length > 0 && (
        <div className="pt-2">
          <button
            onClick={() => setShowArchived((s) => !s)}
            className="flex items-center gap-1 font-label-bold text-label-bold uppercase text-on-surface-variant hover:text-deep-ink"
          >
            <Icon name={showArchived ? "expand_more" : "chevron_right"} className="text-base" />
            Archived owners ({archivedOwners.length})
          </button>
          {showArchived && (
            <div className="space-y-3 mt-3">
              {archivedOwners.map((o) => (
                <div key={o._id} className="bg-surface-container border border-outline-variant rounded-2xl p-4 flex items-center justify-between gap-4 opacity-90">
                  <div>
                    <div className="font-headline-md text-[16px] uppercase text-on-surface-variant">{o.name}</div>
                    <div className="font-body-md text-sm text-on-surface-variant">{o.email}</div>
                    <div className="font-label-bold text-label-bold text-on-surface-variant uppercase mt-1">
                      {o.courtId?.name ?? "No court linked"} · Archived
                    </div>
                  </div>
                  <button
                    onClick={() => restore(o)}
                    className="inline-flex items-center gap-1 font-label-bold text-label-bold uppercase rounded-full px-3 py-1.5 border border-court-green text-court-green hover:bg-court-green-fixed hover:text-white transition-colors"
                  >
                    <Icon name="unarchive" className="text-sm" /> Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
