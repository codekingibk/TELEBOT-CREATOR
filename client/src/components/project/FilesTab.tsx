import { useCallback, useEffect, useRef, useState } from "react";
import { Trash2, FilePlus2, FileText, FileCode2, Lock, PencilLine, RefreshCw, Save, ShieldAlert } from "lucide-react";
import { api, encodeFilePath, errorMessage, type FileEntry, type ProjectDetail } from "../../lib/api";
import { formatBytes } from "../../lib/format";
import type { SocketEvent } from "../../lib/socket";
import { useToast } from "../../context/ToastContext";
import { gsap, reducedMotion } from "../../lib/gsap";
import { nibReact } from "../../mascot/bus";
import { ConfirmModal, ErrorAlert, Modal, Spinner } from "../ui";

interface FilesTabProps {
  project: ProjectDetail;
  subscribe: (listener: (event: SocketEvent) => void) => () => void;
  onFilesChanged: (files: FileEntry[]) => void;
}

const isCodeFile = (path: string) => /\.(js|mjs|cjs|json)$/.test(path);

export function FilesTab({ project, subscribe, onFilesChanged }: FilesTabProps) {
  const { push } = useToast();
  const [files, setFiles] = useState<FileEntry[]>(project.files || []);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [original, setOriginal] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [modalBusy, setModalBusy] = useState(false);

  const dirty = content !== original;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const activeRef = useRef(activePath);
  activeRef.current = activePath;
  const listRef = useRef<HTMLUListElement>(null);

  const loadFile = useCallback(async (path: string, quiet = false) => {
    if (!quiet) setLoadingFile(true);
    setError("");
    try {
      const data = await api<{ file: { path: string; content: string; protected: boolean } }>(
        `/projects/${project.id}/files/${encodeFilePath(path)}`
      );
      setActivePath(data.file.path);
      setContent(data.file.content);
      setOriginal(data.file.content);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingFile(false);
    }
  }, [project.id]);

  const refreshFiles = useCallback(async (): Promise<FileEntry[]> => {
    try {
      const data = await api<{ files: FileEntry[] }>(`/projects/${project.id}/files`);
      setFiles(data.files);
      onFilesChanged(data.files);
      return data.files;
    } catch {
      return files;
    }
  }, [project.id, onFilesChanged, files]);

  useEffect(() => {
    const initial = project.files || [];
    setFiles(initial);
    const preferred = initial.find((f) => f.path === "index.js") || initial[0];
    if (preferred) {
      void loadFile(preferred.path);
    } else {
      setActivePath(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  // GSAP stagger for the file tree when a project opens; clearProps keeps everything fully visible afterwards.
  useEffect(() => {
    const el = listRef.current;
    if (!el || reducedMotion()) return;
    const buttons = el.querySelectorAll("li");
    if (buttons.length === 0) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        buttons,
        { opacity: 0, x: -8 },
        { opacity: 1, x: 0, duration: 0.3, stagger: 0.03, ease: "power2.out", clearProps: "opacity,transform" }
      );
    }, el);
    return () => ctx.revert();
  }, [project.id]);

  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === "files-reset") {
        void (async () => {
          const list = await refreshFiles();
          const preferred = list.find((f) => f.path === "index.js") || list[0];
          if (preferred) void loadFile(preferred.path);
          push("Project files were regenerated.", "info");
        })();
        return;
      }
      if (event.type !== "file") return;
      if (event.action === "created" || event.action === "deleted" || event.action === "renamed") {
        void refreshFiles();
      }
      const path = activeRef.current;
      if (path && event.path === path && (event.action === "saved" || event.action === "applied")) {
        if (!dirtyRef.current) void loadFile(path, true);
      }
    });
    return unsubscribe;
  }, [subscribe, refreshFiles, loadFile, push]);

  const activeFile = files.find((f) => f.path === activePath) || null;

  const save = async () => {
    if (!activePath || !dirty || saving) return;
    setSaving(true);
    setError("");
    try {
      const data = await api<{ file: { path: string; content: string }; files: FileEntry[] }>(
        `/projects/${project.id}/files/${encodeFilePath(activePath)}`,
        { method: "PUT", json: { content } }
      );
      setOriginal(data.file.content);
      setFiles(data.files);
      onFilesChanged(data.files);
      push(
        project.status === "running"
          ? `Saved ${activePath}. Restart the bot to apply changes.`
          : `Saved ${activePath}.`,
        "success"
      );
      nibReact("happy", undefined, 2400);
    } catch (err) {
      setError(errorMessage(err));
      nibReact("sad", undefined, 2400);
    } finally {
      setSaving(false);
    }
  };

  const createFile = async () => {
    setModalBusy(true);
    setError("");
    try {
      const data = await api<{ file: { path: string; content: string }; files: FileEntry[] }>(`/projects/${project.id}/files`, {
        method: "POST",
        json: { path: newPath, content: "" },
      });
      setFiles(data.files);
      onFilesChanged(data.files);
      setNewOpen(false);
      setNewPath("");
      await loadFile(data.file.path);
      push(`Created ${data.file.path}.`, "success");
      nibReact("happy", undefined, 2400);
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("curious", undefined, 2400);
    } finally {
      setModalBusy(false);
    }
  };

  const renameFile = async () => {
    if (!activePath) return;
    setModalBusy(true);
    try {
      const data = await api<{ from: string; to: string; files: FileEntry[] }>(`/projects/${project.id}/files/rename`, {
        method: "POST",
        json: { from: activePath, to: renameValue },
      });
      setFiles(data.files);
      onFilesChanged(data.files);
      setRenameOpen(false);
      await loadFile(data.to);
      push(`Renamed ${data.from} to ${data.to}.`, "success");
      nibReact("curious", undefined, 2200);
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("sad", undefined, 2400);
    } finally {
      setModalBusy(false);
    }
  };

  const deleteFile = async () => {
    if (!activePath) return;
    const target = activePath;
    setModalBusy(true);
    try {
      const data = await api<{ files: FileEntry[] }>(`/projects/${project.id}/files/${encodeFilePath(target)}`, {
        method: "DELETE",
      });
      setFiles(data.files);
      onFilesChanged(data.files);
      setDeleteOpen(false);
      const next = data.files.find((f) => f.path === "index.js") || data.files[0];
      if (next) await loadFile(next.path);
      else setActivePath(null);
      push(`Deleted ${target}.`, "success");
      nibReact("curious", undefined, 2200);
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("sad", undefined, 2400);
    } finally {
      setModalBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[240px_1fr]">
      {/* File list */}
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-3">
          <span className="text-xs font-medium text-slate-400">Files</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void refreshFiles()}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
              title="Refresh file list"
            >
              <RefreshCw size={13} />
            </button>
            <button
              type="button"
              onClick={() => {
                setNewPath("");
                setNewOpen(true);
              }}
              className="rounded-lg p-1.5 text-mint-300 transition hover:bg-mint-400/10"
              title="New file"
            >
              <FilePlus2 size={14} />
            </button>
          </div>
        </div>
        <ul ref={listRef} className="max-h-[62vh] overflow-y-auto p-1.5">
          {files.map((file) => {
            const active = file.path === activePath;
            const Icon = isCodeFile(file.path) ? FileCode2 : FileText;
            return (
              <li key={file.path}>
                <button
                  type="button"
                  onClick={() => {
                    if (file.path === activePath) return;
                    if (dirty && !window.confirm("Discard unsaved changes?")) return;
                    void loadFile(file.path);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-mono text-[12px] transition ${
                    active ? "bg-mint-400/10 text-mint-200" : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                  }`}
                >
                  <Icon size={13} className={active ? "text-mint-300" : "text-slate-500"} />
                  <span className="min-w-0 flex-1 truncate">{file.path}</span>
                  {file.protected && <Lock size={11} className="shrink-0 text-slate-500" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="border-t border-white/[0.06] px-3.5 py-2.5 text-[11px] text-slate-500">
          {files.length} file{files.length === 1 ? "" : "s"} · changes save to the runner workspace
        </div>
      </div>

      {/* Editor */}
      <div className="panel overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-ink-950/40 px-3.5 py-2.5">
          {activePath ? (
            <>
              <span className="font-mono text-[12.5px] font-medium text-slate-200">{activePath}</span>
              {activeFile?.protected && (
                <span className="chip !px-2 !py-0.5 !text-[10px] !text-slate-400">
                  <Lock size={10} /> protected
                </span>
              )}
              {dirty && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300" /> unsaved
                </span>
              )}
              <span className="ml-auto text-[11px] text-slate-500">{formatBytes(new Blob([content]).size)}</span>
            </>
          ) : (
            <span className="text-sm text-slate-500">No file selected</span>
          )}
        </div>

        {error && <div className="px-3.5 pt-3"><ErrorAlert message={error} /></div>}

        {activePath === "config.js" && (
          <div className="mx-3.5 mt-3 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs leading-relaxed text-amber-200">
            <ShieldAlert size={14} className="mt-0.5 shrink-0" />
            config.js is editable by you, but the AI assistant cannot patch it. The bot token is not stored here — it comes from the runner's BOT_TOKEN environment variable.
          </div>
        )}

        {loadingFile ? (
          <div className="flex items-center justify-center py-24 text-slate-500">
            <Spinner size={22} />
          </div>
        ) : activePath ? (
          <textarea
            className="code-area h-[58vh] w-full rounded-none border-0 bg-transparent focus:ring-0"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
                event.preventDefault();
                void save();
              }
            }}
            spellCheck={false}
            wrap="off"
          />
        ) : (
          <div className="px-6 py-16 text-center text-sm text-slate-500">
            Create a file to start editing this bot.
          </div>
        )}

        {activePath && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] px-3.5 py-3">
            <button type="button" className="btn-primary btn-sm" onClick={() => void save()} disabled={!dirty || saving}>
              {saving ? <Spinner size={13} /> : <Save size={13} />} Save
            </button>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => {
                setRenameValue(activePath);
                setRenameOpen(true);
              }}
              disabled={Boolean(activeFile?.protected)}
              title={activeFile?.protected ? "Core files cannot be renamed" : "Rename file"}
            >
              <PencilLine size={13} /> Rename
            </button>
            <button
              type="button"
              className="btn-danger btn-sm"
              onClick={() => setDeleteOpen(true)}
              disabled={Boolean(activeFile?.protected)}
              title={activeFile?.protected ? "Core files cannot be deleted" : "Delete file"}
            >
              <Trash2 size={13} /> Delete
            </button>
            <span className="ml-auto hidden text-[11px] text-slate-500 sm:block">Ctrl/⌘ + S to save</span>
          </div>
        )}
      </div>

      <Modal open={newOpen} title="New file" onClose={() => setNewOpen(false)} maxWidth="max-w-md">
        <label className="label">File path</label>
        <input
          className="input font-mono !text-[13px]"
          value={newPath}
          onChange={(event) => setNewPath(event.target.value)}
          placeholder="helpers.js or utils/format.js"
          autoFocus
          onKeyDown={(event) => {
            if (event.key === "Enter" && newPath.trim() && !modalBusy) void createFile();
          }}
        />
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Allowed: .js, .mjs, .cjs, .json, .md, .txt (up to 3 folders deep, 200 KB max). Use a path like{" "}
          <span className="font-mono text-slate-300">extras/notes.js</span>.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost btn-sm" onClick={() => setNewOpen(false)} disabled={modalBusy}>Cancel</button>
          <button type="button" className="btn-primary btn-sm" onClick={() => void createFile()} disabled={modalBusy || !newPath.trim()}>
            {modalBusy ? (
              <>
                <Spinner size={13} /> Create file
              </>
            ) : (
              "Create file"
            )}
          </button>
        </div>
      </Modal>

      <Modal open={renameOpen} title="Rename file" onClose={() => setRenameOpen(false)} maxWidth="max-w-md">
        <label className="label">New path</label>
        <input
          className="input font-mono !text-[13px]"
          value={renameValue}
          onChange={(event) => setRenameValue(event.target.value)}
          autoFocus
          onKeyDown={(event) => {
            if (event.key === "Enter" && renameValue.trim() && !modalBusy) void renameFile();
          }}
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost btn-sm" onClick={() => setRenameOpen(false)} disabled={modalBusy}>Cancel</button>
          <button type="button" className="btn-primary btn-sm" onClick={() => void renameFile()} disabled={modalBusy || !renameValue.trim() || renameValue === activePath}>
            {modalBusy ? (
              <>
                <Spinner size={13} /> Rename
              </>
            ) : (
              "Rename"
            )}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={deleteOpen}
        title="Delete file"
        message={`Delete ${activePath}? This cannot be undone.${project.status === "running" ? " The running bot will keep using its old copy until restarted." : ""}`}
        confirmLabel="Delete file"
        onConfirm={() => void deleteFile()}
        onClose={() => setDeleteOpen(false)}
        busy={modalBusy}
      />
    </div>
  );
}
