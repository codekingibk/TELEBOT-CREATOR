export type TourId = "landing" | "app";

export type TourPlacement = "top" | "bottom" | "left" | "right";

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** CSS selector(s) for the element to spotlight. First visible match wins. Omit for a centred card. */
  target?: string | string[];
  /** Route to open before locating the target (app tour only). */
  route?: string;
  placement?: TourPlacement;
  pad?: number;
  adminOnly?: boolean;
}

export interface TourDef {
  id: TourId;
  storageKey: string;
  steps: TourStep[];
}

export const TOURS: Record<TourId, TourDef> = {
  landing: {
    id: "landing",
    storageKey: "tbc.tour.landing.v1",
    steps: [
      {
        id: "landing-welcome",
        title: "Welcome to TeleBot Creator",
        body: "A short tour of how a plain-English idea becomes a running Telegram bot. Use Next and Back, the arrow keys, or press Esc to leave.",
      },
      {
        id: "landing-hero",
        title: "Start with a sentence",
        body: "Describe the bot you want, paste a token from @BotFather and your Telegram owner ID. That is the whole setup.",
        target: '[data-tour="hero-copy"]',
        placement: "bottom",
        pad: 10,
      },
      {
        id: "landing-stage",
        title: "Watch it come alive",
        body: "Four beats carry one build: the plan, the generated files, install and run, then a real reply in Telegram. Scroll through the stage to step the build forward.",
        target: '[data-tour="stage-words"]',
        placement: "right",
        pad: 12,
      },
      {
        id: "landing-bento",
        title: "A real workspace, not a preview",
        body: "Edit the files it writes, run commands in the terminal, review AI patches before they touch your code, and pick a bot back up after a server restart.",
        target: '[data-tour="bento-head"]',
        placement: "bottom",
        pad: 10,
      },
      {
        id: "landing-capabilities",
        title: "Eleven built-in capabilities",
        body: "Notes, reminders, polls, FAQ, AI chat and more. The planner wires the ones your description asks for and adds /start, /help and /id to every bot.",
        target: '[data-tour="capabilities-head"]',
        placement: "bottom",
        pad: 10,
      },
      {
        id: "landing-telegram",
        title: "Build from Telegram too",
        body: "Link your account with a one-time code and send /build to @Telebot_officialBot. Bots created in chat show up in your dashboard.",
        target: '[data-tour="telegram-head"]',
        placement: "bottom",
        pad: 10,
      },
      {
        id: "landing-emoji",
        title: "Emoji replies, on or off",
        body: "Flip the switch to see both tones. Choose it at build time or in Settings — custom replies, broadcasts and AI answers are never changed.",
        target: '[data-tour="emoji-demo"]',
        placement: "top",
        pad: 10,
      },
      {
        id: "landing-credits",
        title: "Credits, plainly",
        body: "New accounts start with free credits and each action has a visible price. These rates come straight from the platform settings.",
        target: '[data-tour="credits-head"]',
        placement: "bottom",
        pad: 10,
      },
      {
        id: "landing-cta",
        title: "Ready when you are",
        body: "Create an account with free credits, or head back to the top and build your first bot.",
        target: '[data-tour="cta-actions"]',
        placement: "top",
        pad: 10,
      },
    ],
  },
  app: {
    id: "app",
    storageKey: "tbc.tour.app.v1",
    steps: [
      {
        id: "app-welcome",
        title: "Your dashboard",
        body: "This tour walks through the workspace: generating a bot, running it, and finding help when something breaks. Press Esc any time to close it.",
        route: "/app",
      },
      {
        id: "app-stats",
        title: "Credits, bots and status",
        body: "Your credit balance, projects, running bots and plan. Admin accounts never spend credits.",
        target: '[data-tour="dashboard-stats"]',
        route: "/app",
        placement: "bottom",
        pad: 10,
      },
      {
        id: "app-nav",
        title: "Move around the workspace",
        body: "New Bot, Projects and AI Assistant live in the navigation. Your credit balance stays in view on every page.",
        target: ['[data-tour="desktop-nav"]', '[data-tour="mobile-menu-button"]'],
        route: "/app",
        placement: "right",
        pad: 8,
      },
      {
        id: "app-new",
        title: "Start with New Bot",
        body: "Describe the bot, paste its @BotFather token and your Telegram owner ID. The generation cost and remaining balance are shown before you confirm.",
        target: '[data-tour="dashboard-new"]',
        route: "/app",
        placement: "bottom",
        pad: 8,
      },
      {
        id: "app-bots",
        title: "Your recent bots",
        body: "Open a bot to edit files, run commands, chat with the AI assistant or change settings. Status updates arrive live.",
        target: '[data-tour="dashboard-bots"]',
        route: "/app",
        placement: "top",
        pad: 10,
      },
      {
        id: "app-telegram",
        title: "Build from Telegram",
        body: "Link your account with a one-time code, then send /build to @Telebot_officialBot to create bots in chat.",
        target: '[data-tour="dashboard-telegram"]',
        route: "/app",
        placement: "left",
        pad: 10,
      },
      {
        id: "app-newbot",
        title: "Describe your bot",
        body: "Give it a name and say what it should do. Mention the features you want — notes, polls, reminders, FAQ, AI chat — and the planner wires them into commands.js.",
        target: '[data-tour="newbot-form"]',
        route: "/app/new",
        placement: "right",
        pad: 10,
      },
      {
        id: "app-projects",
        title: "Every bot you make",
        body: "Open a workspace or start and stop a bot right from this list. Each card shows its status, capabilities and emoji setting.",
        target: '[data-tour="projects-intro"]',
        route: "/app/projects",
        placement: "bottom",
        pad: 10,
      },
      {
        id: "app-assistant",
        title: "Ask the AI assistant",
        body: "Nib hosts the assistant desk: general questions about TeleBot Creator, credits and workflow. For code-aware fixes, open a bot and use its AI Assistant tab.",
        target: '[data-tour="assistant-header"]',
        route: "/app/assistant",
        placement: "bottom",
        pad: 10,
      },
      {
        id: "app-admin",
        title: "Admin controls",
        body: "Manage users and credits, change pricing, switch maintenance mode and watch the runner. Only administrators see this page.",
        target: '[data-tour="admin-stats"]',
        route: "/app/admin",
        placement: "bottom",
        pad: 10,
        adminOnly: true,
      },
    ],
  },
};
