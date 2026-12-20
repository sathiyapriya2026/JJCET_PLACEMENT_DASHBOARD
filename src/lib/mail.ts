import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";

export const BATCH_SIZE = 50; // small batches keep each request inside the serverless time limit
const CONCURRENCY = 5;        // mails in flight at once
const TIME_BUDGET_MS = 25_000; // stop starting new mails after this; the page simply asks for the next batch
const MAX_ATTEMPTS = 3;

export function smtpConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

// One pooled transport per server instance: connections are reused instead of opened for every mail.
let pooled: Transporter | null = null;
function transporter() {
  if (pooled) return pooled;
  const port = Number(process.env.SMTP_PORT ?? 587);
  pooled = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    pool: true, maxConnections: CONCURRENCY, maxMessages: 200,
  });
  return pooled;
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
  const started = Date.now();
  const sentIds: number[] = [];
  let failed = 0;

  const queue = [...(batch ?? [])];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let m = queue.shift(); m; m = queue.shift()) {
      if (Date.now() - started > TIME_BUDGET_MS) return; // left pending for the next batch
      try {
        await tx.sendMail({ from, to: m.recipient, replyTo: process.env.SMTP_USER, subject: m.subject, text: m.body });
        sentIds.push(m.id);
      } catch (e) {
        const attempts = m.attempts + 1;
        await db.from("email_queue").update({
          status: attempts >= MAX_ATTEMPTS ? "failed" : "pending", attempts, last_error: e instanceof Error ? e.message.slice(0, 300) : "send failed",
        }).eq("id", m.id);
        if (attempts >= MAX_ATTEMPTS) failed++;
      }
    }
  }));

  // One database update for all the successes instead of one per mail.
  if (sentIds.length) await db.from("email_queue").update({ status: "sent", sent_at: new Date().toISOString(), last_error: null }).in("id", sentIds);
  return { sent: sentIds.length, failed, remaining: (await queueStats()).pending };
}
