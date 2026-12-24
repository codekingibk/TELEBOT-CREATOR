import fs from "fs/promises";
import path from "path";
import { config } from "./config";
import { HttpError } from "./errors";
import { saveState, type ProjectRecord } from "./store";

export const CORE_FILES = ["package.json", "config.js", "index.js", "commands.js", "README.md"];
export const PROTECTED_FILES = new Set(["package.json", "config.js", "index.js", "commands.js"]);
const ALLOWED_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".json", ".md", ".txt"]);
const MAX_FILE_BYTES = 200 * 1024;
const MAX_DEPTH = 3;

export function normalizeRelPath(input: string): string {
  if (typeof input !== "string") throw new HttpError(400, "A file path is required.");
  const raw = input.trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (!raw) throw new HttpError(400, "A file path is required.");
  if (raw.length > 120) throw new HttpError(400, "File path is too long.");
  const segments = raw.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length > MAX_DEPTH) throw new HttpError(400, "File path is too deep.");
  for (const segment of segments) {
    if (segment === "." || segment === "..") throw new HttpError(400, "Invalid file path.");
    if (segment === "node_modules" || segment.startsWith(".")) throw new HttpError(400, "That path is not allowed.");
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(segment)) throw new HttpError(400, "File names may only contain letters, numbers, dots, dashes and underscores.");
  }
  const rel = segments.join("/");
  const base = segments[segments.length - 1];
  const ext = path.extname(base).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new HttpError(400, `Unsupported file type. Allowed: ${[...ALLOWED_EXTENSIONS].join(", ")}`);
  }
  return rel;
}

export function projectDir(projectId: string): string {
  return path.join(config.workspaceDir, projectId);
}

export function resolveProjectPath(projectId: string, relPath: string): string {
  const rel = normalizeRelPath(relPath);
  const root = path.resolve(projectDir(projectId));
  const full = path.resolve(root, ...rel.split("/"));
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new HttpError(400, "Invalid file path.");
  }
  return full;
}

export function isProtected(relPath: string): boolean {
  return PROTECTED_FILES.has(relPath);
}

export function listProjectFiles(project: ProjectRecord) {
  const files = Object.entries(project.files || {})
    .map(([filePath, content]) => ({
      path: filePath,
      size: Buffer.byteLength(content, "utf8"),
      protected: isProtected(filePath),
    }))
    .sort((a, b) => {
      const ai = CORE_FILES.indexOf(a.path);
      const bi = CORE_FILES.indexOf(b.path);
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      return a.path.localeCompare(b.path);
    });
  return files;
}

export function readProjectFile(project: ProjectRecord, relPath: string): { path: string; content: string; protected: boolean } {
  const rel = normalizeRelPath(relPath);
  const content = project.files[rel];
  if (content === undefined) throw new HttpError(404, `File not found: ${rel}`);
  return { path: rel, content, protected: isProtected(rel) };
}

async function writeToDisk(projectId: string, relPath: string, content: string): Promise<void> {
  const full = resolveProjectPath(projectId, relPath);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content, "utf8");
}

export async function writeProjectFile(project: ProjectRecord, relPath: string, content: unknown): Promise<{ path: string; content: string; protected: boolean }> {
  const rel = normalizeRelPath(relPath);
  if (typeof content !== "string") throw new HttpError(400, "File content must be a string.");
  if (Buffer.byteLength(content, "utf8") > MAX_FILE_BYTES) throw new HttpError(413, "File is too large (200 KB max).");
  project.files[rel] = content;
  project.updatedAt = new Date().toISOString();
  await saveState();
  await writeToDisk(project.id, rel, content).catch((error) => {
    console.warn(`[files] could not mirror ${rel} to disk:`, error.message);
  });
  return { path: rel, content, protected: isProtected(rel) };
}

export async function createProjectFile(project: ProjectRecord, relPath: string, content: unknown): Promise<{ path: string; content: string; protected: boolean }> {
  const rel = normalizeRelPath(relPath);
  if (project.files[rel] !== undefined) throw new HttpError(409, `File already exists: ${rel}`);
  return writeProjectFile(project, rel, content ?? "");
}

export async function deleteProjectFile(project: ProjectRecord, relPath: string): Promise<{ path: string }> {
  const rel = normalizeRelPath(relPath);
  if (isProtected(rel)) throw new HttpError(400, `${rel} is required to run the bot and cannot be deleted.`);
  if (project.files[rel] === undefined) throw new HttpError(404, `File not found: ${rel}`);
  delete project.files[rel];
  project.updatedAt = new Date().toISOString();
  await saveState();
  await fs.rm(resolveProjectPath(project.id, rel), { force: true }).catch(() => {});
  return { path: rel };
}

export async function renameProjectFile(project: ProjectRecord, fromInput: string, toInput: string) {
  const from = normalizeRelPath(fromInput);
  const to = normalizeRelPath(toInput);
  if (isProtected(from)) throw new HttpError(400, `${from} is required to run the bot and cannot be renamed.`);
  if (project.files[from] === undefined) throw new HttpError(404, `File not found: ${from}`);
  if (project.files[to] !== undefined) throw new HttpError(409, `File already exists: ${to}`);
  const content = project.files[from];
  delete project.files[from];
  project.files[to] = content;
  project.updatedAt = new Date().toISOString();
  await saveState();
  await fs.rm(resolveProjectPath(project.id, from), { force: true }).catch(() => {});
  await writeToDisk(project.id, to, content).catch((error) => {
    console.warn(`[files] could not mirror ${to} to disk:`, error.message);
  });
  return { from, to, content };
}

export async function materializeProject(project: ProjectRecord): Promise<void> {
  const dir = projectDir(project.id);
  await fs.mkdir(dir, { recursive: true });
  for (const [rel, content] of Object.entries(project.files)) {
    try {
      await writeToDisk(project.id, rel, content);
    } catch (error: any) {
      console.warn(`[files] skipped ${rel}: ${error.message}`);
    }
  }
}

export async function removeProjectDir(projectId: string): Promise<void> {
  const dir = path.resolve(projectDir(projectId));
  const root = path.resolve(config.workspaceDir);
  if (!dir.startsWith(root + path.sep)) return;
  await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
}
