import formData from "form-data";
import Mailgun from "mailgun.js";
import { env, isMailgunConfigured } from "./env";

const mailgun = new Mailgun(formData);
const mg = isMailgunConfigured
  ? mailgun.client({ username: "api", key: env.MAILGUN_API_KEY })
  : null;

const FROM = `PickleWhere <noreply@${env.MAILGUN_DOMAIN || "picklewhere.ph"}>`;

async function send(to: string, subject: string, html: string) {
  if (!mg) {
    // Stub: log instead of sending until Mailgun keys are configured.
    console.log(`[mailgun:stub] → ${to} | ${subject}`);
    return { stubbed: true };
  }
  return mg.messages.create(env.MAILGUN_DOMAIN, { from: FROM, to: [to], subject, html });
}

export async function sendBookingConfirmation(params: {
  to: string;
  playerName: string;
  courtName: string;
  date: string;
  time: string;
  bookingRef: string;
}) {
  const { to, playerName, courtName, date, time, bookingRef } = params;
  return send(
    to,
    `Booking Confirmed — ${courtName}`,
    `<p>Hi ${playerName},</p>
     <p>Your booking at <strong>${courtName}</strong> is confirmed.</p>
     <p><strong>Date:</strong> ${date}<br/>
        <strong>Time:</strong> ${time}<br/>
        <strong>Reference:</strong> ${bookingRef}</p>
     <p>See you on the court!</p>
     <p>— PickleWhere</p>`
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
    `Payment Issue — ${courtName} Booking`,
    `<p>Hi ${playerName},</p>
     <p>Unfortunately your payment for booking <strong>${bookingRef}</strong> at
        <strong>${courtName}</strong> could not be verified.</p>
     ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ""}
     <p>Please re-submit your GCash payment screenshot or contact the court directly.</p>
     <p>— PickleWhere</p>`
  );
}
