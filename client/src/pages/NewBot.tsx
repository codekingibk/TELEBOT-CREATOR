import { useState, type FormEvent } from "react";
import { useLocation } from "wouter";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCode2,
  KeyRound,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  UserRound,
  Zap,
} from "lucide-react";
import { BackLink, ErrorAlert, PageHeader, Spinner, ToggleSwitch } from "../components/ui";
import { TelegramLinkCard } from "../components/TelegramLinkCard";
import { useAuth } from "../context/AuthContext";
import { api, ApiError, type ProjectDetail, type User } from "../lib/api";
import { nibReact } from "../mascot/bus";

const GENERATED_FILES = [
  { name: "package.json", note: "Telegraf dependency + start script" },
  { name: "config.js", note: "Identity, capabilities, FAQ, emoji setting (token stays in env)" },
  { name: "index.js", note: "Telegraf entrypoint, polling, graceful shutdown" },
  { name: "commands.js", note: "Handlers, data store, reminders, polls, AI" },
  { name: "README.md", note: "Commands list and run instructions" },
];

const EMOJI_PREVIEW = [
  { icon: "🧮", cmd: "/calc" },
  { icon: "📝", cmd: "/note" },
  { icon: "⏰", cmd: "/remind" },
  { icon: "📊", cmd: "/poll" },
  { icon: "🎉", cmd: "welcome" },
];

export function NewBotPage() {
  const { user, settings, meta, applyUser, refresh } = useAuth();
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [token, setToken] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [emojis, setEmojis] = useState(true);
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const cost = settings?.generationCost ?? 10;
  const affordable = Boolean(user?.isAdmin) || (user?.credits ?? 0) >= cost;
  const examples = meta?.examples || [];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    nibReact("thinking", "Planning your bot… writing real files and giving it a heartbeat.", 8000);
    try {
      const data = await api<{ project: ProjectDetail; user: User }>("/projects", {
        method: "POST",
        json: { name, description, token, ownerId, emojis },
      });
      applyUser(data.user);
      nibReact("excited", `${data.project.name} is alive! Files written and checked — let's run it.`, 4200);
      navigate(`/app/projects/${data.project.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        void refresh();
      }
      setError(err instanceof Error ? err.message : "Could not generate the bot.");
      nibReact("curious", "That one didn't go through. Check the message and let's try again.", 4200);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <BackLink href="/app" label="Back to dashboard" />
      <div className="mt-3">
        <PageHeader
          eyebrow={
            <span className="eyebrow">
              <Sparkles size={13} aria-hidden="true" />
              Agent builder
            </span>
          }
          title="Create a new bot"
          description="Describe what your bot should do. The agent plans its capabilities, writes real Node.js files and checks syntax before handing it over."
        />
      </div>

      <form data-tour="newbot-form" onSubmit={submit} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_360px]">
        <div className="panel relative overflow-hidden p-5 md:p-6">
          {busy && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-ink-950/95 p-6 text-center">
              <div className="relative grid h-14 w-14 place-items-center">
                <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-signal-400/40" />
                <Spinner size={26} className="text-signal-300" />
              </div>
              <p className="font-display text-base font-semibold text-white">Planning and generating your bot…</p>
              <p className="max-w-sm text-sm leading-relaxed text-slate-400">
                The agent is choosing capabilities, writing package.json, config.js, index.js and commands.js, then validating syntax.
                This usually takes 5–20 seconds.
              </p>
            </div>
          )}

          <div className="space-y-5">
            {error && <ErrorAlert message={error} />}

            <div>
              <label htmlFor="bot-name" className="label">Bot name</label>
              <div className="relative">
                <Bot size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  id="bot-name"
                  className="input !pl-10"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="StudyMate"
                  minLength={2}
                  maxLength={60}
                  required
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-500">Shown in messages and used to name the generated package.</p>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="bot-description" className="label">What should it do?</label>
                <span className="mb-1.5 text-[11px] text-slate-500">{description.length}/3000</span>
              </div>
              <textarea
                id="bot-description"
                className="input min-h-[150px] resize-y leading-relaxed"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A friendly study-group assistant that welcomes new members, saves private notes, runs polls to choose topics, sets reminders before class and answers questions with AI. Add an /about command and a short FAQ."
                minLength={10}
                maxLength={3000}
                required
              />
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Mention the features you want: notes, weather, jokes, quotes, calculator, reminders, polls, FAQ, AI chat, welcome messages or admin tools.
              </p>
              {examples.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <Lightbulb size={13} className="text-signal-300" aria-hidden="true" /> Try an example
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {examples.slice(0, 4).map((example, index) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => setDescription(example)}
                        className="rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-left text-xs leading-snug text-slate-300 transition-colors hover:border-signal-400/35 hover:bg-signal-400/[0.06] hover:text-signal-200"
                      >
                        Idea {index + 1}: {example.slice(0, 46)}…
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="bot-token" className="label">Bot token</label>
                <div className="relative">
                  <KeyRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    id="bot-token"
                    type={showToken ? "text" : "password"}
                    className="input !pl-10 !pr-11 font-mono !text-[13px]"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    placeholder="123456789:AAF…"
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-slate-200"
                    aria-label={showToken ? "Hide token" : "Show token"}
                  >
                    {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  Get it from <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-signal-300 hover:text-signal-200">@BotFather</a> with /newbot.
                  Stored server-side, injected as BOT_TOKEN, never written into generated files.
                </p>
              </div>

              <div>
                <label htmlFor="bot-owner" className="label">Your Telegram owner ID</label>
                <div className="relative">
                  <UserRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    id="bot-owner"
                    className="input !pl-10 font-mono !text-[13px]"
                    value={ownerId}
                    onChange={(event) => setOwnerId(event.target.value.replace(/[^\d]/g, "").slice(0, 20))}
                    placeholder="123456789"
                    inputMode="numeric"
                    required
                  />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  Numeric Telegram user ID used for owner-only commands like /admin and /broadcast. Send{" "}
                  <span className="font-mono text-slate-300">/id</span> to{" "}
                  <a href={meta?.officialBot.url || "https://t.me/Telebot_officialBot"} target="_blank" rel="noreferrer" className="text-signal-300 hover:text-signal-200">
                    @Telebot_officialBot
                  </a>{" "}
                  to get it instantly.
                </p>
              </div>
            </div>

            <div className="panel-soft p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                    <span className="text-base" aria-hidden="true">😊</span> Emoji replies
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
                    Prefix built-in replies with matching emojis. When off, replies stay plain text. Custom command replies,
                    broadcasts and AI answers are never changed.
                  </p>
                </div>
                <ToggleSwitch checked={emojis} onChange={setEmojis} label="Emoji replies" />
              </div>
              <div className={`mt-3 flex flex-wrap gap-1.5 transition ${emojis ? "" : "opacity-35 grayscale"}`}>
                {EMOJI_PREVIEW.map((item) => (
                  <span key={item.cmd} className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-ink-950/50 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                    <span>{item.icon}</span> {item.cmd}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="panel p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-white">Generation summary</h2>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-signal-400/25 bg-signal-400/[0.08] px-2.5 py-1 text-xs font-semibold text-signal-200">
                <Zap size={12} /> {user?.isAdmin ? "Free (admin)" : `${cost} credits`}
              </span>
            </div>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Your balance</span>
                <span className="text-right font-medium text-white">{user?.isAdmin ? "Unlimited" : `${(user?.credits ?? 0).toLocaleString()} credits`}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Cost of generation</span>
                <span className="font-medium text-white">{user?.isAdmin ? "0" : cost} credits</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Emoji replies</span>
                <span className={`font-medium ${emojis ? "text-signal-300" : "text-slate-300"}`}>{emojis ? "Enabled" : "Disabled"}</span>
              </div>
              <div className="flex justify-between gap-3 border-t border-white/[0.06] pt-2.5">
                <span className="text-slate-400">After generation</span>
                <span className="font-medium text-signal-300">
                  {user?.isAdmin ? "Unlimited" : `${Math.max(0, (user?.credits ?? 0) - cost).toLocaleString()} credits`}
                </span>
              </div>
            </div>
            {!affordable && (
              <div className="mt-4">
                <ErrorAlert message={`You need ${cost - (user?.credits ?? 0)} more credits to generate a bot. Ask an admin to top up your account.`} />
              </div>
            )}
            <button type="submit" className="btn-primary mt-4 w-full py-3" disabled={busy || !affordable}>
              {busy ? <Spinner size={16} /> : <Sparkles size={16} />}
              {busy ? "Working…" : user?.isAdmin ? "Generate bot" : `Generate bot · ${cost} credits`}
              {!busy && <ArrowRight size={15} />}
            </button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-slate-500">
              You are charged only when generation starts. Failed generations are refunded automatically.
            </p>
          </div>

          <TelegramLinkCard compact />

          <div className="panel p-5">
            <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-white">
              <FileCode2 size={16} className="text-signal-300" /> What gets generated
            </h2>
            <ul className="space-y-2.5">
              {GENERATED_FILES.map((file) => (
                <li key={file.name} className="text-sm">
                  <p className="font-mono text-[12.5px] text-signal-200">{file.name}</p>
                  <p className="text-xs leading-relaxed text-slate-500">{file.note}</p>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-3 text-xs leading-relaxed text-slate-500">
              <p className="flex items-start gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-signal-400" />
                Token verified with Telegram before generation when reachable.
              </p>
              <p className="flex items-start gap-2">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-signal-400" />
                Every generated JavaScript file is syntax-checked with Node before you can start the bot.
              </p>
              <p className="flex items-start gap-2">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-signal-400" />
                AI planner falls back to a deterministic built-in planner if the AI provider is offline.
              </p>
            </div>
          </div>

          {meta?.capabilities && (
            <div className="panel p-5">
              <h2 className="mb-3 font-display text-sm font-semibold text-white">Capability catalog</h2>
              <div className="flex flex-wrap gap-1.5">
                {meta.capabilities.map((cap) => (
                  <span key={cap.id} className="chip !px-2 !py-0.5 !text-[11px]" title={cap.description}>
                    {cap.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </aside>
      </form>
    </div>
  );
}
