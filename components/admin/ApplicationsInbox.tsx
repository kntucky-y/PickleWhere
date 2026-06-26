"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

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
  status: "PENDING" | "CONTACTED" | "APPROVED" | "REJECTED";
  createdAt: string;
};

const STATUSES = ["All", "PENDING", "CONTACTED", "APPROVED", "REJECTED"] as const;

const BADGE: Record<string, string> = {
  PENDING: "bg-clay-orange text-white",
  CONTACTED: "bg-surface-variant text-deep-ink",
  APPROVED: "bg-court-green text-white",
  REJECTED: "bg-error text-white",
};

export function ApplicationsInbox({ initial }: { initial: Application[] }) {
  const [apps, setApps] = useState(initial);
  const [filter, setFilter] = useState<(typeof STATUSES)[number]>("All");

  async function setStatus(id: string, status: Application["status"]) {
    try {
      await axios.patch(`/api/applications/${id}`, { status });
      setApps((a) => a.map((x) => (x._id === id ? { ...x, status } : x)));
      toast.success(`Marked ${status.toLowerCase()}.`);
    } catch {
      toast.error("Update failed.");
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this application?")) return;
    try {
      await axios.delete(`/api/applications/${id}`);
      setApps((a) => a.filter((x) => x._id !== id));
    } catch {
      toast.error("Delete failed.");
    }
  }

  const visible = apps.filter((a) => (filter === "All" ? true : a.status === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`font-label-bold text-label-bold uppercase px-4 py-1 border-2 border-deep-ink transition-colors ${
              filter === s ? "bg-deep-ink text-white" : "bg-white text-deep-ink hover:bg-surface-container"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="border-2 border-dashed border-outline p-12 text-center">
          <Icon name="inbox" className="text-5xl text-outline mb-2" />
          <p className="font-body-md text-on-surface-variant">No applications here yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((a) => (
            <div key={a._id} className="bg-surface border-2 border-deep-ink p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div>
                  <h3 className="font-headline-md text-headline-md uppercase text-deep-ink">{a.venueName}</h3>
                  <p className="font-body-md text-sm text-on-surface-variant">
                    {a.city}
                    {a.numberOfCourts ? ` · ${a.numberOfCourts} courts` : ""} · {formatDate(String(a.createdAt).slice(0, 10))}
                  </p>
                </div>
                <span className={`font-label-bold text-label-bold uppercase px-3 py-1 border-2 border-deep-ink ${BADGE[a.status]}`}>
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

              <div className="flex flex-wrap gap-2">
                <Action label="Mark Contacted" onClick={() => setStatus(a._id, "CONTACTED")} />
                <Action label="Approve" onClick={() => setStatus(a._id, "APPROVED")} primary />
                <Action label="Reject" onClick={() => setStatus(a._id, "REJECTED")} danger />
                <button onClick={() => remove(a._id)} className="ml-auto text-on-surface-variant hover:text-error" title="Delete">
                  <Icon name="delete" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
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
  const cls = primary
    ? "bg-pickle-volt text-deep-ink hover:bg-court-green hover:text-white"
    : danger
    ? "border-error text-error hover:bg-error hover:text-white"
    : "hover:bg-surface-container";
  return (
    <button
      onClick={onClick}
      className={`font-button-text text-button-text uppercase px-4 py-2 border-2 ${primary || !danger ? "border-deep-ink" : ""} transition-colors ${cls}`}
    >
      {label}
    </button>
  );
}
