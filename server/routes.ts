import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { deepseekAPI } from "./utils/deepseek";
import { fileManager } from "./utils/file-manager";
import { botRunner } from "./utils/bot-runner";
import { dependencyManager } from "./utils/dependency-manager";
import { insertProjectSchema, insertActivityLogSchema, insertUserSchema, loginSchema, insertToolSchema, type User, type ChatMessage, type PendingFileChange, type Project, type Tool } from "@shared/schema";
import { fromZodError } from "zod-validation-error";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { executeToolHandler, isValidHandler } from "./utils/tools-executor";
import { registerPingerRoutes } from "./routes/pinger";
// Import getDB and maintenanceMode from your database module if they are used in the override route
// Assuming getDB and maintenanceMode are available and correctly imported
// import { getDB, maintenanceMode } from "./database"; 

async function checkMaintenanceMode(req: Request, res: Response, next: NextFunction): Promise<void> {
  // Skip maintenance check for admin and auth routes
  if (req.path.startsWith('/api/admin') || req.path.startsWith('/api/auth')) {
    next();
    return;
  }

  // Secret bypass parameter - only known to admin
  const bypassKey = req.query.override as string;
  if (bypassKey === 'telebot-admin-2025') {
    next();
    return;
  }

  // Check if maintenance mode is enabled
  if (storage.isMaintenanceMode()) {
    // Allow admins to bypass maintenance mode
    if (req.session.userId) {
      const user = await storage.getUser(req.session.userId);
      if (user?.isAdmin) {
        next();
        return;
      }
    }

    res.status(503).json({ 
      error: 'Service Unavailable',
      message: storage.getMaintenanceMessage(),
      maintenanceMode: true
    });
    return;
  }

  next();
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.session.userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.session.userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const user = await storage.getUser(req.session.userId);
  if (!user || !user.isAdmin) {
    res.status(403).json({ error: 'Forbidden - Admin access required' });
    return;
  }

  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const wsClients = new Set<WebSocket>();

  wss.on('connection', (ws) => {
    console.log('WebSocket client connected');
    wsClients.add(ws);

    ws.on('close', () => {
      console.log('WebSocket client disconnected');
      wsClients.delete(ws);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      wsClients.delete(ws);
    });

    ws.send(JSON.stringify({ type: 'connected', message: 'WebSocket connection established' }));
  });

  function broadcast(data: any): void {
    const message = JSON.stringify(data);
    wsClients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  // Authentication Routes
  app.post('/api/auth/register', async (req, res) => {
    try {
      const validationResult = insertUserSchema.safeParse(req.body);

      if (!validationResult.success) {
        return res.status(400).json({ 
          error: fromZodError(validationResult.error).toString() 
        });
      }

      const { email, username, password } = validationResult.data;
      const { deviceFingerprint } = req.body;

      // Check device fingerprint for duplicate accounts
      if (deviceFingerprint) {
        const existingDevice = await storage.checkDeviceFingerprint(deviceFingerprint);
        if (existingDevice) {
          return res.status(429).json({ 
            error: 'Multiple account creation detected from this device. Only one account per device is allowed.' 
          });
        }
      }

      const existingEmail = await storage.getUserByEmail(email);
      if (existingEmail) {
        return res.status(400).json({ error: 'Email already registered' });
      }

      const existingUsername = await storage.getUserByUsername(username);
      if (existingUsername) {
        return res.status(400).json({ error: 'Username already taken' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const user = await storage.createUser({
        email,
        username,
        password: hashedPassword,
        isPremium: false,
        isAdmin: false,
        isVerified: false,
        autoRestartAfterChanges: false,
      });

      // Update device fingerprint after successful creation
      if (deviceFingerprint) {
        await storage.updateUser(user.id, { deviceFingerprint });
      }

      // Set session to log the user in
      req.session.userId = user.id;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const { password: _, ...userWithoutPassword } = user;
      res.json({ 
        ...userWithoutPassword, 
        needsVerification: true,
        supportGroup: 'https://t.me/+GBxwUOxkZIE4MDg0'
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ error: 'Failed to register user' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const validationResult = loginSchema.safeParse(req.body);

      if (!validationResult.success) {
        return res.status(400).json({ 
          error: fromZodError(validationResult.error).toString() 
        });
      }

      const { email, password } = validationResult.data;

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);

      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      req.session.userId = user.id;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Failed to login' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to logout' });
      }
      res.json({ success: true });
    });
  });

  app.get('/api/auth/me', async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.json(null);
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        return res.json(null);
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch user' });
    }
  });

  // Admin initialization route - creates/updates the admin user.
  // Requires ADMIN_SETUP_TOKEN (x-admin-setup-token header or setupToken body) and ADMIN_PASSWORD env vars.
  app.post('/api/auth/init-admin', async (req, res) => {
    try {
      const setupToken = process.env.ADMIN_SETUP_TOKEN;
      const providedToken = req.headers['x-admin-setup-token'] || req.body?.setupToken;

      if (!setupToken || !providedToken || providedToken !== setupToken) {
        return res.status(403).json({ error: 'Admin initialization is disabled' });
      }

      const adminEmail = process.env.ADMIN_EMAIL || 'admin@telebot.com';
      const adminUsername = process.env.ADMIN_USERNAME || 'Adegboyega';
      const adminPassword = process.env.ADMIN_PASSWORD;

      if (!adminPassword) {
        return res.status(500).json({ error: 'ADMIN_PASSWORD is not configured' });
      }

      // Check if an admin with this email already exists
      const existingAdmin = await storage.getUserByEmail(adminEmail);

      const hashedPassword = await bcrypt.hash(adminPassword, 10);

      if (existingAdmin) {
        await storage.updateUser(existingAdmin.id, {
          isAdmin: true,
          isPremium: true,
          isVerified: true,
          password: hashedPassword
        });
        return res.json({
          success: true,
          message: 'Admin account updated successfully',
          username: adminUsername,
          email: adminEmail
        });
      }

      await storage.createUser({
        email: adminEmail,
        username: adminUsername,
        password: hashedPassword,
        isPremium: true,
        isAdmin: true,
        autoRestartAfterChanges: false,
      });

      res.json({
        success: true,
        message: 'Admin account created successfully',
        username: adminUsername,
        email: adminEmail
      });
    } catch (error) {
      console.error('Admin initialization error:', error);
      res.status(500).json({ error: 'Failed to initialize admin' });
    }
  });

  // Get verification token
  app.get('/api/auth/verification-token', (req, res) => {
    const token = storage.getVerificationToken();
    res.json({ 
      token,
      supportGroup: 'https://t.me/+GBxwUOxkZIE4MDg0'
    });
  });

  // Verify user with token (no auth required - users provide email)
  app.post('/api/auth/verify', async (req, res) => {
    try {
      const { token, email } = req.body;
      const correctToken = storage.getVerificationToken();

      if (!token) {
        return res.status(400).json({ error: 'Verification token is required' });
      }

      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      if (token !== correctToken) {
        return res.status(400).json({ error: 'Invalid verification token' });
      }

      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (user.isVerified) {
        // Log them in and return success
        req.session.userId = user.id;
        await new Promise<void>((resolve, reject) => {
          req.session.save((err) => {
            if (err) reject(err);
            else resolve();
          });
        });

        return res.json({ 
          success: true, 
          message: 'Account already verified',
          alreadyVerified: true
        });
      }

      await storage.updateUser(user.id, { isVerified: true });

      // Log the user in after verification
      req.session.userId = user.id;
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      const { password: _, ...userWithoutPassword } = await storage.getUser(user.id) as User;
      res.json({ 
        success: true, 
        message: 'Account verified successfully',
        user: userWithoutPassword
      });
    } catch (error) {
      console.error('Verification error:', error);
      res.status(500).json({ error: 'Failed to verify account' });
    }
  });

  // Public maintenance status (used by the client to show the maintenance page to all users)
  app.get('/api/maintenance/status', (req, res) => {
    res.json({
      enabled: storage.isMaintenanceMode(),
      message: storage.getMaintenanceMessage(),
    });
  });

  // Apply maintenance mode check to all non-admin/auth routes
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/admin') && !req.path.startsWith('/api/auth')) {
      checkMaintenanceMode(req, res, next);
    } else {
      next();
    }
  });

  // Emergency maintenance mode override endpoint (admin only)
  app.get('/api/maintenance/override', async (req, res) => {
    const override = req.query.override;
    if (override === 'telebot-admin-2025') {
      // Turn off maintenance mode permanently
      // Assuming getDB and maintenanceMode are correctly imported and available
      // If not, this part needs to be adjusted based on your actual database setup
      // For now, we'll simulate disabling maintenance mode
      storage.setMaintenanceMode(false, ''); // Simulating disabling maintenance mode
      res.json({ 
        success: true, 
        message: 'Maintenance mode disabled',
        maintenanceMode: false 
      });
    } else {
      res.status(403).json({ error: 'Invalid override code' });
    }
  });

  // Admin Routes
  app.get('/api/admin/maintenance', requireAdmin, async (req, res) => {
    try {
      res.json({
        enabled: storage.isMaintenanceMode(),
        message: storage.getMaintenanceMessage(),
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch maintenance status' });
    }
  });

  app.post('/api/admin/maintenance', requireAdmin, async (req, res) => {
    try {
      const { enabled, message } = req.body;
      storage.setMaintenanceMode(enabled, message);

      broadcast({
        type: 'maintenance-mode',
        enabled,
        message: message || storage.getMaintenanceMessage(),
      });

      res.json({
        success: true,
        enabled,
        message: message || storage.getMaintenanceMessage(),
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update maintenance mode' });
    }
  });

  app.get('/api/admin/users', requireAdmin, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      const usersWithoutPasswords = users.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.patch('/api/admin/users/:id/premium', requireAdmin, async (req, res) => {
    try {
      const { isPremium } = req.body;
      const user = await storage.updateUser(req.params.id, { isPremium });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update user' });
    }
  });

  app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
    try {
      const success = await storage.deleteUser(req.params.id);
      if (!success) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete user' });
    }
  });

  // Project Stats
  app.get('/api/projects/stats', async (req, res) => {
    try {
      const stats = await storage.getProjectStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch stats' });
    }
  });

  // Activity Logs
  app.get('/api/projects/activity', async (req, res) => {
    try {
      const activities = await storage.getActivityLogs(50);
      res.json(activities);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch activity logs' });
    }
  });

  // Running Bots
  app.get('/api/projects/running', async (req, res) => {
    try {
      const runningBots = await storage.getRunningBots();
      res.json(runningBots);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch running bots' });
    }
  });

  // Get All Projects
  app.get('/api/projects', requireAuth, async (req, res) => {
    try {
      const projects = await storage.getProjectsByUserId(req.session.userId!);
      res.json(projects);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch projects' });
    }
  });

  // Get Single Project
  app.get('/api/projects/:id', async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }
      res.json(project);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch project' });
    }
  });

  // Delete Project
  app.delete('/api/projects/:id', requireAuth, async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);

      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      if (project.userId !== req.session.userId) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      if (botRunner.isRunning(projectId)) {
        await botRunner.stopBot(projectId, wsClients);
      }

      await fileManager.deleteProject(projectId);
      await storage.deleteProject(projectId);

      const user = await storage.getUser(req.session.userId!);
      if (user && user.botCount > 0) {
        await storage.updateUser(req.session.userId!, { 
          botCount: user.botCount - 1 
        });
      }

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete project' });
    }
  });

  // Start Bot
  app.post('/api/projects/:id/start', async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);

      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      if (botRunner.isRunning(projectId)) {
        return res.status(400).json({ error: 'Bot is already running' });
      }

      await botRunner.startBot(projectId, wsClients);
      await storage.updateProject(projectId, { status: 'running' });
      storage.addRunningBot(projectId, project.name);

      await storage.createActivityLog({
        type: 'start',
        message: `Started bot: ${project.name}`,
        projectId,
      });

      broadcast({ type: 'bot-started', projectId, name: project.name });

      res.json({ success: true, message: 'Bot started successfully' });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to start bot' });
    }
  });

  // Stop Bot
  app.post('/api/projects/:id/stop', async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);

      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      if (!botRunner.isRunning(projectId)) {
        return res.status(400).json({ error: 'Bot is not running' });
      }

      await botRunner.stopBot(projectId, wsClients);
      await storage.updateProject(projectId, { status: 'stopped' });
      storage.removeRunningBot(projectId);

      await storage.createActivityLog({
        type: 'stop',
        message: `Stopped bot: ${project.name}`,
        projectId,
      });

      res.json({ success: true, message: 'Bot stopped successfully' });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to stop bot' });
    }
  });

  // Validate Bot Token
  app.post('/api/generate/validate-token', async (req, res) => {
    try {
      const { token } = req.body;

      if (!token) {
        return res.json({ valid: false });
      }

      const tokenRegex = /^\d+:[A-Za-z0-9_-]+$/;
      const valid = tokenRegex.test(token);

      res.json({ valid });
    } catch (error) {
      res.json({ valid: false });
    }
  });

  // Generate Bot
  app.post('/api/generate/bot', requireAuth, async (req, res) => {
    try {
      if (!req.session.userId) {
        console.log('Bot generation failed: No session userId');
        return res.status(401).json({ error: 'Authentication required. Please log in again.' });
      }

      const user = await storage.getUser(req.session.userId);
      if (!user) {
        console.log('Bot generation failed: User not found for session userId:', req.session.userId);
        return res.status(401).json({ error: 'User not found. Please log in again.' });
      }

      if (!user.isVerified) {
        return res.status(403).json({ 
          error: 'Email verification required',
          message: 'Please verify your email before creating bots.'
        });
      }

      const FREE_BOT_LIMIT = 5;
      if (!user.isPremium && user.botCount >= FREE_BOT_LIMIT) {
        return res.status(403).json({ 
          error: `Free plan limit reached. You can create up to ${FREE_BOT_LIMIT} bots. Upgrade to premium for unlimited bots.`,
          limitReached: true
        });
      }

      const validationResult = insertProjectSchema.safeParse(req.body);

      if (!validationResult.success) {
        const error = fromZodError(validationResult.error);
        return res.status(400).json({ error: error.message });
      }

      const projectData = validationResult.data;

      broadcast({ 
        type: 'generation-progress', 
        message: 'Initializing AI generation...', 
        progress: 10 
      });

      const project = await storage.createProject({
        ...projectData,
        userId: user.id
      });

      broadcast({ 
        type: 'generation-progress', 
        message: 'Generating bot code with DeepSeek R1...', 
        progress: 30 
      });

      const files = await deepseekAPI.generateBotCode({
        token: projectData.token,
        ownerId: projectData.ownerId,
        name: projectData.name,
        username: projectData.username,
        description: projectData.description,
        features: projectData.features,
      });

      broadcast({ 
        type: 'generation-progress', 
        message: 'Creating project files...', 
        progress: 60 
      });

      await fileManager.createProjectFiles(project.id, files);

      broadcast({ 
        type: 'generation-progress', 
        message: 'Installing dependencies...', 
        progress: 75 
      });

      try {
        await dependencyManager.installDependencies(project.id, wsClients);
      } catch (depError) {
        console.error('Dependency installation failed:', depError);
      }

      broadcast({ 
        type: 'generation-progress', 
        message: 'Bot generated successfully!', 
        progress: 100 
      });

      broadcast({ 
        type: 'generation-complete', 
        projectId: project.id,
        name: project.name 
      });

      await storage.updateUser(user.id, { 
        botCount: user.botCount + 1 
      });

      res.json({ 
        success: true, 
        projectId: project.id,
        name: project.name,
        message: 'Bot generated successfully' 
      });
    } catch (error: any) {
      await storage.createActivityLog({
        type: 'error',
        message: `Bot generation failed: ${error.message}`,
      });

      broadcast({ 
        type: 'generation-error', 
        message: error.message 
      });

      res.status(500).json({ error: error.message || 'Failed to generate bot' });
    }
  });

  // Get File Tree
  app.get('/api/files/:projectId', async (req, res) => {
    try {
      const {projectId} = req.params;
      const project = await storage.getProject(projectId);

      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      const fileTree = await fileManager.getFileTree(projectId);
      res.json(fileTree);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch file tree' });
    }
  });

  // Get File Content
  app.get('/api/files/:projectId/*', async (req, res) => {
    try {
      const {projectId} = req.params;
      const filePath = (req.params as any)[0];

      if (!filePath) {
        return res.status(400).json({ error: 'File path is required' });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      const content = await fileManager.readFile(projectId, filePath);
      res.json({ content });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to read file' });
    }
  });

  // Update File Content
  app.post('/api/files/:projectId/*', async (req, res) => {
    try {
      const {projectId} = req.params;
      const filePath = (req.params as any)[0];
      const { content } = req.body;

      if (!filePath) {
        return res.status(400).json({ error: 'File path is required' });
      }

      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      await fileManager.writeFile(projectId, filePath, content);

      await storage.createActivityLog({
        type: 'info',
        message: `Updated file: ${filePath}`,
        projectId,
      });

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to write file' });
    }
  });

  // Terminal Execute Command - DISABLED for security
  app.post('/api/terminal/execute', async (req, res) => {
    return res.status(403).json({ 
      error: 'Terminal execution has been disabled for security reasons',
      message: 'Please use the Terminal UI within your project context only'
    });
  });

  // AI Chat
  app.post('/api/ai/chat', requireAuth, async (req, res) => {
    try {
      // Verify secret token for AI chat access
      const authToken = req.headers['x-ai-auth-token'];
      const expectedToken = process.env.AI_CHAT_SECRET || 'telebot-ai-secret-2025';

      if (authToken !== expectedToken) {
        return res.status(403).json({ error: 'Unauthorized AI access' });
      }

      const {message, projectId, messages: clientMessages} = req.body;

      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }

      const userId = req.session.userId!;

      // Get or create conversation session
      let conversation = await storage.getConversationSession(userId);
      const conversationHistory = conversation?.messages || [];

      // Add user message to history
      const userMessage: ChatMessage = {
        role: 'user',
        content: message,
        timestamp: new Date(),
      };

      // Get project context
      const projects = await storage.getProjectsByUserId(userId);
      const recentActivities = await storage.getActivityLogs(5);

      let projectContext = {
        currentProject: projects.length > 0 ? projects[0].name : 'None',
        totalProjects: projects.length,
        recentActivity: recentActivities.map(a => a.message).join(', '),
        projectFiles: '',
        mentionedFiles: ''
      };

      // If a project is selected, get its file structure
      if (projectId) {
        const project = await storage.getProject(projectId);
        if (project) {
          projectContext.currentProject = project.name;
          try {
            const fileTree = await fileManager.getFileTree(projectId);
            projectContext.projectFiles = JSON.stringify(fileTree, null, 2);
          } catch (e) {
            console.log('Could not load file tree');
          }
        }
      }

      // Extract file mentions using @ symbol
      const fileMentions = message.match(/@(\S+)/g);
      const mentionedFileNames: string[] = [];
      if (fileMentions && projectId) {
        const fileContents: string[] = [];
        for (const mention of fileMentions) {
          const fileName = mention.substring(1);
          mentionedFileNames.push(fileName);
          try {
            const content = await fileManager.readFile(projectId, fileName);
            fileContents.push(`File: ${fileName}\n\`\`\`\n${content}\n\`\`\``);
          } catch (e) {
            fileContents.push(`File: ${fileName} (not found)`);
          }
        }
        projectContext.mentionedFiles = fileContents.join('\n\n');
      }

      // Detect if user wants to edit/modify files
      const isEditRequest = /\b(edit|modify|change|update|fix|rewrite|improve|add|remove|delete)\b/i.test(message);

      // Build conversation history for context (limit to last 10 messages)
      const recentHistory = conversationHistory.slice(-10);
      const historyText = recentHistory.map(msg => 
        `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`
      ).join('\n\n');

      const prompt = `You are a friendly and helpful Telegram bot development expert with file editing capabilities.

${historyText ? `Previous Conversation:\n${historyText}\n\n` : ''}

User message: ${message}

Project Context:
- Current Project: ${projectContext.currentProject}
- Total Projects: ${projectContext.totalProjects}
- Recent Activity: ${projectContext.recentActivity}
${projectContext.mentionedFiles ? `\nMentioned Files:\n${projectContext.mentionedFiles}` : ''}
${projectContext.projectFiles ? `\nProject Files:\n${projectContext.projectFiles}` : ''}

${isEditRequest && mentionedFileNames.length > 0 ? `
EDIT MODE ACTIVE:
- User wants to edit file(s): ${mentionedFileNames.join(', ')}
- You MUST format your response in this EXACT format:

EXPLANATION:
[Explain what changes you'll make here]

CODE_CHANGE:
filename: ${mentionedFileNames[0]}
\`\`\`
[Complete file content here]
\`\`\`

- The user will review and approve changes before they are applied
- Provide ONLY ONE file change per response
- Format MUST be exact: EXPLANATION followed by CODE_CHANGE with filename and code block
` : ''}

Instructions:
- Be conversational and friendly
- Answer questions about Telegram bots and development
- Remember our conversation history when responding
- If files are mentioned with @, you can READ and ANALYZE them
- When the user asks to edit/modify a file, format the response as shown above
- Keep responses helpful and concise

Respond naturally:`;

      try {
        const chatResponse = await deepseekAPI.generateChatResponse(prompt, projectContext);

        // Parse response for code changes
        const pendingChanges: PendingFileChange[] = [];

        if (isEditRequest && mentionedFileNames.length > 0) {
          const codeChangeMatch = chatResponse.match(/CODE_CHANGE:\s*filename:\s*(\S+)\s*```([\s\S]*?)```/i);
          const explanationMatch = chatResponse.match(/EXPLANATION:\s*([\s\S]*?)(?=CODE_CHANGE:|$)/i);

          if (codeChangeMatch && explanationMatch) {
            const fileName = codeChangeMatch[1].trim();
            const fileContent = codeChangeMatch[2].trim();
            const explanation = explanationMatch[1].trim();

            pendingChanges.push({
              id: randomUUID(),
              fileName,
              fileContent,
              explanation,
              status: 'pending'
            });
          }
        }

        // Create assistant message
        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: chatResponse,
          timestamp: new Date(),
          pendingChanges: pendingChanges.length > 0 ? pendingChanges : undefined,
        };

        // Update conversation history
        const updatedMessages = [...conversationHistory, userMessage, assistantMessage];
        await storage.createOrUpdateConversation(userId, updatedMessages);

        res.json({ 
          response: chatResponse,
          pendingChanges: pendingChanges.length > 0 ? pendingChanges : undefined,
          conversationId: conversation?.id
        });
      } catch (error) {
        const fallbackResponse = `I'm having a bit of trouble connecting to my AI brain right now, but I'm still here to help! 

Could you rephrase your question about "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"? I'll do my best to assist you with your Telegram bot development needs once my connection is back.`;

        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: fallbackResponse,
          timestamp: new Date(),
        };

        const updatedMessages = [...conversationHistory, userMessage, assistantMessage];
        await storage.createOrUpdateConversation(userId, updatedMessages);

        res.json({ response: fallbackResponse });
      }
    } catch (error) {
      res.status(500).json({ error: 'Failed to process chat message' });
    }
  });

  // Get conversation history
  app.get('/api/ai/conversation', requireAuth, async (req, res) => {
    try {
      const conversation = await storage.getConversationSession(req.session.userId!);

      if (!conversation) {
        return res.json({ messages: [] });
      }

      res.json({ messages: conversation.messages });
    } catch (error) {
      res.status(500).json({ error: 'Failed to load conversation' });
    }
  });

  // Clear conversation history
  app.post('/api/ai/clear-conversation', requireAuth, async (req, res) => {
    try {
      await storage.clearConversationSession(req.session.userId!);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to clear conversation' });
    }
  });

  // Apply code change
  app.post('/api/ai/apply-change', requireAuth, async (req, res) => {
    try {
      const {changeId, projectId} = req.body;

      if (!changeId || !projectId) {
        return res.status(400).json({ error: 'Change ID and Project ID are required' });
      }

      // Get conversation to find the pending change
      const conversation = await storage.getConversationSession(req.session.userId!);

      if (!conversation) {
        return res.status(404).json({ error: 'Conversation not found' });
      }

      // Find the change in the conversation
      let changeFound = false;
      let fileName = '';
      let fileContent = '';

      for (const msg of conversation.messages) {
        if (msg.pendingChanges) {
          const change = msg.pendingChanges.find(c => c.id === changeId);
          if (change && change.status === 'pending') {
            fileName = change.fileName;
            fileContent = change.fileContent;
            change.status = 'applied';
            changeFound = true;
            break;
          }
        }
      }

      if (!changeFound) {
        return res.status(404).json({ error: 'Change not found or already applied' });
      }

      // Apply the change to the file
      await fileManager.writeFile(projectId, fileName, fileContent);

      // Update conversation
      await storage.createOrUpdateConversation(req.session.userId!, conversation.messages);

      await storage.createActivityLog({
        type: 'info',
        message: `AI Assistant updated file: ${fileName}`,
        projectId,
      });

      res.json({ success: true, fileName });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to apply change' });
    }
  });

  // Feature Requests
  app.get('/api/community/feature-requests', async (req, res) => {
    try {
      const requests = await storage.getFeatureRequests();
      res.json(requests);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch feature requests' });
    }
  });

  app.post('/api/community/feature-requests', requireAuth, async (req, res) => {
    try {
      const request = await storage.createFeatureRequest({
        ...req.body,
        userId: req.session.userId,
      });
      res.json(request);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create feature request' });
    }
  });

  app.post('/api/community/feature-requests/:id/vote', requireAuth, async (req, res) => {
    try {
      await storage.voteFeatureRequest(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to vote' });
    }
  });

  // Error Reports
  app.get('/api/community/error-reports', async (req, res) => {
    try {
      const reports = await storage.getErrorReports();
      res.json(reports);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch error reports' });
    }
  });

  app.post('/api/community/error-reports', requireAuth, async (req, res) => {
    try {
      const report = await storage.createErrorReport({
        ...req.body,
        userId: req.session.userId,
      });
      res.json(report);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create error report' });
    }
  });

  // Community Showcases
  app.get('/api/community/showcases', async (req, res) => {
    try {
      const showcases = await storage.getShowcases();
      res.json(showcases);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch showcases' });
    }
  });

  app.post('/api/community/showcases', requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      const showcase = await storage.createShowcase({
        ...req.body,
        userId: req.session.userId,
        username: user?.username,
      });
      res.json(showcase);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create showcase' });
    }
  });

  app.post('/api/community/showcases/:id/like', requireAuth, async (req, res) => {
    try {
      await storage.likeShowcase(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to like showcase' });
    }
  });

  app.get('/api/community/showcases/:id/comments', async (req, res) => {
    try {
      const comments = await storage.getShowcaseComments(req.params.id);
      res.json(comments);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch comments' });
    }
  });

  app.post('/api/community/showcases/:id/comments', requireAuth, async (req, res) => {
    try {
      const { content } = req.body;
      const user = await storage.getUser(req.session.userId!);

      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }

      const comment = await storage.addShowcaseComment(
        req.params.id,
        user.id,
        user.username,
        user.isAdmin,
        content
      );

      res.json(comment);
    } catch (error) {
      res.status(500).json({ error: 'Failed to add comment' });
    }
  });

  // Update Bot Settings
  app.patch('/api/projects/:id/settings', requireAuth, async (req, res) => {
    try {
      const {id} = req.params;
      const {token, ownerId, features} = req.body;

      const project = await storage.getProject(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }

      if (project.userId !== req.session.userId) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      // Update project in storage
      const updates: Partial<Project> = {};
      if (token !== undefined) updates.token = token;
      if (ownerId !== undefined) updates.ownerId = ownerId;
      if (features !== undefined) updates.features = features;

      await storage.updateProject(id, updates);

      // Update config.js file
      const configPath = 'config.js';
      try {
        const currentConfig = await fileManager.readFile(id, configPath);

        // Update the config file with new values
        let updatedConfig = currentConfig;

        if (token !== undefined) {
          updatedConfig = updatedConfig.replace(
            /token:\s*process\.env\.BOT_TOKEN\s*\|\|\s*['"][^'"]*['"]/,
            `token: process.env.BOT_TOKEN || '${token}'`
          );
        }

        if (ownerId !== undefined) {
          updatedConfig = updatedConfig.replace(
            /ownerId:\s*\d+/,
            `ownerId: ${ownerId}`
          );
        }

        if (features !== undefined) {
          const featuresObj = {
            advancedLogging: features.includes('logging'),
            adminCommands: features.includes('admin-commands'),
            userSessions: features.includes('user-sessions')
          };

          updatedConfig = updatedConfig.replace(
            /features:\s*\{[\s\S]*?\}/,
            `features: {
        advancedLogging: ${featuresObj.advancedLogging},
        adminCommands: ${featuresObj.adminCommands},
        userSessions: ${featuresObj.userSessions}
    }`
          );
        }

        await fileManager.writeFile(id, configPath, updatedConfig);

        await storage.createActivityLog({
          type: 'info',
          message: `Updated bot settings for: ${project.name}`,
          projectId: id,
        });

        res.json({ success: true, message: 'Bot settings updated successfully' });
      } catch (fileError) {
        res.status(500).json({ error: 'Failed to update config file' });
      }
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update bot settings' });
    }
  });

  // ==================== TOOLS ROUTES ====================

  // Get all tools with optional tier filtering
  app.get('/api/tools', checkMaintenanceMode, requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      let tools = await storage.getAllTools();

      // Filter by tier if specified
      const tier = req.query.tier as string | undefined;
      if (tier === 'free' || tier === 'premium') {
        tools = tools.filter(t => t.tier === tier && t.enabled);
      } else {
        tools = tools.filter(t => t.enabled);
      }

      // If user is not premium, hide premium-only tools
      if (!user.isPremium) {
        tools = tools.filter(t => t.tier === 'free');
      }

      res.json(tools);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch tools' });
    }
  });

  // Execute a tool
  app.post('/api/tools/:id/execute', checkMaintenanceMode, requireAuth, async (req, res) => {
    try {
      const {id} = req.params;
      const input = req.body;

      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const tool = await storage.getTool(id);
      if (!tool) {
        return res.status(404).json({ error: 'Tool not found' });
      }

      if (!tool.enabled) {
        return res.status(403).json({ error: 'This tool is currently disabled' });
      }

      // Check premium access
      if (tool.tier === 'premium' && !user.isPremium) {
        return res.status(402).json({ 
          error: 'Premium subscription required',
          message: 'This tool requires a premium subscription. Please upgrade to access premium features.',
          tier: 'premium'
        });
      }

      // Rate limiting check
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const recentExecutions = await storage.getUserToolExecutions(user.id, id, oneHourAgo);

      if (recentExecutions >= tool.rateLimit) {
        return res.status(429).json({ 
          error: 'Rate limit exceeded',
          message: `You can only use this tool ${tool.rateLimit} times per hour. Please try again later.`,
          retryAfter: 3600 - Math.floor((Date.now() - oneHourAgo.getTime()) / 1000)
        });
      }

      // Execute the tool
      const result = await executeToolHandler(tool.handlerKey, input);

      // Log execution
      const execution = await storage.createToolExecution({
        toolId: id,
        userId: user.id,
        input,
        output: result.success ? result.output : null,
        status: result.success ? 'success' : 'error',
        error: result.error || null,
        duration: result.duration
      });

      // Increment usage counter
      if (result.success) {
        await storage.incrementToolUsage(id);
      }

      if (!result.success) {
        return res.status(400).json({ 
          error: result.error,
          executionId: execution.id
        });
      }

      res.json({ 
        success: true,
        output: result.output,
        executionId: execution.id,
        duration: result.duration
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Tool execution failed' });
    }
  });

  // Get user's tool execution history
  app.get('/api/tools/history', checkMaintenanceMode, requireAuth, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const executions = await storage.getToolExecutions(req.session.userId!, limit);

      res.json(executions);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch execution history' });
    }
  });

  // Admin: Create a new tool
  app.post('/api/admin/tools', checkMaintenanceMode, requireAdmin, async (req, res) => {
    try {
      const validationResult = insertToolSchema.safeParse(req.body);

      if (!validationResult.success) {
        return res.status(400).json({ 
          error: fromZodError(validationResult.error).toString() 
        });
      }

      const tool = await storage.createTool(validationResult.data);
      res.json(tool);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to create tool' });
    }
  });

  // Admin: Update a tool
  app.patch('/api/admin/tools/:id', checkMaintenanceMode, requireAdmin, async (req, res) => {
    try {
      const {id} = req.params;
      const updates = req.body;

      const tool = await storage.updateTool(id, updates);
      if (!tool) {
        return res.status(404).json({ error: 'Tool not found' });
      }

      res.json(tool);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to update tool' });
    }
  });

  // Admin: Delete a tool
  app.delete('/api/admin/tools/:id', checkMaintenanceMode, requireAdmin, async (req, res) => {
    try {
      const {id} = req.params;
      const success = await storage.deleteTool(id);

      if (!success) {
        return res.status(404).json({ error: 'Tool not found' });
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to delete tool' });
    }
  });

  // Register pinger routes
  registerPingerRoutes(app);

  return httpServer;
}