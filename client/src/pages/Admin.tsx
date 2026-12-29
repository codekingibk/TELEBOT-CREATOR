import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  Activity,
  CheckCircle2,
  Cpu,
  Database,
  ExternalLink,
  FolderCode,
  PencilLine,
  RefreshCw,
  Save,
  Send,
  Settings2,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
import { ActivityList } from "../components/ActivityList";
import { ConfirmModal, ErrorAlert, Modal, PageHeader, Spinner, StatusBadge, ToggleSwitch } from "../components/ui";
import { CountUp } from "../components/reactbits";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  api,
  errorMessage,
  type AdminOverview,
  type AdminShowcase,
  type AdminShowcasesResponse,
  type Settings,
  type ShowcaseCounts,
  type ShowcaseStatus,
  type User,
} from "../lib/api";
import { formatDate, formatUptime, timeAgo } from "../lib/format";
import { nibReact } from "../mascot/bus";

type AdminTab = "users" | "settings" | "activity" | "projects" | "showcases";
type ShowcaseFilter = "all" | ShowcaseStatus;

const SHOWCASE_STATUS_STYLE: Record<ShowcaseStatus, { label: string; classes: string }> = {
  pending: { label: "Pending", classes: "border-amber-400/30 bg-amber-400/[0.08] text-amber-200" },
  approved: { label: "Approved", classes: "border-signal-400/30 bg-signal-400/[0.08] text-signal-200" },
  rejected: { label: "Rejected", classes: "border-rose-500/30 bg-rose-500/[0.08] text-rose-200" },
};

interface EditState {
  id: string;
  username: string;
  email: string;
  credits: number;
  isPremium: boolean;
  isAdmin: boolean;
  password: string;
}

const ROLE_CHIP = "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium";

export function AdminPage() {
  const { user: currentUser, applySettings } = useAuth();
  const { push } = useToast();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<AdminTab>("users");
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  const [edit, setEdit] = useState<EditState | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [form, setForm] = useState<Settings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [showcases, setShowcases] = useState<AdminShowcase[]>([]);
  const [showcaseCounts, setShowcaseCounts] = useState<ShowcaseCounts | null>(null);
  const [showcasesLoading, setShowcasesLoading] = useState(true);
  const [showcaseError, setShowcaseError] = useState("");
  const [showcaseFilter, setShowcaseFilter] = useState<ShowcaseFilter>("all");
  const [showcaseBusy, setShowcaseBusy] = useState<string | null>(null);
  const [showcaseNotes, setShowcaseNotes] = useState<Record<string, string>>({});
  const [deleteShowcaseTarget, setDeleteShowcaseTarget] = useState<AdminShowcase | null>(null);
  const [deleteShowcaseBusy, setDeleteShowcaseBusy] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const data = await api<AdminOverview>("/admin/overview");
      setOverview(data);
      setForm(data.settings);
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

  const loadShowcases = useCallback(async (filter: ShowcaseFilter = "all") => {
    setShowcasesLoading(true);
    setShowcaseError("");
    try {
      const data = await api<AdminShowcasesResponse>(`/admin/showcases?status=${filter}`);
      setShowcases(data.showcases);
      setShowcaseCounts(data.counts);
      setShowcaseNotes(Object.fromEntries(data.showcases.map((item) => [item.id, item.moderationNote || ""])));
    } catch (err) {
      setShowcaseError(errorMessage(err));
    } finally {
      setShowcasesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShowcases("all");
  }, [loadShowcases]);

  useEffect(() => {
    if (tab === "showcases") void loadShowcases(showcaseFilter);
  }, [tab, showcaseFilter, loadShowcases]);

  const moderateShowcase = async (item: AdminShowcase, patch: Record<string, unknown>, successMessage: string) => {
    setShowcaseBusy(item.id);
    try {
      const data = await api<{ showcase: AdminShowcase; counts: ShowcaseCounts }>(`/admin/showcases/${item.id}`, {
        method: "PATCH",
        json: patch,
      });
      setShowcaseCounts(data.counts);
      push(successMessage, "success");
      await loadShowcases(showcaseFilter);
      await load(true);
      return true;
    } catch (err) {
      push(errorMessage(err), "error");
      return false;
    } finally {
      setShowcaseBusy(null);
    }
  };

  const deleteShowcase = async () => {
    if (!deleteShowcaseTarget) return;
    const target = deleteShowcaseTarget;
    setDeleteShowcaseBusy(true);
    try {
      const data = await api<{ ok: boolean; counts: ShowcaseCounts }>(`/admin/showcases/${target.id}`, { method: "DELETE" });
      setShowcaseCounts(data.counts);
      push(`Deleted showcase "${target.name}" and its votes.`, "success");
      setDeleteShowcaseTarget(null);
      await loadShowcases(showcaseFilter);
      await load(true);
    } catch (err) {
      push(errorMessage(err), "error");
    } finally {
      setDeleteShowcaseBusy(false);
    }
  };

  const patchUser = async (id: string, body: Record<string, unknown>, successMessage: string) => {
    setRowBusy(id);
    try {
      await api(`/admin/users/${id}`, { method: "PATCH", json: body });
      push(successMessage, "success");
      await load(true);
      return true;
    } catch (err) {
      push(errorMessage(err), "error");
      return false;
    } finally {
      setRowBusy(null);
    }
  };

  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!edit) return;
    setEditBusy(true);
    setEditError("");
    try {
      const payload: Record<string, unknown> = {
        username: edit.username,
        email: edit.email,
        credits: Number(edit.credits),
        isPremium: edit.isPremium,
        isAdmin: edit.isAdmin,
      };
      if (edit.password) payload.password = edit.password;
      await api(`/admin/users/${edit.id}`, { method: "PATCH", json: payload });
      push(`Updated ${edit.username}.`, "success");
      setEdit(null);
      await load(true);
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setEditBusy(false);
    }
  };

  const askDelete = (target: User) => {
    setDeleteTarget(target);
    nibReact("sad", `Oh no — ${target.username}? I'll miss them around here. Are you sure?`, 9000);
  };

  const deleteUser = async () => {
    if (!deleteTarget) return;
    const targetName = deleteTarget.username;
    setDeleteBusy(true);
    try {
      await api(`/admin/users/${deleteTarget.id}`, { method: "DELETE" });
      push(`Deleted ${targetName} and their projects.`, "success");
      setDeleteTarget(null);
      nibReact("sad", `${targetName} is gone. Their bots stopped too.`, 5600);
      await load(true);
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("curious", "That remove didn't go through. Check the notice.", 4200);
    } finally {
      setDeleteBusy(false);
    }
  };

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setSavingSettings(true);
    try {
      const data = await api<{ settings: Settings; raw: Settings }>("/admin/settings", {
        method: "PATCH",
        json: {
          generationCost: Number(form.generationCost),
          chatCost: Number(form.chatCost),
          debugCost: Number(form.debugCost),
          signupCredits: Number(form.signupCredits),
          maintenanceEnabled: form.maintenanceEnabled,
          maintenanceMessage: form.maintenanceMessage,
        },
      });
      applySettings(data.settings);
      setForm(data.raw);
      push("Platform settings saved.", "success");
      await load(true);
    } catch (err) {
      push(errorMessage(err), "error");
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Spinner size={24} />
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div>
        <PageHeader title="Admin" description="Platform controls, users, credits and maintenance." />
        <ErrorAlert message={error || "Could not load the admin overview."} />
      </div>
    );
  }

  const stats = overview.stats;

  const STAT_CARDS = [
    {
      label: "Users",
      value: stats.users,
      note: `${stats.admins} admin · ${stats.premium} premium`,
      icon: Users,
      iconClass: "border-white/[0.1] bg-white/[0.03] text-slate-300",
    },
    {
      label: "Projects",
      value: stats.projects,
      note: "Generated bots across all users",
      icon: FolderCode,
      iconClass: "border-signal-400/25 bg-signal-400/[0.08] text-signal-300",
    },
    {
      label: "Running now",
      value: overview.running.running,
      note: `${overview.running.installing} installing`,
      icon: Activity,
      iconClass: "border-signal-400/25 bg-signal-400/[0.08] text-signal-300",
    },
    {
      label: "Credits in circulation",
      value: stats.totalCredits,
      note: "Sum of user balances",
      icon: Zap,
      iconClass: "border-white/[0.1] bg-white/[0.03] text-slate-300",
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={
          <span className="eyebrow">
            <ShieldCheck size={13} aria-hidden="true" />
            Operator console
          </span>
        }
        title="Admin dashboard"
        description="Manage users, credits, pricing, maintenance mode and watch the runner in real time."
        actions={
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
        }
      />

      <div data-tour="admin-stats" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {STAT_CARDS.map((card) => (
          <div key={card.label} className="panel p-3.5 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 text-xs font-medium leading-snug text-slate-400">{card.label}</span>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border sm:h-8 sm:w-8 ${card.iconClass}`}>
                <card.icon size={14} />
              </span>
            </div>
            <p className="mt-2.5 font-display text-xl font-bold text-white sm:mt-3 sm:text-2xl">
              <CountUp to={card.value} />
            </p>
            <p className="mt-1 text-[11px] leading-snug text-slate-500 sm:text-xs">{card.note}</p>
          </div>
        ))}
      </div>

      <div className="panel mt-4 grid grid-cols-1 gap-3 p-4 text-xs text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/[0.1] bg-white/[0.03] text-slate-300">
            <Database size={13} />
          </span>
          <span>
            Storage: <strong className="text-slate-200">{overview.persistence === "postgres" ? "PostgreSQL" : "local file fallback"}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${
              overview.officialBot.running
                ? "border-signal-400/25 bg-signal-400/[0.08] text-signal-300"
                : "border-amber-400/25 bg-amber-400/[0.08] text-amber-300"
            }`}
          >
            <Send size={13} />
          </span>
          <span>
            Official bot:{" "}
            <strong className={overview.officialBot.running ? "text-signal-300" : "text-amber-300"}>
              {overview.officialBot.running ? "polling" : overview.officialBot.enabled ? "offline" : "disabled"}
            </strong>{" "}
            · {overview.officialBot.handled.toLocaleString()} updates
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/[0.1] bg-white/[0.03] text-slate-300">
            <Cpu size={13} />
          </span>
          <span>
            {overview.system.node} · {overview.system.memoryMb} MB RAM · up {formatUptime(overview.system.uptimeSeconds)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
            <Settings2 size={13} />
          </span>
          <span>
            AI planner: <strong className="text-slate-200">{overview.system.aiPlanner ? "enabled" : "off"}</strong> · {overview.realtime.connections} live socket{overview.realtime.connections === 1 ? "" : "s"}
          </span>
        </div>
        {overview.officialBot.lastError && (
          <div className="break-words rounded-lg border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2 text-rose-200 sm:col-span-2 lg:col-span-4">
            Official bot error: {overview.officialBot.lastError}
          </div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-ink-900 p-1 sm:flex sm:gap-1 sm:overflow-x-auto">
        {(
          [
            { id: "users", label: `Users (${stats.users})`, icon: Users },
            { id: "settings", label: "Platform settings", icon: Settings2 },
            { id: "activity", label: "Activity", icon: Activity },
            { id: "projects", label: `Projects (${stats.projects})`, icon: FolderCode },
            {
              id: "showcases",
              label: showcaseCounts && showcaseCounts.pending > 0 ? `Showcases (${showcaseCounts.pending} pending)` : "Showcases",
              icon: Trophy,
            },
          ] as { id: AdminTab; label: string; icon: typeof Users }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-lg px-2 py-2 text-center text-[12.5px] font-medium leading-tight transition-colors sm:shrink-0 sm:gap-2 sm:px-3.5 sm:text-sm ${
                active
                  ? "bg-white/[0.07] text-white shadow-[inset_0_0_0_1px_rgba(244,241,234,0.12)]"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span>{item.label}</span>
              {item.id === "settings" && overview.settings.maintenanceEnabled && (
                <span className="rounded-md border border-amber-400/25 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">maintenance</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        {tab === "users" && (
          <>
            {/* Mobile card list — the desktop table needs 820px, so phones get stacked cards with every action */}
            <ul className="panel divide-y divide-white/[0.05] overflow-hidden md:hidden">
              {overview.users.map((row) => {
                const isSelf = row.id === currentUser?.id;
                const busy = rowBusy === row.id;
                return (
                  <li key={row.id} className="p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] border border-white/[0.1] bg-white/[0.03] font-display text-sm font-bold text-signal-200">
                        {row.username.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {row.username} {isSelf && <span className="text-[11px] font-normal text-slate-500">(you)</span>}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Last login {timeAgo(row.lastLoginAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm font-semibold text-slate-200">{row.isAdmin ? "∞" : row.credits.toLocaleString()}</p>
                        <p className="text-[10px] text-slate-500">credits</p>
                      </div>
                    </div>
                    <p className="mt-1.5 break-all text-[11px] leading-snug text-slate-500">{row.email}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {row.isAdmin && (
                        <span className={`${ROLE_CHIP} border-rose-500/25 bg-rose-500/10 text-rose-300`}>
                          <ShieldCheck size={10} /> Admin
                        </span>
                      )}
                      {row.isPremium && (
                        <span className={`${ROLE_CHIP} border-amber-400/25 bg-amber-400/10 text-amber-300`}>
                          <Zap size={10} /> Premium
                        </span>
                      )}
                      {!row.isAdmin && !row.isPremium && (
                        <span className={`${ROLE_CHIP} border-white/10 bg-white/[0.04] text-slate-400`}>Free</span>
                      )}
                      <span className="ml-auto">Joined {formatDate(row.createdAt)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        className="btn-ghost btn-sm !px-2.5 !py-2 !text-[11px] sm:!py-1.5"
                        disabled={busy}
                        onClick={() => void patchUser(row.id, { creditDelta: 100 }, `Added 100 credits to ${row.username}.`)}
                      >
                        +100
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm !px-2.5 !py-2 !text-[11px] sm:!py-1.5"
                        disabled={busy || row.credits <= 0}
                        onClick={() => void patchUser(row.id, { creditDelta: -Math.min(10, row.credits) }, `Removed credits from ${row.username}.`)}
                      >
                        −10
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm !px-2.5 !py-2 !text-[11px] sm:!py-1.5"
                        disabled={busy}
                        onClick={() =>
                          setEdit({
                            id: row.id,
                            username: row.username,
                            email: row.email,
                            credits: row.credits,
                            isPremium: row.isPremium,
                            isAdmin: row.isAdmin,
                            password: "",
                          })
                        }
                      >
                        <PencilLine size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-sm ml-auto !px-2.5 !py-2 !text-[11px] sm:!py-1.5"
                        disabled={busy || isSelf || row.isAdmin}
                        title={isSelf ? "You cannot delete yourself" : row.isAdmin ? "Demote this admin first" : "Delete user and their projects"}
                        onClick={() => askDelete(row)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="panel hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="border-b border-white/[0.06] bg-white/[0.015]">
                    <tr>
                      <th className="table-head">User</th>
                      <th className="table-head">Role</th>
                      <th className="table-head">Credits</th>
                      <th className="table-head">Joined</th>
                      <th className="table-head text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {overview.users.map((row) => {
                      const isSelf = row.id === currentUser?.id;
                      const busy = rowBusy === row.id;
                      return (
                        <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                          <td className="table-cell">
                            <div className="flex items-center gap-3">
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-white/[0.1] bg-white/[0.03] font-display text-sm font-bold text-signal-200">
                                {row.username.slice(0, 1).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-white">
                                  {row.username} {isSelf && <span className="text-[11px] text-slate-500">(you)</span>}
                                </p>
                                <p className="truncate text-xs text-slate-500">{row.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="table-cell">
                            <div className="flex flex-wrap gap-1.5">
                              {row.isAdmin && (
                                <span className={`${ROLE_CHIP} border-rose-500/25 bg-rose-500/10 text-rose-300`}>
                                  <ShieldCheck size={10} /> Admin
                                </span>
                              )}
                              {row.isPremium && (
                                <span className={`${ROLE_CHIP} border-amber-400/25 bg-amber-400/10 text-amber-300`}>
                                  <Zap size={10} /> Premium
                                </span>
                              )}
                              {!row.isAdmin && !row.isPremium && (
                                <span className={`${ROLE_CHIP} border-white/10 bg-white/[0.04] text-slate-400`}>Free</span>
                              )}
                            </div>
                          </td>
                          <td className="table-cell font-mono text-[13px]">
                            {row.isAdmin ? "∞" : row.credits.toLocaleString()}
                          </td>
                          <td className="table-cell text-xs text-slate-500">
                            {formatDate(row.createdAt)}
                            <br />
                            <span className="text-slate-500">last login {timeAgo(row.lastLoginAt)}</span>
                          </td>
                          <td className="table-cell">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                className="btn-ghost btn-sm !px-2 !py-1 !text-[11px]"
                                disabled={busy}
                                onClick={() => void patchUser(row.id, { creditDelta: 100 }, `Added 100 credits to ${row.username}.`)}
                              >
                                +100
                              </button>
                              <button
                                type="button"
                                className="btn-ghost btn-sm !px-2 !py-1 !text-[11px]"
                                disabled={busy || row.credits <= 0}
                                onClick={() => void patchUser(row.id, { creditDelta: -Math.min(10, row.credits) }, `Removed credits from ${row.username}.`)}
                              >
                                −10
                              </button>
                              <button
                                type="button"
                                className="btn-ghost btn-sm !px-2 !py-1 !text-[11px]"
                                disabled={busy}
                                onClick={() =>
                                  setEdit({
                                    id: row.id,
                                    username: row.username,
                                    email: row.email,
                                    credits: row.credits,
                                    isPremium: row.isPremium,
                                    isAdmin: row.isAdmin,
                                    password: "",
                                  })
                                }
                              >
                                <PencilLine size={12} /> Edit
                              </button>
                              <button
                                type="button"
                                className="btn-danger btn-sm !px-2 !py-1 !text-[11px]"
                                disabled={busy || isSelf || row.isAdmin}
                                title={isSelf ? "You cannot delete yourself" : row.isAdmin ? "Demote this admin first" : "Delete user and their projects"}
                                onClick={() => askDelete(row)}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === "settings" && form && (
          <form onSubmit={saveSettings} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_340px]">
            <div className="panel p-5">
              <h2 className="font-display text-base font-semibold text-white">Pricing &amp; signup</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">Credit costs apply immediately to every user. Admins never pay credits.</p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  { key: "generationCost", label: "Generate / regenerate bot", max: 10000 },
                  { key: "chatCost", label: "AI assistant reply", max: 10000 },
                  { key: "debugCost", label: "Debug reply", max: 10000 },
                  { key: "signupCredits", label: "Signup credits", max: 100000 },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="label" htmlFor={`setting-${field.key}`}>{field.label}</label>
                    <input
                      id={`setting-${field.key}`}
                      type="number"
                      min={0}
                      max={field.max}
                      className="input font-mono"
                      value={(form as any)[field.key]}
                      onChange={(event) => setForm({ ...form, [field.key]: Number(event.target.value) } as Settings)}
                      required
                    />
                  </div>
                ))}
              </div>

              <div className="mt-6 border-t border-white/[0.06] pt-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">Maintenance mode</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      Locks regular users out of projects, generation, AI and terminal with the message below. Admins keep full access. Sign-in for regular users is blocked too.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={form.maintenanceEnabled}
                    onChange={(next) => setForm({ ...form, maintenanceEnabled: next })}
                    label="Maintenance mode"
                    tone="amber"
                  />
                </div>
                <div className="mt-4">
                  <label className="label" htmlFor="maintenance-message">Maintenance message</label>
                  <textarea
                    id="maintenance-message"
                    className="input min-h-[86px] resize-y leading-relaxed"
                    value={form.maintenanceMessage}
                    onChange={(event) => setForm({ ...form, maintenanceMessage: event.target.value })}
                    maxLength={500}
                    required
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-slate-500">Changes broadcast to open sessions in real time.</p>
                <button type="submit" className="btn-primary btn-sm shrink-0" disabled={savingSettings}>
                  {savingSettings ? <Spinner size={13} /> : <Save size={13} />} Save settings
                </button>
              </div>
            </div>

            <aside className="panel p-5">
              <h2 className="font-display text-base font-semibold text-white">Live preview</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-3 rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">New account gets</span>
                  <span className="font-mono text-signal-300">{form.signupCredits} credits</span>
                </div>
                <div className="flex justify-between gap-3 rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">Bot generation</span>
                  <span className="font-mono text-signal-300">{form.generationCost} credits</span>
                </div>
                <div className="flex justify-between gap-3 rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">AI chat</span>
                  <span className="font-mono text-signal-300">{form.chatCost} credits</span>
                </div>
                <div className="flex justify-between gap-3 rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">Debug reply</span>
                  <span className="font-mono text-signal-300">{form.debugCost} credits</span>
                </div>
              </div>
              <div className={`mt-4 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${form.maintenanceEnabled ? "border-amber-400/25 bg-amber-400/[0.07] text-amber-200" : "border-white/[0.06] bg-white/[0.02] text-slate-500"}`}>
                {form.maintenanceEnabled
                  ? "Maintenance mode is ON — regular users are locked out with your message; admins keep working."
                  : "Maintenance mode is off. Users have full access."}
              </div>
            </aside>
          </form>
        )}

        {tab === "activity" && (
          <div className="panel p-5">
            <h2 className="mb-1 font-display text-base font-semibold text-white">Platform activity</h2>
            <p className="mb-2 text-xs text-slate-500">The {overview.activities.length} most recent events across all accounts.</p>
            <ActivityList activities={overview.activities} emptyText="No activity recorded yet." />
          </div>
        )}

        {tab === "projects" && (
          <>
            <ul className="panel divide-y divide-white/[0.05] overflow-hidden md:hidden">
              {overview.projects.map((project) => (
                <li key={project.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{project.name}</p>
                      <p className="break-words text-xs leading-snug text-slate-500">
                        @{project.username} · owner {project.ownerUsername}
                      </p>
                    </div>
                    <StatusBadge status={project.status} className="shrink-0" />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>{project.fileCount} files · {formatDate(project.createdAt)}</span>
                    <Link href={`/app/projects/${project.id}`} className="btn-ghost btn-sm !px-2.5 !py-2 !text-[11px] sm:!py-1.5">
                      Workspace <ExternalLink size={11} />
                    </Link>
                  </div>
                </li>
              ))}
              {overview.projects.length === 0 && (
                <li className="px-4 py-10 text-center text-sm text-slate-500">No projects yet.</li>
              )}
            </ul>

            <div className="panel hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead className="border-b border-white/[0.06] bg-white/[0.015]">
                    <tr>
                      <th className="table-head">Bot</th>
                      <th className="table-head">Owner</th>
                      <th className="table-head">Status</th>
                      <th className="table-head">Files</th>
                      <th className="table-head">Created</th>
                      <th className="table-head text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {overview.projects.map((project) => (
                      <tr key={project.id} className="transition-colors hover:bg-white/[0.02]">
                        <td className="table-cell">
                          <p className="font-medium text-white">{project.name}</p>
                          <p className="truncate text-xs text-slate-500">@{project.username}</p>
                        </td>
                        <td className="table-cell text-xs">{project.ownerUsername}</td>
                        <td className="table-cell"><StatusBadge status={project.status} /></td>
                        <td className="table-cell font-mono text-xs">{project.fileCount}</td>
                        <td className="table-cell text-xs text-slate-500">{formatDate(project.createdAt)}</td>
                        <td className="table-cell text-right">
                          <Link href={`/app/projects/${project.id}`} className="btn-ghost btn-sm !px-2 !py-1 !text-[11px]">
                            Workspace <ExternalLink size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {overview.projects.length === 0 && (
                      <tr>
                        <td colSpan={6} className="table-cell py-10 text-center text-slate-500">No projects yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === "showcases" && (
          <div className="space-y-4">
            <div className="panel p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                    <Trophy size={16} className="text-signal-300" aria-hidden="true" /> Showcase moderation
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
                    Approve, reject or feature community submissions. Pending items are listed first. Rejecting or un-approving a
                    showcase removes it from the public grid and clears its featured flag; notes are shown to the author in
                    &ldquo;Your submissions&rdquo;.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm shrink-0 self-start"
                  onClick={() => void loadShowcases(showcaseFilter)}
                  disabled={showcasesLoading}
                >
                  {showcasesLoading ? <Spinner size={13} /> : <RefreshCw size={13} />} Refresh
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter showcases by status">
                {(
                  [
                    ["all", `All (${showcaseCounts?.total ?? showcases.length})`],
                    ["pending", `Pending (${showcaseCounts?.pending ?? 0})`],
                    ["approved", `Approved (${showcaseCounts?.approved ?? 0})`],
                    ["rejected", `Rejected (${showcaseCounts?.rejected ?? 0})`],
                  ] as [ShowcaseFilter, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setShowcaseFilter(value)}
                    aria-pressed={showcaseFilter === value}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      showcaseFilter === value
                        ? "border-signal-400/40 bg-signal-400/[0.1] text-signal-200"
                        : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {showcaseError && <ErrorAlert message={showcaseError} className="mt-3" />}
            </div>

            {showcasesLoading && showcases.length === 0 ? (
              <div className="panel flex items-center justify-center gap-2 p-8 text-sm text-slate-400">
                <Spinner size={16} /> Loading showcases…
              </div>
            ) : showcases.length === 0 ? (
              <div className="panel px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-200">
                  {showcaseFilter === "all" ? "No community showcases yet." : `No ${showcaseFilter} showcases.`}
                </p>
                <p className="mt-1 text-xs text-slate-500">Submissions from the Showcases page land here for review.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {showcases.map((item) => {
                  const busy = showcaseBusy === item.id;
                  const statusStyle = SHOWCASE_STATUS_STYLE[item.status];
                  const noteDraft = showcaseNotes[item.id] ?? "";
                  const noteDirty = noteDraft !== (item.moderationNote || "");
                  return (
                    <li key={item.id} className="panel p-4 sm:p-5" data-admin-showcase-id={item.id}>
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="chip !text-[11px]">{item.kind === "bot" ? "Bot" : "Template"}</span>
                            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusStyle.classes}`}>
                              {statusStyle.label}
                            </span>
                            {item.featured && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-signal-400/30 bg-signal-400/[0.08] px-2 py-0.5 text-[11px] font-medium text-signal-200">
                                <Star size={10} aria-hidden="true" /> Featured
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500">{item.category}</span>
                            <span className="text-[11px] text-slate-500">
                              · {item.votes} vote{item.votes === 1 ? "" : "s"}
                            </span>
                          </div>
                          <h3 className="mt-2 break-words font-display text-lg font-semibold tracking-[-0.015em] text-white">{item.name}</h3>
                          <p className="mt-0.5 break-words text-xs text-slate-500">
                            by @{item.authorUsername || item.authorName}
                            {item.authorEmail ? ` (${item.authorEmail})` : ""} · submitted {formatDate(item.createdAt)} · updated{" "}
                            {timeAgo(item.updatedAt)}
                          </p>
                          <p className="mt-2 max-w-3xl whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-300">
                            {item.description}
                          </p>
                          {item.tags.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {item.tags.map((tag) => (
                                <span key={tag} className="rounded-md border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10.5px] text-slate-400">
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium">
                            {item.botUsername && (
                              <a
                                href={`https://t.me/${item.botUsername}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 break-all text-signal-300 hover:text-signal-200"
                              >
                                <Send size={11} aria-hidden="true" /> @{item.botUsername}
                              </a>
                            )}
                            {item.templateId && (
                              <Link
                                href={`/templates?t=${encodeURIComponent(item.templateId)}`}
                                className="inline-flex items-center gap-1 break-all text-signal-300 hover:text-signal-200"
                              >
                                <ExternalLink size={11} aria-hidden="true" /> {item.templateName || item.templateId}
                              </Link>
                            )}
                            {item.repoUrl && (
                              <a
                                href={item.repoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 break-all text-slate-300 hover:text-white"
                              >
                                <ExternalLink size={11} aria-hidden="true" /> Repository
                              </a>
                            )}
                            {item.websiteUrl && (
                              <a
                                href={item.websiteUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 break-all text-slate-300 hover:text-white"
                              >
                                <ExternalLink size={11} aria-hidden="true" /> Website
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                        <div className="min-w-0">
                          <label className="label" htmlFor={`showcase-note-${item.id}`}>
                            Moderation note (shown to the author, max 300 characters)
                          </label>
                          <textarea
                            id={`showcase-note-${item.id}`}
                            className="input min-h-[68px] resize-y"
                            maxLength={300}
                            placeholder="Optional note for the author…"
                            value={noteDraft}
                            onChange={(event) =>
                              setShowcaseNotes((current) => ({ ...current, [item.id]: event.target.value }))
                            }
                          />
                        </div>
                        <div className="flex flex-wrap gap-2 lg:justify-end">
                          <button
                            type="button"
                            className="btn-ghost btn-sm"
                            disabled={busy || !noteDirty}
                            onClick={() => void moderateShowcase(item, { moderationNote: noteDraft }, `Saved note for "${item.name}".`)}
                          >
                            <Save size={13} aria-hidden="true" /> Save note
                          </button>
                          {item.status !== "approved" && (
                            <button
                              type="button"
                              className="btn-primary btn-sm"
                              disabled={busy}
                              onClick={() => void moderateShowcase(item, { status: "approved" }, `Approved "${item.name}".`)}
                            >
                              {busy ? <Spinner size={13} /> : <CheckCircle2 size={13} aria-hidden="true" />} Approve
                            </button>
                          )}
                          {item.status === "approved" && (
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              disabled={busy}
                              onClick={() =>
                                void moderateShowcase(
                                  item,
                                  { status: "approved", featured: !item.featured },
                                  item.featured ? `Removed "${item.name}" from featured.` : `Featured "${item.name}".`
                                )
                              }
                            >
                              {busy ? <Spinner size={13} /> : <Star size={13} aria-hidden="true" />} {item.featured ? "Unfeature" : "Feature"}
                            </button>
                          )}
                          {item.status !== "rejected" ? (
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              disabled={busy}
                              onClick={() =>
                                void moderateShowcase(
                                  item,
                                  { status: "rejected", featured: false, moderationNote: noteDraft },
                                  `Rejected "${item.name}".`
                                )
                              }
                            >
                              {busy ? <Spinner size={13} /> : <XCircle size={13} aria-hidden="true" />} Reject
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              disabled={busy}
                              onClick={() => void moderateShowcase(item, { status: "pending" }, `Reopened "${item.name}" for review.`)}
                            >
                              {busy ? <Spinner size={13} /> : <RefreshCw size={13} aria-hidden="true" />} Reopen
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn-danger btn-sm"
                            disabled={busy}
                            onClick={() => setDeleteShowcaseTarget(item)}
                          >
                            <Trash2 size={13} aria-hidden="true" /> Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      <Modal open={Boolean(edit)} title={edit ? `Edit ${edit.username}` : "Edit user"} onClose={() => setEdit(null)}>
        {edit && (
          <form onSubmit={saveEdit} className="space-y-4">
            {editError && <ErrorAlert message={editError} />}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Username</label>
                <input className="input" value={edit.username} onChange={(event) => setEdit({ ...edit, username: event.target.value })} minLength={3} maxLength={24} required />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={edit.email} onChange={(event) => setEdit({ ...edit, email: event.target.value })} required />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Credits</label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  className="input font-mono"
                  value={edit.credits}
                  onChange={(event) => setEdit({ ...edit, credits: Number(event.target.value) })}
                  required
                />
              </div>
              <div>
                <label className="label">Reset password (optional)</label>
                <input
                  type="text"
                  className="input"
                  value={edit.password}
                  onChange={(event) => setEdit({ ...edit, password: event.target.value })}
                  placeholder="Leave blank to keep"
                  autoComplete="off"
                  minLength={edit.password ? 8 : undefined}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-amber-400"
                  checked={edit.isPremium}
                  onChange={(event) => setEdit({ ...edit, isPremium: event.target.checked })}
                />
                Premium account
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-rose-400"
                  checked={edit.isAdmin}
                  disabled={edit.id === currentUser?.id}
                  onChange={(event) => setEdit({ ...edit, isAdmin: event.target.checked })}
                />
                Administrator {edit.id === currentUser?.id && <span className="text-xs text-slate-500">(can't remove yourself)</span>}
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-ghost btn-sm" onClick={() => setEdit(null)} disabled={editBusy}>Cancel</button>
              <button type="submit" className="btn-primary btn-sm" disabled={editBusy}>
                {editBusy ? <Spinner size={13} /> : <Save size={13} />} Save user
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Delete ${deleteTarget.username}?` : "Delete user"}
        message={
          deleteTarget
            ? `This permanently deletes ${deleteTarget.username} (${deleteTarget.email}) along with ${overview.projects.filter((p) => p.userId === deleteTarget.id).length} project(s). Running bots owned by this user are stopped first.`
            : ""
        }
        confirmLabel={deleteBusy ? "Deleting…" : "Delete user"}
        onConfirm={() => void deleteUser()}
        onClose={() => {
          setDeleteTarget(null);
          nibReact("happy", "Phew — account spared. Good call.", 6000);
        }}
        busy={deleteBusy}
      />

      <ConfirmModal
        open={Boolean(deleteShowcaseTarget)}
        title={deleteShowcaseTarget ? `Delete showcase "${deleteShowcaseTarget.name}"?` : "Delete showcase"}
        message={
          deleteShowcaseTarget
            ? "This permanently removes the showcase and all of its votes. The author's submission disappears from their list. This cannot be undone."
            : ""
        }
        confirmLabel={deleteShowcaseBusy ? "Deleting…" : "Delete showcase"}
        onConfirm={() => void deleteShowcase()}
        onClose={() => {
          if (!deleteShowcaseBusy) setDeleteShowcaseTarget(null);
        }}
        busy={deleteShowcaseBusy}
      />
    </div>
  );
}
