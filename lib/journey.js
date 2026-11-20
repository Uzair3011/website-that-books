// The client journey after a purchase: one client_projects row per paid order, its onboarding
// answers and uploaded files, and which journey emails have gone out. Server-only. Writes use the
// service role key; the admin dashboard reads through row-level security.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { catalogItem } from "../assets/catalog.js";
import { paymentReference } from "./email-templates.js";
import { supabaseConfigured, supabaseRest, supabaseSettings } from "./supabase.js";

export const BUCKET = "client-files";
export const STAGES = ["awaiting_details", "details_received", "draft_ready", "live", "cancelled"];
// The timestamp columns that record each journey email, so none is ever sent twice.
export const EMAIL_COLUMNS = {
  welcome: "welcome_sent_at",
  reminder: "reminder_sent_at",
  received: "received_sent_at",
  draft: "draft_sent_at",
  live: "live_sent_at",
  checkin: "checkin_sent_at",
};

const rest = (path, options) =>
  supabaseRest(path, { ...options, failure: "Project storage rejected the request" });
const eq = (value) => `eq.${encodeURIComponent(value)}`;
export const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const journeyConfigured = (env = process.env) => supabaseConfigured(env);

/** Whether a purchase starts a client journey. The £1 payment check never does. */
export function startsJourney(slug) {
  const item = catalogItem(slug);
  return Boolean(item && item.purchasable && !item.testOnly);
}

export function siteUrl(env = process.env) {
  try {
    const url = new URL(env.SITE_URL);
    if (url.protocol === "https:" || url.hostname === "localhost") return url.origin;
  } catch {
    /* falls through to the production address */
  }
  return "https://www.veltramedia.com";
}

export const onboardingLink = (project, env) => `${siteUrl(env)}/onboarding?t=${project.token}`;
export const bookingLink = (type, project, env) =>
  `${siteUrl(env)}/book-a-call?type=${type}${project ? `&ref=${project.reference}` : ""}`;

/** Creates the project for a paid payment, or returns the one that already exists. */
export async function createProject(payment, env = process.env) {
  const row = {
    payment_id: payment.id,
    token: randomBytes(32).toString("base64url"),
    reference: paymentReference(payment),
    livemode: payment.livemode === true,
    package_slug: payment.service_slug,
    package_name: payment.service_name,
    customer_name: payment.customer_name || null,
    customer_email: payment.customer_email,
    business_name: payment.business_name || null,
  };
  const response = await rest("client_projects?on_conflict=payment_id", {
    method: "POST",
    body: row,
    prefer: "return=representation,resolution=ignore-duplicates",
    env,
  });
  const [created] = await response.json();
  return created || (await findProject({ payment_id: payment.id }, env));
}

export async function findProject(filters, env = process.env) {
  const query = Object.entries(filters)
    .map(([column, value]) => `${column}=${eq(value)}`)
    .join("&");
  const response = await rest(`client_projects?select=*&${query}&limit=1`, { env });
  const [project] = await response.json();
  return project || null;
}

export async function updateProject(id, changes, env = process.env, extra = "") {
  const response = await rest(`client_projects?id=${eq(id)}${extra}`, {
    method: "PATCH",
    body: changes,
    prefer: "return=representation",
    env,
  });
  const [row] = await response.json();
  return row || null;
}

/** Projects with an email that may be due: the hourly job filters them further. */
export async function projectsAwaitingEmails(livemode, env = process.env) {
  const response = await rest(
    `client_projects?select=*&livemode=eq.${livemode}&stage=neq.cancelled` +
      `&or=(welcome_sent_at.is.null,and(reminder_sent_at.is.null,onboarding_submitted_at.is.null),and(live_at.not.is.null,checkin_sent_at.is.null))` +
      `&order=created_at.asc&limit=200`,
    { env },
  );
  return response.json();
}

/**
 * Claims one journey email by stamping its column while it is still empty. Returns the project
 * if this caller won the claim (and must send), or null if it was already sent or claimed.
 */
export async function claimEmail(id, kind, env = process.env, { force = false } = {}) {
  const column = EMAIL_COLUMNS[kind];
  if (!column) throw new Error(`Unknown journey email ${kind}`);
  return updateProject(id, { [column]: new Date().toISOString() }, env, force ? "" : `&${column}=is.null`);
}

/** Gives a claim back after a failed send, so the next run tries again. */
export async function releaseEmail(id, kind, env = process.env) {
  await updateProject(id, { [EMAIL_COLUMNS[kind]]: null }, env);
}

// ── Files (Supabase Storage, private bucket) ────────────────────────────────
async function storage(path, { method = "POST", body, env = process.env } = {}) {
  const config = supabaseSettings(env);
  if (!config) throw new Error("Storage is not configured");
  const response = await fetch(`${config.url}/storage/v1/${path}`, {
    method,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
    },
    // Storage refuses an empty body with a JSON content type.
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(8000),
    redirect: "error",
  });
  if (!response.ok) throw new Error("File storage rejected the request");
  return response.json();
}

const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");

/** A one-time upload URL the browser PUTs the file to directly (valid for two hours). */
export async function signUpload(path, env = process.env) {
  const result = await storage(`object/upload/sign/${BUCKET}/${encodePath(path)}`, { env });
  const token = new URL(result.url, "https://x").searchParams.get("token");
  if (!token) throw new Error("No upload token");
  return { path, uploadUrl: `${supabaseSettings(env).url}/storage/v1/object/upload/sign/${BUCKET}/${encodePath(path)}?token=${token}` };
}

/** What is actually stored for a project, so the saved list only names files that exist. */
export async function listFiles(projectId, env = process.env) {
  const found = [];
  for (const folder of ["logo", "photos"]) {
    const items = await storage(`object/list/${BUCKET}`, {
      body: { prefix: `${projectId}/${folder}/`, limit: 100, sortBy: { column: "name", order: "asc" } },
      env,
    });
    for (const item of items)
      if (item.id)
        found.push({
          path: `${projectId}/${folder}/${item.name}`,
          kind: folder,
          size: item.metadata?.size ?? null,
          type: item.metadata?.mimetype ?? null,
        });
  }
  return found;
}

/** Download links for the team's email; they expire, the files do not. */
export async function signDownloads(paths, expiresIn = 7 * 24 * 3600, env = process.env) {
  if (!paths.length) return {};
  const result = await storage(`object/sign/${BUCKET}`, { body: { expiresIn, paths }, env });
  const base = `${supabaseSettings(env).url}/storage/v1`;
  return Object.fromEntries(
    result.filter((entry) => entry.signedURL).map((entry) => [entry.path, base + entry.signedURL]),
  );
}

// ── Logins are encrypted before they are stored ─────────────────────────────
// AES-256-GCM with ONBOARDING_SECRET_KEY (32 random bytes, base64). Only /api/journey can read
// them back, and only for the signed-in admin.
function secretKey(env = process.env) {
  const key = Buffer.from(env.ONBOARDING_SECRET_KEY || "", "base64");
  return key.length === 32 ? key : null;
}
export const secretsConfigured = (env = process.env) => Boolean(secretKey(env));

export function sealSecret(text, env = process.env) {
  const key = secretKey(env);
  if (!key) throw new Error("ONBOARDING_SECRET_KEY is not set");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(String(text), "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${body.toString("base64url")}`;
}

export function openSecret(sealed, env = process.env) {
  const key = secretKey(env);
  const [version, iv, tag, body] = String(sealed || "").split(".");
  if (!key || version !== "v1" || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ── Who may call the admin actions ──────────────────────────────────────────
/** The signed-in dashboard user, if their Supabase session belongs to the lead admin. */
export async function adminFromRequest(req, env = process.env) {
  const config = supabaseSettings(env);
  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!config || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  try {
    const response = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!response.ok) return null;
    const user = await response.json();
    return user?.app_metadata?.role === "lead_admin" ? user : null;
  } catch {
    return null;
  }
}

const digest = (value) => createHash("sha256").update(String(value)).digest();
/** The hourly job (Supabase pg_cron) and Vercel's daily cron each send their own secret. */
export function cronAuthorized(req, env = process.env) {
  const header = String(req.headers.authorization || "");
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!supplied) return false;
  return [env.JOURNEY_CRON_SECRET, env.CRON_SECRET]
    .filter((secret) => secret && secret.length >= 16)
    .some((secret) => timingSafeEqual(digest(supplied), digest(secret)));
}
