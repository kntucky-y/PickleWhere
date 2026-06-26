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
  return send(
    env.ADMIN_NOTIFY_EMAIL,
    `New court application — ${venueName}`,
    `<p>A court owner wants to join PickleWhere.</p>
     <p><strong>Venue:</strong> ${venueName}<br/>
        <strong>Contact:</strong> ${contactName}<br/>
        <strong>Email:</strong> ${email}<br/>
        <strong>Phone:</strong> ${phone}<br/>
        <strong>City:</strong> ${city}<br/>
        ${numberOfCourts ? `<strong>Courts:</strong> ${numberOfCourts}<br/>` : ""}
        ${message ? `<strong>Message:</strong> ${message}` : ""}</p>
     <p>Review it in the admin portal under Applications.</p>`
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
    `We received your PickleWhere application — ${venueName}`,
    `<p>Hi ${contactName},</p>
     <p>Thanks for your interest in listing <strong>${venueName}</strong> on PickleWhere.
        Our team will review your details and reach out shortly to get you set up.</p>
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
