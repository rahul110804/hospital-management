import nodemailer from "nodemailer";
import { env } from "../config/env.js";

const { host, port, user, pass, from } = env.smtp;

const transporter = host
  ? nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: user ? { user, pass } : undefined,
    })
  : null;

export async function sendMail({ to, subject, text, html }) {
  if (!transporter) {
    if (env.isProd) throw new Error("SMTP is not configured");
    // Development only: print the email here instead of sending it.
    console.log(`\n---- DEV EMAIL (not sent) ----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n------------------------------\n`);
    return;
  }
  await transporter.sendMail({ from, to, subject, text, html });
}