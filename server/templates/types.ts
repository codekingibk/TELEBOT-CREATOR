import { buildCoreFiles } from "./core.js";

export interface TemplateCommand {
  command: string;
  description: string;
}

export interface TemplateDef {
  id: string;
  name: string;
  description: string;
  /** Price in Telegram Stars. 0 means Free. */
  price: number;
  category: string;
  tags: string[];
  /** Where the idea comes from. Original templates are fresh TeleBot Creator implementations. */
  origin: "telebot" | "github-inspired";
  sourceUrl?: string | null;
  sourceNote?: string;
  /** Shorter, concrete explanation of what the deployed bot actually does. */
  howItWorks?: string;
  featured?: boolean;
  commands: TemplateCommand[];
  /** Full ESM source of commands.js. Must import only ./config.js, ./kit.js and Node builtins or declared dependencies. */
  commandsCode: string;
  configExtras?: Record<string, unknown>;
  dependencies?: Record<string, string>;
  extras?: Record<string, string>;
  readmeExtra?: string;
}

export interface BuiltTemplateFiles {
  files: Record<string, string>;
  commands: TemplateCommand[];
}

export function buildTemplateFiles(def: TemplateDef, input: { ownerId: string; websiteUrl: string; botName?: string }): BuiltTemplateFiles {
  const core = buildCoreFiles({
    slug: def.id.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "bot",
    name: input.botName || def.name,
    description: def.description,
    ownerId: input.ownerId,
    websiteUrl: input.websiteUrl,
    commands: def.commands.map((c) => [c.command, c.description]),
    configExtras: { templateId: def.id, ...(def.configExtras || {}) },
    dependencies: def.dependencies,
    readmeExtra: [def.howItWorks ? "## How it works\n\n" + def.howItWorks : "", def.readmeExtra || ""].filter(Boolean).join("\n\n"),
  });
  return {
    commands: def.commands,
    files: {
      ...core,
      "commands.js": def.commandsCode,
      ...(def.extras || {}),
    },
  };
}
