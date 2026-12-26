import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { Bot, FolderOpen, Layers, Play, PlusCircle, RefreshCw, Square } from "lucide-react";
import { EmptyState, ErrorAlert, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { SpotlightCard } from "../components/reactbits";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { api, errorMessage, type Project } from "../lib/api";
import { timeAgo, truncate } from "../lib/format";

export function ProjectsPage() {
  const { meta } = useAuth();
  const { push } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const capabilityLabel = (id: string) => meta?.capabilities.find((c) => c.id === id)?.label || id.replace(/_/g, " ");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const data = await api<{ projects: Project[] }>("/projects");
      setProjects(data.projects);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const control = async (project: Project, action: "start" | "stop") => {
    setPending((current) => ({ ...current, [project.id]: true }));
    try {
      const data = await api<{ project: Project }>(`/projects/${project.id}/${action}`, { method: "POST" });
      setProjects((current) => current.map((p) => (p.id === project.id ? { ...p, ...data.project } : p)));
      push(action === "start" ? `Starting ${project.name} — watch the logs in its Terminal tab.` : `${project.name} stopped.`, "success");
      window.setTimeout(() => void load(true), 1800);
    } catch (err) {
      push(errorMessage(err), "error");
    } finally {
      setPending((current) => ({ ...current, [project.id]: false }));
    }
  };

  const runningCount = projects.filter((project) => project.status === "running").length;

  return (
    <div>
      <PageHeader
        eyebrow={
          <span className="eyebrow">
            <Layers size={12} /> Bot library
          </span>
        }
        title="Projects"
        description="Every bot you have generated. Open one to edit files, run commands and chat with the AI assistant."
        actions={
          <>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => {
                setRefreshing(true);
                void load(true);
              }}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh
            </button>
            <Link href="/app/new" className="btn-primary btn-sm">
              <PlusCircle size={15} /> New Bot
            </Link>
          </>
        }
      />

      {!loading && projects.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="chip">
            <Bot size={12} className="text-mint-300" /> {projects.length} bot{projects.length === 1 ? "" : "s"}
          </span>
          <span className="chip">
            <span className="h-1.5 w-1.5 rounded-full bg-mint-400 animate-pulse" /> {runningCount} running
          </span>
        </div>
      )}

      {error && <ErrorAlert message={error} className="mb-5" />}

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Spinner size={24} />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No projects yet"
          description="Generate your first Telegram bot from a natural-language description. It takes about a minute."
          action={
            <Link href="/app/new" className="btn-primary btn-sm">
              <PlusCircle size={14} /> Create a bot
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const busy = Boolean(pending[project.id]);
            const canStart = project.status === "stopped" || project.status === "error";
            const emojiOn = project.blueprint?.emojis !== false;
            return (
              <SpotlightCard key={project.id} className="panel flex flex-col p-5 transition hover:border-mint-400/25">
                <div className="relative z-10 flex flex-1 flex-col">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-mint-400/20 bg-gradient-to-br from-mint-400/20 to-sky-500/20 font-display text-base font-bold text-mint-200">
                      {project.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-base font-semibold text-white">{project.name}</h2>
                        <StatusBadge status={project.status} />
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        @{project.username} · updated {timeAgo(project.updatedAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        emojiOn
                          ? "border-violet-400/25 bg-violet-400/10 text-violet-300"
                          : "border-white/10 bg-white/[0.04] text-slate-500"
                      }`}
                      title="Emoji replies"
                    >
                      {emojiOn ? "😊 Emoji" : "Plain text"}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-400">
                    {truncate(project.blueprint?.tagline || project.description, 140)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(project.blueprint?.capabilities || project.features || []).slice(0, 6).map((cap) => (
                      <span key={cap} className="chip !px-2 !py-0.5 !text-[11px]">
                        {capabilityLabel(cap)}
                      </span>
                    ))}
                  </div>

                  {project.lastError && (
                    <p className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-200">
                      {truncate(project.lastError, 140)}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                    <Link href={`/app/projects/${project.id}`} className="btn-primary btn-sm">
                      <FolderOpen size={14} /> Open workspace
                    </Link>
                    {project.status === "running" ? (
                      <button type="button" className="btn-ghost btn-sm" onClick={() => control(project, "stop")} disabled={busy}>
                        {busy ? <Spinner size={13} /> : <Square size={13} />} Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => control(project, "start")}
                        disabled={busy || !canStart}
                      >
                        {busy ? <Spinner size={13} /> : <Play size={13} />} {project.status === "installing" || project.status === "starting" ? "Working…" : "Start"}
                      </button>
                    )}
                    <span className="ml-auto text-[11px] text-slate-600">{project.fileCount} files · token ••••{project.tokenHint}</span>
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
