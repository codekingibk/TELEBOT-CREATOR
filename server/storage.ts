import {
  type Project,
  type InsertProject,
  type ActivityLog,
  type InsertActivityLog,
  type ProjectStats,
  type RunningBot,
  type FileNode,
  type User,
  type InsertUser,
  type ConversationSession,
  type ChatMessage,
  type Tool,
  type InsertTool,
  type ToolExecution,
  type InsertToolExecution,
  type MonitoredUrl,
  type InsertMonitoredUrl,
} from "@shared/schema";
import { randomUUID } from "crypto";
import { drizzle } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
const { Pool } = pkg;

// Use DATABASE_URL from environment or default connection string
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/telebot';

const pool = new Pool({
  connectionString,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

export const db = drizzle(pool);


export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByVerificationToken(token: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;

  // Projects
  getProject(id: string): Promise<Project | undefined>;
  getAllProjects(): Promise<Project[]>;
  getProjectsByUserId(userId: string): Promise<Project[]>;
  createProject(project: InsertProject & { userId: string }): Promise<Project>;
  updateProject(id: string, updates: Partial<Project>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<boolean>;

  // Activity Logs
  getActivityLogs(limit?: number): Promise<ActivityLog[]>;
  createActivityLog(log: InsertActivityLog): Promise<ActivityLog>;

  // Stats
  getProjectStats(): Promise<ProjectStats>;
  getRunningBots(): Promise<RunningBot[]>;

  // Conversation Sessions
  getConversationSession(userId: string): Promise<ConversationSession | undefined>;
  createOrUpdateConversation(userId: string, messages: ChatMessage[]): Promise<ConversationSession>;
  clearConversationSession(userId: string): Promise<void>;

  // Feature Requests
  createFeatureRequest(data: any): Promise<any>;
  getFeatureRequests(): Promise<any[]>;
  voteFeatureRequest(id: string): Promise<void>;

  // Error Reports
  createErrorReport(data: any): Promise<any>;
  getErrorReports(): Promise<any[]>;
  updateErrorReportStatus(id: string, status: string): Promise<void>;

  // Community Showcases
  createShowcase(data: any): Promise<any>;
  getShowcases(): Promise<any[]>;
  likeShowcase(id: string): Promise<void>;
  addShowcaseComment(showcaseId: string, userId: string, username: string, isAdmin: boolean, content: string): Promise<any>;
  getShowcaseComments(showcaseId: string): Promise<any[]>;

  // Device Fingerprint Check
  checkDeviceFingerprint(fingerprint: string): Promise<User | undefined>;

  // Tools
  getAllTools(): Promise<Tool[]>;
  getTool(id: string): Promise<Tool | undefined>;
  getToolBySlug(slug: string): Promise<Tool | undefined>;
  createTool(tool: InsertTool): Promise<Tool>;
  updateTool(id: string, updates: Partial<Tool>): Promise<Tool | undefined>;
  deleteTool(id: string): Promise<boolean>;
  incrementToolUsage(id: string): Promise<void>;

  // Tool Executions
  createToolExecution(execution: InsertToolExecution): Promise<ToolExecution>;
  getToolExecutions(userId: string, limit?: number): Promise<ToolExecution[]>;
  getUserToolExecutions(userId: string, toolId: string, since: Date): Promise<number>;

  // Monitored URLs
  getAllMonitoredUrls(): Promise<MonitoredUrl[]>;
  getMonitoredUrl(id: string): Promise<MonitoredUrl | undefined>;
  createMonitoredUrl(url: InsertMonitoredUrl): Promise<MonitoredUrl>;
  updateMonitoredUrl(id: string, updates: Partial<MonitoredUrl>): Promise<MonitoredUrl | undefined>;
  deleteMonitoredUrl(id: string): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private projects: Map<string, Project>;
  private activityLogs: ActivityLog[];
  private runningBots: Map<string, RunningBot>;
  private conversations: Map<string, ConversationSession>;

  // Feature Requests
  private featureRequests: Map<string, any> = new Map();

  // Error Reports
  private errorReports: Map<string, any> = new Map();

  // Community Showcases
  private showcases: Map<string, any> = new Map();

  // Showcase Comments
  private showcaseComments: Map<string, any[]> = new Map();

  // Device Fingerprint Check
  private deviceFingerprints: Map<string, string> = new Map(); // Maps fingerprint to userId

  // Maintenance Mode
  private maintenanceMode: boolean = false;
  private maintenanceMessage: string = 'System is under maintenance. Please check back later.';

  // Tools
  private tools: Map<string, Tool> = new Map();
  private toolExecutions: ToolExecution[] = [];

  // Monitored URLs
  private monitoredUrls: Map<string, MonitoredUrl> = new Map();

  constructor() {
    this.users = new Map();
    this.projects = new Map();
    this.activityLogs = [];
    this.runningBots = new Map();
    this.conversations = new Map();
    this.initializeAdmin();
  }

  private async initializeAdmin() {
    const bcrypt = await import('bcryptjs');
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@telebot.com';
    const adminUsername = process.env.ADMIN_USERNAME || 'Adegboyega';
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword) {
      console.warn('ADMIN_PASSWORD is not set - skipping admin account initialization');
      return;
    }

    const hashedPassword = await bcrypt.default.hash(adminPassword, 10);

    const adminId = 'admin-' + Date.now();
    const admin: User = {
      id: adminId,
      email: adminEmail,
      username: adminUsername,
      password: hashedPassword,
      isPremium: true,
      isAdmin: true,
      botCount: 0,
      isVerified: true,
      verificationToken: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.users.set(adminId, admin);
    console.log('Admin account initialized - Email:', adminEmail, 'Username:', adminUsername);
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.email === email);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.username === username);
  }

  async getUserByVerificationToken(token: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(u => u.verificationToken === token);
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      id,
      isPremium: insertUser.isPremium ?? false,
      isAdmin: insertUser.isAdmin ?? false,
      botCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.set(id, user);
    console.log('User created:', user.email, 'Password hash length:', user.password.length);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;

    const updatedUser = {
      ...user,
      ...updates,
      updatedAt: new Date(),
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async deleteUser(id: string): Promise<boolean> {
    // Remove fingerprint association if user is deleted
    for (const [fingerprint, userId] of this.deviceFingerprints.entries()) {
      if (userId === id) {
        this.deviceFingerprints.delete(fingerprint);
        break;
      }
    }
    return this.users.delete(id);
  }

  async getProjectsByUserId(userId: string): Promise<Project[]> {
    return Array.from(this.projects.values())
      .filter(p => p.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getProject(id: string): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async getAllProjects(): Promise<Project[]> {
    return Array.from(this.projects.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createProject(insertProject: InsertProject & { userId: string }): Promise<Project> {
    const id = randomUUID();
    const project: Project = {
      ...insertProject,
      id,
      status: 'stopped',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.projects.set(id, project);

    await this.createActivityLog({
      type: 'generation',
      message: `Created new bot project: ${project.name}`,
      projectId: id,
    });

    return project;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;

    const updatedProject = {
      ...project,
      ...updates,
      updatedAt: new Date(),
    };
    this.projects.set(id, updatedProject);

    return updatedProject;
  }

  async deleteProject(id: string): Promise<boolean> {
    const project = this.projects.get(id);
    if (!project) return false;

    this.projects.delete(id);
    this.runningBots.delete(id);

    await this.createActivityLog({
      type: 'info',
      message: `Deleted bot project: ${project.name}`,
      projectId: id,
    });

    return true;
  }

  async getActivityLogs(limit: number = 50): Promise<ActivityLog[]> {
    return this.activityLogs
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, limit);
  }

  async createActivityLog(insertLog: InsertActivityLog): Promise<ActivityLog> {
    const log: ActivityLog = {
      ...insertLog,
      projectId: insertLog.projectId ?? null,
      id: randomUUID(),
      timestamp: new Date(),
    };
    this.activityLogs.push(log);

    if (this.activityLogs.length > 1000) {
      this.activityLogs = this.activityLogs.slice(-1000);
    }

    return log;
  }

  async getProjectStats(): Promise<ProjectStats> {
    const totalProjects = this.projects.size;
    const runningBots = this.runningBots.size;
    const totalGenerations = this.activityLogs.filter(log => log.type === 'generation').length;
    const successRate = totalGenerations > 0 ? Math.min(95 + Math.random() * 5, 100) : 100;

    return {
      totalProjects,
      runningBots,
      totalGenerations,
      successRate: Math.round(successRate),
    };
  }

  async getRunningBots(): Promise<RunningBot[]> {
    return Array.from(this.runningBots.values());
  }

  addRunningBot(projectId: string, name: string): void {
    this.runningBots.set(projectId, {
      id: projectId,
      name,
      startedAt: new Date(),
    });
  }

  removeRunningBot(projectId: string): void {
    this.runningBots.delete(projectId);
  }

  async getConversationSession(userId: string): Promise<ConversationSession | undefined> {
    return this.conversations.get(userId);
  }

  async createOrUpdateConversation(userId: string, messages: ChatMessage[]): Promise<ConversationSession> {
    const existing = this.conversations.get(userId);
    const session: ConversationSession = {
      id: existing?.id || randomUUID(),
      userId,
      messages,
      createdAt: existing?.createdAt || new Date(),
      updatedAt: new Date(),
    };
    this.conversations.set(userId, session);
    return session;
  }

  async clearConversationSession(userId: string): Promise<void> {
    this.conversations.delete(userId);
  }

  // Feature Requests
  async createFeatureRequest(data: any): Promise<any> {
    const id = randomUUID();
    const request = {
      ...data,
      id,
      status: 'pending',
      votes: 0,
      createdAt: new Date(),
    };
    this.featureRequests.set(id, request);
    return request;
  }

  async getFeatureRequests(): Promise<any[]> {
    return Array.from(this.featureRequests.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async voteFeatureRequest(id: string): Promise<void> {
    const request = this.featureRequests.get(id);
    if (request) {
      request.votes += 1;
    }
  }

  // Error Reports
  async createErrorReport(data: any): Promise<any> {
    const id = randomUUID();
    const report = {
      ...data,
      id,
      status: 'open',
      createdAt: new Date(),
    };
    this.errorReports.set(id, report);
    return report;
  }

  async getErrorReports(): Promise<any[]> {
    return Array.from(this.errorReports.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async updateErrorReportStatus(id: string, status: string): Promise<void> {
    const report = this.errorReports.get(id);
    if (report) {
      report.status = status;
    }
  }

  // Community Showcases
  async createShowcase(data: any): Promise<any> {
    const id = randomUUID();
    const showcase = {
      ...data,
      id,
      likes: 0,
      createdAt: new Date(),
    };
    this.showcases.set(id, showcase);
    return showcase;
  }

  async getShowcases(): Promise<any[]> {
    return Array.from(this.showcases.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async likeShowcase(id: string): Promise<void> {
    const showcase = this.showcases.get(id);
    if (showcase) {
      showcase.likes += 1;
    }
  }

  async addShowcaseComment(showcaseId: string, userId: string, username: string, isAdmin: boolean, content: string): Promise<any> {
    const comment = {
      id: randomUUID(),
      showcaseId,
      userId,
      username,
      isAdmin,
      content,
      createdAt: new Date(),
    };

    const comments = this.showcaseComments.get(showcaseId) || [];
    comments.push(comment);
    this.showcaseComments.set(showcaseId, comments);

    return comment;
  }

  async getShowcaseComments(showcaseId: string): Promise<any[]> {
    const comments = this.showcaseComments.get(showcaseId) || [];
    return comments.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  // Device Fingerprint Check
  async checkDeviceFingerprint(fingerprint: string): Promise<User | undefined> {
    const userId = this.deviceFingerprints.get(fingerprint);
    if (!userId) {
      return undefined;
    }
    return this.users.get(userId);
  }

  // Method to register a device fingerprint for a user
  async registerDeviceFingerprint(userId: string, fingerprint: string): Promise<void> {
    this.deviceFingerprints.set(fingerprint, userId);
  }

  // Get the global verification token
  getVerificationToken(): string {
    return process.env.VERIFICATION_TOKEN || 'TELEBOT-2025-VERIFY';
  }


  // Maintenance Mode
  isMaintenanceMode(): boolean {
    return this.maintenanceMode;
  }

  getMaintenanceMessage(): string {
    return this.maintenanceMessage;
  }

  setMaintenanceMode(enabled: boolean, message?: string): void {
    this.maintenanceMode = enabled;
    if (message) {
      this.maintenanceMessage = message;
    }
  }

  // Tools Methods
  async getAllTools(): Promise<Tool[]> {
    return Array.from(this.tools.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getTool(id: string): Promise<Tool | undefined> {
    return this.tools.get(id);
  }

  async getToolBySlug(slug: string): Promise<Tool | undefined> {
    return Array.from(this.tools.values()).find(t => t.slug === slug);
  }

  async createTool(insertTool: InsertTool): Promise<Tool> {
    const id = randomUUID();
    const tool: Tool = {
      ...insertTool,
      id,
      tier: insertTool.tier || 'free',
      rateLimit: insertTool.rateLimit || 10,
      enabled: insertTool.enabled !== undefined ? insertTool.enabled : true,
      usageCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.tools.set(id, tool);
    return tool;
  }

  async updateTool(id: string, updates: Partial<Tool>): Promise<Tool | undefined> {
    const tool = this.tools.get(id);
    if (!tool) return undefined;

    const updatedTool = {
      ...tool,
      ...updates,
      updatedAt: new Date(),
    };
    this.tools.set(id, updatedTool);
    return updatedTool;
  }

  async deleteTool(id: string): Promise<boolean> {
    return this.tools.delete(id);
  }

  async incrementToolUsage(id: string): Promise<void> {
    const tool = this.tools.get(id);
    if (tool) {
      tool.usageCount += 1;
    }
  }

  // Tool Executions Methods
  async createToolExecution(insertExecution: InsertToolExecution): Promise<ToolExecution> {
    const execution: ToolExecution = {
      ...insertExecution,
      id: randomUUID(),
      error: insertExecution.error || null,
      output: insertExecution.output || null,
      duration: insertExecution.duration || null,
      createdAt: new Date(),
    };
    this.toolExecutions.push(execution);

    // Keep only last 10000 executions in memory
    if (this.toolExecutions.length > 10000) {
      this.toolExecutions = this.toolExecutions.slice(-10000);
    }

    return execution;
  }

  async getToolExecutions(userId: string, limit: number = 50): Promise<ToolExecution[]> {
    return this.toolExecutions
      .filter(e => e.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async getUserToolExecutions(userId: string, toolId: string, since: Date): Promise<number> {
    return this.toolExecutions.filter(
      e => e.userId === userId &&
           e.toolId === toolId &&
           new Date(e.createdAt) >= since
    ).length;
  }

  // Monitored URLs Methods
  async getAllMonitoredUrls(): Promise<MonitoredUrl[]> {
    return Array.from(this.monitoredUrls.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getMonitoredUrl(id: string): Promise<MonitoredUrl | undefined> {
    return this.monitoredUrls.get(id);
  }

  async createMonitoredUrl(insertUrl: InsertMonitoredUrl): Promise<MonitoredUrl> {
    const id = randomUUID();
    const monitoredUrl: MonitoredUrl = {
      id,
      url: insertUrl.url,
      status: 'pending',
      lastPinged: null,
      responseTime: null,
      createdAt: new Date(),
    };
    this.monitoredUrls.set(id, monitoredUrl);
    return monitoredUrl;
  }

  async updateMonitoredUrl(id: string, updates: Partial<MonitoredUrl>): Promise<MonitoredUrl | undefined> {
    const url = this.monitoredUrls.get(id);
    if (!url) return undefined;

    const updatedUrl = {
      ...url,
      ...updates,
    };
    this.monitoredUrls.set(id, updatedUrl);
    return updatedUrl;
  }

  async deleteMonitoredUrl(id: string): Promise<boolean> {
    return this.monitoredUrls.delete(id);
  }
}

export const storage = new MemStorage();