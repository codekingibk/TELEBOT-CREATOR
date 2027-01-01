import type { ReactNode } from "react";
import { Link } from "wouter";
import { ShieldCheck } from "lucide-react";
import { Logo } from "../components/Logo";
import { OfficialBotLine } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const mono = "font-mono text-[12.5px] text-signal-200";

const SECTIONS: { title: string; body: ReactNode }[] = [
  {
    title: "1. What TeleBot Creator does",
    body: (
      <p>
        TeleBot Creator lets you describe a Telegram bot in plain language, then generates editable Node.js source files
        (<span className={mono}>package.json</span>, <span className={mono}>config.js</span>,{" "}
        <span className={mono}>index.js</span>, <span className={mono}>commands.js</span>, <span className={mono}>README.md</span>),
        installs dependencies, runs the bot on our runner, and offers a file manager, live terminal and AI assistant to help
        you maintain it. You can build either on the website or directly inside our official Telegram bot.
      </p>
    ),
  },
  {
    title: "2. Information we store",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Account details: your email address, username and a securely hashed password (bcrypt). Passwords are never stored in plain text.</li>
        <li>Bot projects: the name, description, generated files, enabled capabilities, owner ID, settings and logs you create.</li>
        <li>
          Emoji reply preference: whether a generated bot should prefix its built-in replies with emojis. This is stored as{" "}
          <span className={mono}>emojis: true</span> or <span className={mono}>emojis: false</span> in the project&apos;s{" "}
          <span className={mono}>config.js</span> (and in the project&apos;s saved blueprint). It is not used for profiling or advertising.
        </li>
        <li>
          Bot tokens: the Telegram bot tokens you provide (on the website or through the official bot) are stored server-side so
          the runner can start your bot. They are injected at runtime as an environment variable and are never written into
          generated files, never shown back in full in the interface and redacted before any AI request. Tokens sent in the
          official Telegram bot&apos;s build flow are deleted from chat after they are saved.
        </li>
        <li>
          Telegram sign-up verification and account link: new accounts must be confirmed through the official Telegram bot
          before they are created. When you open the verification link and press Start, Telegram shares your numeric Telegram
          user ID and username (if set) with us. We store that numeric Telegram user ID and link it one-to-one with your
          TeleBot Creator account, so the same Telegram account cannot verify or link to a second account. Pending sign-ups are
          kept in server memory for up to 10 minutes and are discarded if not confirmed. If you later connect your account to
          the official bot with a link code, we use the same Telegram user ID for the link.
        </li>
        <li>Usage data: credit balances, activity history, AI conversation history tied to your account, and timestamps.</li>
      </ul>
    ),
  },
  {
    title: "3. Templates, Telegram Stars purchases and showcases",
    body: (
      <>
        <p>
          Template deployments: when you deploy a template we store the resulting project exactly like a generated bot — its
          files, bot token (server-side only, injected at runtime as <span className={mono}>BOT_TOKEN</span>), owner ID and
          chosen name. The template catalogue is public; your deployed projects are visible only to you.
        </p>
        <p className="mt-3">
          Paid templates are unlocked with Telegram Stars through{" "}
          <a href="https://t.me/Telebot_officialBot" target="_blank" rel="noreferrer" className="font-medium text-signal-300 hover:text-signal-200">
            @Telebot_officialBot
          </a>
          . Telegram processes the payment; we never receive card details or payment credentials. We store a purchase token,
          the template ID, the price in Stars, purchase status and timestamps, and after payment Telegram&apos;s charge ID and
          your numeric Telegram user ID, so we can grant and restore your unlock. Checkout links expire after 30 minutes.
        </p>
        <p className="mt-3">
          Paid templates can also be unlocked in Naira through{" "}
          <a href="https://paystack.com" target="_blank" rel="noreferrer" className="font-medium text-signal-300 hover:text-signal-200">
            Paystack
          </a>
          . When you choose Paystack we send your email address, the template ID and the Naira amount to Paystack to start the
          payment, and Paystack handles your card, bank transfer or USSD details — TeleBot Creator never sees or stores your full
          card number or bank credentials. We store a purchase token, the template ID, the Naira amount, Paystack&apos;s
          transaction reference, payment status and timestamps, and we confirm every payment with Paystack&apos;s verification API
          before unlocking the template. Paystack&apos;s own handling of your payment data is governed by Paystack&apos;s privacy
          policy.
        </p>
        <p className="mt-3">
          Showcases: when you submit a bot or template to the community showcase we store the title, description, category,
          tags, the links you provide (bot username, repository, website, template choice), your username and account ID,
          review status, moderator notes and vote counts. Approved submissions, including the public author name and links you
          supplied, are shown publicly. Votes are stored as your account ID against the showcase so you can remove them.
        </p>
      </>
    ),
  },
  {
    title: "4. The official Telegram bot and account linking",
    body: (
      <>
        <p>
          You can also use our services on Telegram via{" "}
          <a href="https://t.me/Telebot_officialBot" target="_blank" rel="noreferrer" className="font-medium text-signal-300 hover:text-signal-200">
            @Telebot_officialBot
          </a>
          . When you message it, Telegram shares your user ID, chat ID, display name and message content with our runner so we
          can reply. Questions sent to the official bot are processed by the same AI provider described below.
        </p>
        <p className="mt-3">
          New website accounts are verified through the official bot to keep automated sign-ups out. The sign-up form shows a
          one-time <span className={mono}>t.me</span> deep link; the account is only created after you press Start in Telegram
          from your own Telegram account. The verification token expires after 10 minutes, works once, and is never shown to
          other users.
        </p>
        <p className="mt-3">
          To create bots from Telegram, you first link your website account with a single-use, 6-character code generated from
          your dashboard. The code expires after 10 minutes and can only be used once; it is sent to the bot as{" "}
          <span className={mono}>/link CODE</span> or through a <span className={mono}>t.me</span> deep link. Once linked, you can
          run <span className={mono}>/build</span> to create a bot step by step (description, name, bot token, owner ID and
          emoji replies), plus <span className={mono}>/projects</span>, <span className={mono}>/credits</span>,{" "}
          <span className={mono}>/status</span> and <span className={mono}>/unlink</span>. Linking never shares your password, and
          you can disconnect at any time by sending <span className={mono}>/unlink</span> or by asking us via the bot.
        </p>
        <p className="mt-3">
          Bots created through the official bot use the same credit balance, limits and storage as bots created on the website.
          Their build conversation (including the bot token you send while building) is kept only as long as needed to finish
          the build and manage your session; a bot token is deleted from the chat after it is verified and stored.
        </p>
      </>
    ),
  },
  {
    title: "5. Emoji replies and generated bots",
    body: (
      <>
        <p>
          When you create, regenerate or edit a bot you can choose whether its built-in replies include emoji prefixes. The
          choice is saved as the <span className={mono}>emojis</span> setting in <span className={mono}>config.js</span> inside
          your project. When enabled, the generated bot adds matching emojis to built-in replies (for example calculator, notes,
          reminders, polls, FAQ, welcome messages and admin headers). When disabled, those replies stay plain text. Custom command
          replies, broadcast messages and AI answers are left as written.
        </p>
        <p className="mt-3">
          Generated bots run as separate Node.js processes. Messages that end users send to a generated bot are processed by that
          bot and, if the bot uses its built-in AI chat feature, sent to the AI provider described below. TeleBot Creator does
          not receive analytics or usage data from your generated bots.
        </p>
      </>
    ),
  },
  {
    title: "6. Analytics",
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
    title: "7. AI processing",
    body: (
      <p>
        When you use the bot planner, the AI assistant or debug mode, your prompt, relevant project file contents and
        recent logs are sent to our AI provider through free, OpenAI-compatible endpoints. Bot tokens and token-like strings
        are redacted before requests leave our server. If the AI provider is unavailable, a built-in deterministic assistant
        answers instead. Do not paste secrets into prompts.
      </p>
    ),
  },
  {
    title: "8. Cookies and sessions",
    body: (
      <p>
        We use a single strictly necessary, HTTP-only session cookie to keep you signed in. We do not use advertising
        cookies, cross-site trackers or third-party marketing pixels. WebSocket connections use short-lived one-time
        tickets requested after you sign in.
      </p>
    ),
  },
  {
    title: "9. Storage, retention and security",
    body: (
      <p>
        State is stored in a PostgreSQL database (Neon) with a local file fallback for development. Running bot processes
        receive a sanitised environment with only the variables they need. Files are kept until you delete the project or
        ask for account deletion. You can delete projects yourself from the workspace settings at any time, and disconnect your
        Telegram link from the Dashboard card or with <span className={mono}>/unlink</span> in the official bot.
      </p>
    ),
  },
  {
    title: "10. Your choices",
    body: (
      <p>
        You can access and update your account details, delete projects, change emoji replies, unlink Telegram, clear AI
        conversations and request account deletion. For deletion or privacy questions, contact us through{" "}
        <a href="https://t.me/Telebot_officialBot" target="_blank" rel="noreferrer" className="font-medium text-signal-300 hover:text-signal-200">
          @Telebot_officialBot
        </a>
        .
      </p>
    ),
  },
  {
    title: "11. Changes to this policy",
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
    <div className="relative min-h-screen overflow-hidden">
      <div className="blueprint-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px]" aria-hidden="true" />
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-5 md:px-8">
          <Logo />
          <Link href="/" className="btn-ghost btn-sm">Back to home</Link>
        </div>
      </header>
      <main className="relative mx-auto w-full max-w-3xl px-5 py-12 md:px-8 md:py-16">
        <span className="eyebrow">
          <ShieldCheck size={13} aria-hidden="true" /> Privacy policy
        </span>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.03em] text-white md:text-4xl">Privacy Policy</h1>
        <p className="mt-2 text-sm text-slate-500">Last updated: December 29, 2026</p>
        <p className="mt-6 text-[15px] leading-relaxed text-slate-300">
          TeleBot Creator (“we”, “us”) is a tool for generating, running and managing Telegram bots, on the web and through our
          official Telegram bot. This policy explains what we collect, why, and the choices you have. We designed the service
          to collect as little personal data as possible.
        </p>

        <div className="mt-10 space-y-8">
          {SECTIONS.map((section) => (
            <section key={section.title} className="border-t border-white/[0.08] pt-6">
              <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-white">{section.title}</h2>
              <div className="mt-3 text-sm leading-relaxed text-slate-400">{section.body}</div>
            </section>
          ))}
        </div>

        <div className="mt-10 border-t border-white/[0.08] pt-6">
          <OfficialBotLine url={meta?.officialBot.url} />
        </div>
      </main>
    </div>
  );
}
