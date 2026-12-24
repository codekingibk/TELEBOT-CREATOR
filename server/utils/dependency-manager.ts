import { spawn } from 'child_process';
import { fileManager } from './file-manager';
import { WebSocket } from 'ws';

export class DependencyManager {
  async installDependencies(projectId: string, wsClients: Set<WebSocket>): Promise<void> {
    const projectPath = fileManager.getProjectPath(projectId);

    return new Promise((resolve, reject) => {
      const npmProcess = spawn('npm', ['install'], {
        cwd: projectPath,
        shell: true,
      });

      npmProcess.stdout?.on('data', (data) => {
        const output = data.toString();
        console.log(`[${projectId}] npm install: ${output}`);
        
        this.broadcast(wsClients, {
          type: 'dependency-progress',
          projectId,
          message: output,
        });
      });

      npmProcess.stderr?.on('data', (data) => {
        const error = data.toString();
        console.error(`[${projectId}] npm install error: ${error}`);
      });

      npmProcess.on('close', (code) => {
        if (code === 0) {
          console.log(`[${projectId}] Dependencies installed successfully`);
          this.broadcast(wsClients, {
            type: 'dependency-installed',
            projectId,
          });
          resolve();
        } else {
          const error = `npm install failed with code ${code}`;
          console.error(`[${projectId}] ${error}`);
          this.broadcast(wsClients, {
            type: 'dependency-error',
            projectId,
            error,
          });
          reject(new Error(error));
        }
      });

      npmProcess.on('error', (error) => {
        console.error(`[${projectId}] Failed to start npm install:`, error);
        reject(error);
      });
    });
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

export const dependencyManager = new DependencyManager();
