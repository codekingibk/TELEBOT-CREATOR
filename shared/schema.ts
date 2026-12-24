import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table for authentication and premium management
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  isPremium: boolean("is_premium").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  botCount: integer("bot_count").notNull().default(0),
  deviceFingerprint: text("device_fingerprint"),
  isVerified: boolean("is_verified").notNull().default(false),
  verificationToken: text("verification_token"),
  telegramId: text("telegram_id"), // Added telegramId for verification
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Projects table for storing Telegram bot projects
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  name: text("name").notNull(),
  username: text("username").notNull(),
  description: text("description").notNull(),
  features: text("features").array().default(sql`ARRAY[]::text[]`),
  token: text("token").notNull(),
  ownerId: text("owner_id").notNull(),
  status: text("status").notNull().default("stopped"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Showcase comments table
export const showcaseComments = pgTable("showcase_comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  showcaseId: varchar("showcase_id").notNull(),
  userId: varchar("user_id").notNull(),
  username: text("username").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Activity logs for tracking system events
export const activityLogs = pgTable("activity_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // 'generation', 'start', 'stop', 'error', 'info'
  message: text("message").notNull(),
  projectId: varchar("project_id"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

// Schemas for validation
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  botCount: true,
  deviceFingerprint: true,
  isVerified: true, // Removed isVerified from omit as it's handled by telegramId
  verificationToken: true, // Removed verificationToken from omit as it's handled by telegramId
}).extend({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  telegramId: z.string().optional(), // Added telegramId to the schema
  autoRestartAfterChanges: z.boolean().default(false),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const insertProjectSchema = createInsertSchema(projects).pick({
  name: true,
  username: true,
  description: true,
  features: true,
  token: true,
  ownerId: true,
}).extend({
  features: z.array(z.string()).default([]),
});

export const insertShowcaseCommentSchema = createInsertSchema(showcaseComments).pick({
  showcaseId: true,
  userId: true,
  username: true,
  isAdmin: true,
  content: true,
});

export const insertActivityLogSchema = createInsertSchema(activityLogs).pick({
  type: true,
  message: true,
  projectId: true,
});

// TypeScript types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type LoginCredentials = z.infer<typeof loginSchema>;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertShowcaseComment = z.infer<typeof insertShowcaseCommentSchema>;
export type ShowcaseComment = typeof showcaseComments.$inferSelect;
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;
export type ActivityLog = typeof activityLogs.$inferSelect;

// Frontend-only types (not persisted)
export interface ProjectStats {
  totalProjects: number;
  runningBots: number;
  totalGenerations: number;
  successRate: number;
}

export interface RunningBot {
  id: string;
  name: string;
  startedAt: Date;
}

export interface FileNode {
  name: string;
  type: 'file' | 'directory';
  path: string;
  children?: FileNode[];
  size?: number;
}

export interface BotGenerationData {
  token: string;
  ownerId: string;
  name: string;
  username: string;
  description: string;
  features: string[];
}

export interface GenerationProgress {
  message: string;
  progress: number;
}

export interface TerminalCommand {
  projectId: string | null;
  command: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  pendingChanges?: PendingFileChange[];
}

export interface PendingFileChange {
  id: string;
  fileName: string;
  fileContent: string;
  explanation: string;
  status: 'pending' | 'applied' | 'rejected';
}

export interface ConversationSession {
  id: string;
  userId: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export type UpdateProjectSettings = {
  token?: string;
  ownerId?: string;
  features?: string[];
}

// Tools table for storing available tools
export const tools = pgTable("tools", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  category: text("category").notNull(), // 'downloader', 'social', 'media', 'utility', 'search'
  tier: text("tier").notNull().default("free"), // 'free' or 'premium'
  inputSchema: jsonb("input_schema").notNull(), // JSON schema for input validation
  handlerKey: text("handler_key").notNull(), // Maps to executor function
  rateLimit: integer("rate_limit").notNull().default(10), // Max executions per hour
  enabled: boolean("enabled").notNull().default(true),
  usageCount: integer("usage_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Tool executions table for tracking usage and rate limiting
export const toolExecutions = pgTable("tool_executions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  toolId: varchar("tool_id").notNull(),
  userId: varchar("user_id").notNull(),
  input: jsonb("input").notNull(),
  output: jsonb("output"),
  status: text("status").notNull(), // 'success', 'error', 'pending'
  error: text("error"),
  duration: integer("duration"), // in milliseconds
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Tool schemas for validation
export const insertToolSchema = createInsertSchema(tools).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  usageCount: true,
});

export const insertToolExecutionSchema = createInsertSchema(toolExecutions).omit({
  id: true,
  createdAt: true,
});

// TypeScript types for tools
export type InsertTool = z.infer<typeof insertToolSchema>;
export type Tool = typeof tools.$inferSelect;
export type InsertToolExecution = z.infer<typeof insertToolExecutionSchema>;
export type ToolExecution = typeof toolExecutions.$inferSelect;

// Monitored URLs table for pinger service
export const monitoredUrls = pgTable("monitored_urls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  url: text("url").notNull().unique(),
  status: text("status").notNull().default("pending"), // 'online', 'offline', 'pending'
  lastPinged: timestamp("last_pinged"),
  responseTime: integer("response_time"), // in milliseconds
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Monitored URL schemas
export const insertMonitoredUrlSchema = createInsertSchema(monitoredUrls).pick({
  url: true,
}).extend({
  url: z.string().url("Invalid URL format"),
});

// TypeScript types for monitored URLs
export type InsertMonitoredUrl = z.infer<typeof insertMonitoredUrlSchema>;
export type MonitoredUrl = typeof monitoredUrls.$inferSelect;