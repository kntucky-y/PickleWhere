import formData from "form-data";
import Mailgun from "mailgun.js";
import { env, isMailgunConfigured } from "./env";

const mailgun = new Mailgun(formData);
const mg = isMailgunConfigured
  ? mailgun.client({ username: "api", key: env.MAILGUN_API_KEY })
  : null;

const FROM = `PickleWhere <noreply@${env.MAILGUN_DOMAIN || "picklewhere.ph"}>`;
const SITE = env.NEXTAUTH_URL || "https://picklewhere.vercel.app";

async function send(to: string, subject: string, html: string) {
  if (!mg) {
    // Stub: log instead of sending until Mailgun keys are configured. Returns
    // the rendered html too, which is handy for tests / local previews.
    console.log(`[mailgun:stub] → ${to} | ${subject}`);
    return { stubbed: true as const, html };
  }
  const res = await mg.messages.create(env.MAILGUN_DOMAIN, { from: FROM, to: [to], subject, html });
  // Log every accepted send. Without this a "I never got the email" report is
  // undiagnosable from the server logs — you can't tell whether it was never
  // attempted, rejected by Mailgun, or delivered and sitting in a spam folder.
  console.log(`[mailgun] → ${to} | ${subject} | ${(res as { id?: string })?.id ?? "queued"}`);
  return res;
}

/* ------------------------------------------------------------------ *
 * Branded HTML email toolkit. Email clients need table layout + inline
 * styles (no external CSS / web fonts), so everything is built from these
 * small helpers using the PickleWhere palette. All user-supplied values must
 * go through esc() to avoid breaking layout / HTML injection into the message.
 * ------------------------------------------------------------------ */
const C = {
  green: "#08502B",
  volt: "#B5DD3F",
  ink: "#16223D",
  paper: "#FBFCF8",
  lime: "#EEF7D4",
  muted: "#5B6660",
  line: "#DCE3DA",
  white: "#ffffff",
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(opts: { title: string; preheader?: string; body: string }): string {
  const { title, preheader = "", body } = opts;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="color-scheme" content="light only"/>
<title>${esc(title)}</title>
</head>
<body style="margin:0;padding:0;background:${C.paper};font-family:${FONT};color:${C.ink};-webkit-font-smoothing:antialiased;">
  <span style="display:none!important;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper};">
    <tr><td align="center" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
        <tr><td style="background:${C.green};border-radius:16px 16px 0 0;padding:22px 28px;">
          <span style="font-size:22px;font-weight:800;letter-spacing:-0.5px;color:${C.white};text-transform:uppercase;">Pickle<span style="color:${C.volt};">Where</span></span>
        </td></tr>
        <tr><td style="background:${C.white};border:1px solid ${C.line};border-top:none;border-radius:0 0 16px 16px;padding:32px 28px;">
          ${body}
        </td></tr>
        <tr><td style="padding:20px 28px 4px;text-align:center;color:${C.muted};font-size:12px;line-height:1.7;">
          PickleWhere — find &amp; book pickleball courts in Metro Cebu.<br/>
          <a href="${SITE}" style="color:${C.green};text-decoration:none;font-weight:600;">${esc(SITE.replace(/^https?:\/\//, ""))}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

const h1 = (t: string) =>
  `<h1 style="margin:0 0 8px;font-size:22px;line-height:1.25;font-weight:800;text-transform:uppercase;color:${C.ink};">${esc(t)}</h1>`;
// `p()` allows a small set of pre-escaped inline HTML (e.g. <strong>), so pass
// already-escaped user values wrapped in tags here.
const p = (html: string) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:${C.ink};">${html}</p>`;
const strong = (t: string) => `<strong style="color:${C.green};">${esc(t)}</strong>`;

function detailTable(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border:1px solid ${C.line};border-radius:12px;overflow:hidden;">
    ${rows
      .map(
        ([k, v], i) => `<tr style="background:${i % 2 ? C.paper : C.white};">
      <td style="padding:12px 16px;font-size:12px;color:${C.muted};text-transform:uppercase;letter-spacing:0.5px;white-space:nowrap;vertical-align:top;">${esc(k)}</td>
      <td style="padding:12px 16px;font-size:15px;font-weight:700;color:${C.ink};text-align:right;">${esc(v)}</td>
    </tr>`
      )
      .join("")}
  </table>`;
}

function button(label: string, url: string): string {
  // align="center" + margin auto centers the CTA across email clients (incl. Outlook).
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:4px auto 20px;"><tr>
    <td style="border-radius:999px;background:${C.volt};text-align:center;">
      <a href="${url}" style="display:inline-block;padding:14px 30px;font-size:14px;font-weight:800;letter-spacing:0.5px;text-transform:uppercase;color:${C.ink};text-decoration:none;border-radius:999px;">${esc(label)}</a>
    </td></tr></table>`;
}

function badge(text: string, opts?: { big?: boolean }): string {
  const big = opts?.big;
  const size = big ? "font-size:30px;letter-spacing:8px;padding:14px 26px;" : "font-size:18px;letter-spacing:2px;padding:10px 18px;";
  // The big variant (OTP code) is centered; the small ref badge flows with the text.
  const align = big ? "text-align:center;" : "";
  return `<div style="margin:0 0 20px;${align}"><span style="display:inline-block;background:${C.lime};color:${C.green};font-weight:800;border-radius:12px;${size}">${esc(text)}</span></div>`;
}

function note(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;background:${C.lime};border-radius:12px;"><tr>
    <td style="padding:14px 16px;font-size:14px;line-height:1.6;color:${C.green};">${html}</td></tr></table>`;
}

/* ------------------------------ Emails ------------------------------ */

/** Sent once the booker submits their GCash payment (pending verification). */
/**
 * Sent the moment the booking form is submitted — BEFORE payment.
 *
 * Always goes to the email typed into the booking form, never a session address:
 * most bookings are made by guests who never sign in, and they still need their
 * reference. Previously nothing was sent until the GCash proof was uploaded, so
 * anyone who stopped at checkout got no record of their booking at all.
 */
export async function sendBookingPlaced(params: {
  to: string;
  playerName: string;
  courtName: string;
  unitLabel?: string;
  date: string;
  time: string;
  amount: string;
  bookingRef: string;
}) {
  const { to, playerName, courtName, unitLabel, date, time, amount, bookingRef } = params;
  const rows: [string, string][] = [
    ["Court", unitLabel ? `${courtName} · ${unitLabel}` : courtName],
    ["Date", date],
    ["Time", time],
    ["Amount due", amount],
  ];
  return send(
    to,
    `Booking placed — ${courtName} (${bookingRef})`,
    layout({
      title: "Booking placed",
      preheader: `Your ${courtName} booking ${bookingRef} is held — send payment to confirm it.`,
      body:
        h1("Booking placed") +
        p(`Hi ${strong(playerName)}, we've got your booking. Keep this reference — it's how you look the booking up later:`) +
        badge(bookingRef) +
        detailTable(rows) +
        note(
          `<strong>Not confirmed yet.</strong> Send your payment and upload the proof to secure this slot. ` +
            `Slots go to the first booking whose payment is verified, so don't leave it too long.`
        ) +
        button("Complete payment", `${SITE}/booking/${encodeURIComponent(bookingRef)}`),
    })
  );
}

export async function sendBookingReceived(params: {
  to: string;
  playerName: string;
  courtName: string;
  unitLabel?: string;
  date: string;
  time: string;
  amount: string;
  bookingRef: string;
}) {
  const { to, playerName, courtName, unitLabel, date, time, amount, bookingRef } = params;
  const rows: [string, string][] = [
    ["Court", unitLabel ? `${courtName} · ${unitLabel}` : courtName],
    ["Date", date],
    ["Time", time],
    ["Amount", amount],
  ];
  return send(
    to,
    `Booking received — ${courtName}`,
    layout({
      title: "Booking received",
      preheader: `We got your ${courtName} booking (${bookingRef}) — pending payment verification.`,
      body:
        h1("Booking received") +
        p(`Hi ${strong(playerName)}, thanks! We've received your booking and your GCash payment. Keep your reference handy:`) +
        badge(bookingRef) +
        detailTable(rows) +
        note(
          `<strong>Pending verification:</strong> the court will review your payment shortly. ` +
            `Your booking is confirmed once it's approved — we'll email you then.`
        ) +
        button("View my booking", `${SITE}/booking/${encodeURIComponent(bookingRef)}`),
    })
  );
}

/** Sent after the operator verifies payment (booking confirmed). */
export async function sendBookingConfirmation(params: {
  to: string;
  playerName: string;
  courtName: string;
  date: string;
  time: string;
  bookingRef: string;
  amount?: string;
}) {
  const { to, playerName, courtName, date, time, bookingRef, amount } = params;
  const rows: [string, string][] = [
    ["Court", courtName],
    ["Date", date],
    ["Time", time],
  ];
  if (amount) rows.push(["Amount", amount]);
  return send(
    to,
    `Booking confirmed — ${courtName}`,
    layout({
      title: "Booking confirmed",
      preheader: `You're all set at ${courtName} — ${date}, ${time}.`,
      body:
        h1("You're confirmed!") +
        p(`Hi ${strong(playerName)}, your payment is verified and your booking at ${strong(courtName)} is locked in.`) +
        badge(bookingRef) +
        detailTable(rows) +
        p(`See you on the court!`) +
        button("View my booking", `${SITE}/booking/${encodeURIComponent(bookingRef)}`),
    })
  );
}

export async function sendPaymentRejected(params: {
  to: string;
  playerName: string;
  courtName: string;
  bookingRef: string;
  reason?: string;
}) {
  const { to, playerName, courtName, bookingRef, reason } = params;
  return send(
    to,
    `Payment issue — ${courtName} booking`,
    layout({
      title: "Payment could not be verified",
      preheader: `We couldn't verify the payment for booking ${bookingRef}.`,
      body:
        h1("Payment not verified") +
        p(`Hi ${strong(playerName)}, unfortunately the payment for booking ${strong(bookingRef)} at ${strong(courtName)} could not be verified, so this booking has been released.`) +
        (reason ? note(`<strong>Reason:</strong> ${esc(reason)}`) : "") +
        p(`Please re-book and re-submit your GCash payment, or contact the court directly.`) +
        button("Book again", `${SITE}/courts`),
    })
  );
}

/**
 * Sent when a competing booking is CONFIRMED first, so this player's overlapping
 * PENDING booking is auto-released (first-come, first-verified wins the slot).
 */
export async function sendSlotTaken(params: {
  to: string;
  playerName: string;
  courtName: string;
  date: string;
  time: string;
  bookingRef: string;
}) {
  const { to, playerName, courtName, date, time, bookingRef } = params;
  const rows: [string, string][] = [
    ["Court", courtName],
    ["Date", date],
    ["Time", time],
  ];
  return send(
    to,
    `Slot no longer available — ${courtName}`,
    layout({
      title: "Slot no longer available",
      preheader: `Your booking ${bookingRef} couldn't be confirmed — the slot was taken.`,
      body:
        h1("This slot was taken") +
        p(`Hi ${strong(playerName)}, sorry — the time you booked at ${strong(courtName)} was confirmed for an earlier booking first, so booking ${strong(bookingRef)} has been released.`) +
        detailTable(rows) +
        note(`Bookings are <strong>first come, first served</strong> — the earliest booking to have its payment verified gets the slot. Any payment you submitted will not be charged.`) +
        p(`Please pick another time — there's plenty of court to go around.`) +
        button("Find another slot", `${SITE}/courts`),
    })
  );
}

/** Sent to the court OWNER when a player submits a GCash payment to verify. */
export async function sendOwnerNewBooking(params: {
  to: string;
  courtName: string;
  playerName: string;
  date: string;
  time: string;
  amount: string;
  bookingRef: string;
}) {
  const { to, courtName, playerName, date, time, amount, bookingRef } = params;
  const rows: [string, string][] = [
    ["Player", playerName],
    ["Date", date],
    ["Time", time],
    ["Amount", amount],
    ["Ref", bookingRef],
  ];
  return send(
    to,
    `New booking to verify — ${courtName}`,
    layout({
      title: "New booking to verify",
      preheader: `${playerName} booked ${courtName} and submitted a GCash payment.`,
      body:
        h1("New booking to verify") +
        p(`Heads up — ${strong(playerName)} booked ${strong(courtName)} and submitted their GCash payment. Review it, then confirm the booking or reject the payment.`) +
        detailTable(rows) +
        note(`<strong>First come, first served:</strong> the earliest booking you confirm wins the slot — your Bookings page lists them in the order they were placed.`) +
        // Reviewing happens on Bookings ("Review payment"); Payments is history only.
        button("Review payment", `${SITE}/admin/bookings`),
    })
  );
}

/** Sent to the court OWNER when a player cancels their booking. */
export async function sendOwnerBookingCancelled(params: {
  to: string;
  courtName: string;
  playerName: string;
  date: string;
  time: string;
  bookingRef: string;
}) {
  const { to, courtName, playerName, date, time, bookingRef } = params;
  const rows: [string, string][] = [
    ["Player", playerName],
    ["Date", date],
    ["Time", time],
    ["Ref", bookingRef],
  ];
  return send(
    to,
    `Booking cancelled — ${courtName}`,
    layout({
      title: "Booking cancelled",
      preheader: `${playerName} cancelled their booking at ${courtName}.`,
      body:
        h1("Booking cancelled") +
        p(`${strong(playerName)} has cancelled their booking at ${strong(courtName)}. No action needed — the slot is freed and any pending payment has been released.`) +
        detailTable(rows) +
        button("View bookings", `${SITE}/admin/bookings`),
    })
  );
}

/** Where players and owners can reach the platform; the noreply sender can't take replies. */
const contactLine = () =>
  `Questions? Email PickleWhere at <a href="mailto:${esc(env.ADMIN_NOTIFY_EMAIL)}" style="color:${C.green};font-weight:600;">${esc(env.ADMIN_NOTIFY_EMAIL)}</a>.`;

/** How to reach a court about a refund — its phone and/or email, when it listed them. */
function courtContact(phone?: string, email?: string): string {
  const parts = [phone && esc(phone), email && `<a href="mailto:${esc(email)}" style="color:${C.green};font-weight:600;">${esc(email)}</a>`].filter(Boolean);
  return parts.length ? `: ${parts.join(" · ")}` : ".";
}

/**
 * Sent to the PLAYER when the court owner cancels their booking. Nothing used to
 * go out here, so a player could turn up for a game that no longer existed.
 * GCash is paid directly to the court, so any refund is between them and the court.
 */
export async function sendBookingCancelledByCourt(params: {
  to: string;
  playerName: string;
  courtName: string;
  courtSlug?: string;
  date: string;
  time: string;
  bookingRef: string;
  paymentSent: boolean;
  contactPhone?: string;
  contactEmail?: string;
}) {
  const { to, playerName, courtName, courtSlug, date, time, bookingRef, paymentSent, contactPhone, contactEmail } = params;
  const rows: [string, string][] = [
    ["Court", courtName],
    ["Date", date],
    ["Time", time],
    ["Ref", bookingRef],
  ];
  return send(
    to,
    `Your booking was cancelled — ${courtName}`,
    layout({
      title: "Your booking was cancelled",
      preheader: `${courtName} cancelled booking ${bookingRef}.`,
      body:
        h1("Your booking was cancelled") +
        p(`Hi ${strong(playerName)}, ${strong(courtName)} has cancelled your booking ${strong(bookingRef)}, so this time is no longer reserved for you.`) +
        detailTable(rows) +
        (paymentSent
          ? note(`You sent a payment for this booking, so contact the court to arrange your refund${courtContact(contactPhone, contactEmail)}`)
          : note(`No payment was sent for this booking, so there's nothing to refund.`)) +
        p(`Sorry for the change of plans — pick another time and you're back on court.`) +
        button("Find another time", courtSlug ? `${SITE}/courts/${encodeURIComponent(courtSlug)}` : `${SITE}/courts`) +
        p(`<span style="font-size:13px;color:${C.muted};">${contactLine()}</span>`),
    })
  );
}

/** Sent to the PLAYER as a receipt when they cancel their own booking. */
export async function sendBookingCancelledReceipt(params: {
  to: string;
  playerName: string;
  courtName: string;
  date: string;
  time: string;
  bookingRef: string;
  paymentSent: boolean;
  contactPhone?: string;
  contactEmail?: string;
}) {
  const { to, playerName, courtName, date, time, bookingRef, paymentSent, contactPhone, contactEmail } = params;
  const rows: [string, string][] = [
    ["Court", courtName],
    ["Date", date],
    ["Time", time],
    ["Ref", bookingRef],
  ];
  return send(
    to,
    `Booking cancelled — ${courtName}`,
    layout({
      title: "Booking cancelled",
      preheader: `You cancelled booking ${bookingRef}.`,
      body:
        h1("Booking cancelled") +
        p(`Hi ${strong(playerName)}, you've cancelled booking ${strong(bookingRef)} at ${strong(courtName)}. The court has been told and the time is open again.`) +
        detailTable(rows) +
        (paymentSent
          ? note(`You sent a payment for this booking, so contact the court about a refund${courtContact(contactPhone, contactEmail)}`)
          : "") +
        button("Book another time", `${SITE}/courts`),
    })
  );
}

/**
 * Sent to an OWNER when a platform admin changes their operator access. They
 * used to find out only when a sign-in failed — or never, for a removal.
 */
export async function sendOwnerAccessChanged(params: {
  to: string;
  name: string;
  courtName?: string;
  change: "suspended" | "restored" | "removed";
}) {
  const { to, name, courtName, change } = params;
  const court = courtName ? strong(courtName) : "your court";
  const copy = {
    suspended: {
      subject: "Your PickleWhere operator access is suspended",
      title: "Operator access suspended",
      body:
        p(`Hi ${strong(name)}, PickleWhere has suspended your access to manage ${court}.`) +
        note(`While it's suspended, online booking is off for your courts — players still find them, as discovery only. Your player account still works, so you can keep booking courts.`),
      cta: null,
    },
    restored: {
      subject: "Your PickleWhere operator access is back",
      title: "Operator access restored",
      body:
        p(`Hi ${strong(name)}, your access to manage ${court} is back — you can sign in to the operator portal again.`) +
        note(`<strong>Online booking is still off.</strong> When you're ready to take bookings, open your Court Profile and switch on Online booking.`),
      cta: button("Open your court profile", `${SITE}/admin/courts`),
    },
    removed: {
      subject: "You're no longer a court owner on PickleWhere",
      title: "Removed as court owner",
      body:
        p(`Hi ${strong(name)}, you're no longer the owner of ${court} on PickleWhere, so you can't manage it from the operator portal anymore.`) +
        note(`Your player account still works — you can keep finding and booking courts as usual.`),
      cta: button("Find courts", `${SITE}/courts`),
    },
  }[change];
  return send(
    to,
    copy.subject,
    layout({
      title: copy.title,
      preheader: copy.subject,
      body: h1(copy.title) + copy.body + (copy.cta ?? "") + p(`<span style="font-size:13px;color:${C.muted};">${contactLine()}</span>`),
    })
  );
}

/**
 * Sent to the court OWNER when a platform admin changes how their court appears
 * to players — hidden or listed, online booking on or off. Changes the owner
 * makes themselves send nothing; they made them.
 */
export async function sendCourtListingChanged(params: {
  to: string;
  courtName: string;
  listed?: boolean;
  onlineBooking?: boolean;
}) {
  const { to, courtName, listed, onlineBooking } = params;
  const rows: [string, string][] = [];
  const lines: string[] = [];
  if (listed !== undefined) {
    rows.push(["Listed on PickleWhere", listed ? "On" : "Off"]);
    lines.push(listed ? "Players can find your court in search and on the map again." : "Players can't find your court on PickleWhere for now.");
  }
  if (onlineBooking !== undefined) {
    rows.push(["Online booking", onlineBooking ? "On" : "Off"]);
    lines.push(
      onlineBooking
        ? "Players can book and pay online again."
        : "Players can't book online for now — your court shows as discovery only. Bookings already confirmed still stand."
    );
  }
  return send(
    to,
    `Your court's listing changed — ${courtName}`,
    layout({
      title: "Your court's listing changed",
      preheader: `PickleWhere updated how ${courtName} appears to players.`,
      body:
        h1("Your court's listing changed") +
        p(`PickleWhere updated how ${strong(courtName)} appears to players:`) +
        detailTable(rows) +
        note(lines.map(esc).join("<br/>")) +
        button("Open your court profile", `${SITE}/admin/courts`) +
        p(`<span style="font-size:13px;color:${C.muted};">${contactLine()}</span>`),
    })
  );
}

/** Security notice after a password reset — the account holder should know either way. */
export async function sendPasswordChanged(params: { to: string; portal: "player" | "admin" }) {
  const { to, portal } = params;
  const when = new Date().toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return send(
    to,
    "Your PickleWhere password was changed",
    layout({
      title: "Password changed",
      preheader: "The password for your PickleWhere account was just changed.",
      body:
        h1("Your password was changed") +
        p(`The password for your PickleWhere account was changed with a reset code on ${strong(when)} (Cebu time).`) +
        p(`If this was you, there's nothing else to do.`) +
        note(`<strong>Wasn't you?</strong> Reset your password again right away, then email PickleWhere at ${esc(env.ADMIN_NOTIFY_EMAIL)} so we can check your account.`) +
        button("Reset password", `${SITE}/forgot?type=${portal}`),
    })
  );
}

export async function sendPartnerApplicationAlert(params: {
  venueName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  numberOfCourts?: number;
  message?: string;
}) {
  const { venueName, contactName, email, phone, city, numberOfCourts, message } = params;
  const rows: [string, string][] = [
    ["Venue", venueName],
    ["Contact", contactName],
    ["Email", email],
    ["Phone", phone],
    ["City", city],
  ];
  if (numberOfCourts) rows.push(["Courts", String(numberOfCourts)]);
  return send(
    env.ADMIN_NOTIFY_EMAIL,
    `New court application — ${venueName}`,
    layout({
      title: "New court application",
      preheader: `${venueName} wants to join PickleWhere.`,
      body:
        h1("New court application") +
        p(`A court owner wants to list on PickleWhere.`) +
        detailTable(rows) +
        (message ? note(`<strong>Message:</strong> ${esc(message)}`) : "") +
        button("Review in admin", `${SITE}/admin/applications`),
    })
  );
}

export async function sendPartnerApplicationAck(params: {
  to: string;
  contactName: string;
  venueName: string;
}) {
  const { to, contactName, venueName } = params;
  return send(
    to,
    `We received your application — ${venueName}`,
    layout({
      title: "Application received",
      preheader: `Thanks for applying to list ${venueName} on PickleWhere.`,
      body:
        h1("Thanks for applying") +
        p(`Hi ${strong(contactName)}, thanks for your interest in listing ${strong(venueName)} on PickleWhere.`) +
        p(`Our team will review your details and reach out shortly to get you set up.`),
    })
  );
}

export async function sendOwnerInvite(params: {
  to: string;
  contactName: string;
  venueName: string;
  courtName: string;
  setupUrl: string;
}) {
  const { to, contactName, venueName, courtName, setupUrl } = params;
  return send(
    to,
    `You're approved — set up your PickleWhere account`,
    layout({
      title: "You're approved",
      preheader: `Set up your owner account for ${courtName}.`,
      body:
        h1("You're approved!") +
        p(`Hi ${strong(contactName)}, your application to list ${strong(venueName)} has been approved. We've assigned your court: ${strong(courtName)}.`) +
        p(`Create your owner account and set your password below. This link works <strong>once</strong> and expires in <strong>7 days</strong>.`) +
        button("Set up my account", setupUrl) +
        p(`Or paste this link into your browser:<br/><a href="${setupUrl}" style="color:${C.green};word-break:break-all;">${esc(setupUrl)}</a>`),
    })
  );
}

/**
 * The applicant already owns a court on PickleWhere, so there's nothing to set
 * up — the new venue is simply added to their existing account and they switch
 * between courts in the operator portal.
 */
export async function sendOwnerCourtAdded(params: {
  to: string;
  contactName: string;
  venueName: string;
  courtName: string;
  totalCourts: number;
  portalUrl: string;
}) {
  const { to, contactName, venueName, courtName, totalCourts, portalUrl } = params;
  return send(
    to,
    `Approved — ${courtName} has been added to your account`,
    layout({
      title: "Your new court is live",
      preheader: `${courtName} is now on your existing PickleWhere account.`,
      body:
        h1("Application verified") +
        p(`Hi ${strong(contactName)}, your application to list ${strong(venueName)} has been approved and ${strong(courtName)} is now on your account.`) +
        p(`You don't need to set up anything new — <strong>sign in with the same account you already use</strong>. In the operator portal, use the court switcher at the top of the sidebar to move between your ${strong(String(totalCourts))} courts.`) +
        button("Open the operator portal", portalUrl),
    })
  );
}

export async function sendApplicationRejected(params: {
  to: string;
  contactName: string;
  venueName: string;
  reason?: string;
}) {
  const { to, contactName, venueName, reason } = params;
  return send(
    to,
    `Update on your application — ${venueName}`,
    layout({
      title: "Application update",
      preheader: `An update on your PickleWhere application for ${venueName}.`,
      body:
        h1("Application update") +
        p(`Hi ${strong(contactName)}, thank you for your interest in listing ${strong(venueName)} on PickleWhere. After review, we're unable to approve your application at this time.`) +
        (reason ? note(`<strong>Note:</strong> ${esc(reason)}`) : "") +
        p(`You're welcome to reach out or re-apply in the future.`),
    })
  );
}

export async function sendPasswordOtp(params: { to: string; code: string }) {
  const { to, code } = params;
  return send(
    to,
    `Your PickleWhere password reset code`,
    layout({
      title: "Password reset code",
      preheader: `Your reset code is ${code} (expires in 10 minutes).`,
      body:
        h1("Password reset") +
        p(`Use this code to reset your PickleWhere password:`) +
        badge(code, { big: true }) +
        p(`This code expires in <strong>10 minutes</strong>. If you didn't request a reset, you can safely ignore this email.`),
    })
  );
}
