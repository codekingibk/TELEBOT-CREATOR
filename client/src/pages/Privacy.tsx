import type { ReactNode } from "react";
import { Link } from "wouter";
import { ShieldCheck } from "lucide-react";
import { Logo } from "../components/Logo";
import { OfficialBotLine } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const SECTIONS: { title: string; body: ReactNode }[] = [
  {
    title: "1. What TeleBot Creator does",
    body: (
      <p>
        TeleBot Creator lets you describe a Telegram bot in plain language, then generates editable Node.js source files
        (<span className="font-mono text-slate-300">package.json</span>, <span className="font-mono text-slate-300">config.js</span>,{" "}
        <span className="font-mono text-slate-300">index.js</span>, <span className="font-mono text-slate-300">commands.js</span>), installs
        dependencies, runs the bot on our runner, and offers a file manager, live terminal and AI assistant to help you maintain it.
      </p>
    ),
  },
  {
    title: "2. Information we store",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Account details: your email address, username and a securely hashed password (bcrypt). Passwords are never stored in plain text.</li>
        <li>Bot projects: the name, description, generated files, enabled capabilities, owner ID, settings and logs you create.</li>
        <li>Bot tokens: the Telegram bot tokens you provide are stored server-side so the runner can start your bot. They are injected at runtime as an environment variable and are never written into generated files, never shown back in full in the interface and redacted before any AI request.</li>
        <li>Usage data: credit balances, activity history, AI conversation history tied to your account, and timestamps.</li>
      </ul>
    ),
  },
  {
    title: "3. Analytics",
    body: (
      <>
        <p>
          We use <strong className="text-slate-200">Vercel Web Analytics</strong> and <strong className="text-slate-200">Vercel Speed Insights</strong> to
          understand aggregate page traffic and real-world performance. These tools are cookie-free and report aggregated,
          anonymised metrics (such as page views, referrers, country-level region and Core Web Vitals). They do not build
          advertising profiles or track you across other websites.
        </p>
        <p className="mt-3">
          Our frontend is hosted on Vercel, so Vercel also processes standard technical request data (IP address, user
          agent, timestamps) to deliver and protect the site.
        </p>
      </>
    ),
  },
  {
    title: "4. AI processing",
    body: (
      <p>
        When you use the bot planner, the AI assistant or debug mode, your prompt, relevant project file contents and
        recent logs are sent to our AI provider through a free, privacy-respecting OpenAI-compatible endpoint (Pollinations).
        Bot tokens and token-like strings are redacted before requests leave our server. If the AI provider is
        unavailable, a built-in deterministic assistant answers instead. Do not paste secrets into prompts.
      </p>
    ),
  },
  {
    title: "5. The official Telegram bot",
    body: (
      <p>
        You can also use our services on Telegram via{" "}
        <a href="https://t.me/Telebot_officialBot" target="_blank" rel="noreferrer" className="font-medium text-mint-300 hover:text-mint-200">
          @Telebot_officialBot
        </a>
        . When you message it, Telegram shares your user ID, chat ID, display name and message content with our runner so
        we can reply. Questions sent to the official bot are processed by the same AI provider described above. You can
        delete your conversation history with the bot inside Telegram at any time.
      </p>
    ),
  },
  {
    title: "6. Cookies and sessions",
    body: (
      <p>
        We use a single strictly necessary, HTTP-only session cookie to keep you signed in. We do not use advertising
        cookies, cross-site trackers or third-party marketing pixels. WebSocket connections use short-lived one-time
        tickets requested after you sign in.
      </p>
    ),
  },
  {
    title: "7. Storage, retention and security",
    body: (
      <p>
        State is stored in a PostgreSQL database (Neon) with a local file fallback for development. Running bot processes
        receive a sanitised environment with only the variables they need. Files are kept until you delete the project or
        ask for account deletion. You can delete projects yourself from the workspace settings at any time.
      </p>
    ),
  },
  {
    title: "8. Your choices",
    body: (
      <p>
        You can access and update your account details, delete projects, clear AI conversations and request account
        deletion. For deletion or privacy questions, contact us through{" "}
        <a href="https://t.me/Telebot_officialBot" target="_blank" rel="noreferrer" className="font-medium text-mint-300 hover:text-mint-200">
          @Telebot_officialBot
        </a>
        .
      </p>
    ),
  },
  {
    title: "9. Changes to this policy",
    body: (
      <p>
        We may update this policy as the service evolves. Material changes will be reflected on this page with a new
        “last updated” date.
      </p>
    ),
  },
];

export function PrivacyPage() {
  const { meta } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 md:px-8">
          <Logo />
          <Link href="/" className="btn-ghost btn-sm">Back to home</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-12 md:px-8">
        <span className="eyebrow">
          <ShieldCheck size={13} /> Privacy policy
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white md:text-4xl">Privacy Policy</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: December 24, 2026</p>
        <p className="mt-6 max-w-3xl text-base leading-relaxed text-slate-400">
          TeleBot Creator (“we”, “us”) is a tool for generating, running and managing Telegram bots. This policy explains
          what we collect, why, and the choices you have. We designed the service to collect as little personal data as
          possible.
        </p>

        <div className="mt-10 space-y-5">
          {SECTIONS.map((section) => (
            <section key={section.title} className="panel p-6">
              <h2 className="font-display text-lg font-semibold text-white">{section.title}</h2>
              <div className="mt-3 text-sm leading-relaxed text-slate-400">{section.body}</div>
            </section>
          ))}
        </div>

        <div className="mt-10">
          <OfficialBotLine url={meta?.officialBot.url} />
        </div>
      </main>
    </div>
  );
}
