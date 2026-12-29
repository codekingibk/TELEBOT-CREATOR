import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  Check,
  FileCode2,
  Link2,
  Play,
  Send,
  ShieldCheck,
  Smile,
  SquareTerminal,
  Zap,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { OfficialBotLine, ToggleSwitch } from "../components/ui";
import { ChatView, WorkbenchWindow, type ChatBubble, type WorkbenchState } from "../components/WorkbenchWindow";
import { useAuth } from "../context/AuthContext";
import { useTour } from "../context/TourContext";
import { gsap, ScrollTrigger, reducedMotion } from "../lib/gsap";

const FALLBACK_CAPS = [
  { id: "notes", label: "Private notes", description: "Save, list and delete personal notes per user.", commands: ["/note", "/notes", "/delnote"] },
  { id: "weather", label: "Live weather", description: "Current conditions for any city via wttr.in.", commands: ["/weather"] },
  { id: "jokes", label: "Jokes", description: "Random jokes on demand.", commands: ["/joke"] },
  { id: "quotes", label: "Quotes", description: "Inspirational quotes with authors.", commands: ["/quote"] },
  { id: "calculator", label: "Calculator", description: "Safe math expressions without eval.", commands: ["/calc"] },
  { id: "reminders", label: "Reminders", description: "Timed reminders delivered in chat.", commands: ["/remind", "/reminders"] },
  { id: "polls", label: "Polls", description: "Inline-button polls with live vote counts.", commands: ["/poll"] },
  { id: "faq", label: "FAQ", description: "Numbered FAQ with keyword matching.", commands: ["/faq"] },
  { id: "ai_chat", label: "AI chat", description: "Free-text questions answered by AI.", commands: ["/ask", "(any text)"] },
  { id: "welcome", label: "Welcome messages", description: "Greets new members in groups.", commands: ["(new members)"] },
  { id: "admin", label: "Admin tools", description: "Owner overview and broadcast to users.", commands: ["/admin", "/broadcast"] },
];

const BEATS: { label: string; state: WorkbenchState; title: string; body: string }[] = [
  {
    label: "Plan",
    state: "plan",
    title: "The planner reads the sentence.",
    body: "It chooses capabilities, commands, a greeting and FAQ entries, then writes a blueprint the generator follows. If the AI provider is offline, a built-in planner takes over.",
  },
  {
    label: "Files",
    state: "files",
    title: "Real files land in a workspace.",
    body: "package.json, config.js, index.js, commands.js and README.md — syntax-checked with Node before the bot can start, and editable by you at any time.",
  },
  {
    label: "Run",
    state: "run",
    title: "Install, start, stream.",
    body: "Dependencies install on the runner and your bot runs as its own Node.js process. Logs stream to the terminal, and running bots resume after a server restart.",
  },
  {
    label: "Telegram",
    state: "chat",
    title: "It answers in Telegram.",
    body: "Your bot polls Telegram, replies to commands, saves notes, runs polls and answers questions. The same build works from the web or from @Telebot_officialBot.",
  },
];

const OFFICIAL_CHAT: ChatBubble[] = [
  { from: "user", text: "/build" },
  { from: "bot", text: "Send a one-line description of the bot you want." },
  { from: "user", text: "A standup bot that welcomes new members and posts a daily reminder at 9:00." },
  { from: "bot", text: "Planned: welcome, reminders, admin. Next, send the bot token from @BotFather — I delete it from chat once saved." },
  { from: "user", text: "123456:AAF…example" },
  { from: "bot", text: "Token saved and removed from chat. Send your numeric Telegram owner ID." },
];

function PinnedStage() {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    if (!section || !pin) return;
    let cancelled = false;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "+=300%",
        pin,
        pinSpacing: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const next = Math.min(BEATS.length - 1, Math.floor(self.progress * BEATS.length + 0.0001));
          setActive((current) => (current === next ? current : next));
        },
      });
    }, section);
    ScrollTrigger.refresh();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) ScrollTrigger.refresh();
      });
    }
    return () => {
      cancelled = true;
      ctx.revert();
    };
  }, []);

  const beat = BEATS[active];

  return (
    <section id="workbench" ref={sectionRef} className="relative border-t border-white/[0.06]">
      <div ref={pinRef} className="flex h-screen flex-col justify-center py-10">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-8 px-5 min-[900px]:grid-cols-[1fr_1.08fr] min-[900px]:gap-10">
          <div data-tour="stage-words" className="min-w-0">
            <p className="eyebrow">The workbench</p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-white sm:text-4xl">
              From sentence to <span className="font-mono text-[0.88em] font-medium text-signal-300">/start</span>
            </h2>
            <ul className="mt-6 space-y-2">
              {BEATS.map((item, index) => {
                const isActive = index === active;
                return (
                  <li
                    key={item.label}
                    className={`border-l-2 pl-4 transition-colors duration-300 ${
                      isActive ? "border-signal-400" : "border-white/10"
                    }`}
                  >
                    <p className={`text-sm font-semibold ${isActive ? "text-signal-300" : "text-slate-500"}`}>{item.label}</p>
                    {isActive ? (
                      <div className="mt-1">
                        <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">{item.body}</p>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-sm text-slate-500">{item.title}</p>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-6 flex items-center gap-3">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-signal-400 transition-[width] duration-300"
                  style={{ width: `${((active + 1) / BEATS.length) * 100}%` }}
                />
              </div>
              <span className="font-mono text-[11px] text-slate-500">
                {active + 1} / {BEATS.length}
              </span>
            </div>
          </div>
          <div className="min-w-0">
            <WorkbenchWindow key={beat.state} state={beat.state} className="animate-fade-up" />
          </div>
        </div>
      </div>
    </section>
  );
}

function StackedStage() {
  return (
    <section id="workbench" className="border-t border-white/[0.06] px-5 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl">
        <div data-tour="stage-words">
          <p className="eyebrow">The workbench</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold leading-[1.05] tracking-[-0.03em] text-white sm:text-[40px]">
            From sentence to <span className="font-mono text-[0.88em] font-medium text-signal-300">/start</span>
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-400">
            One build, four beats. Follow a study-group bot from a typed sentence to a reply in Telegram.
          </p>
        </div>
        <div className="mt-10 space-y-14">
          {BEATS.map((beat) => (
            <article key={beat.label} className="grid grid-cols-1 gap-5">
              <div className="border-l-2 border-signal-400 pl-4">
                <p className="text-sm font-semibold text-signal-300">{beat.label}</p>
                <h3 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em] text-white">{beat.title}</h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-[15px]">{beat.body}</p>
              </div>
              <WorkbenchWindow state={beat.state} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingPage() {
  const { user, settings, meta } = useAuth();
  const { startTour, isDone } = useTour();
  const [emojis, setEmojis] = useState(true);
  const [pinned, setPinned] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)").matches
  );
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 900px) and (prefers-reduced-motion: no-preference)");
    const onChange = () => setPinned(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion()) return;
    const root = rootRef.current;
    if (!root) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-hero-item]", {
        y: 20,
        autoAlpha: 0,
        duration: 0.7,
        stagger: 0.07,
        ease: "power3.out",
        clearProps: "opacity,transform,visibility",
      });
      gsap.from("[data-hero-window]", {
        y: 26,
        autoAlpha: 0,
        duration: 0.85,
        delay: 0.1,
        ease: "power3.out",
        clearProps: "opacity,transform,visibility",
      });
      root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.from(el, {
          y: 18,
          autoAlpha: 0,
          duration: 0.7,
          ease: "power3.out",
          clearProps: "opacity,transform,visibility",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const startHref = user ? "/app/new" : "/register";
  const officialUrl = meta?.officialBot.url || "https://t.me/Telebot_officialBot";
  const signupCredits = settings?.signupCredits ?? 100;
  const generationCost = settings?.generationCost ?? 10;
  const chatCost = settings?.chatCost ?? 1;
  const debugCost = settings?.debugCost ?? 2;
  const capabilities = meta?.capabilities?.length ? meta.capabilities : FALLBACK_CAPS;
  const tourLabel = isDone("landing") ? "Replay the tour" : "Take the tour";

  return (
    <div ref={rootRef} className="relative min-h-screen">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-5">
          <Logo />
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Landing sections">
            <a href="#workbench" className="hidden rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:text-white xl:block">
              How it works
            </a>
            <a href="#workspace" className="hidden rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:text-white xl:block">
              Workspace
            </a>
            <a href="#capabilities" className="hidden rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:text-white xl:block">
              Capabilities
            </a>
            <a href="#credits" className="rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:text-white">
              Credits
            </a>
            <Link href="/templates" className="rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:text-white">
              Templates
            </Link>
            <Link href="/showcases" className="rounded-lg px-3 py-2 text-sm text-slate-400 transition-colors hover:text-white">
              Showcases
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => startTour("landing")}
              className="btn-ghost btn-sm hidden md:inline-flex"
            >
              <Play size={13} /> {tourLabel}
            </button>
            {user ? (
              <Link href="/app" className="btn-primary btn-sm">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link href="/register" className="btn-primary btn-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        {/* 1 — Hero */}
        <section className="relative">
          <div className="blueprint-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 pb-16 pt-12 md:pt-20 lg:grid-cols-[1.02fr_1fr] lg:gap-10 lg:pb-24 lg:pt-24">
            <div data-tour="hero-copy" className="min-w-0">
              <p data-hero-item className="eyebrow">
                <span className="h-1.5 w-1.5 rounded-full bg-signal-400" aria-hidden="true" />
                TeleBot Creator workbench
              </p>
              <h1
                data-hero-item
                className="mt-4 font-display text-[36px] font-extrabold leading-[1.02] tracking-[-0.035em] text-white min-[380px]:text-[46px] sm:text-[60px] lg:text-[62px]"
              >
                <span className="block">Describe a bot.</span>
                <span className="block text-signal-300">Watch it come alive.</span>
              </h1>
              <p data-hero-item className="mt-5 max-w-xl text-base leading-relaxed text-slate-400 sm:text-[17px]">
                Describe the Telegram bot you want. TeleBot Creator writes real Node.js files, installs and runs them on a
                live runner, and hands you a terminal, file manager and an AI assistant that proposes patches.
              </p>
              <div data-hero-item className="mt-7 flex flex-wrap items-center gap-3">
                <Link href={startHref} className="btn-primary px-5 py-3 text-[15px]">
                  Build your first bot <ArrowRight size={16} />
                </Link>
                <a href="#workbench" className="btn-ghost hidden px-5 py-3 text-[15px] sm:inline-flex">
                  See how it works
                </a>
                <button
                  type="button"
                  onClick={() => startTour("landing")}
                  className="btn-ghost px-5 py-3 text-[15px] md:hidden"
                >
                  <Play size={15} /> {tourLabel}
                </button>
              </div>
              <ul data-hero-item className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
                <li className="inline-flex items-center gap-2">
                  <Check size={14} className="text-signal-300" aria-hidden="true" /> {signupCredits} free credits on signup
                </li>
                <li className="inline-flex items-center gap-2">
                  <Check size={14} className="text-signal-300" aria-hidden="true" /> Syntax-checked files
                </li>
                <li className="inline-flex items-center gap-2">
                  <Check size={14} className="text-signal-300" aria-hidden="true" /> Live logs and AI patches
                </li>
              </ul>
              <div data-hero-item>
                <OfficialBotLine url={officialUrl} className="mt-4" />
              </div>
            </div>

            <div data-hero-window className="relative min-w-0">
              <div className="pointer-events-none absolute -inset-3 -z-10 rounded-[22px] border border-white/[0.05]" aria-hidden="true" />
              <WorkbenchWindow state="hero" />
            </div>
          </div>
        </section>

        {/* 2 — The one big scroll moment */}
        {pinned ? <PinnedStage /> : <StackedStage />}

        {/* 3 — Workspace proof bento */}
        <section id="workspace" className="border-t border-white/[0.06] px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <div data-reveal>
              <div data-tour="bento-head" className="max-w-2xl">
                <p className="eyebrow">Inside the workspace</p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[40px]">
                  A real workspace, not a preview.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-400">
                  Every bot opens in a working console: editable files, a live terminal, streamed logs and an assistant that
                  shows its patch before anything is written.
                </p>
              </div>

              <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Files + terminal */}
                <div className="panel flex flex-col overflow-hidden lg:col-span-7">
                  <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-5 py-4">
                    <SquareTerminal size={16} className="text-signal-300" aria-hidden="true" />
                    <h3 className="font-display text-base font-semibold text-white">Files and terminal, side by side</h3>
                  </div>
                  <div className="grid flex-1 grid-cols-1 sm:grid-cols-[168px_1fr]">
                    <div className="border-b border-white/[0.07] bg-ink-950/60 p-2.5 sm:border-b-0 sm:border-r">
                      <p className="px-2 py-1.5 font-mono text-[10.5px] text-slate-500">StudyMate/</p>
                      {["package.json", "config.js", "index.js", "commands.js", "README.md"].map((file) => {
                        const active = file === "index.js";
                        return (
                          <p
                            key={file}
                            className={`flex items-center gap-2 rounded-md px-2 py-1.5 font-mono text-[11.5px] ${
                              active ? "bg-signal-400/10 text-signal-200" : "text-slate-500"
                            }`}
                          >
                            <FileCode2 size={12} className="shrink-0" aria-hidden="true" />
                            {file}
                          </p>
                        );
                      })}
                    </div>
                    <div className="bg-[#0a0b0d] p-4 font-mono text-[11.5px] leading-[1.8] sm:p-5 sm:text-xs">
                      <p className="text-slate-300">
                        <span className="text-signal-400">$</span> node --check index.js
                      </p>
                      <p className="text-slate-500">syntax ok</p>
                      <p className="mt-1.5 text-slate-300">
                        <span className="text-signal-400">$</span> npm install
                      </p>
                      <p className="text-slate-500">added 24 packages in 2.1s</p>
                      <p className="mt-1.5 text-slate-300">
                        <span className="text-signal-400">$</span> npm start
                      </p>
                      <p className="text-signal-200">StudyMate is polling Telegram</p>
                      <p className="mt-3 text-slate-500">
                        <span className="text-signal-400">$</span> npm ls
                      </p>
                      <p className="text-slate-500">telegraf@4.16.3</p>
                    </div>
                  </div>
                  <p className="border-t border-white/[0.06] px-5 py-3.5 text-xs leading-relaxed text-slate-500">
                    Save any file with Ctrl/⌘ + S, read command output as it runs, and reinstall or restart from the workspace
                    header.
                  </p>
                </div>

                {/* AI patch */}
                <div className="panel flex flex-col overflow-hidden lg:col-span-5">
                  <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-5 py-4">
                    <ShieldCheck size={16} className="text-signal-300" aria-hidden="true" />
                    <h3 className="font-display text-base font-semibold text-white">AI that proposes, you approve</h3>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 bg-[#0a0b0d] p-4 sm:p-5">
                    <div className="flex justify-end">
                      <p className="max-w-[90%] rounded-xl rounded-tr-sm border border-signal-400/25 bg-signal-400/[0.1] px-3 py-2 text-[13px] leading-relaxed text-slate-100">
                        Add a /hello command that replies with a friendly greeting
                      </p>
                    </div>
                    <p className="max-w-[92%] rounded-xl rounded-tl-sm border border-white/[0.08] bg-ink-800 px-3 py-2 text-[13px] leading-relaxed text-slate-200">
                      I&apos;ll add the command to commands.js. Preview the patch before it is written:
                    </p>
                    <div className="rounded-xl border border-white/[0.1] bg-ink-950 p-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <FileCode2 size={14} className="text-signal-300" aria-hidden="true" />
                        <span className="font-mono text-xs font-medium text-slate-100">commands.js</span>
                        <span className="ml-auto rounded-md border border-white/[0.1] bg-white/[0.03] px-2 py-0.5 text-[11px] font-medium text-slate-400">
                          pending
                        </span>
                      </div>
                      <pre className="mt-2.5 overflow-x-auto rounded-lg border border-white/[0.06] bg-[#0a0b0d] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                        <code>
                          bot.command(<span className="text-slate-100">"hello"</span>, (ctx) =&gt;{"\n"}
                          {"  "}ctx.reply(<span className="rounded-sm bg-signal-400/15 px-1 text-signal-200">"Hey there! 👋"</span>)
                          {"\n"});
                        </code>
                      </pre>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="btn-primary btn-sm pointer-events-none" aria-hidden="true">
                          <Check size={13} /> Apply patch
                        </span>
                        <span className="btn-ghost btn-sm pointer-events-none" aria-hidden="true">
                          Dismiss
                        </span>
                      </div>
                    </div>
                    <p className="mt-auto text-xs leading-relaxed text-slate-500">
                      Patches are syntax-checked before writing. config.js is never touched by the assistant.
                    </p>
                  </div>
                </div>

                {/* Restart-safe strip */}
                <div className="panel grid grid-cols-1 gap-6 p-5 sm:grid-cols-3 sm:p-6 lg:col-span-12">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                      <Play size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Restart-safe runners</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        Running bots are recorded and resumed automatically after a server restart.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                      <Zap size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Status pushed live</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        Logs, file changes and bot status stream over WebSocket the moment they happen.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                      <ShieldCheck size={15} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Tokens stay out of files</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        Bot tokens are injected as environment variables and redacted before any AI request.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 — Capabilities + one example prompt */}
        <section id="capabilities" className="border-t border-white/[0.06] px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <div data-reveal>
              <div data-tour="capabilities-head" className="max-w-2xl">
                <p className="eyebrow">Capabilities</p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[40px]">
                  {capabilities.length} capabilities. The planner wires the ones you name.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-400">
                  Every bot starts with /start, /help and /id. Mention what you need in your description and the planner
                  enables it, then writes the handlers into commands.js.
                </p>
              </div>

              <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.1fr_0.9fr]">
                <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  {capabilities.map((cap) => (
                    <li key={cap.id} className="grid grid-cols-1 gap-1 py-3.5 sm:grid-cols-[190px_1fr] sm:gap-6">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">{cap.label}</p>
                        <p className="truncate font-mono text-[11.5px] text-slate-500">{(cap.commands || []).join(" · ")}</p>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-400">{cap.description}</p>
                    </li>
                  ))}
                </ul>

                <div className="panel-soft p-5 sm:p-6 lg:sticky lg:top-24">
                  <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Smile size={14} className="text-signal-300" aria-hidden="true" /> Try this prompt
                  </p>
                  <blockquote className="mt-3 border-l-2 border-signal-400 pl-4 text-[15px] leading-relaxed text-slate-200">
                    A friendly study-group assistant that welcomes new members, saves private notes, runs polls to choose
                    topics, sets reminders before class and answers questions with AI. Add an /about command and a short FAQ.
                  </blockquote>
                  <dl className="mt-5 space-y-2.5 border-t border-white/[0.07] pt-4 text-sm">
                    <div className="grid grid-cols-[92px_1fr] gap-3">
                      <dt className="text-slate-500">Plans</dt>
                      <dd className="text-slate-300">notes · reminders · polls · faq · ai_chat · admin</dd>
                    </div>
                    <div className="grid grid-cols-[92px_1fr] gap-3">
                      <dt className="text-slate-500">Writes</dt>
                      <dd className="text-slate-300">/about custom command, welcome message, FAQ entries</dd>
                    </div>
                    <div className="grid grid-cols-[92px_1fr] gap-3">
                      <dt className="text-slate-500">Ships</dt>
                      <dd className="text-slate-300">5 files, syntax-checked and ready to install</dd>
                    </div>
                  </dl>
                  <Link href={startHref} className="btn-primary btn-sm mt-6">
                    Build this bot <ArrowRight size={14} />
                  </Link>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                    Costs {generationCost} credits · admins build for free
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5 — Official Telegram bot */}
        <section id="telegram" className="border-t border-white/[0.06] px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <div data-reveal className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[0.92fr_1.08fr]">
              <div data-tour="telegram-head" className="min-w-0">
                <p className="eyebrow">Official bot</p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[40px]">
                  Build from Telegram too.
                </h2>
                <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-400">
                  Link your TeleBot Creator account to @Telebot_officialBot with a single-use code from your dashboard. Then
                  build bots and check on them without leaving the chat.
                </p>
                <dl className="mt-6 divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  {[
                    ["/link CODE", "Connect your account with a 6-character code that lasts 10 minutes."],
                    ["/build", "Describe the bot, pick a name, send the token and owner ID, choose emoji replies."],
                    ["/projects", "List your bots with their current status."],
                    ["/credits", "Check your credit balance and current prices."],
                    ["/status", "See uptime, storage and runner health."],
                    ["/unlink", "Disconnect the account at any time."],
                  ].map(([command, note]) => (
                    <div key={command} className="grid grid-cols-[104px_1fr] gap-3 py-2.5 sm:grid-cols-[120px_1fr]">
                      <dt className="font-mono text-xs text-signal-200">{command}</dt>
                      <dd className="text-sm leading-relaxed text-slate-400">{note}</dd>
                    </div>
                  ))}
                </dl>
                <a href={officialUrl} target="_blank" rel="noreferrer" className="btn-primary mt-6">
                  <Send size={15} /> Open @Telebot_officialBot
                </a>
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  Bot tokens sent during /build are deleted from the chat once they are saved.
                </p>
              </div>

              <div className="window min-w-0">
                <div className="flex items-center gap-3 border-b border-white/[0.07] bg-ink-850 px-3.5 py-2.5 sm:px-4">
                  <span className="flex shrink-0 gap-1.5" aria-hidden="true">
                    <span className="h-2 w-2 rounded-[2px] bg-white/15" />
                    <span className="h-2 w-2 rounded-[2px] bg-white/15" />
                    <span className="h-2 w-2 rounded-[2px] bg-white/10" />
                  </span>
                  <span className="truncate font-mono text-[11px] text-slate-500 sm:text-[11.5px]">
                    telegram — @Telebot_officialBot
                  </span>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-signal-300">
                    <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-signal-400" /> live
                  </span>
                </div>
                <div className="bg-[#0a0b0d]">
                  <ChatView messages={OFFICIAL_CHAT} />
                  <div className="flex items-center gap-2 border-t border-white/[0.07] bg-ink-900/70 px-3.5 py-2.5">
                    <span className="flex-1 truncate rounded-lg border border-white/[0.08] bg-ink-950 px-3 py-1.5 text-xs text-slate-500">
                      Message @Telebot_officialBot
                    </span>
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-signal-400/15 text-signal-300"
                      aria-hidden="true"
                    >
                      <Send size={13} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6 — Emoji replies toggle */}
        <section id="replies" className="border-t border-white/[0.06] px-5 py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="min-w-0">
              <p className="eyebrow">Replies</p>
              <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[40px]">
                Emoji replies, on or off.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-400">
                Built-in replies can carry matching emojis — calculator, notes, reminders, polls, welcome messages and admin
                headers. Switch them off and those replies stay plain text.
              </p>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-400">
                Choose it when you generate a bot, flip it later in Settings, or answer the question during /build in
                Telegram. Custom command replies, broadcasts and AI answers are never changed.
              </p>
            </div>

            <div data-tour="emoji-demo" className="min-w-0 space-y-3">
              <div className="panel-soft flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">Emoji replies</p>
                  <p className="text-xs leading-relaxed text-slate-400">
                    {emojis ? "On — built-in replies carry matching emojis." : "Off — built-in replies stay plain text."}
                  </p>
                </div>
                <ToggleSwitch checked={emojis} onChange={setEmojis} label="Emoji replies" />
              </div>
              <WorkbenchWindow state="chat" emojis={emojis} />
            </div>
          </div>
        </section>

        {/* 7 — Credits ledger */}
        <section id="credits" className="border-t border-white/[0.06] px-5 py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div data-tour="credits-head" className="min-w-0">
              <p className="eyebrow">Credits</p>
              <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[40px]">
                Credits, plainly.
              </h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-slate-400">
                New accounts start with {signupCredits} free credits. Every action shows its price before you press it, and
                failed generations are refunded automatically.
              </p>
              <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-slate-400">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
                Admin accounts never spend credits. Rates on this page come from the live platform settings.
              </p>
            </div>

            <div className="panel p-5 sm:p-6">
              <dl className="divide-y divide-white/[0.07]">
                {[
                  { label: "New account", note: "One-time signup grant", amount: `+${signupCredits} credits`, tone: "text-signal-300" },
                  { label: "Generate a bot", note: "Also charged when regenerating files", amount: `${generationCost} credits`, tone: "text-white" },
                  { label: "AI assistant reply", note: "General assistant or project chat, per message", amount: `${chatCost} ${chatCost === 1 ? "credit" : "credits"}`, tone: "text-white" },
                  { label: "Debug reply", note: "Reads your files and recent runner logs", amount: `${debugCost} credits`, tone: "text-white" },
                  { label: "Failed generation", note: "Refunded automatically", amount: "0 credits", tone: "text-white" },
                ].map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                    <dt className="min-w-0">
                      <p className="text-sm font-medium text-slate-100">{row.label}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{row.note}</p>
                    </dt>
                    <dd className={`shrink-0 font-mono text-sm font-medium ${row.tone}`}>{row.amount}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-slate-500">
                Example: a new account can generate {Math.floor(signupCredits / Math.max(1, generationCost))} bots before
                spending anything on chat.
              </p>
            </div>
          </div>
        </section>

        {/* 8 — Templates and community showcases */}
        <section id="templates" className="border-t border-white/[0.06] px-5 py-20 sm:py-24">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-2xl">
                <p className="eyebrow">Templates and showcases</p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-[40px]">
                  Start from a working bot, not a blank page.
                </h2>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-400">
                  Pick from 67 working templates — 48 TeleBot originals and 19 GitHub-inspired builds — and deploy one in a few
                  clicks. Free templates cost nothing; paid ones unlock once with Telegram Stars. Then see what other builders
                  shipped in the community showcase.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <Link href="/templates" className="btn-primary px-4 py-2.5 text-sm">
                  Browse templates <ArrowRight size={15} />
                </Link>
                <Link href="/showcases" className="btn-ghost px-4 py-2.5 text-sm">
                  See showcases
                </Link>
              </div>
            </div>
            <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["67", "working templates"],
                ["36", "free to deploy"],
                ["31", "unlock with Stars"],
                ["22", "staff-picked showcases"],
              ].map(([value, label]) => (
                <div key={label} className="panel-soft flex flex-col px-4 py-3.5">
                  <dt className="order-2 mt-0.5 text-xs leading-relaxed text-slate-400">{label}</dt>
                  <dd className="order-1 font-mono text-2xl font-semibold text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-slate-500">
              Every template writes a complete project (package.json, config.js, index.js, kit.js, commands.js, README.md), is
              syntax-checked, and runs on the same Node.js runner. Unlock paid templates inside{" "}
              <a
                href={officialUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-signal-300 transition-colors hover:text-signal-200"
              >
                @Telebot_officialBot
              </a>{" "}
              with Telegram Stars.
            </p>
          </div>
        </section>

        {/* 9 — Closing CTA on the brand field */}
        <section className="border-t border-white/[0.08] bg-[#24130b] px-5 py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-end gap-8 lg:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <p className="eyebrow">Start building</p>
              <h2 className="mt-3 max-w-2xl font-display text-3xl font-extrabold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl">
                Describe a bot. Watch it come alive.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200">
                {user
                  ? "Open your dashboard and start your next build — your files, runner and assistant are where you left them."
                  : `Create an account with ${signupCredits} free credits, or scroll back up and build your first bot.`}
              </p>
              <OfficialBotLine url={officialUrl} className="mt-4 !text-slate-400" />
            </div>
            <div data-tour="cta-actions" className="flex flex-wrap items-center gap-3">
              <Link href={startHref} className="btn-primary px-5 py-3 text-[15px]">
                {user ? "Open dashboard" : "Build your first bot"} <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                onClick={() => startTour("landing")}
                className="btn-ghost px-5 py-3 text-[15px]"
              >
                <Play size={15} /> {tourLabel}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] bg-ink-950 px-5 py-10">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Logo />
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                Natural-language Telegram bots with a real Node.js runner, editable files and an AI assistant.
              </p>
            </div>
            <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400" aria-label="Footer">
              <a href="#workbench" className="transition-colors hover:text-white">
                How it works
              </a>
              <a href="#workspace" className="transition-colors hover:text-white">
                Workspace
              </a>
              <a href="#credits" className="transition-colors hover:text-white">
                Credits
              </a>
              <Link href="/templates" className="transition-colors hover:text-white">
                Templates
              </Link>
              <Link href="/showcases" className="transition-colors hover:text-white">
                Showcases
              </Link>
              <Link href="/privacy" className="inline-flex items-center gap-1.5 transition-colors hover:text-white">
                <Link2 size={13} aria-hidden="true" /> Privacy policy
              </Link>
              {user ? (
                <Link href="/app" className="font-medium text-signal-300 transition-colors hover:text-signal-200">
                  Dashboard
                </Link>
              ) : (
                <Link href="/login" className="font-medium text-signal-300 transition-colors hover:text-signal-200">
                  Sign in
                </Link>
              )}
            </nav>
          </div>
          <div className="mt-8 border-t border-white/[0.06] pt-6 text-xs text-slate-500">
            © 2026 TeleBot Creator. Built for people who would rather describe the bot than wire the boilerplate.
          </div>
        </div>
      </footer>
    </div>
  );
}
