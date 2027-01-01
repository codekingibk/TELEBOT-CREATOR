import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import pg from "pg";
import { config, DEFAULT_SETTINGS } from "./config";
import { HttpError } from "./errors";

export type ProjectStatus = "stopped" | "installing" | "starting" | "running" | "error";

export interface UserRecord {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  isAdmin: boolean;
  isPremium: boolean;
  credits: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
  telegramId?: string | null;
}

export interface CustomCommand {
  name: string;
  description: string;
  response: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface Blueprint {
  tagline: string;
  greeting: string;
  capabilities: string[];
  customCommands: CustomCommand[];
  faq: FaqItem[];
  planner: "ai" | "builtin";
  emojis: boolean;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  name: string;
  username: string;
  description: string;
  features: string[];
  token: string;
  ownerId: string;
  status: ProjectStatus;
  blueprint: Blueprint;
  files: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  installedAt: string | null;
  startedAt: string | null;
  lastError: string | null;
  generationCost: number;
  templateId?: string | null;
  templateName?: string | null;
}

export type PurchaseMethod = "stars" | "paystack";

export interface EntitlementRecord {
  id: string;
  userId: string;
  templateId: string;
  /** Stars value of the template when it was unlocked. */
  pricePaid: number;
  method: "stars" | "paystack" | "admin" | "free";
  paymentChargeId?: string | null;
  telegramId?: string | null;
  /** Naira charged on Paystack unlocks (integer naira). */
  amountNgn?: number | null;
  paystackReference?: string | null;
  createdAt: string;
}

export interface PurchaseRecord {
  token: string;
  userId: string;
  templateId: string;
  priceStars: number;
  /** Older records have no method and are Telegram Stars checkouts. */
  method?: PurchaseMethod;
  status: "pending" | "paid" | "cancelled" | "expired";
  createdAt: string;
  paidAt?: string | null;
  paymentChargeId?: string | null;
  telegramId?: string | null;
  /** Paystack checkouts only: integer naira charged and Paystack's transaction reference. */
  amountNgn?: number | null;
  paystackReference?: string | null;
  paystackAuthorizationUrl?: string | null;
}

export interface ShowcaseRecord {
  id: string;
  kind: "bot" | "template";
  name: string;
  description: string;
  category: string;
  tags: string[];
  authorId: string;
  authorName: string;
  botUsername?: string | null;
  templateId?: string | null;
  projectId?: string | null;
  repoUrl?: string | null;
  websiteUrl?: string | null;
  status: "pending" | "approved" | "rejected";
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string | null;
  moderationNote?: string | null;
}

export type ActivityType =
  | "generation"
  | "install"
  | "start"
  | "stop"
  | "error"
  | "file"
  | "ai"
  | "debug"
  | "credits"
  | "admin"
  | "account"
  | "info";

export interface ActivityRecord {
  id: string;
  userId: string | null;
  projectId: string | null;
  type: ActivityType;
  message: string;
  createdAt: string;
}

export interface PendingChange {
  id: string;
  path: string;
  content: string;
  explanation: string;
  status: "pending" | "applied" | "dismissed";
}

export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  changes?: PendingChange[];
}

export interface ConversationRecord {
  key: string;
  userId: string;
  projectId: string | null;
  messages: ChatMessageRecord[];
  updatedAt: string;
}

export interface Settings {
  generationCost: number;
  chatCost: number;
  debugCost: number;
  signupCredits: number;
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
}

export interface AppState {
  version: number;
  users: UserRecord[];
  projects: ProjectRecord[];
  activities: ActivityRecord[];
  conversations: ConversationRecord[];
  settings: Settings;
  entitlements: EntitlementRecord[];
  purchases: PurchaseRecord[];
  showcases: ShowcaseRecord[];
  showcaseVotes: Record<string, string[]>;
}

const STATE_ID = "main";

function freshState(): AppState {
  return {
    version: 2,
    users: [],
    projects: [],
    activities: [],
    conversations: [],
    settings: { ...DEFAULT_SETTINGS },
    entitlements: [],
    purchases: [],
    showcases: [],
    showcaseVotes: {},
  };
}

function normalizeState(raw: Partial<AppState> | null | undefined): AppState {
  const base = freshState();
  if (!raw || typeof raw !== "object") return base;
  return {
    version: 2,
    users: Array.isArray(raw.users) ? raw.users : [],
    projects: Array.isArray(raw.projects)
      ? raw.projects.map((p) => ({
          ...p,
          features: Array.isArray(p.features) ? p.features : [],
          blueprint: p.blueprint ? { ...p.blueprint, emojis: p.blueprint.emojis !== false } : p.blueprint,
          files: p.files && typeof p.files === "object" ? p.files : {},
          status: p.status === "running" ? "running" : p.status === "error" ? "error" : "stopped",
          installedAt: p.installedAt || null,
          startedAt: p.startedAt || null,
          lastError: p.lastError || null,
          templateId: p.templateId || null,
          templateName: p.templateName || null,
        }))
      : [],
    activities: Array.isArray(raw.activities) ? raw.activities.slice(0, 600) : [],
    conversations: Array.isArray(raw.conversations) ? raw.conversations : [],
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
    entitlements: Array.isArray(raw.entitlements) ? raw.entitlements : [],
    purchases: Array.isArray(raw.purchases) ? raw.purchases.slice(-2000) : [],
    showcases: Array.isArray(raw.showcases)
      ? raw.showcases.map((s: any) => ({
          ...s,
          tags: Array.isArray(s.tags) ? s.tags : [],
          featured: Boolean(s.featured),
          status: s.status === "approved" || s.status === "rejected" ? s.status : "pending",
        }))
      : [],
    showcaseVotes:
      raw.showcaseVotes && typeof raw.showcaseVotes === "object" && !Array.isArray(raw.showcaseVotes)
        ? Object.fromEntries(
            Object.entries(raw.showcaseVotes as Record<string, unknown>).map(([key, value]) => [
              key,
              Array.isArray(value) ? value.map(String) : [],
            ])
          )
        : {},
  };
}

export const state: AppState = freshState();

let pool: pg.Pool | null = null;
let useDatabase = false;
let saveQueue: Promise<void> = Promise.resolve();

function connectionString(): string {
  return (process.env.DATABASE_URL || "").trim();
}

async function loadFromDatabase(): Promise<AppState | null> {
  const url = connectionString();
  if (!url) return null;
  try {
    const local = /localhost|127\.0\.0\.1/.test(url);
    pool = new pg.Pool({
      connectionString: url,
      ssl: local ? false : { rejectUnauthorized: false },
      max: 4,
      connectionTimeoutMillis: 12000,
      idleTimeoutMillis: 30000,
    });
    pool.on("error", (err) => console.error("[db] idle client error:", err.message));
    await pool.query(`
      CREATE TABLE IF NOT EXISTS telebot_state (
        id text PRIMARY KEY,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const result = await pool.query("SELECT data FROM telebot_state WHERE id = $1", [STATE_ID]);
    useDatabase = true;
    if (result.rowCount && result.rows[0]?.data) {
      return normalizeState(result.rows[0].data as Partial<AppState>);
    }
    return freshState();
  } catch (error: any) {
    console.error("[db] PostgreSQL unavailable, falling back to local file store:", error.message);
    if (pool) {
      try { await pool.end(); } catch { /* ignore */ }
      pool = null;
    }
    useDatabase = false;
    return null;
  }
}

async function loadFromFile(): Promise<AppState> {
  try {
    const raw = await fs.readFile(path.join(config.dataDir, "state.json"), "utf8");
    return normalizeState(JSON.parse(raw) as Partial<AppState>);
  } catch {
    return freshState();
  }
}

function replaceState(next: AppState): void {
  state.version = next.version;
  state.users = next.users;
  state.projects = next.projects;
  state.activities = next.activities;
  state.conversations = next.conversations;
  state.settings = next.settings;
  state.entitlements = next.entitlements;
  state.purchases = next.purchases;
  state.showcases = next.showcases;
  state.showcaseVotes = next.showcaseVotes;
}

async function persistSnapshot(snapshot: string): Promise<void> {
  if (useDatabase && pool) {
    await pool.query(
      `INSERT INTO telebot_state (id, data, updated_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [STATE_ID, snapshot]
    );
    return;
  }
  await fs.mkdir(config.dataDir, { recursive: true });
  const file = path.join(config.dataDir, "state.json");
  const tmp = path.join(config.dataDir, `state.${process.pid}.tmp`);
  await fs.writeFile(tmp, snapshot, "utf8");
  await fs.rename(tmp, file).catch(async () => {
    // Windows can refuse rename when the destination exists.
    await fs.writeFile(file, snapshot, "utf8");
    await fs.rm(tmp, { force: true }).catch(() => {});
  });
}

export function saveState(): Promise<void> {
  const snapshot = JSON.stringify(state);
  saveQueue = saveQueue
    .catch(() => {})
    .then(() => persistSnapshot(snapshot))
    .catch((error) => {
      console.error("[store] persist failed:", error.message);
    });
  return saveQueue;
}

async function seedAdmin(): Promise<void> {
  if (!config.adminPassword) {
    console.warn("ADMIN_PASSWORD is not set — admin account was not seeded.");
    return;
  }
  const existing = state.users.find((u) => u.email.toLowerCase() === config.adminEmail);
  const passwordHash = await bcrypt.hash(config.adminPassword, 10);
  const now = new Date().toISOString();
  if (existing) {
    existing.username = config.adminUsername;
    existing.passwordHash = passwordHash;
    existing.isAdmin = true;
    existing.isPremium = true;
    existing.credits = Math.max(existing.credits, 99999);
    existing.updatedAt = now;
  } else {
    state.users.push({
      id: randomUUID(),
      email: config.adminEmail,
      username: config.adminUsername,
      passwordHash,
      isAdmin: true,
      isPremium: true,
      credits: 99999,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
      telegramId: null,
    });
  }
  await saveState();
}

export async function initStore(): Promise<void> {
  const dbState = await loadFromDatabase();
  if (dbState) {
    replaceState(dbState);
    await saveState();
    await seedAdmin();
    console.log(`[store] loaded PostgreSQL state (${state.users.length} users, ${state.projects.length} projects)`);
  } else {
    replaceState(await loadFromFile());
    await seedAdmin();
    console.log(`[store] loaded file state (${state.users.length} users, ${state.projects.length} projects)`);
  }
}

export function getPersistenceMode(): "postgres" | "file" {
  return useDatabase ? "postgres" : "file";
}

/* ---------- users ---------- */

export function findUserById(id: string): UserRecord | undefined {
  return state.users.find((u) => u.id === id);
}

export function findUserByEmail(email: string): UserRecord | undefined {
  const e = email.trim().toLowerCase();
  return state.users.find((u) => u.email.toLowerCase() === e);
}

export function findUserByUsername(username: string): UserRecord | undefined {
  const u = username.trim().toLowerCase();
  return state.users.find((user) => user.username.toLowerCase() === u);
}

export function findUserByTelegramId(telegramId: string | number | null | undefined): UserRecord | undefined {
  if (telegramId === null || telegramId === undefined) return undefined;
  const id = String(telegramId).trim();
  if (!id) return undefined;
  return state.users.find((u) => u.telegramId !== null && u.telegramId !== undefined && String(u.telegramId) === id);
}

export async function createUser(input: {
  email: string;
  username: string;
  password?: string;
  passwordHash?: string;
  credits?: number;
  isPremium?: boolean;
  isAdmin?: boolean;
  telegramId?: string | null;
}): Promise<UserRecord> {
  const passwordHash = input.passwordHash ?? (await bcrypt.hash(input.password ?? "", 10));
  const now = new Date().toISOString();
  const user: UserRecord = {
    id: randomUUID(),
    email: input.email.trim().toLowerCase(),
    username: input.username.trim(),
    passwordHash,
    isAdmin: input.isAdmin ?? false,
    isPremium: input.isPremium ?? false,
    credits: input.credits ?? state.settings.signupCredits,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    telegramId: input.telegramId ? String(input.telegramId) : null,
  };
  state.users.push(user);
  await saveState();
  return user;
}

export async function updateUser(id: string, updates: Partial<UserRecord>): Promise<UserRecord | undefined> {
  const user = findUserById(id);
  if (!user) return undefined;
  Object.assign(user, updates, { updatedAt: new Date().toISOString() });
  await saveState();
  return user;
}

export async function deleteUserRecord(id: string): Promise<boolean> {
  const idx = state.users.findIndex((u) => u.id === id);
  if (idx === -1) return false;
  state.users.splice(idx, 1);
  state.projects = state.projects.filter((p) => p.userId !== id);
  state.conversations = state.conversations.filter((c) => c.userId !== id);
  await saveState();
  return true;
}

export function publicUser(user: UserRecord) {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

export async function addActivity(
  type: ActivityType,
  message: string,
  userId: string | null = null,
  projectId: string | null = null,
  persist = true
): Promise<ActivityRecord> {
  const activity: ActivityRecord = {
    id: randomUUID(),
    userId,
    projectId,
    type,
    message,
    createdAt: new Date().toISOString(),
  };
  state.activities.unshift(activity);
  if (state.activities.length > 600) state.activities.length = 600;
  if (persist) await saveState();
  return activity;
}

/* ---------- projects ---------- */

export function findProjectById(id: string): ProjectRecord | undefined {
  return state.projects.find((p) => p.id === id);
}

export function projectsForUser(userId: string): ProjectRecord[] {
  return state.projects
    .filter((p) => p.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function publicProject(project: ProjectRecord) {
  const { token, files: _files, blueprint: _blueprint, ...rest } = project;
  return {
    ...rest,
    tokenHint: token.length > 4 ? token.slice(-4) : "••••",
    fileCount: Object.keys(project.files || {}).length,
  };
}

export async function removeProjectRecord(projectId: string): Promise<ProjectRecord | undefined> {
  const idx = state.projects.findIndex((p) => p.id === projectId);
  if (idx === -1) return undefined;
  const [removed] = state.projects.splice(idx, 1);
  await saveState();
  return removed;
}

/* ---------- conversations ---------- */

export function conversationKey(userId: string, projectId: string | null): string {
  return `${userId}:${projectId || "general"}`;
}

export function getConversation(userId: string, projectId: string | null): ConversationRecord | undefined {
  const key = conversationKey(userId, projectId);
  return state.conversations.find((c) => c.key === key);
}

export async function saveConversation(record: ConversationRecord): Promise<void> {
  const idx = state.conversations.findIndex((c) => c.key === record.key);
  record.updatedAt = new Date().toISOString();
  if (record.messages.length > 80) record.messages = record.messages.slice(-80);
  if (idx === -1) state.conversations.push(record);
  else state.conversations[idx] = record;
  await saveState();
}

export async function clearConversation(userId: string, projectId: string | null): Promise<void> {
  const key = conversationKey(userId, projectId);
  state.conversations = state.conversations.filter((c) => c.key !== key);
  await saveState();
}

/* ---------- credits ---------- */

export function isUnlimited(user: UserRecord): boolean {
  return user.isAdmin;
}

export function canAfford(user: UserRecord, cost: number): boolean {
  return isUnlimited(user) || cost <= 0 || user.credits >= cost;
}

export async function chargeCredits(user: UserRecord, cost: number, reason: string, projectId: string | null = null): Promise<void> {
  if (isUnlimited(user) || cost <= 0) return;
  if (user.credits < cost) {
    throw new HttpError(402, `Not enough credits. This action costs ${cost} credits and you have ${user.credits}.`);
  }
  user.credits -= cost;
  user.updatedAt = new Date().toISOString();
  await addActivity("credits", `${reason} (−${cost} credits)`, user.id, projectId, false);
  await saveState();
}

export async function refundCredits(user: UserRecord, amount: number, reason: string): Promise<void> {
  if (isUnlimited(user) || amount <= 0) return;
  user.credits += amount;
  user.updatedAt = new Date().toISOString();
  await addActivity("credits", `${reason} (+${amount} credits)`, user.id, null, false);
  await saveState();
}
