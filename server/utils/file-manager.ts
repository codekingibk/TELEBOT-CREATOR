import fs from 'fs/promises';
import path from 'path';
import { FileNode } from '@shared/schema';

export class FileManager {
  private projectsDir = path.join(process.cwd(), 'generated-bots');

  constructor() {
    this.ensureProjectsDir();
  }

  private async ensureProjectsDir(): Promise<void> {
    try {
      await fs.mkdir(this.projectsDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create projects directory:', error);
    }
  }

  getProjectPath(projectId: string): string {
    return path.join(this.projectsDir, projectId);
  }

  async createProjectFiles(projectId: string, files: Record<string, string>): Promise<void> {
    const projectPath = this.getProjectPath(projectId);
    await fs.mkdir(projectPath, { recursive: true });

    for (const [filename, content] of Object.entries(files)) {
      const filePath = path.join(projectPath, filename);
      await fs.writeFile(filePath, content, 'utf-8');
    }
  }

  async getFileTree(projectId: string): Promise<FileNode> {
    const projectPath = this.getProjectPath(projectId);

    try {
      await fs.access(projectPath);
    } catch {
      return {
        name: projectId,
        type: 'directory',
        path: '/',
        children: [],
      };
    }

    return this.buildFileTree(projectPath, '/');
  }

  private async buildFileTree(dirPath: string, relativePath: string): Promise<FileNode> {
    const stats = await fs.stat(dirPath);
    const name = path.basename(dirPath);

    if (!stats.isDirectory()) {
      return {
        name,
        type: 'file',
        path: relativePath,
        size: stats.size,
      };
    }

    const entries = await fs.readdir(dirPath);
    const children: FileNode[] = [];

    for (const entry of entries) {
      if (entry === 'node_modules' || entry === '.git') continue;

      const entryPath = path.join(dirPath, entry);
      const entryRelativePath = path.join(relativePath, entry);
      const node = await this.buildFileTree(entryPath, entryRelativePath);
      children.push(node);
    }

    return {
      name,
      type: 'directory',
      path: relativePath,
      children: children.sort((a, b) => {
        if (a.type === b.type) return a.name.localeCompare(b.name);
        return a.type === 'directory' ? -1 : 1;
      }),
    };
  }

  async readFile(projectId: string, filePath: string): Promise<string> {
    const projectPath = this.getProjectPath(projectId);
    const fullPath = path.join(projectPath, filePath);
    
    const content = await fs.readFile(fullPath, 'utf-8');
    return content;
  }

  async writeFile(projectId: string, filePath: string, content: string): Promise<void> {
    const projectPath = this.getProjectPath(projectId);
    const fullPath = path.join(projectPath, filePath);
    
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, content, 'utf-8');
  }

  async deleteProject(projectId: string): Promise<void> {
    const projectPath = this.getProjectPath(projectId);
    try {
      await fs.rm(projectPath, { recursive: true, force: true });
    } catch (error) {
      console.error('Failed to delete project files:', error);
    }
  }
}

export const fileManager = new FileManager();
