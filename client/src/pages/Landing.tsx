import { Link } from "wouter";
import {
  ArrowRight,
  Bot,
  Braces,
  CheckCircle2,
  Code2,
  FileCode2,
  FolderCode,
  KeyRound,
  Layers,
  MessageSquareText,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  SquareTerminal,
  Wrench,
  Zap,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { OfficialBotLine } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Sparkles,
    title: "Natural-language planning",
    body: "Describe the bot you want. The agent maps your idea to real capabilities, custom commands, FAQ entries and a greeting.",
  },
  {
    icon: FileCode2,
    title: "Real, editable source files",
    body: "Every bot ships with package.json, config.js, index.js and commands.js — clean Telegraf code you own and can edit live.",
  },
  {
    icon: Play,
    title: "Real Node.js runner",
    body: "One click installs dependencies with npm and spawns node index.js on the server. Logs stream straight into your terminal.",
  },
  {
    icon: FolderCode,
    title: "File manager",
    body: "Create, edit, rename and delete bot files from the browser. Core files are protected and syntax is checked before every start.",
  },
  {
    icon: SquareTerminal,
    title: "Live terminal",
    body: "Run ls, cat, node --check, npm install and npm ls against your bot's workspace with real command output.",
  },
  {
    icon: Wrench,
    title: "AI debugging with patches",
    body: "Paste an error or hit Debug. The assistant reads your files and logs, then proposes validated patches you apply in one click.",
  },
];

const STEPS = [
  { icon: KeyRound, title: "Describe your bot", body: "Give it a name, a plain-English description, your bot token from @BotFather and your Telegram owner ID." },
  { icon: Layers, title: "Generate the project", body: "The agent plans the blueprint and writes working files — no broken placeholders, no manual boilerplate." },
  { icon: SquareTerminal, title: "Install and run", body: "Install dependencies, press Start and watch live logs while your bot starts polling Telegram." },
  { icon: MessageSquareText, title: "Edit, debug, iterate", body: "Change files, ask the AI assistant for patches, restart and keep building — your bots survive server restarts." },
];

const CAPABILITY_PREVIEW = [
  "Private notes",
  "Live weather",
  "Jokes",
  "Quotes",
  "Calculator",
  "Reminders",
  "Polls",
  "FAQ",
  "AI chat",
  "Welcome messages",
  "Admin tools",
];

export function LandingPage() {
  const { user, settings, meta } = useAuth();
  const officialUrl = meta?.officialBot.url;
  const startHref = user ? "/app" : "/register";

  return (
    <div className="relative overflow-hidden">
      <header className="sticky top-0 z-40 border-b border-white/[0.05] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 md:px-8">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#capabilities" className="transition hover:text-white">Capabilities</a>
            <Link href="/privacy" className="transition hover:text-white">Privacy</Link>
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Link href="/app" className="btn-primary btn-sm">
                Open dashboard <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost btn-sm">Sign in</Link>
                <Link href="/register" className="btn-primary btn-sm">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-20 pt-16 md:px-8 md:pb-28 md:pt-24 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="animate-fade-up">
            <span className="eyebrow">
              <Sparkles size={13} /> Natural language → live Telegram bot
            </span>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              Describe a bot.
              <br />
              <span className="bg-gradient-to-r from-mint-300 via-mint-400 to-sky-400 bg-clip-text text-transparent">
                Watch it come alive.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 md:text-lg">
              TeleBot Creator turns a plain-English idea into a working Telegram bot — real Node.js files, real dependency
              installs, a real runner, live logs, and an AI assistant that fixes what breaks.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={startHref} className="btn-primary px-5 py-3 text-[15px]">
                Build your first bot <ArrowRight size={17} />
              </Link>
              <a href="#how" className="btn-ghost px-5 py-3 text-[15px]">
                See how it works
              </a>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-mint-400" /> {settings?.signupCredits ?? 100} free credits on signup
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-mint-400" /> No card required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-mint-400" /> Your files stay yours
              </span>
            </div>
            <div className="mt-5">
              <OfficialBotLine url={officialUrl} className="text-[13px]" />
            </div>
          </div>

          {/* Product mock */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-tr from-mint-400/15 via-transparent to-sky-500/15 blur-2xl" />
            <div className="panel overflow-hidden">
              <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-mint-400/80" />
                <span className="ml-3 font-mono text-[11px] text-slate-500">mood-bot / workspace</span>
                <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-mint-400/25 bg-mint-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mint-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400" /> Running
                </span>
              </div>
              <div className="grid grid-cols-[110px_1fr] text-[12px]">
                <div className="border-r border-white/[0.06] bg-ink-950/50 p-2 font-mono text-slate-500">
                  {["package.json", "config.js", "index.js", "commands.js", "README.md"].map((file, index) => (
                    <div
                      key={file}
                      className={`rounded-md px-2 py-1.5 ${index === 2 ? "bg-mint-400/10 text-mint-300" : ""}`}
                    >
                      {file}
                    </div>
                  ))}
                </div>
                <div className="bg-[#05090f] p-4 font-mono text-[11.5px] leading-relaxed text-slate-300">
                  <p><span className="text-sky-400">import</span> <span className="text-slate-400">{"{ Telegraf }"}</span> <span className="text-sky-400">from</span> <span className="text-mint-300">"telegraf"</span>;</p>
                  <p><span className="text-sky-400">import</span> config <span className="text-sky-400">from</span> <span className="text-mint-300">"./config.js"</span>;</p>
                  <p><span className="text-sky-400">import</span> <span className="text-slate-400">{"{ buildCommandMap }"}</span> <span className="text-sky-400">from</span> <span className="text-mint-300">"./commands.js"</span>;</p>
                  <p className="mt-2 text-slate-600">// /note, /weather, /remind, /poll, /ask …</p>
                  <p className="text-slate-600">// token injected as process.env.BOT_TOKEN</p>
                  <p className="mt-2"><span className="text-sky-400">const</span> bot = <span className="text-sky-400">new</span> <span className="text-amber-200">Telegraf</span>(config.token);</p>
                  <p><span className="text-sky-400">await</span> bot.launch();</p>
                </div>
              </div>
              <div className="border-t border-white/[0.06] bg-[#04070c] p-4 font-mono text-[11.5px] leading-relaxed">
                <p className="text-mint-300">$ npm install --no-audit --no-fund</p>
                <p className="text-slate-500">added 24 packages in 6s</p>
                <p className="text-mint-300">$ node index.js</p>
                <p className="text-slate-300">[bot] connected as @mood_bot</p>
                <p className="text-slate-300">[bot] polling started — open Telegram and send /start</p>
                <p className="text-slate-500">
                  <span className="text-mint-300">▍</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stat strip */}
      <section className="border-y border-white/[0.06] bg-white/[0.015]">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-6 px-4 py-8 md:grid-cols-4 md:px-8">
          {[
            { value: "11", label: "Built-in bot capabilities" },
            { value: "4", label: "Core files generated per bot" },
            { value: "Live", label: "Terminal & log streaming" },
            { value: "1-click", label: "AI patches, syntax checked" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="font-display text-2xl font-bold text-white md:text-3xl">{stat.value}</p>
              <p className="mt-1 text-xs text-slate-500 md:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
        <div className="max-w-2xl">
          <span className="eyebrow">Everything in one workspace</span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
            An IDE, a runner and a debugging partner for Telegram bots
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            No local setup, no half-finished templates. Generate files that actually run, edit them freely, and let the
            assistant help when something breaks.
          </p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="panel group p-5 transition hover:border-mint-400/25">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl border border-mint-400/20 bg-mint-400/[0.08] text-mint-300 transition group-hover:scale-105">
                <feature.icon size={19} />
              </div>
              <h3 className="font-display text-base font-semibold text-white">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-y border-white/[0.06] bg-ink-900/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <div className="max-w-2xl">
            <span className="eyebrow">From idea to /start in minutes</span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">How it works</h2>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {STEPS.map((step, index) => (
              <div key={step.title} className="panel-soft relative p-5">
                <span className="absolute right-4 top-4 font-mono text-xs text-slate-600">0{index + 1}</span>
                <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-mint-400/20 to-sky-500/20 text-mint-300">
                  <step.icon size={19} />
                </div>
                <h3 className="font-display text-base font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <span className="eyebrow">Capability catalog</span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
              Mix and match real features your users will actually use
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              The planner reads your description and wires up the right handlers in <span className="font-mono text-mint-300">commands.js</span>.
              Every generated bot also gets <span className="font-mono text-slate-300">/start</span>, <span className="font-mono text-slate-300">/help</span> and{" "}
              <span className="font-mono text-slate-300">/id</span> for free, plus custom commands and FAQ entries.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {CAPABILITY_PREVIEW.map((capability) => (
                <span key={capability} className="chip">
                  <Bot size={12} className="text-mint-300" /> {capability}
                </span>
              ))}
            </div>
          </div>
          <div className="panel p-5">
            <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              <Braces size={14} className="text-mint-300" /> Example prompt
            </div>
            <p className="rounded-xl border border-white/[0.06] bg-ink-950/60 p-4 text-sm leading-relaxed text-slate-300">
              “A friendly study-group assistant called StudyMate. It welcomes new members, saves private notes, runs
              polls for choosing topics, sets reminders before class and answers questions with AI. Add a /about command
              and a short FAQ.”
            </p>
            <div className="mt-4 grid gap-2 text-sm">
              {[
                "Plans capabilities: notes, reminders, polls, faq, ai_chat, welcome, admin",
                "Adds custom command /about with a tailored reply",
                "Generates package.json, config.js, index.js, commands.js, README.md",
                "Syntax-checks everything, then installs and runs on Node.js",
              ].map((line) => (
                <div key={line} className="flex items-start gap-2.5 text-slate-400">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-400" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Credits */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-20 md:px-8">
        <div className="panel relative overflow-hidden p-7 md:p-10">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-mint-400/10 blur-3xl" />
          <div className="relative grid gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
            <div>
              <span className="eyebrow">
                <Zap size={13} /> Simple credits
              </span>
              <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
                Start with {settings?.signupCredits ?? 100} credits. Pay only for what you use.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
                Generating a bot, asking the assistant and debugging each cost a small number of credits. Admins can tune
                pricing, grant credits, mark premium accounts and switch maintenance mode from the admin dashboard.
              </p>
            </div>
            <div className="grid gap-2 text-sm">
              {[
                { label: "Generate a bot", value: settings?.generationCost ?? 10 },
                { label: "AI assistant reply", value: settings?.chatCost ?? 1 },
                { label: "Debug reply", value: settings?.debugCost ?? 2 },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-950/50 px-4 py-2.5">
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-mono text-sm font-semibold text-mint-300">{row.value} credits</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative mt-8 flex flex-wrap items-center gap-3">
            <Link href={startHref} className="btn-primary px-5 py-3">
              Start building <ArrowRight size={16} />
            </Link>
            <Link href="/login" className="btn-ghost px-5 py-3">
              I already have an account
            </Link>
            <Link href="/privacy" className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-500 transition hover:text-mint-300">
              <ShieldCheck size={13} /> Privacy policy
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-center gap-3">
            <Logo />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <Link href="/privacy" className="transition hover:text-slate-200">Privacy</Link>
            <a href={officialUrl || "https://t.me/Telebot_officialBot"} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 transition hover:text-mint-300">
              <Send size={12} /> @Telebot_officialBot
            </a>
            <span className="inline-flex items-center gap-1.5">
              <Code2 size={12} /> TeleBot Creator
            </span>
          </div>
        </div>
        <p className="mx-auto w-full max-w-6xl px-4 pb-8 text-xs text-slate-600 md:px-8">
          you can also use our services on telegram via @Telebot_officialBot
        </p>
      </footer>
    </div>
  );
}
