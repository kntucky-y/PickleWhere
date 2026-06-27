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
    `You're approved — set up your PickleWhere owner account`,
    `<p>Hi ${contactName},</p>
     <p>Great news — your application to list <strong>${venueName}</strong> on PickleWhere has been
        <strong>approved</strong>. We've assigned your court: <strong>${courtName}</strong>.</p>
     <p>Click the button below to create your owner account and set your password. This link works
        <strong>once</strong> and expires in <strong>7 days</strong>.</p>
     <p><a href="${setupUrl}"
           style="display:inline-block;background:#CCFF00;color:#121212;font-weight:700;
                  text-decoration:none;padding:12px 24px;border:2px solid #121212;text-transform:uppercase">
        Set up my account</a></p>
     <p>Or paste this link into your browser:<br/>${setupUrl}</p>
     <p>— PickleWhere</p>`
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
    `Update on your PickleWhere application — ${venueName}`,
    `<p>Hi ${contactName},</p>
     <p>Thank you for your interest in listing <strong>${venueName}</strong> on PickleWhere.
        After review, we're unable to approve your application at this time.</p>
     ${reason ? `<p><strong>Note:</strong> ${reason}</p>` : ""}
     <p>You're welcome to reach out or re-apply in the future.</p>
     <p>— PickleWhere</p>`
  );
}

export async function sendPasswordOtp(params: { to: string; code: string }) {
  const { to, code } = params;
  return send(
    to,
    `Your PickleWhere password reset code`,
    `<p>Hi,</p>
     <p>Use this code to reset your PickleWhere password:</p>
     <p style="font-size:28px;font-weight:700;letter-spacing:6px;
               background:#CCFF00;border:2px solid #121212;display:inline-block;
               padding:10px 20px">${code}</p>
     <p>This code expires in 10 minutes. If you didn't request a reset, you can ignore this email.</p>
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
