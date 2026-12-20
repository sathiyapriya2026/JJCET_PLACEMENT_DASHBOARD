import "server-only";
import nodemailer from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";

export const BATCH_SIZE = 50; // small batches keep each request inside the Vercel Hobby time limit
const MAX_ATTEMPTS = 3;

export function smtpConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function transporter() {
  const port = Number(process.env.SMTP_PORT ?? 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

type Mail = { job_id: string | null; recipient: string; subject: string; body: string };

/** Adds mails to the queue in chunks. Nothing is sent here. */
export async function enqueue(mails: Mail[]) {
  const db = createAdminClient();
  for (let i = 0; i < mails.length; i += 500) {
    const { error } = await db.from("email_queue").insert(mails.slice(i, i + 500));
    if (error) throw new Error(error.message);
  }
}

export async function queueStats(jobId?: string) {
  const db = createAdminClient();
  const count = async (status: string) => {
    let q = db.from("email_queue").select("*", { count: "exact", head: true }).eq("status", status);
    if (jobId) q = q.eq("job_id", jobId);
    return (await q).count ?? 0;
  };
  const [pending, sent, failed] = await Promise.all([count("pending"), count("sent"), count("failed")]);
  return { pending, sent, failed };
}

/** Sends one batch from the queue. A mail is retried up to 3 times, then marked failed. */
export async function sendBatch(): Promise<{ sent: number; failed: number; remaining: number; error?: string }> {
  const db = createAdminClient();
  if (!smtpConfigured()) return { sent: 0, failed: 0, remaining: (await queueStats()).pending, error: "SMTP is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS." };

  const { data: batch } = await db.from("email_queue").select("*").eq("status", "pending").order("id").limit(BATCH_SIZE);
  const tx = transporter();
  const from = process.env.SMTP_FROM ?? process.env.SMTP_USER!;
  let sent = 0, failed = 0;
  for (const m of batch ?? []) {
    try {
      await tx.sendMail({ from, to: m.recipient, replyTo: process.env.SMTP_USER, subject: m.subject, text: m.body });
      await db.from("email_queue").update({ status: "sent", sent_at: new Date().toISOString(), attempts: m.attempts + 1, last_error: null }).eq("id", m.id);
      sent++;
    } catch (e) {
      const attempts = m.attempts + 1;
      await db.from("email_queue").update({
        status: attempts >= MAX_ATTEMPTS ? "failed" : "pending", attempts, last_error: e instanceof Error ? e.message.slice(0, 300) : "send failed",
      }).eq("id", m.id);
      if (attempts >= MAX_ATTEMPTS) failed++;
    }
  }
  return { sent, failed, remaining: (await queueStats()).pending };
}
