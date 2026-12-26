import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "wouter";
import {
  Bug,
  ExternalLink,
  FolderCode,
  MessageSquareText,
  Package,
  Play,
  RefreshCw,
  Settings,
  Square,
  SquareTerminal,
} from "lucide-react";
import { BackLink, ErrorAlert, Spinner, StatusBadge } from "../components/ui";
import { AITab } from "../components/project/AITab";
import { FilesTab } from "../components/project/FilesTab";
import { SettingsTab } from "../components/project/SettingsTab";
import { TerminalTab } from "../components/project/TerminalTab";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage, type ProjectDetail } from "../lib/api";
import { connectProjectSocket, type SocketEvent } from "../lib/socket";

type Tab = "files" | "terminal" | "ai" | "settings";

const TABS: { id: Tab; label: string; icon: typeof FolderCode }[] = [
  { id: "files", label: "Files", icon: FolderCode },
  { id: "terminal", label: "Terminal", icon: SquareTerminal },
  { id: "ai", label: "AI Assistant", icon: MessageSquareText },
  { id: "settings", label: "Settings", icon: Settings },
];

export function ProjectWorkspacePage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const [, navigate] = useLocation();
  const { refresh } = useAuth();
  const { push } = useToast();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<Tab>("files");
  const [connected, setConnected] = useState(false);
  const [actionPending, setActionPending] = useState<string | null>(null);

  const listeners = useRef<Set<(event: SocketEvent) => void>>(new Set());
  const subscribe = useCallback((listener: (event: SocketEvent) => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const refreshProject = useCallback(async () => {
    if (!projectId) return;
    try {
      const data = await api<{ project: ProjectDetail; logs: string[] }>(`/projects/${projectId}`);
      setProject(data.project);
    } catch (err) {
      push(errorMessage(err), "error");
    }
  }, [projectId, push]);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError("");
    (async () => {
      try {
        const data = await api<{ project: ProjectDetail; logs: string[] }>(`/projects/${projectId}`);
        if (cancelled) return;
        setProject(data.project);
        setLogs(data.logs || []);
      } catch (err) {
        if (!cancelled) setLoadError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    const disconnect = connectProjectSocket(
      projectId,
      (event) => {
        if (event.type === "log" && typeof event.line === "string") {
          setLogs((current) => [...current.slice(-399), event.line]);
        } else if (event.type === "status") {
          setProject((current) =>
            current
              ? {
                  ...current,
                  status: event.status,
                  lastError: "lastError" in event ? event.lastError : current.lastError,
                  startedAt: "startedAt" in event ? event.startedAt : current.startedAt,
                }
              : current
          );
        }
        listeners.current.forEach((listener) => listener(event));
      },
      setConnected
    );
    return disconnect;
  }, [projectId]);

  const runAction = async (action: "install" | "start" | "stop" | "restart") => {
    if (!project || actionPending) return;
    setActionPending(action);
    try {
      if (action === "install") {
        const data = await api<{ project: ProjectDetail }>(`/projects/${project.id}/install`, { method: "POST" });
        setProject((current) => (current ? { ...current, ...data.project } : data.project));
        push("Dependencies installed.", "success");
        void refresh();
      } else {
        await api(`/projects/${project.id}/${action}`, { method: "POST" });
        push(
          action === "stop" ? "Bot stopped." : action === "restart" ? "Restarting the bot…" : "Starting the bot — live logs stream below.",
          "info"
        );
        await refreshProject();
        window.setTimeout(() => void refreshProject(), 2000);
        window.setTimeout(() => void refreshProject(), 6000);
      }
    } catch (err) {
      push(errorMessage(err), "error");
    } finally {
      setActionPending(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Spinner size={24} />
      </div>
    );
  }

  if (loadError || !project) {
    return (
      <div>
        <BackLink href="/app/projects" label="Back to projects" />
        <div className="mt-4">
          <ErrorAlert message={loadError || "Project not found."} />
        </div>
      </div>
    );
  }

  const status = project.status;
  const transitioning = status === "installing" || status === "starting";
  const busy = Boolean(actionPending) || transitioning;
  const emojiOn = project.blueprint?.emojis !== false;

  return (
    <div>
      <BackLink href="/app/projects" label="All projects" />

      <div className="panel relative mt-3 overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-mint-400/60 to-transparent" />
        <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-mint-400/25 bg-gradient-to-br from-mint-400/25 to-sky-500/25 font-display text-lg font-bold text-mint-200 shadow-glow sm:h-12 sm:w-12">
              {project.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <h1 className="min-w-0 break-words font-display text-xl font-bold tracking-tight text-white md:text-2xl">{project.name}</h1>
                <StatusBadge status={status} />
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-mint-400" : "bg-amber-300 animate-pulse"}`} />
                  {connected ? "live" : "reconnecting"}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-400 md:line-clamp-none">
                {project.blueprint?.tagline || project.description}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
                <a
                  href={`https://t.me/${project.username}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 transition hover:text-sky-300"
                >
                  @{project.username} <ExternalLink size={11} />
                </a>
                <span>Token ••••{project.tokenHint}</span>
                <span>Owner {project.ownerId}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    emojiOn
                      ? "border-violet-400/25 bg-violet-400/10 text-violet-300"
                      : "border-white/10 bg-white/[0.04] text-slate-400"
                  }`}
                >
                  {emojiOn ? "😊 Emoji replies on" : "Emoji replies off"}
                </span>
                {!project.installedAt && <span className="text-amber-300/80">dependencies not installed</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            {status === "running" ? (
              <>
                <button type="button" className="btn-ghost btn-sm" onClick={() => void runAction("restart")} disabled={busy}>
                  {actionPending === "restart" ? <Spinner size={13} /> : <RefreshCw size={13} />} Restart
                </button>
                <button type="button" className="btn-danger btn-sm" onClick={() => void runAction("stop")} disabled={busy}>
                  {actionPending === "stop" ? <Spinner size={13} /> : <Square size={13} />} Stop
                </button>
              </>
            ) : transitioning ? (
              <button type="button" className="btn-ghost btn-sm" disabled>
                <Spinner size={13} /> {status === "installing" ? "Installing dependencies…" : "Starting bot…"}
              </button>
            ) : (
              <>
                <button type="button" className="btn-ghost btn-sm" onClick={() => void runAction("install")} disabled={busy}>
                  {actionPending === "install" ? <Spinner size={13} /> : <Package size={13} />} {project.installedAt ? "Reinstall" : "Install"}
                </button>
                <button type="button" className="btn-primary btn-sm" onClick={() => void runAction("start")} disabled={busy}>
                  {actionPending === "start" ? <Spinner size={13} /> : <Play size={13} />} Start bot
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {project.lastError && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-rose-200">
            <Bug size={16} className="mt-0.5 shrink-0 text-rose-300" />
            <span className="break-words">{project.lastError}</span>
          </div>
          <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => setTab("ai")}>
            <MessageSquareText size={13} /> Debug with AI
          </button>
        </div>
      )}

      <div className="mt-5 grid grid-cols-4 gap-1 rounded-xl border border-white/[0.07] bg-ink-900/60 p-1 backdrop-blur sm:flex sm:gap-1 sm:overflow-x-auto">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-center text-[10.5px] font-medium leading-tight transition sm:shrink-0 sm:flex-row sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm ${
                active
                  ? "bg-gradient-to-r from-mint-400/15 to-sky-400/10 text-mint-200 shadow-[inset_0_0_0_1px_rgba(69,230,174,0.22)]"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                {item.label}
                {item.id === "files" && <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-slate-400">{project.fileCount}</span>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        {tab === "files" && (
          <FilesTab
            project={project}
            subscribe={subscribe}
            onFilesChanged={(files) => setProject((current) => (current ? { ...current, files, fileCount: files.length } : current))}
          />
        )}
        {tab === "terminal" && (
          <TerminalTab
            project={project}
            initialLogs={logs}
            subscribe={subscribe}
            connected={connected}
            onProjectRefresh={() => {
              void refreshProject();
              void refresh();
            }}
          />
        )}
        {tab === "ai" && <AITab project={project} refreshProject={refreshProject} />}
        {tab === "settings" && (
          <SettingsTab
            project={project}
            onUpdated={(updated) => setProject(updated)}
            onRegenerated={(updated) => {
              setProject(updated);
              setTab("files");
              void refresh();
            }}
            onDeleted={() => navigate("/app/projects")}
          />
        )}
      </div>

      <div className="mt-6 flex flex-col gap-2 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <span className="leading-relaxed">
          Files, logs and status stay in sync over WebSocket. Running bots auto-resume after a server restart.
        </span>
        <Link href="/app/projects" className="shrink-0 text-slate-500 hover:text-mint-300">All projects</Link>
      </div>
    </div>
  );
}
