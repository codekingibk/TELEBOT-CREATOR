import { spawn, ChildProcess } from 'child_process';
import path from 'path';
import { fileManager } from './file-manager';
import { WebSocket } from 'ws';

export class BotRunner {
  private runningProcesses: Map<string, ChildProcess> = new Map();

  async startBot(projectId: string, wsClients: Set<WebSocket>): Promise<void> {
    if (this.runningProcesses.has(projectId)) {
      throw new Error('Bot is already running');
    }

    const projectPath = fileManager.getProjectPath(projectId);
    
    const botProcess = spawn('node', ['bot.js'], {
      cwd: projectPath,
      env: {
        ...process.env,
        NODE_ENV: 'production',
      },
    });

    this.runningProcesses.set(projectId, botProcess);

    botProcess.stdout?.on('data', (data) => {
      const output = data.toString();
      console.log(`[${projectId}] ${output}`);
      
      this.broadcast(wsClients, {
        type: 'bot-output',
        projectId,
        output,
      });
    });

    botProcess.stderr?.on('data', (data) => {
      const error = data.toString();
      console.error(`[${projectId}] ${error}`);
      
      this.broadcast(wsClients, {
        type: 'bot-output',
        projectId,
        output: error,
      });
    });

    botProcess.on('close', (code) => {
      console.log(`[${projectId}] Bot process exited with code ${code}`);
      this.runningProcesses.delete(projectId);
      
      this.broadcast(wsClients, {
        type: 'bot-stopped',
        projectId,
        code,
      });
    });

    botProcess.on('error', (error) => {
      console.error(`[${projectId}] Failed to start bot:`, error);
      this.runningProcesses.delete(projectId);
      
      this.broadcast(wsClients, {
        type: 'bot-error',
        projectId,
        error: error.message,
      });
    });
  }

  async stopBot(projectId: string, wsClients: Set<WebSocket>): Promise<void> {
    const process = this.runningProcesses.get(projectId);
    if (!process) {
      throw new Error('Bot is not running');
    }

    process.kill('SIGTERM');
    
    setTimeout(() => {
      if (this.runningProcesses.has(projectId)) {
        process.kill('SIGKILL');
      }
    }, 5000);

    this.runningProcesses.delete(projectId);
    
    this.broadcast(wsClients, {
      type: 'bot-stopped',
      projectId,
    });
  }

  isRunning(projectId: string): boolean {
    return this.runningProcesses.has(projectId);
  }

  private broadcast(clients: Set<WebSocket>, data: any): void {
    const message = JSON.stringify(data);
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

export const botRunner = new BotRunner();
