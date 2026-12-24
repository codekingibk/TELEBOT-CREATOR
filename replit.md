# TELEBOT CREATOR

## Overview

TELEBOT CREATOR is an AI-powered web application that generates functional Telegram bots from natural language descriptions. The platform uses DeepSeek R1 AI to transform user requirements into complete, deployable Telegram bot code with a Matrix/cyberpunk-themed developer interface.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Technology Stack:**
- React with Vite build system
- TypeScript for type safety
- Tailwind CSS with shadcn/ui component library
- Socket.IO for real-time communication

**Design System:**
- Hybrid approach: Material Design foundation with Matrix/cyberpunk aesthetic overlay
- Monospace typography (Fira Code) throughout for terminal/code aesthetic
- Dark mode primary with Matrix green (#00FF41) accent color
- Glassmorphic overlays and glow effects for visual hierarchy

**Component Strategy:**
- Radix UI primitives for accessible, unstyled components
- Custom Matrix-themed styling via Tailwind CSS
- Component aliases configured for clean imports (@/components, @/lib, @/hooks)

### Backend Architecture

**Server Framework:**
- Express.js HTTP server
- Socket.IO for bidirectional real-time communication
- RESTful API endpoints for CRUD operations

**Code Generation Pipeline:**
1. User provides bot description and configuration
2. Request proxied to DeepSeek R1 AI service
3. AI generates complete Telegram bot code structure
4. File system manager creates project directory
5. Generated files saved to disk
6. Real-time progress updates via WebSockets

**Project Management:**
- UUID-based project identification
- File system-based storage (./projects directory)
- Metadata tracking for project history
- Support for multi-project workflows

**Bot Execution Environment:**
- Child process spawning for bot runtime
- npm-based dependency management
- Terminal emulation for bot output streaming
- Process lifecycle management (start/stop/restart)

### Data Storage

**File System Structure:**
```
projects/
  ├── {uuid}/
      ├── index.js (main bot file)
      ├── package.json
      ├── .gitignore
      ├── README.md
      └── node_modules/
```

**No Traditional Database:**
- Projects stored directly on file system
- Metadata derived from file timestamps and content
- No persistence layer for user accounts (stateless)

**Configuration Management:**
- Environment variables for API credentials
- In-memory state for active bot processes
- JSON configuration files per project

### External Dependencies

**AI Integration:**
- **DeepSeek R1** via Hugging Face Space (https://ginigen-deepseek-r1.hf.space)
- Custom proxy server to handle CORS and API routing
- Timeout: 120 seconds for AI generation requests
- Streaming support for real-time generation feedback

**Telegram Bot Framework:**
- **Telegraf** (v4.12.2+) as primary bot framework
- Generated bots use this framework by default
- Support for custom command structures and handlers

**Real-time Communication:**
- **Socket.IO** for bidirectional events
- Channels: generation-progress, terminal-output, bot-output, dependency-installed
- Automatic reconnection handling

**Node.js Ecosystem:**
- **axios** for HTTP requests
- **cheerio** for HTML parsing (scraping capabilities)
- **fs-extra** for enhanced file system operations
- **uuid** for unique identifiers
- **multer** for file upload handling

**UI Component Libraries:**
- **shadcn/ui** (New York style variant)
- **Radix UI** primitives for 20+ component types
- **class-variance-authority** for component variants
- **cmdk** for command palette functionality

**Development Tools:**
- **Vite** with React plugin
- **TypeScript** with strict mode enabled
- **Drizzle ORM** configured (for future PostgreSQL integration)
- **@neondatabase/serverless** for database connectivity
- Replit-specific plugins for dev environment integration

**Security Considerations:**
- File size limits (10MB max)
- Allowed file type restrictions (.js, .json, .md, .txt, .env)
- Token validation for Telegram bot credentials
- Process isolation for running bots

**Deployment Architecture:**
- Monorepo structure (client + server)
- Build process: client (Vite) → dist/public, server (esbuild) → dist
- Production mode uses compiled artifacts
- Development mode uses tsx for TypeScript execution