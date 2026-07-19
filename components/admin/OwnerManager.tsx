"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";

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
 * passwords here, they only view/disable/remove existing owners.
 */
export function OwnerManager({ initial }: { initial: Owner[] }) {
  const router = useRouter();
  const [owners, setOwners] = useState(initial);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const visible = q
    ? owners.filter((o) =>
        [o.name, o.email, o.courtId?.name].some((v) => v?.toLowerCase().includes(q))
      )
    : owners;

  async function toggleActive(o: Owner) {
    const disabling = o.isActive;
    try {
      await axios.patch(`/api/owners/${o._id}`, { isActive: !o.isActive });
      setOwners((os) => os.map((x) => (x._id === o._id ? { ...x, isActive: !o.isActive } : x)));
      toast.success(
        disabling
          ? "Owner disabled — their court is now discovery-only."
          : "Owner re-enabled. Re-open online booking from the court's profile."
      );
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Update failed.");
    }
  }

  // Archive, not delete: the account is kept so existing bookings and payments
  // still resolve. It leaves this list and can be restored by an admin.
  async function archive(o: Owner) {
    if (
      !confirm(
        `Archive owner ${o.name}?\n\nTheir account is kept for the record but they lose access, ` +
          `and ${o.courtId?.name ?? "their court"} becomes discovery-only (no online booking).`
      )
    )
      return;
    try {
      await axios.delete(`/api/owners/${o._id}`);
      setOwners((os) => os.filter((x) => x._id !== o._id));
      toast.success("Owner archived — their court is now discovery-only.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Archive failed.");
    }
  }

  return (
    <div className="space-y-3">
      <p className="font-body-md text-sm text-on-surface-variant rounded-xl border-2 border-dashed border-outline-variant p-3">
        <Icon name="info" className="text-court-green align-middle mr-1" /> Owners create their own
        accounts via the invite link sent when you approve their{" "}
        <a href="/admin/applications" className="text-court-green underline">application</a>.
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
            <div className="flex items-center gap-2">
              <button
                onClick={() => toggleActive(o)}
                className={`font-label-bold text-[10px] uppercase rounded-full px-2.5 py-1 ${o.isActive ? "bg-court-green-fixed text-white" : "bg-surface-variant text-deep-ink"}`}
              >
                {o.isActive ? "Active" : "Disabled"}
              </button>
              <button onClick={() => archive(o)} className="text-error" aria-label="Archive owner" title="Archive owner">
                <Icon name="archive" />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
