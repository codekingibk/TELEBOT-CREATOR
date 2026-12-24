import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Bot,
  FolderCode,
  MessageSquareText,
  Play,
  PlusCircle,
  RefreshCw,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";
import { ActivityList } from "../components/ActivityList";
import { CreditPill, EmptyState, ErrorAlert, OfficialBotLine, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { api, errorMessage, type Activity, type Project } from "../lib/api";
import { timeAgo, truncate } from "../lib/format";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const { user, meta, refresh } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const [projectData, activityData] = await Promise.all([
        api<{ projects: Project[] }>("/projects"),
        api<{ activities: Activity[] }>("/activity"),
      ]);
      setProjects(projectData.projects);
      setActivities(activityData.activities);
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

  const running = projects.filter((p) => p.status === "running").length;
  const status = user?.isAdmin ? "Administrator" : user?.isPremium ? "Premium" : "Free plan";

  const refreshAll = async () => {
    setRefreshing(true);
    await Promise.all([load(true), refresh()]);
  };

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.username}`}
        description="Your bot factory at a glance. Generate a bot, run it on the real Node.js runner and debug it with AI."
        actions={
          <>
            <button type="button" className="btn-ghost btn-sm" onClick={refreshAll} disabled={refreshing}>
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} /> Refresh
            </button>
            <Link href="/app/new" className="btn-primary btn-sm">
              <PlusCircle size={15} /> New Bot
            </Link>
          </>
        }
      />

      {error && <ErrorAlert message={error} className="mb-5" />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Credits</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-amber-400/20 bg-amber-400/[0.08] text-amber-300">
              <Zap size={15} />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-white">
            {user?.isAdmin ? "Unlimited" : (user?.credits ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {user?.isAdmin ? "Admin accounts never run out" : `${meta?.settings.generationCost ?? 10} credits per generated bot`}
          </p>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Projects</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-sky-400/20 bg-sky-400/[0.08] text-sky-400">
              <FolderCode size={15} />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-white">{loading ? "—" : projects.length}</p>
          <p className="mt-1 text-xs text-slate-500">{meta?.limits.maxRunningPerUser ?? 2} bots can run at once</p>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Running now</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-mint-400/20 bg-mint-400/[0.08] text-mint-300">
              <Play size={15} />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-white">{loading ? "—" : running}</p>
          <p className="mt-1 text-xs text-slate-500">Live bot processes on the runner</p>
        </div>

        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Plan</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-violet-400/20 bg-violet-400/[0.08] text-violet-300">
              <Bot size={15} />
            </span>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-white">{status}</p>
          <p className="mt-1 text-xs text-slate-500">
            {user?.isAdmin ? "Full admin controls enabled" : user?.isPremium ? "Premium account" : "Upgrade via an admin"}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <Link href="/app/new" className="panel group flex items-center gap-4 p-5 transition hover:border-mint-400/30">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-mint-400 to-sky-500 text-ink-950">
            <Sparkles size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display font-semibold text-white">Create a new bot</p>
            <p className="text-xs text-slate-500">Describe it once and let the agent build it</p>
          </div>
          <ArrowRight size={17} className="text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-mint-300" />
        </Link>
        <Link href="/app/assistant" className="panel group flex items-center gap-4 p-5 transition hover:border-sky-400/30">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-violet-400/25 bg-violet-400/10 text-violet-300">
            <MessageSquareText size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display font-semibold text-white">Ask the AI assistant</p>
            <p className="text-xs text-slate-500">Platform help, ideas and debugging tips</p>
          </div>
          <ArrowRight size={17} className="text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-violet-300" />
        </Link>
        <a
          href={meta?.officialBot.url || "https://t.me/Telebot_officialBot"}
          target="_blank"
          rel="noreferrer"
          className="panel group flex items-center gap-4 p-5 transition hover:border-sky-400/30"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-400">
            <Send size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display font-semibold text-white">Official Telegram bot</p>
            <p className="text-xs text-slate-500">Use our services on Telegram via @Telebot_officialBot</p>
          </div>
          <ArrowRight size={17} className="text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-sky-400" />
        </a>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <section className="panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Recent bots</h2>
            <Link href="/app/projects" className="text-xs font-medium text-mint-300 transition hover:text-mint-200">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-10 text-slate-500">
              <Spinner size={20} />
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="No bots yet"
              description="Describe your first Telegram bot and watch TeleBot Creator generate real files, install dependencies and run it."
              action={
                <Link href="/app/new" className="btn-primary btn-sm">
                  <PlusCircle size={14} /> Create your first bot
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {projects.slice(0, 4).map((project) => (
                <li key={project.id}>
                  <Link href={`/app/projects/${project.id}`} className="group flex items-center gap-4 py-3.5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.03] font-display text-sm font-bold text-mint-300">
                      {project.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white group-hover:text-mint-200">{project.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {truncate(project.blueprint?.tagline || project.description, 90)}
                      </p>
                    </div>
                    <StatusBadge status={project.status} />
                    <span className="hidden text-xs text-slate-500 sm:block">{timeAgo(project.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Recent activity</h2>
            <CreditPill user={user} />
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-10 text-slate-500">
              <Spinner size={20} />
            </div>
          ) : (
            <ActivityList activities={activities.slice(0, 8)} emptyText="Your generations, runs, edits and AI replies will show up here." />
          )}
        </section>
      </div>

      <div className="mt-6 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
        <OfficialBotLine url={meta?.officialBot.url} />
      </div>
    </div>
  );
}
