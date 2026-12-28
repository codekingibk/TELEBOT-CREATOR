import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Eye, EyeOff, Info, RefreshCcw, Save, Smile, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, errorMessage, type ProjectDetail, type User } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { nibReact } from "../../mascot/bus";
import { ConfirmModal, ErrorAlert, Spinner, ToggleSwitch } from "../ui";

interface SettingsTabProps {
  project: ProjectDetail;
  onUpdated: (project: ProjectDetail) => void;
  onRegenerated: (project: ProjectDetail) => void;
  onDeleted: () => void;
}

export function SettingsTab({ project, onUpdated, onRegenerated, onDeleted }: SettingsTabProps) {
  const { user, settings, applyUser, refresh } = useAuth();
  const { push } = useToast();

  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description || "");
  const [ownerId, setOwnerId] = useState(project.ownerId);
  const [emojis, setEmojis] = useState(project.blueprint?.emojis !== false);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [regenOpen, setRegenOpen] = useState(false);
  const [regenDescription, setRegenDescription] = useState(project.description || "");
  const [regenEmojis, setRegenEmojis] = useState(project.blueprint?.emojis !== false);
  const [regenerating, setRegenerating] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setName(project.name);
    setDescription(project.description || "");
    setOwnerId(project.ownerId);
    setEmojis(project.blueprint?.emojis !== false);
    setToken("");
    setRegenDescription(project.description || "");
    setRegenEmojis(project.blueprint?.emojis !== false);
  }, [project.id, project.name, project.description, project.ownerId, project.blueprint?.emojis]);

  const regenCost = settings?.generationCost ?? 10;
  const canAffordRegen = Boolean(user?.isAdmin) || (user?.credits ?? 0) >= regenCost;
  const emojiOn = project.blueprint?.emojis !== false;

  const openRegen = () => {
    setRegenDescription(description || project.description || "");
    setRegenEmojis(emojis);
    setRegenOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      const payload: Record<string, unknown> = { name, description, ownerId, emojis };
      if (token.trim()) payload.token = token.trim();
      const data = await api<{ project: ProjectDetail }>(`/projects/${project.id}`, { method: "PATCH", json: payload });
      onUpdated(data.project);
      setToken("");
      const tokenNote = token.trim() ? " Token updated and bot stopped if it was running." : "";
      const emojiNote = emojis !== emojiOn ? " Restart the bot to apply the emoji reply setting to a running instance." : "";
      push(`Settings saved.${tokenNote}${emojiNote}`, "success");
      nibReact("happy", undefined, 2600);
      void refresh();
    } catch (err) {
      setSaveError(errorMessage(err));
      nibReact("sad", undefined, 2600);
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      const data = await api<{ project: ProjectDetail; user: User }>(`/projects/${project.id}/regenerate`, {
        method: "POST",
        json: { description: regenDescription, emojis: regenEmojis },
      });
      applyUser(data.user);
      setRegenOpen(false);
      onRegenerated(data.project);
      push("Files regenerated. Install dependencies again before starting the bot.", "success");
      nibReact("excited", "Fresh files! Install packages and it's ready to fly.", 5200);
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("sad", undefined, 2800);
      if (err instanceof Error && /credit/i.test(err.message)) void refresh();
    } finally {
      setRegenerating(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await api(`/projects/${project.id}`, { method: "DELETE" });
      setDeleteOpen(false);
      push(`Deleted ${project.name}.`, "success");
      nibReact("sad", `${project.name} is gone. We'll always have the logs.`, 5600);
      onDeleted();
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("curious", "That remove didn't go through. Check the notice.", 4200);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <form onSubmit={save} className="panel p-5">
          <h2 className="font-display text-base font-semibold text-white">Bot settings</h2>
          <p className="mt-1 text-xs text-slate-500">Update identity, owner and credentials. The bot token is stored server-side.</p>
          {saveError && <ErrorAlert message={saveError} className="mt-4" />}
          <div className="mt-4 space-y-4">
            <div>
              <label className="label" htmlFor="settings-name">Bot name</label>
              <input id="settings-name" className="input" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={60} required />
            </div>
            <div>
              <label className="label" htmlFor="settings-description">Description</label>
              <textarea
                id="settings-description"
                className="input min-h-[110px] resize-y leading-relaxed"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                minLength={10}
                maxLength={3000}
                required
              />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="label" htmlFor="settings-owner">Owner ID</label>
                <input
                  id="settings-owner"
                  className="input font-mono !text-[13px]"
                  value={ownerId}
                  onChange={(event) => setOwnerId(event.target.value.replace(/[^\d]/g, "").slice(0, 20))}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="settings-token">Replace bot token (optional)</label>
                <div className="relative">
                  <input
                    id="settings-token"
                    type={showToken ? "text" : "password"}
                    className="input !pr-11 font-mono !text-[13px]"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    placeholder={`Leave blank to keep ••••${project.tokenHint}`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-200"
                    aria-label={showToken ? "Hide token" : "Show token"}
                  >
                    {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="panel-soft p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                    <Smile size={15} className="text-signal-300" /> Emoji replies
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                        emojis
                          ? "border-signal-400/25 bg-signal-400/10 text-signal-300"
                          : "border-white/10 bg-white/[0.04] text-slate-400"
                      }`}
                    >
                      {emojis ? "On" : "Off"}
                    </span>
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Prefix built-in replies (calculator, notes, reminders, polls, welcome, admin header) with matching emojis.
                    Saved into <span className="font-mono text-slate-400">config.js</span> as{" "}
                    <span className="font-mono text-slate-400">emojis: {emojis ? "true" : "false"}</span>. Restart the bot to apply
                    to a running instance. Custom command replies and broadcasts are never changed.
                  </p>
                </div>
                <ToggleSwitch checked={emojis} onChange={setEmojis} label="Emoji replies" />
              </div>
              <div className={`mt-3 flex flex-wrap gap-1.5 text-[11px] transition ${emojis ? "" : "opacity-35 grayscale"}`}>
                {["🧮 calc", "📝 note", "⏰ remind", "📊 poll", "🎉 welcome", "🛡 admin"].map((sample) => (
                  <span key={sample} className="rounded-lg border border-white/[0.07] bg-ink-950/50 px-2 py-1 font-mono text-slate-300">
                    {sample}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">Changing the token stops a running bot so the new token is used on next start.</p>
            <button type="submit" className="btn-primary btn-sm shrink-0" disabled={saving}>
              {saving ? <Spinner size={13} /> : <Save size={13} />} Save changes
            </button>
          </div>
        </form>

        <div className="panel p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-amber-400/20 bg-amber-400/[0.08] text-amber-300">
              <RefreshCcw size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-semibold text-white">Regenerate files</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">
                Run the planner again from an updated description. This stops the bot, rebuilds package.json, config.js, index.js, commands.js and README.md,
                and clears installed dependencies — manual file edits are replaced.
              </p>
              <button type="button" className="btn-ghost btn-sm mt-3" onClick={openRegen}>
                <RefreshCcw size={13} /> Regenerate · {user?.isAdmin ? "free (admin)" : `${regenCost} credits`}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.035] p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300">
              <AlertTriangle size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-semibold text-white">Delete project</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">
                Permanently stop the bot, delete its workspace on the runner and remove its files and conversation history. This cannot be undone.
              </p>
              <button
                type="button"
                className="btn-danger btn-sm mt-3"
                onClick={() => {
                  setDeleteOpen(true);
                  nibReact("sad", `Oh no — ${project.name}? I'll miss it. Are you sure?`, 9000);
                }}
              >
                <Trash2 size={13} /> Delete {project.name}
              </button>
            </div>
          </div>
        </div>
      </div>

      <aside className="panel p-5">
        <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-white">
          <Info size={15} className="text-mint-300" /> Project info
        </h2>
        <dl className="space-y-2.5 text-sm">
          {[
            ["Telegram bot", `@${project.username}`],
            ["Status", project.status],
            ["Planner", project.blueprint?.planner === "ai" ? "AI planner" : "Built-in planner"],
            ["Emoji replies", emojiOn ? "Enabled" : "Disabled"],
            ["Token", `••••${project.tokenHint}`],
            ["Files", `${project.fileCount}`],
            ["Generation cost", project.generationCost ? `${project.generationCost} credits` : "Free"],
            ["Created", formatDate(project.createdAt)],
            ["Updated", formatDate(project.updatedAt)],
            ["Installed", project.installedAt ? formatDate(project.installedAt) : "Not yet"],
          ].map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-3 border-b border-white/[0.05] pb-2 last:border-0">
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-right text-slate-200">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-slate-400">Capabilities</p>
          <div className="flex flex-wrap gap-1.5">
            {(project.blueprint?.capabilities || []).map((cap) => (
              <span key={cap} className="chip !px-2 !py-0.5 !text-[11px]">{cap.replace(/_/g, " ")}</span>
            ))}
          </div>
        </div>
        <p className="mt-4 break-all font-mono text-[10.5px] text-slate-500">ID {project.id}</p>
      </aside>

      <ConfirmModal
        open={regenOpen}
        title={`Regenerate ${project.name}?`}
        message={`This costs ${user?.isAdmin ? "0" : regenCost} credits, stops the bot, replaces every file with a fresh generation and removes installed dependencies. Manual edits and the AI conversation stay only if you keep them — files will be overwritten.`}
        confirmLabel={regenerating ? "Regenerating…" : `Regenerate · ${regenCost} credits`}
        onConfirm={() => void regenerate()}
        onClose={() => setRegenOpen(false)}
        busy={regenerating}
        danger={false}
      >
        <label className="label">Description used for planning</label>
        <textarea
          className="input min-h-[120px] resize-y leading-relaxed"
          value={regenDescription}
          onChange={(event) => setRegenDescription(event.target.value)}
          minLength={10}
          maxLength={3000}
        />
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3">
          <div>
            <p className="text-sm font-medium text-white">Emoji replies</p>
            <p className="text-[11px] text-slate-500">Include matching emoji prefixes in the regenerated bot</p>
          </div>
          <ToggleSwitch checked={regenEmojis} onChange={setRegenEmojis} label="Emoji replies on regenerate" />
        </div>
        {!canAffordRegen && (
          <p className="mt-2 text-xs text-rose-300">Not enough credits — you need {regenCost - (user?.credits ?? 0)} more.</p>
        )}
      </ConfirmModal>

      <ConfirmModal
        open={deleteOpen}
        title={`Delete ${project.name}?`}
        message="The bot is stopped immediately, its workspace is removed from the runner and the project disappears from your account. This cannot be undone."
        confirmLabel={deleting ? "Deleting…" : "Delete permanently"}
        onConfirm={() => void remove()}
        onClose={() => {
          setDeleteOpen(false);
          nibReact("happy", "Phew — crisis averted. I knew you two would work it out.", 6000);
        }}
        busy={deleting}
      />
    </div>
  );
}
