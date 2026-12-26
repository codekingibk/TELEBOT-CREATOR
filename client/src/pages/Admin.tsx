import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  Activity,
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
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { ActivityList } from "../components/ActivityList";
import { ConfirmModal, ErrorAlert, Modal, PageHeader, Spinner, StatusBadge, ToggleSwitch } from "../components/ui";
import { CountUp, ShinyText, SpotlightCard } from "../components/reactbits";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, errorMessage, type AdminOverview, type Settings, type User } from "../lib/api";
import { formatDate, formatUptime, timeAgo } from "../lib/format";

type AdminTab = "users" | "settings" | "activity" | "projects";

interface EditState {
  id: string;
  username: string;
  email: string;
  credits: number;
  isPremium: boolean;
  isAdmin: boolean;
  password: string;
}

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

  const deleteUser = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await api(`/admin/users/${deleteTarget.id}`, { method: "DELETE" });
      push(`Deleted ${deleteTarget.username} and their projects.`, "success");
      setDeleteTarget(null);
      await load(true);
    } catch (err) {
      push(errorMessage(err), "error");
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
      color: "text-sky-400 border-sky-400/25 bg-sky-400/[0.08]",
      spotlight: "rgba(110, 180, 255, 0.14)",
    },
    {
      label: "Projects",
      value: stats.projects,
      note: "Generated bots across all users",
      icon: FolderCode,
      color: "text-mint-300 border-mint-400/25 bg-mint-400/[0.08]",
      spotlight: "rgba(69, 230, 174, 0.14)",
    },
    {
      label: "Running now",
      value: overview.running.running,
      note: `${overview.running.installing} installing`,
      icon: Activity,
      color: "text-mint-300 border-mint-400/25 bg-mint-400/[0.08]",
      spotlight: "rgba(69, 230, 174, 0.14)",
    },
    {
      label: "Credits in circulation",
      value: stats.totalCredits,
      note: "Sum of user balances",
      icon: Zap,
      color: "text-amber-300 border-amber-400/25 bg-amber-400/[0.08]",
      spotlight: "rgba(251, 191, 36, 0.14)",
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={
          <span className="eyebrow">
            <ShieldCheck size={12} />
            <ShinyText speed={3.4} baseColor="rgba(127, 242, 205, 0.9)" shineColor="#ffffff">
              Operator console
            </ShinyText>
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

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {STAT_CARDS.map((card) => (
          <SpotlightCard key={card.label} className="panel p-3.5 transition hover:border-white/[0.14] sm:p-5" spotlightColor={card.spotlight}>
            <div className="relative z-10">
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 text-[10px] font-semibold uppercase leading-snug tracking-[0.1em] text-slate-500 sm:text-xs sm:tracking-[0.12em]">{card.label}</span>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border sm:h-8 sm:w-8 ${card.color}`}>
                  <card.icon size={14} />
                </span>
              </div>
              <p className="mt-2.5 font-display text-xl font-bold text-white sm:mt-3 sm:text-2xl">
                <CountUp to={card.value} />
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-500 sm:text-xs">{card.note}</p>
            </div>
          </SpotlightCard>
        ))}
      </div>

      <div className="panel mt-4 grid grid-cols-1 gap-3 p-4 text-xs text-slate-400 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-sky-400/20 bg-sky-400/[0.08] text-sky-400">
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
                ? "border-mint-400/25 bg-mint-400/[0.08] text-mint-300"
                : "border-amber-400/25 bg-amber-400/[0.08] text-amber-300"
            }`}
          >
            <Send size={13} />
          </span>
          <span>
            Official bot:{" "}
            <strong className={overview.officialBot.running ? "text-mint-300" : "text-amber-300"}>
              {overview.officialBot.running ? "polling" : overview.officialBot.enabled ? "offline" : "disabled"}
            </strong>{" "}
            · {overview.officialBot.handled.toLocaleString()} updates
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-violet-400/20 bg-violet-400/[0.08] text-violet-300">
            <Cpu size={13} />
          </span>
          <span>
            {overview.system.node} · {overview.system.memoryMb} MB RAM · up {formatUptime(overview.system.uptimeSeconds)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-mint-400/25 bg-mint-400/[0.08] text-mint-300">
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

      <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-ink-900/60 p-1 backdrop-blur sm:flex sm:gap-1 sm:overflow-x-auto">
        {(
          [
            { id: "users", label: `Users (${stats.users})`, icon: Users },
            { id: "settings", label: "Platform settings", icon: Settings2 },
            { id: "activity", label: "Activity", icon: Activity },
            { id: "projects", label: `Projects (${stats.projects})`, icon: FolderCode },
          ] as { id: AdminTab; label: string; icon: typeof Users }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-lg px-2 py-2 text-center text-[12.5px] font-medium leading-tight transition sm:shrink-0 sm:gap-2 sm:px-3.5 sm:text-sm ${
                active
                  ? "bg-gradient-to-r from-mint-400/15 to-sky-400/10 text-mint-200 shadow-[inset_0_0_0_1px_rgba(69,230,174,0.22)]"
                  : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
              }`}
            >
              <Icon size={15} className="shrink-0" /> {item.label}
              {item.id === "settings" && overview.settings.maintenanceEnabled && (
                <span className="rounded-full border border-amber-400/25 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">maintenance</span>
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
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-mint-400/30 to-sky-500/30 font-display text-sm font-bold text-mint-200 ring-1 ring-white/10">
                        {row.username.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {row.username} {isSelf && <span className="text-[11px] font-normal text-slate-500">(you)</span>}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Last login {timeAgo(row.lastLoginAt)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm font-semibold text-slate-200">{row.isAdmin ? "∞" : row.credits.toLocaleString()}</p>
                        <p className="text-[10px] uppercase tracking-wide text-slate-600">credits</p>
                      </div>
                    </div>
                    <p className="mt-1.5 break-all text-[11px] leading-snug text-slate-500">{row.email}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      {row.isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-300">
                          <ShieldCheck size={10} /> Admin
                        </span>
                      )}
                      {row.isPremium && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                          <Zap size={10} /> Premium
                        </span>
                      )}
                      {!row.isAdmin && !row.isPremium && (
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Free</span>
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
                        onClick={() => setDeleteTarget(row)}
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
                      <tr key={row.id} className="transition hover:bg-white/[0.02]">
                        <td className="table-cell">
                          <div className="flex items-center gap-3">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-mint-400/30 to-sky-500/30 font-display text-sm font-bold text-mint-200 ring-1 ring-white/10">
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
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-300">
                                <ShieldCheck size={10} /> Admin
                              </span>
                            )}
                            {row.isPremium && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                                <Zap size={10} /> Premium
                              </span>
                            )}
                            {!row.isAdmin && !row.isPremium && (
                              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Free</span>
                            )}
                          </div>
                        </td>
                        <td className="table-cell font-mono text-[13px]">
                          {row.isAdmin ? "∞" : row.credits.toLocaleString()}
                        </td>
                        <td className="table-cell text-xs text-slate-500">
                          {formatDate(row.createdAt)}
                          <br />
                          <span className="text-slate-600">last login {timeAgo(row.lastLoginAt)}</span>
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
                              onClick={() => setDeleteTarget(row)}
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
            <div className="panel relative overflow-hidden p-5">
              <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-mint-400/60 to-transparent" />
              <h2 className="font-display text-base font-semibold text-white">Pricing &amp; signup</h2>
              <p className="mt-1 text-xs text-slate-500">Credit costs apply immediately to every user. Admins never pay credits.</p>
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

              <div className="mt-5 flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-500">Changes broadcast to open sessions in real time.</p>
                <button type="submit" className="btn-primary btn-sm shrink-0" disabled={savingSettings}>
                  {savingSettings ? <Spinner size={13} /> : <Save size={13} />} Save settings
                </button>
              </div>
            </div>

            <aside className="gradient-border overflow-hidden rounded-2xl p-5">
              <h2 className="font-display text-base font-semibold text-white">Live preview</h2>
              <div className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">New account gets</span>
                  <span className="font-mono text-mint-300">{form.signupCredits} credits</span>
                </div>
                <div className="flex justify-between rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">Bot generation</span>
                  <span className="font-mono text-mint-300">{form.generationCost} credits</span>
                </div>
                <div className="flex justify-between rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">AI chat</span>
                  <span className="font-mono text-mint-300">{form.chatCost} credits</span>
                </div>
                <div className="flex justify-between rounded-lg border border-white/[0.06] bg-ink-950/50 px-3 py-2">
                  <span className="text-slate-400">Debug reply</span>
                  <span className="font-mono text-mint-300">{form.debugCost} credits</span>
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
                    <tr key={project.id} className="transition hover:bg-white/[0.02]">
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
        onClose={() => setDeleteTarget(null)}
        busy={deleteBusy}
      />
    </div>
  );
}
