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
  Smile,
  Wrench,
  Zap,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { OfficialBotLine } from "../components/ui";
import {
  AnimatedContent,
  Aurora,
  BlurText,
  CountUp,
  GradientText,
  Magnet,
  Marquee,
  Particles,
  ShinyText,
  SpotlightCard,
  SplitText,
  StarBorder,
} from "../components/reactbits";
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
    body: "Every bot ships with package.json, config.js, index.js, commands.js and README.md — clean Telegraf code you own and can edit live.",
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

const MARQUEE_ITEMS = [
  "Natural-language planning",
  "Real Telegraf files",
  "Live Node.js runner",
  "File manager",
  "Live terminal",
  "AI patches",
  "Emoji replies",
  "Build from Telegram",
  "No local setup",
];

const EMOJI_SAMPLES = [
  { icon: "🧮", text: "2*(3+4) = 14" },
  { icon: "📝", text: "Saved note #1: Buy milk" },
  { icon: "⏰", text: "Reminder set for 5 minutes from now: stretch" },
  { icon: "📊", text: "Poll: Best language — JS · 0 votes" },
];

export function LandingPage() {
  const { user, settings, meta } = useAuth();
  const officialUrl = meta?.officialBot.url;
  const startHref = user ? "/app" : "/register";

  return (
    <div className="relative overflow-hidden">
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:px-4 md:px-8">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#telegram" className="transition hover:text-white">Telegram &amp; Emoji</a>
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#capabilities" className="transition hover:text-white">Capabilities</a>
            <Link href="/privacy" className="transition hover:text-white">Privacy</Link>
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {user ? (
              <Link href="/app" className="btn-primary btn-sm whitespace-nowrap !px-2.5 sm:!px-3">
                Open dashboard <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost btn-sm whitespace-nowrap !px-2.5 sm:!px-3">Sign in</Link>
                <Link href="/register" className="btn-primary btn-sm whitespace-nowrap !px-2.5 sm:!px-3">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate">
        <Aurora className="-z-10" opacity={1} />
        <Particles className="-z-10" count={30} />
        <div className="bg-grid pointer-events-none absolute inset-0 -z-10" />
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-4 pb-16 pt-10 sm:gap-14 sm:pb-24 sm:pt-16 md:px-8 md:pb-32 md:pt-24 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <span className="eyebrow">
              <Sparkles size={13} />
              <ShinyText speed={3} baseColor="rgba(127, 242, 205, 0.9)" shineColor="#ffffff">
                Natural language → live Telegram bot
              </ShinyText>
            </span>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[3.6rem]">
              <SplitText text="Describe a bot." by="chars" className="block" delay={0.1} />
              <span className="mt-1 block">
                <GradientText
                  className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.6rem]"
                  speed={5}
                >
                  Watch it come alive.
                </GradientText>
              </span>
            </h1>
            <BlurText
              className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 md:text-lg"
              delay={0.35}
              text="TeleBot Creator turns a plain-English idea into a working Telegram bot — real Node.js files, real dependency installs, a real runner, live logs, and an AI assistant that fixes what breaks."
            />
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Magnet padding={70} strength={0.22}>
                <StarBorder to={startHref} className="star-border--light" color="#a7f7e0" speed={4}>
                  Build your first bot <ArrowRight size={17} />
                </StarBorder>
              </Magnet>
              <a href="#how" className="btn-ghost px-5 py-3 text-[15px]">
                See how it works
              </a>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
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
          <AnimatedContent className="relative" immediate delay={0.2} distance={26}>
            <div className="absolute -inset-8 -z-10 rounded-[2.4rem] bg-gradient-to-tr from-mint-400/20 via-sky-500/10 to-violet-500/20 blur-3xl" />
            <div className="absolute -right-5 -top-5 z-20 hidden animate-float items-center gap-2 rounded-2xl border border-mint-400/25 bg-ink-900/95 px-3.5 py-2 text-xs font-semibold text-mint-200 shadow-card backdrop-blur sm:flex">
              <Sparkles size={13} /> AI planner + validated patches
            </div>
            <div className="absolute -bottom-6 -left-5 z-20 hidden animate-float items-center gap-2 rounded-2xl border border-sky-400/25 bg-ink-900/95 px-3.5 py-2 text-xs font-semibold text-sky-300 shadow-card backdrop-blur [animation-delay:1.4s] sm:flex">
              <Send size={13} /> Build from Telegram
            </div>
            <SpotlightCard className="panel overflow-hidden p-0" spotlightColor="rgba(110, 180, 255, 0.16)">
              <div className="relative z-10">
                <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-mint-400/80" />
                  <span className="ml-3 font-mono text-[11px] text-slate-500">mood-bot / workspace</span>
                  <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-mint-400/25 bg-mint-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mint-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint-400" /> Running
                  </span>
                </div>
                <div className="grid grid-cols-[106px_1fr] text-[10.5px] sm:grid-cols-[110px_1fr] sm:text-[12px]">
                  <div className="border-r border-white/[0.06] bg-ink-950/50 p-2 font-mono text-slate-500">
                    {["package.json", "config.js", "index.js", "commands.js", "README.md"].map((file, index) => (
                      <div key={file} className={`truncate rounded-md px-1.5 py-1.5 sm:px-2 ${index === 2 ? "bg-mint-400/10 text-mint-300" : ""}`}>
                        {file}
                      </div>
                    ))}
                  </div>
                  <div className="min-w-0 break-words bg-[#03060b] p-3 font-mono text-[10.5px] leading-relaxed text-slate-300 sm:p-4 sm:text-[11.5px]">
                    <p><span className="text-sky-400">import</span> <span className="text-slate-400">{"{ Telegraf }"}</span> <span className="text-sky-400">from</span> <span className="text-mint-300">"telegraf"</span>;</p>
                    <p><span className="text-sky-400">import</span> config <span className="text-sky-400">from</span> <span className="text-mint-300">"./config.js"</span>;</p>
                    <p><span className="text-sky-400">import</span> <span className="text-slate-400">{"{ buildCommandMap }"}</span> <span className="text-sky-400">from</span> <span className="text-mint-300">"./commands.js"</span>;</p>
                    <p className="mt-2 text-slate-600">// emojis: true → 🧮 📝 ⏰ 📊 prefixes</p>
                    <p className="text-slate-600">// token injected as process.env.BOT_TOKEN</p>
                    <p className="mt-2"><span className="text-sky-400">const</span> bot = <span className="text-sky-400">new</span> <span className="text-amber-200">Telegraf</span>(config.token);</p>
                    <p><span className="text-sky-400">await</span> bot.launch();</p>
                  </div>
                </div>
                <div className="break-words border-t border-white/[0.06] bg-[#04070c] p-3 font-mono text-[10.5px] leading-relaxed sm:p-4 sm:text-[11.5px]">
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
            </SpotlightCard>
          </AnimatedContent>
        </div>
      </section>

      {/* Marquee */}
      <section className="border-y border-white/[0.06] bg-white/[0.015] py-4">
        <Marquee speed={34} copies={2}>
          {MARQUEE_ITEMS.map((item) => (
            <span key={item} className="mx-1 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-white/[0.07] bg-white/[0.03] px-4 py-1.5 text-xs font-medium text-slate-400">
              <Sparkles size={12} className="text-mint-300" /> {item}
            </span>
          ))}
        </Marquee>
      </section>

      {/* Stat strip */}
      <section className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-6 px-4 py-10 md:grid-cols-4 md:px-8">
        {[
          { to: 11, label: "Built-in bot capabilities" },
          { to: 5, label: "Generated files per bot" },
          { to: 2, label: "Ways to build: web & Telegram" },
          { to: settings?.signupCredits ?? 100, label: "Free credits on signup" },
        ].map((stat) => (
          <div key={stat.label} className="relative pl-4">
            <span className="absolute left-0 top-1 h-9 w-[3px] rounded-full bg-gradient-to-b from-mint-300 to-sky-500" />
            <p className="font-display text-3xl font-bold text-white md:text-4xl">
              <CountUp to={stat.to} duration={1.6} />
            </p>
            <p className="mt-1 text-xs text-slate-500 md:text-sm">{stat.label}</p>
          </div>
        ))}
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-4 py-14 sm:py-20 md:px-8">
        <div className="max-w-2xl">
          <span className="eyebrow">Everything in one workspace</span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
            An IDE, a runner and a debugging partner for{" "}
            <GradientText from="#7ff2cd" via="#6eb4ff" to="#c4b5fd" speed={6}>Telegram bots</GradientText>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            No local setup, no half-finished templates. Generate files that actually run, edit them freely, and let the
            assistant help when something breaks.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <AnimatedContent key={feature.title} delay={index * 0.05} distance={22}>
              <SpotlightCard className="panel group h-full p-5 transition hover:border-mint-400/30">
                <div className="relative z-10">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="grid h-10 w-10 place-items-center rounded-xl border border-mint-400/20 bg-mint-400/[0.08] text-mint-300 transition duration-300 group-hover:scale-110 group-hover:border-mint-400/40">
                      <feature.icon size={19} />
                    </div>
                    <span className="font-mono text-[11px] text-slate-600">0{index + 1}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-white">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.body}</p>
                </div>
              </SpotlightCard>
            </AnimatedContent>
          ))}
        </div>
      </section>

      {/* Telegram + Emoji showcase */}
      <section id="telegram" className="relative border-y border-white/[0.06] bg-ink-900/30">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-30" />
        <div className="relative mx-auto w-full max-w-6xl px-4 py-14 sm:py-20 md:px-8">
          <div className="max-w-2xl">
            <span className="eyebrow">
              <Send size={13} /> Build from Telegram · Emoji replies
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
              Create bots in chat. Make them <GradientText from="#a7f7e0" via="#6eb4ff" to="#c4b5fd" speed={5}>feel alive</GradientText>.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              The official Telegram bot is a full build surface, and every generated bot can speak with emojis — or without,
              if you prefer a clean, plain tone.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <SpotlightCard className="panel overflow-hidden p-0" spotlightColor="rgba(110, 180, 255, 0.16)">
              <div className="relative z-10 flex h-full flex-col p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border border-sky-400/25 bg-sky-400/10 text-sky-400">
                    <Send size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">Build bots without leaving Telegram</h3>
                    <p className="text-xs text-slate-500">@Telebot_officialBot · one-time link code</p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[1fr_1fr] sm:items-start">
                  <ul className="space-y-2.5 text-sm text-slate-400">
                    {[
                      "Generate a 6-character link code from your dashboard",
                      "Send /build — the bot walks through description, name, token, owner ID and emojis",
                      "Press the inline Start bot button and watch it go live",
                      "Use /projects, /credits and /unlink in chat",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-400" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="rounded-2xl border border-white/[0.08] bg-[#04070c] p-3 font-sans text-[11.5px] shadow-card">
                    <div className="mb-2.5 flex items-center gap-2 border-b border-white/[0.06] pb-2">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-sky-500/20 text-sky-300"><Send size={11} /></span>
                      <span className="font-semibold text-slate-200">Telebot_officialBot</span>
                      <span className="ml-auto text-[10px] text-mint-300">bot</span>
                    </div>
                    <div className="space-y-1.5">
                      <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-mint-400/15 px-2.5 py-1.5 text-mint-100">/build</p>
                      <p className="w-fit max-w-[92%] rounded-xl rounded-bl-sm bg-white/[0.05] px-2.5 py-1.5 text-slate-300">
                        What should your bot do? Describe it in a sentence or two.
                      </p>
                      <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-mint-400/15 px-2.5 py-1.5 text-mint-100">
                        Study group helper with notes, polls and reminders
                      </p>
                      <p className="w-fit max-w-[92%] rounded-xl rounded-bl-sm bg-white/[0.05] px-2.5 py-1.5 text-slate-300">
                        Bot created — StudyMate is ready. ✨
                      </p>
                      <div className="ml-auto flex w-fit gap-1.5 pt-1">
                        <span className="rounded-lg border border-mint-400/30 bg-mint-400/10 px-2 py-1 text-[10px] font-semibold text-mint-300">▶ Start bot</span>
                        <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-slate-300">Open workspace</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                  <a href={officialUrl || "https://t.me/Telebot_officialBot"} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                    Open @Telebot_officialBot <ArrowRight size={14} />
                  </a>
                  <span className="text-[11px] text-slate-500">Free to link — generation uses your credits like the website.</span>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard className="panel overflow-hidden p-0" spotlightColor="rgba(167, 139, 250, 0.16)">
              <div className="relative z-10 flex h-full flex-col p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl border border-violet-400/25 bg-violet-400/10 text-violet-300">
                    <Smile size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">Emoji replies — on or off</h3>
                    <p className="text-xs text-slate-500">A single switch at build time or in project settings</p>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-[1fr_1fr] sm:items-start">
                  <ul className="space-y-2.5 text-sm text-slate-400">
                    {[
                      "Toggle emoji replies when creating a bot or in Settings",
                      "Enabled: built-in replies get matching prefixes like 🧮 📝 ⏰ 📊",
                      "Disabled: clean plain-text replies with emojis stripped",
                      "Custom command replies, broadcasts and AI answers stay exactly as written",
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-violet-300" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="rounded-2xl border border-white/[0.08] bg-[#04070c] p-3 shadow-card">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">config.js</span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-mint-400/25 bg-mint-400/10 px-2 py-0.5 text-[10px] font-semibold text-mint-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-mint-400" /> emojis: true
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-1.5">
                      {EMOJI_SAMPLES.map((sample) => (
                        <p key={sample.text} className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 text-[11.5px] text-slate-300">
                          <span className="mr-1.5">{sample.icon}</span>
                          {sample.text}
                        </p>
                      ))}
                      <p className="rounded-lg border border-white/[0.06] bg-white/[0.015] px-2.5 py-1.5 text-[11.5px] text-slate-500">
                        emojis: false → same replies, no icons
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                  <Link href={startHref} className="btn-primary btn-sm">
                    Try it on your next bot <ArrowRight size={14} />
                  </Link>
                  <span className="text-[11px] text-slate-500">Existing bots can switch it in Settings → Emoji replies.</span>
                </div>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto w-full max-w-6xl px-4 py-14 sm:py-20 md:px-8">
        <div className="max-w-2xl">
          <span className="eyebrow">From idea to /start in minutes</span>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">
            <SplitText text="How it works" by="words" scroll />
          </h2>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-4">
          {STEPS.map((step, index) => (
            <AnimatedContent key={step.title} delay={index * 0.08} distance={26}>
              <div className="panel-soft group relative h-full overflow-hidden p-5 transition hover:border-mint-400/25">
                <span className="absolute right-4 top-4 font-mono text-xs text-slate-600">0{index + 1}</span>
                <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-mint-400/20 to-sky-500/20 text-mint-300 transition group-hover:scale-110">
                  <step.icon size={19} />
                </div>
                <h3 className="font-display text-base font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{step.body}</p>
                {index < STEPS.length - 1 && (
                  <span className="pointer-events-none absolute -right-2 top-1/2 hidden h-px w-4 bg-gradient-to-r from-mint-400/50 to-transparent md:block" />
                )}
              </div>
            </AnimatedContent>
          ))}
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="mx-auto w-full max-w-6xl px-4 pb-14 sm:pb-20 md:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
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
                <span key={capability} className="chip transition hover:border-mint-400/30 hover:text-mint-200">
                  <Bot size={12} className="text-mint-300" /> {capability}
                </span>
              ))}
            </div>
          </div>
          <AnimatedContent distance={26}>
            <SpotlightCard className="panel p-5" spotlightColor="rgba(69, 230, 174, 0.14)">
              <div className="relative z-10">
                <div className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  <Braces size={14} className="text-mint-300" /> Example prompt
                </div>
                <p className="rounded-xl border border-white/[0.06] bg-ink-950/60 p-4 text-sm leading-relaxed text-slate-300">
                  “A friendly study-group assistant called StudyMate. It welcomes new members, saves private notes, runs
                  polls for choosing topics, sets reminders before class and answers questions with AI. Add a /about command
                  and a short FAQ.”
                </p>
                <div className="mt-4 grid grid-cols-1 gap-2 text-sm">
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
            </SpotlightCard>
          </AnimatedContent>
        </div>
      </section>

      {/* Credits */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-14 sm:pb-20 md:px-8">
        <div className="gradient-border relative overflow-hidden rounded-3xl p-5 sm:p-7 md:p-10">
          <Aurora className="opacity-70" opacity={0.8} />
          <div className="pointer-events-none absolute inset-0 bg-grid-fade opacity-40" />
          <div className="relative grid grid-cols-1 gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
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
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Magnet padding={60} strength={0.2}>
                  <StarBorder to={startHref} className="star-border--light" color="#a7f7e0">
                    Start building <ArrowRight size={16} />
                  </StarBorder>
                </Magnet>
                <Link href="/login" className="btn-ghost px-5 py-3">
                  I already have an account
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 text-sm">
              {[
                { label: "Generate a bot", value: settings?.generationCost ?? 10 },
                { label: "AI assistant reply", value: settings?.chatCost ?? 1 },
                { label: "Debug reply", value: settings?.debugCost ?? 2 },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-ink-950/60 px-4 py-3 backdrop-blur">
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-mono text-sm font-semibold text-mint-300">{row.value} credits</span>
                </div>
              ))}
              <div className="mt-1 flex items-center justify-between rounded-xl border border-mint-400/20 bg-mint-400/[0.06] px-4 py-3">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Sparkles size={13} className="text-mint-300" /> Signup bonus
                </span>
                <span className="font-mono text-sm font-semibold text-mint-200">{settings?.signupCredits ?? 100} free</span>
              </div>
            </div>
          </div>
          <div className="relative mt-8 flex flex-wrap items-center gap-3">
            <Link href="/privacy" className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-500 transition hover:text-mint-300">
              <ShieldCheck size={13} /> Privacy policy
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/[0.06]">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-mint-400/[0.05] to-transparent" />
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
        <div className="mx-auto w-full max-w-6xl px-4 pb-8 md:px-8">
          <OfficialBotLine url={officialUrl} />
        </div>
      </footer>
    </div>
  );
}
