import { Check, FileCode2, Send, SquareTerminal } from "lucide-react";

export type WorkbenchState = "hero" | "plan" | "files" | "run" | "chat";

export interface ChatBubble {
  from: "bot" | "user";
  text: string;
}

export function botChatMessages(emojis: boolean): ChatBubble[] {
  return emojis
    ? [
        { from: "bot", text: "👋 Welcome to StudyMate! Try /note, /remind, /poll or /about." },
        { from: "user", text: "/note Buy lab report by Friday" },
        { from: "bot", text: "📝 Saved to your private notes." },
        { from: "user", text: "/poll Best study slot?" },
        { from: "bot", text: "📊 Poll created: Best study slot?\n1. Monday 18:00\n2. Wednesday 18:00" },
      ]
    : [
        { from: "bot", text: "Welcome to StudyMate! Try /note, /remind, /poll or /about." },
        { from: "user", text: "/note Buy lab report by Friday" },
        { from: "bot", text: "Saved to your private notes." },
        { from: "user", text: "/poll Best study slot?" },
        { from: "bot", text: "Poll created: Best study slot?\n1. Monday 18:00\n2. Wednesday 18:00" },
      ];
}

export function ChatView({ messages }: { messages: ChatBubble[] }) {
  return (
    <div className="flex flex-col gap-2.5 p-3.5 sm:p-4">
      {messages.map((message, index) => (
        <div key={index} className={`flex ${message.from === "user" ? "justify-end" : "justify-start"}`}>
          <p
            className={`max-w-[86%] whitespace-pre-line rounded-xl px-3 py-2 text-[12.5px] leading-relaxed sm:text-[13px] ${
              message.from === "user"
                ? "rounded-tr-sm border border-signal-400/25 bg-signal-400/[0.1] text-slate-100"
                : "rounded-tl-sm border border-white/[0.08] bg-ink-800 text-slate-200"
            }`}
          >
            {message.text}
          </p>
        </div>
      ))}
    </div>
  );
}

const WINDOW_META: Record<WorkbenchState, { title: string; status: string; live?: boolean }> = {
  hero: { title: "telebot — new build", status: "draft" },
  plan: { title: "telebot — planner", status: "planned" },
  files: { title: "workspace/StudyMate/config.js", status: "5 files" },
  run: { title: "runner — StudyMate", status: "running", live: true },
  chat: { title: "telegram — @StudyMateBot", status: "live", live: true },
};

const HERO_STEPS = [
  { label: "Plan", detail: "notes · reminders · polls · faq · ai_chat" },
  { label: "Files", detail: "package.json · config.js · index.js · commands.js · README.md" },
  { label: "Run", detail: "npm install && npm start on the runner" },
];

const PLAN_ROWS: [string, string][] = [
  ["intent", "study-group assistant"],
  ["capabilities", "notes · reminders · polls · faq · ai_chat · admin"],
  ["commands", "/start /help /id /note /remind /poll /faq /ask /admin"],
  ["greeting", "Welcome to StudyMate — try /help"],
  ["emojis", "true"],
];

const FILES = ["package.json", "config.js", "index.js", "commands.js", "README.md"];

function HeroBody() {
  return (
    <div className="flex min-h-[336px] flex-col p-4 sm:min-h-[368px] sm:p-5">
      <p className="text-[11px] font-medium text-slate-500">Describe a bot</p>
      <div className="mt-2 rounded-xl border border-white/[0.1] bg-ink-900 px-3.5 py-3 text-[13px] leading-relaxed text-slate-200 sm:text-sm">
        A friendly study-group assistant that welcomes new members, saves private notes, runs polls and sets reminders before
        class.
        <span
          className="ml-0.5 inline-block h-4 w-[2px] translate-y-[2px] animate-blink bg-signal-400 align-baseline"
          aria-hidden="true"
        />
      </div>
      <div className="mt-4 space-y-2">
        {HERO_STEPS.map((step) => (
          <div key={step.label} className="flex items-start gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
            <Check size={14} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-100">{step.label}</p>
              <p className="truncate font-mono text-[11px] text-slate-500">{step.detail}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-lg border border-signal-400/20 bg-signal-400/[0.06] px-3 py-2 font-mono text-[11.5px] text-signal-200">
        <Send size={12} className="shrink-0" aria-hidden="true" />
        <span className="truncate">@StudyMateBot is polling Telegram</span>
      </div>
    </div>
  );
}

function PlanBody() {
  return (
    <div className="flex min-h-[336px] flex-col p-4 font-mono text-[11.5px] leading-relaxed sm:min-h-[368px] sm:p-5 sm:text-xs">
      <div className="space-y-2.5">
        {PLAN_ROWS.map(([key, value]) => (
          <div key={key} className="grid grid-cols-[84px_1fr] gap-x-3 sm:grid-cols-[96px_1fr]">
            <span className="text-slate-500">{key}</span>
            <span className={key === "emojis" ? "text-signal-200" : "text-slate-200"}>{value}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center gap-2 border-t border-white/[0.07] pt-4 text-signal-300">
        <Check size={13} className="shrink-0" aria-hidden="true" /> Blueprint written · 5 files queued
      </div>
    </div>
  );
}

function FilesBody() {
  return (
    <div className="grid min-h-[336px] grid-cols-[110px_1fr] sm:min-h-[368px] sm:grid-cols-[148px_1fr]">
      <div className="border-r border-white/[0.07] bg-ink-900/60 p-2">
        <p className="truncate px-2 py-1.5 font-mono text-[10.5px] text-slate-500">StudyMate/</p>
        {FILES.map((file) => {
          const active = file === "config.js";
          return (
            <p
              key={file}
              className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 font-mono text-[11px] ${
                active ? "bg-signal-400/10 text-signal-200" : "text-slate-500"
              }`}
            >
              <FileCode2 size={11} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{file}</span>
            </p>
          );
        })}
      </div>
      <pre className="min-w-0 overflow-x-auto p-4 font-mono text-[11px] leading-[1.75] text-slate-300 sm:text-[11.5px]">
        <code>
          <span className="text-slate-500">module.exports</span> = {"{"}
          {"\n  "}name: <span className="text-slate-100">"StudyMate"</span>,
          {"\n  "}
          <span className="rounded-sm bg-signal-400/15 px-1 text-signal-200">emojis: true</span>,
          {"\n  "}capabilities: [<span className="text-slate-100">"notes"</span>,{" "}
          <span className="text-slate-100">"polls"</span>,{" "}
          <span className="text-slate-100">"reminders"</span>],
          {"\n  "}commands: [<span className="text-slate-100">"/start"</span>,{" "}
          <span className="text-slate-100">"/help"</span>,{" "}
          <span className="text-slate-100">"/id"</span>],
          {"\n  "}faq: [
          {"\n    "}
          {"{"} q: <span className="text-slate-100">"When is class?"</span>, a:{" "}
          <span className="text-slate-100">"Mondays 9:00"</span> {"}"},
          {"\n  "}],
          {"\n"}
          {"}"};
        </code>
      </pre>
    </div>
  );
}

function RunBody() {
  return (
    <div className="flex min-h-[336px] flex-col p-4 font-mono text-[11.5px] leading-[1.8] sm:min-h-[368px] sm:p-5 sm:text-xs">
      <p className="text-slate-300">
        <span className="text-signal-400">$</span> npm install
      </p>
      <p className="text-slate-500">added 24 packages in 2.1s</p>
      <p className="mt-2 text-slate-300">
        <span className="text-signal-400">$</span> node --check commands.js
      </p>
      <p className="text-slate-500">syntax ok</p>
      <p className="mt-2 text-slate-300">
        <span className="text-signal-400">$</span> npm start
      </p>
      <p className="text-signal-200">StudyMate is polling Telegram</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.07] pt-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <SquareTerminal size={12} aria-hidden="true" /> runner · 1 process
        </span>
        <span>resumes after restart</span>
      </div>
    </div>
  );
}

function ChatBody({ emojis }: { emojis: boolean }) {
  return (
    <div className="flex min-h-[336px] flex-col sm:min-h-[368px]">
      <ChatView messages={botChatMessages(emojis)} />
      <div className="mt-auto flex items-center gap-2 border-t border-white/[0.07] bg-ink-900/70 px-3.5 py-2.5">
        <span className="flex-1 truncate rounded-lg border border-white/[0.08] bg-ink-950 px-3 py-1.5 text-xs text-slate-500">
          Message
        </span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-signal-400/15 text-signal-300" aria-hidden="true">
          <Send size={13} />
        </span>
      </div>
    </div>
  );
}

export function WorkbenchWindow({
  state,
  emojis = true,
  className = "",
}: {
  state: WorkbenchState;
  emojis?: boolean;
  className?: string;
}) {
  const meta = WINDOW_META[state];
  return (
    <div className={`window ${className}`}>
      <div className="flex items-center gap-3 border-b border-white/[0.07] bg-ink-850 px-3.5 py-2.5 sm:px-4">
        <span className="flex shrink-0 gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-[2px] bg-white/15" />
          <span className="h-2 w-2 rounded-[2px] bg-white/15" />
          <span className="h-2 w-2 rounded-[2px] bg-white/10" />
        </span>
        <span className="truncate font-mono text-[11px] text-slate-500 sm:text-[11.5px]">{meta.title}</span>
        <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-signal-300">
          <span className={`h-1.5 w-1.5 rounded-full bg-signal-400 ${meta.live ? "animate-pulse-soft" : ""}`} />
          {meta.status}
        </span>
      </div>
      <div className="relative bg-[#0a0b0d]">
        {state === "hero" && <HeroBody />}
        {state === "plan" && <PlanBody />}
        {state === "files" && <FilesBody />}
        {state === "run" && <RunBody />}
        {state === "chat" && <ChatBody emojis={emojis} />}
      </div>
    </div>
  );
}
