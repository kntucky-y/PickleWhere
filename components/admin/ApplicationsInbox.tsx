"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import { CourtDTO } from "@/types";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { buttonClass } from "@/components/shared/ui/Button";
import { useConfirm } from "@/components/shared/ui/ConfirmDialog";
import { CourtPicker } from "@/components/admin/CourtPicker";

type Application = {
  _id: string;
  venueName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  numberOfCourts?: number;
  message?: string;
  documents?: string[];
  status: "PENDING" | "CONTACTED" | "APPROVED" | "REJECTED" | "ONBOARDED";
  courtId?: string | { _id: string } | null;
  createdAt: string;
  isArchived?: boolean;
};

const STATUSES = ["All", "PENDING", "CONTACTED", "APPROVED", "ONBOARDED", "REJECTED", "Archived"] as const;

const BADGE: Record<string, string> = {
  PENDING: "bg-clay-orange text-white",
  CONTACTED: "bg-surface-variant text-deep-ink",
  APPROVED: "bg-pickle-volt text-deep-ink-fixed",
  ONBOARDED: "bg-court-green-fixed text-white",
  REJECTED: "bg-error-fixed text-white",
};

export function ApplicationsInbox({
  initial,
  archived = [],
  unclaimedCourts,
}: {
  initial: Application[];
  archived?: Application[];
  unclaimedCourts: CourtDTO[];
}) {
  const [confirm, confirmDialog] = useConfirm();
  const [apps, setApps] = useState(initial);
  const [archivedApps, setArchivedApps] = useState(archived);
  const [filter, setFilter] = useState<(typeof STATUSES)[number]>("All");
  // Which application's approve panel is open, plus the chosen assignment.
  const [approving, setApproving] = useState<string | null>(null);
  const [mode, setMode] = useState<"create" | "existing">("create");
  const [courtId, setCourtId] = useState<string>(unclaimedCourts[0]?._id ?? "");
  const [busy, setBusy] = useState(false);

  function patch(id: string, body: any) {
    return axios.patch(`/api/applications/${id}`, body);
  }

  async function setStatus(id: string, status: Application["status"]) {
    try {
      await patch(id, { status });
      setApps((a) => a.map((x) => (x._id === id ? { ...x, status } : x)));
      toast.success(`Marked ${status.toLowerCase()}.`);
    } catch {
      toast.error("Update failed.");
    }
  }

  async function reject(id: string) {
    const reason = await confirm({
      title: "Reject this application?",
      description: "The applicant is emailed that their venue wasn't approved.",
      confirmLabel: "Reject",
      tone: "danger",
      reason: { label: "Reason (optional)", placeholder: "Included in the email to the applicant." },
    });
    if (reason === null) return;
    try {
      await patch(id, { status: "REJECTED", reason: reason || undefined });
      setApps((a) => a.map((x) => (x._id === id ? { ...x, status: "REJECTED" } : x)));
      toast.success("Rejected — applicant emailed.");
    } catch {
      toast.error("Update failed.");
    }
  }

  async function confirmApprove(id: string) {
    setBusy(true);
    try {
      const body = mode === "create" ? { status: "APPROVED", createCourt: true } : { status: "APPROVED", courtId };
      await patch(id, body);
      setApps((a) => a.map((x) => (x._id === id ? { ...x, status: "APPROVED" } : x)));
      setApproving(null);
      toast.success("Approved — owner invite emailed.");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Approve failed.");
    } finally {
      setBusy(false);
    }
  }

  async function resend(app: Application) {
    const cid = typeof app.courtId === "object" ? app.courtId?._id : app.courtId;
    if (!cid) return toast.error("No court assigned to resend.");
    try {
      await patch(app._id, { status: "APPROVED", courtId: cid });
      toast.success("Invite resent.");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not resend.");
    }
  }

  // Archive, not delete: the application and its proof-of-ownership documents
  // are the record that a venue was vetted, so they stay on file.
  async function archive(id: string) {
    const ok = await confirm({
      title: "Archive this application?",
      description: "It leaves the inbox but stays on file, documents included. You can restore it from Archived.",
      confirmLabel: "Archive",
    });
    if (ok === null) return;
    try {
      await axios.delete(`/api/applications/${id}`);
      const removed = apps.find((x) => x._id === id);
      setApps((a) => a.filter((x) => x._id !== id));
      if (removed) setArchivedApps((a) => [{ ...removed, isArchived: true }, ...a]);
      toast.success("Application archived.");
    } catch {
      toast.error("Archive failed.");
    }
  }

  // Restore a soft-deleted application back into the inbox.
  async function restore(id: string) {
    try {
      await patch(id, { isArchived: false });
      const restored = archivedApps.find((x) => x._id === id);
      setArchivedApps((a) => a.filter((x) => x._id !== id));
      if (restored) setApps((a) => [{ ...restored, isArchived: false }, ...a]);
      toast.success("Application restored to the inbox.");
    } catch {
      toast.error("Restore failed.");
    }
  }

  const isArchivedView = filter === "Archived";
  const visible = isArchivedView
    ? archivedApps
    : apps.filter((a) => (filter === "All" ? true : a.status === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`font-label-bold text-label-bold uppercase px-4 py-1.5 rounded-full border transition-colors ${
              filter === s ? "bg-deep-ink-fixed text-white border-deep-ink" : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
            }`}
          >
            {s}
            {s === "Archived" && archivedApps.length > 0 ? ` (${archivedApps.length})` : ""}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-12 text-center">
          <Icon name="inbox" className="text-5xl text-on-surface-variant mb-2" />
          <p className="font-body-md text-on-surface-variant">No applications here yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((a) => (
            <div key={a._id} className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="font-headline-md text-headline-md uppercase text-deep-ink">{a.venueName}</h3>
                  <p className="font-body-md text-sm text-on-surface-variant">
                    {a.city}
                    {a.numberOfCourts ? ` · ${a.numberOfCourts} courts` : ""} · {formatDate(String(a.createdAt).slice(0, 10))}
                  </p>
                </div>
                <span className={`font-label-bold text-label-bold uppercase rounded-full px-3 py-1 ${BADGE[a.status]}`}>
                  {a.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-body-md text-body-md mb-4">
                <Detail icon="person" value={a.contactName} />
                <Detail icon="mail" value={<a href={`mailto:${a.email}`} className="text-court-green underline">{a.email}</a>} />
                <Detail icon="call" value={<a href={`tel:${a.phone}`} className="text-court-green underline">{a.phone}</a>} />
                {a.address && <Detail icon="location_on" value={a.address} />}
              </div>
              {a.message && (
                <p className="font-body-md text-body-md text-on-surface-variant border-l-4 border-surface-variant pl-3 mb-4">
                  {a.message}
                </p>
              )}
              {a.documents && a.documents.length > 0 && (
                <div className="mb-4">
                  <p className="font-label-bold text-label-bold uppercase text-deep-ink mb-2">Proof of ownership</p>
                  <div className="flex flex-wrap gap-2">
                    {a.documents.map((url, i) => (
                      <a
                        key={i}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-outline-variant px-3 py-1 font-body-md text-sm text-court-green underline hover:bg-surface-container transition-colors"
                      >
                        <Icon name="description" className="text-base" /> Document {i + 1}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Archived view: only offer Restore (documents/details stay visible above). */}
              {isArchivedView ? (
                <div className="flex items-center gap-2">
                  <span className="font-label-bold text-label-bold uppercase text-on-surface-variant">Archived</span>
                  <button
                    onClick={() => restore(a._id)}
                    className="ml-auto inline-flex items-center gap-1 font-label-bold text-label-bold uppercase rounded-full px-3 py-1.5 border border-court-green text-court-green hover:bg-court-green-fixed hover:text-white transition-colors"
                  >
                    <Icon name="unarchive" className="text-sm" /> Restore
                  </button>
                </div>
              ) : approving === a._id ? (
                <div className="border border-outline-variant rounded-xl bg-surface-container-low p-4 space-y-3">
                  <p className="font-label-bold text-label-bold uppercase">Assign a court</p>
                  <label className="flex items-center gap-2 font-body-md text-body-md">
                    <input type="radio" checked={mode === "create"} onChange={() => setMode("create")} />
                    Create a new court from this application
                  </label>
                  <label className="flex items-start gap-2 font-body-md text-body-md">
                    <input
                      type="radio"
                      checked={mode === "existing"}
                      onChange={() => setMode("existing")}
                      disabled={unclaimedCourts.length === 0}
                      className="mt-1"
                    />
                    <span className="flex-1">
                      Assign an existing unclaimed court
                      {unclaimedCourts.length === 0 ? (
                        <span className="block text-xs text-on-surface-variant">(none available)</span>
                      ) : (
                        <CourtPicker
                          courts={unclaimedCourts}
                          value={courtId}
                          onChange={setCourtId}
                          disabled={mode !== "existing"}
                        />
                      )}
                    </span>
                  </label>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => confirmApprove(a._id)}
                      disabled={busy || (mode === "existing" && !courtId)}
                      className={buttonClass("accent", "sm")}
                    >
                      {busy ? (
                        <>
                          <Spinner /> Sending…
                        </>
                      ) : (
                        "Confirm & Send Invite"
                      )}
                    </button>
                    <button
                      onClick={() => setApproving(null)}
                      className={buttonClass("outline", "sm")}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 items-center">
                  {(a.status === "PENDING" || a.status === "CONTACTED") && (
                    <>
                      {a.status === "PENDING" && (
                        <Action label="Mark Contacted" onClick={() => setStatus(a._id, "CONTACTED")} />
                      )}
                      <Action label="Approve" onClick={() => { setMode("create"); setApproving(a._id); }} primary />
                      <Action label="Reject" onClick={() => reject(a._id)} danger />
                    </>
                  )}
                  {a.status === "APPROVED" && (
                    <>
                      <span className="font-label-bold text-label-bold uppercase text-court-green flex items-center gap-1">
                        <Icon name="mail" className="text-base" /> Invite sent
                      </span>
                      <Action label="Resend Invite" onClick={() => resend(a)} />
                    </>
                  )}
                  {a.status === "ONBOARDED" && (
                    <span className="font-label-bold text-label-bold uppercase text-court-green flex items-center gap-1">
                      <Icon name="check_circle" className="text-base" fill /> Owner active
                    </span>
                  )}
                  <button
                    onClick={() => archive(a._id)}
                    title="Archive"
                    aria-label="Archive application"
                    className="ml-auto inline-flex items-center justify-center w-10 h-10 -my-1 rounded-full text-on-surface-variant hover:text-error hover:bg-surface-container transition-colors"
                  >
                    <Icon name="archive" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {confirmDialog}
    </div>
  );
}

function Detail({ icon, value }: { icon: string; value: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <Icon name={icon} className="text-court-green text-base" /> {value}
    </span>
  );
}

function Action({
  label,
  onClick,
  primary,
  danger,
}: {
  label: string;
  onClick: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  const variant = primary ? "accent" : danger ? "dangerOutline" : "outline";
  return (
    <button onClick={onClick} className={buttonClass(variant, "sm")}>
      {label}
    </button>
  );
}
