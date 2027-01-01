export interface User {
  id: string;
  email: string;
  username: string;
  isAdmin: boolean;
  isPremium: boolean;
  credits: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
  telegramId?: string | null;
}

export interface Settings {
  generationCost: number;
  chatCost: number;
  debugCost: number;
  signupCredits: number;
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
}

export interface OfficialBotInfo {
  username: string;
  url: string;
}

export interface Capability {
  id: string;
  label: string;
  description: string;
  commands: string[];
}

export interface Meta {
  settings: Settings;
  officialBot: OfficialBotInfo;
  registration: { requiresTelegram: boolean };
  capabilities: Capability[];
  limits: { maxRunningPerUser: number; maxRunningTotal: number };
  examples: string[];
}

export interface TelegramRegistrationStart {
  verification: "telegram";
  token: string;
  deepLink: string;
  botUsername: string;
  botUrl: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export type RegistrationStatus =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "completed"; user: User; settings: Settings };

export interface CustomCommand {
  name: string;
  description: string;
  response: string;
}

export interface Blueprint {
  tagline: string;
  greeting: string;
  capabilities: string[];
  customCommands: CustomCommand[];
  faq: { question: string; answer: string }[];
  planner: "ai" | "builtin";
  emojis?: boolean;
}

export interface TelegramLinkCode {
  code: string;
  expiresAt: string;
  expiresInSeconds: number;
  deepLink: string;
  botUsername: string;
  botUrl: string;
  officialBot: OfficialBotInfo;
  telegramId: string | null;
}

export interface FileEntry {
  path: string;
  size: number;
  protected: boolean;
}

export type ProjectStatus = "stopped" | "installing" | "starting" | "running" | "error";

export interface Project {
  id: string;
  userId: string;
  name: string;
  username: string;
  description: string;
  features: string[];
  ownerId: string;
  status: ProjectStatus;
  blueprint: Blueprint;
  files: FileEntry[];
  createdAt: string;
  updatedAt: string;
  installedAt: string | null;
  startedAt: string | null;
  lastError: string | null;
  generationCost: number;
  tokenHint: string;
  fileCount: number;
  alive: boolean;
  templateId?: string | null;
  templateName?: string | null;
}

export interface ProjectDetail extends Project {
  description: string;
}

export interface PendingChange {
  id: string;
  path: string;
  content: string;
  explanation: string;
  status: "pending" | "applied" | "dismissed";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  changes?: PendingChange[];
}

export interface Activity {
  id: string;
  userId: string | null;
  projectId: string | null;
  type: string;
  message: string;
  createdAt: string;
}

export interface TemplateCommand {
  command: string;
  description: string;
}

export interface PaymentsInfo {
  paystackEnabled: boolean;
  currency: "NGN";
  nairaPerStar: number;
  minimumNgn: number;
  starUsd: number;
  usdNgn: number;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Naira equivalent charged through Paystack (integer naira, ₦100 minimum). 0 means Free. */
  priceNgn: number;
  category: string;
  tags: string[];
  origin: "telebot" | "github-inspired";
  sourceUrl: string | null;
  sourceNote: string;
  howItWorks: string;
  featured: boolean;
  commands: TemplateCommand[];
  dependencies: string[];
  needs: string[];
  originBadge: string;
}

export interface TemplatesResponse {
  templates: Template[];
  unlocked: string[];
  categories: string[];
  payments?: PaymentsInfo;
  counts: {
    total: number;
    free: number;
    paid: number;
    featured: number;
    shown: number;
    byCategory: Record<string, number>;
  };
}

export interface Entitlement {
  id: string;
  userId: string;
  templateId: string;
  pricePaid: number;
  method: "stars" | "paystack" | "admin" | "free";
  paymentChargeId?: string | null;
  telegramId?: string | null;
  amountNgn?: number | null;
  paystackReference?: string | null;
  createdAt: string;
}

export interface Purchase {
  token: string;
  templateId: string;
  priceStars: number;
  method?: "stars" | "paystack";
  amountNgn?: number | null;
  status: "pending" | "paid" | "cancelled" | "expired";
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  telegramId: string | null;
}

export interface TemplateDetail {
  template: Template;
  unlocked: boolean;
  entitlement: Entitlement | null;
  purchase: Purchase | null;
  payments?: PaymentsInfo;
  expiresInSeconds: number;
}

export interface CheckoutResponse {
  purchase: Purchase;
  deepLink: string;
  botUsername: string;
  botUrl: string;
  template: Template;
}

export interface PaystackCheckoutResponse {
  purchase: Purchase;
  authorizationUrl: string;
  reference: string;
  template: Template;
  payments: PaymentsInfo;
}

export interface PurchaseVerifyResponse {
  purchase: Purchase;
  template: Template | null;
  unlocked: boolean;
  verified: boolean;
  message: string;
  payments?: PaymentsInfo;
}

export interface DeployResponse {
  project: Project & { files: FileEntry[] };
  template: Template;
  warning: string | null;
  user: User;
}

export type ShowcaseKind = "bot" | "template";
export type ShowcaseStatus = "pending" | "approved" | "rejected";

export interface ShowcaseItem {
  id: string;
  kind: ShowcaseKind;
  official: boolean;
  name: string;
  description: string;
  category: string;
  tags: string[];
  authorName: string;
  authorId: string | null;
  botUsername: string | null;
  templateId: string | null;
  templateName: string | null;
  repoUrl: string | null;
  websiteUrl: string | null;
  sourceNote: string | null;
  price: number | null;
  featured: boolean;
  votes: number;
  voted: boolean;
  createdAt: string | null;
  approvedAt: string | null;
}

export interface ShowcaseCounts {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
  officialPicks: number;
  totalVotes: number;
}

export interface ShowcasesResponse {
  official: ShowcaseItem[];
  community: ShowcaseItem[];
  categories: string[];
  counts: ShowcaseCounts;
}

export interface MyShowcase extends ShowcaseItem {
  status: ShowcaseStatus;
  moderationNote: string | null;
  updatedAt: string;
}

export interface MyShowcasesResponse {
  showcases: MyShowcase[];
  counts: { pending: number; approved: number; rejected: number };
}

export interface AdminShowcase {
  id: string;
  kind: ShowcaseKind;
  name: string;
  description: string;
  category: string;
  tags: string[];
  authorId: string;
  authorName: string;
  authorUsername: string | null;
  authorEmail: string | null;
  botUsername: string | null;
  templateId: string | null;
  templateName: string | null;
  projectId: string | null;
  repoUrl: string | null;
  websiteUrl: string | null;
  status: ShowcaseStatus;
  featured: boolean;
  votes: number;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
  moderationNote: string | null;
}

export interface AdminShowcasesResponse {
  showcases: AdminShowcase[];
  counts: ShowcaseCounts;
}

export interface AdminOverview {
  stats: {
    users: number;
    admins: number;
    premium: number;
    projects: number;
    totalCredits: number;
    activities: number;
  };
  running: { running: number; installing: number; total: number };
  officialBot: {
    enabled: boolean;
    running: boolean;
    username: string;
    startedAt: string | null;
    lastError: string | null;
    handled: number;
  };
  persistence: "postgres" | "file";
  realtime: { connections: number; rooms: number };
  settings: Settings;
  system: {
    uptimeSeconds: number;
    memoryMb: number;
    node: string;
    aiPlanner: boolean;
    aiBaseUrl: string;
    websiteUrl: string;
  };
  users: User[];
  activities: Activity[];
  projects: (Omit<Project, "blueprint" | "files"> & { ownerUsername: string })[];
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function api<T>(path: string, options: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = options;
  const init: RequestInit = {
    credentials: "include",
    ...rest,
    headers: {
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(headers || {}),
    },
  };
  if (json !== undefined) init.body = JSON.stringify(json);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError("Network error — could not reach the TeleBot Creator API.", 0);
  }
  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new ApiError(data?.error || `Request failed with status ${response.status}.`, response.status);
  }
  return data as T;
}

export function wsUrl(): string {
  const configured = (import.meta.env.VITE_WS_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws`;
}

export function encodeFilePath(path: string): string {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

export function isUnlimited(user: User | null | undefined): boolean {
  return Boolean(user?.isAdmin);
}
