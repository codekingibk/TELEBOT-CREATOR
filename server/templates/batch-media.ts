import type { TemplateDef } from "./types.js";

const gifSearch: TemplateDef = {
  id: "gif-search",
  name: "Gif Search Bot",
  description: "Search and send your favorite GIFs instantly in any chat.",
  price: 0,
  category: "Media",
  tags: ["gif", "search", "inline"],
  origin: "telebot",
  featured: true,
  howItWorks: "Uses GifSnap's keyless GIF search API (results sourced from Tenor/Klipy). /gif <query> sends one random top result, /gifs <query> sends three, and inline mode lets you type @yourbot <query> in any chat to pick a GIF. Enable inline mode once via @BotFather → /setinline.",
  commands: [
    { command: "gif", description: "Send a random GIF for a query (/gif cat)" },
    { command: "gifs", description: "Send the top 3 GIFs for a query (/gifs dog)" },
  ],
  readmeExtra: "## Inline mode\n\nOpen @BotFather → /setinline → choose this bot and enter a placeholder such as \"Search GIFs\". Then type `@yourbot cat` in any chat and pick a GIF.",
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("gifs", { queries: {} });
store.queries = store.queries || {};
const API = "https://gifsnap.com/api/v1/gifs/search";

async function searchGifs(query, limit) {
  const data = await getJson(API + "?q=" + encodeURIComponent(query) + "&limit=" + limit, { headers: { Accept: "application/json" } }, 15000);
  const items = Array.isArray(data && data.data) ? data.data : Array.isArray(data && data.results) ? data.results : [];
  return items.filter((item) => item && (item.url || item.media_formats && item.media_formats.gif)).map((item) => ({
    id: String(item.id || Math.random().toString(36).slice(2)),
    title: String(item.title || item.content_description || query + " GIF").slice(0, 180),
    url: item.url || (item.media_formats && item.media_formats.gif && item.media_formats.gif.url) || "",
    preview: item.preview_url || (item.media_formats && item.media_formats.tinygif && item.media_formats.tinygif.url) || item.url || "",
    width: item.width || 320,
    height: item.height || 240,
  })).filter((item) => /^https?:\/\//i.test(item.url));
}

export const commandList = [
  ["gif", "Send a random GIF for a query (/gif cat)"],
  ["gifs", "Send the top 3 GIFs for a query (/gifs dog)"],
];

export async function registerHandlers(bot) {
  async function sendOne(ctx, query) {
    await ctx.sendChatAction("upload_photo").catch(() => {});
    let results;
    try {
      results = await searchGifs(query, 8);
    } catch (error) {
      await ctx.reply("GIF search is unavailable right now. Try again in a moment.");
      return;
    }
    if (!results.length) { await ctx.reply("No GIFs found for \"" + query + "\". Try a simpler search term like \"cat\" or \"happy\"."); return; }
    const item = results[Math.floor(Math.random() * results.length)];
    await ctx.replyWithAnimation(item.url, { caption: item.title + "\nSearch: " + query, reply_markup: { inline_keyboard: [[{ text: "Another " + query + " GIF", callback_data: "gif:more:" + Buffer.from(query).toString("base64url").slice(0, 40) }]] } });
  }

  bot.command("gif", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Send a search term: /gif cat\nOr use me inline in any chat: type @" + (config.botUsername || "thisbot") + " cat"); return; }
    store.queries[query] = (store.queries[query] || 0) + 1;
    store.save();
    await sendOne(ctx, query);
  });

  bot.command("gifs", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Send a search term: /gifs dog"); return; }
    let results;
    try { results = await searchGifs(query, 3); } catch (error) { await ctx.reply("GIF search is unavailable right now. Try again shortly."); return; }
    if (!results.length) { await ctx.reply("No GIFs found for \"" + query + "\"."); return; }
    for (const item of results.slice(0, 3)) {
      await ctx.replyWithAnimation(item.url, { caption: item.title }).catch(() => {});
    }
  });

  bot.action(/^gif:more:([A-Za-z0-9_-]+)$/, async (ctx) => {
    let query = "";
    try { query = Buffer.from(ctx.match[1], "base64url").toString("utf8"); } catch (error) { query = ""; }
    if (!query) { await ctx.answerCbQuery("Send /gif <query> to search again."); return; }
    await ctx.answerCbQuery("Finding another one...");
    try {
      const results = await searchGifs(query, 8);
      if (!results.length) return;
      const item = results[Math.floor(Math.random() * results.length)];
      await ctx.replyWithAnimation(item.url, { caption: item.title });
    } catch (error) { /* ignore */ }
  });

  bot.on("inline_query", async (ctx) => {
    const query = String(ctx.inlineQuery.query || "").trim();
    if (!query) {
      await ctx.answerInlineQuery([], { cache_time: 0, switch_pm_text: "Type a word to search GIFs", switch_pm_parameter: "inline" });
      return;
    }
    try {
      const results = await searchGifs(query, 10);
      await ctx.answerInlineQuery(results.slice(0, 10).map((item) => ({
        type: "gif",
        id: item.id.slice(0, 60),
        gif_url: item.url,
        thumbnail_url: item.preview || item.url,
        title: item.title,
        gif_width: item.width,
        gif_height: item.height,
      })), { cache_time: 30 });
    } catch (error) {
      await ctx.answerInlineQuery([], { cache_time: 0, switch_pm_text: "GIF search failed — try again", switch_pm_parameter: "inline" });
    }
  });
}
`,
};

const tiktokDownloader: TemplateDef = {
  id: "tiktok-reel-downloader",
  name: "Tiktok Reel Downloader Bot",
  description: "Download TikTok videos and reels without watermarks.",
  price: 0,
  category: "Downloaders",
  tags: ["tiktok", "download", "video"],
  origin: "telebot",
  howItWorks: "Send /tt followed by any public TikTok link (tiktok.com, vm.tiktok.com or vt.tiktok.com). The bot resolves the video through TikWM, downloads the no-watermark MP4 into memory and uploads it to Telegram. Photo carousels are delivered as separate images.",
  commands: [
    { command: "tt", description: "Download a TikTok video (/tt https://vm.tiktok.com/...)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getBuffer, getJson, normalizeUrl } from "./kit.js";

function isTikTok(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return /(^|\.)tiktok\.com$/.test(host);
  } catch (error) { return false; }
}

function absolute(url) {
  if (!url) return "";
  return url.startsWith("/") ? "https://www.tikwm.com" + url : url;
}

async function resolveTikTok(url) {
  const data = await getJson("https://www.tikwm.com/api/?url=" + encodeURIComponent(url) + "&hd=1", { headers: { "User-Agent": "Mozilla/5.0" } }, 20000);
  if (!data || data.code !== 0 || !data.data) throw new Error(String((data && data.msg) || "TikTok link could not be resolved."));
  return data.data;
}

export const commandList = [
  ["tt", "Download a TikTok video without watermark (/tt link)"],
];

export async function registerHandlers(bot) {
  bot.command(["tt", "tiktok"], async (ctx) => {
    const raw = String(ctx.payload || "").trim().split(/\s+/)[0] || "";
    const url = normalizeUrl(raw);
    if (!url || !isTikTok(url)) {
      await ctx.reply("Send a TikTok link after the command:\n/tt https://www.tiktok.com/@user/video/123...\n/tt https://vm.tiktok.com/ABC123/");
      return;
    }
    await ctx.sendChatAction("upload_video").catch(() => {});
    let video;
    try {
      video = await resolveTikTok(url);
    } catch (error) {
      await ctx.reply("Could not resolve that TikTok link (" + String(error.message || error).slice(0, 120) + "). Make sure the video is public.");
      return;
    }
    const author = video.author && video.author.unique_id ? "@" + video.author.unique_id : "TikTok";
    const title = String(video.title || "TikTok video").replace(/\s+/g, " ").trim().slice(0, 700);
    const caption = "<b>" + escapeHtml(title || "TikTok video") + "</b>\nby " + escapeHtml(author) + (video.duration ? " · " + Math.round(video.duration) + "s" : "");
    const images = Array.isArray(video.images) && video.images.length ? video.images : null;
    try {
      if (images) {
        await ctx.reply("This post is a photo carousel with " + images.length + " image(s). Sending them now...");
        for (const image of images.slice(0, 10)) {
          const full = absolute(image);
          try {
            const img = await getBuffer(full, {}, 20000);
            await ctx.replyWithPhoto({ source: img.buffer, filename: "tiktok.jpg" }, { caption: caption, parse_mode: "HTML" });
          } catch (error) {
            await ctx.replyWithPhoto(full, { caption: caption, parse_mode: "HTML" }).catch(() => {});
          }
        }
        return;
      }
      const playUrl = absolute(video.hdplay || video.play || video.wmplay);
      if (!playUrl) throw new Error("No downloadable video URL in response.");
      const downloaded = await getBuffer(playUrl, { headers: { "User-Agent": "Mozilla/5.0", Referer: "https://www.tiktok.com/" } }, 45000);
      if (downloaded.buffer.length > 49 * 1024 * 1024) throw new Error("Video exceeds Telegram's 50 MB bot upload limit.");
      await ctx.replyWithVideo({ source: downloaded.buffer, filename: "tiktok.mp4" }, { caption, parse_mode: "HTML", supports_streaming: true });
      if (video.music && video.music.play) {
        try {
          const music = await getBuffer(absolute(video.music.play), {}, 20000);
          await ctx.replyWithAudio({ source: music.buffer, filename: "tiktok-sound.mp3" }, { title: video.music.title || "Original sound", performer: author });
        } catch (error) { /* sound is optional */ }
      }
    } catch (error) {
      await ctx.reply("Could not download this TikTok video: " + String(error.message || error).slice(0, 160));
    }
  });
}
`,
};

const aiImage: TemplateDef = {
  id: "ai-image-generator",
  name: "AI Image Generator Bot",
  description: "Generate stunning AI images from a simple text prompt.",
  price: 3,
  category: "AI",
  tags: ["ai", "image", "pollinations"],
  origin: "telebot",
  featured: true,
  howItWorks: "Calls Pollinations' keyless image generation endpoint with your prompt and uploads a real generated image straight to the chat. Add --portrait, --landscape or --square to change aspect ratio; every image uses a fresh random seed unless you pass --seed=N.",
  commands: [
    { command: "image", description: "Generate an AI image (/image a red fox in snow)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getBuffer } from "./kit.js";

const SIZES = {
  square: [1024, 1024],
  portrait: [768, 1152],
  landscape: [1152, 768],
};
const STYLE_HINTS = ["", ", highly detailed", ", cinematic lighting", ", digital art", ", photo realistic"];

export const commandList = [
  ["image", "Generate an AI image from a prompt (/image a fox in snow)"],
];

export async function registerHandlers(bot) {
  bot.command(["image", "imagine"], async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (raw.length < 2) {
      await ctx.reply("Describe the image you want:\n/image a neon cyberpunk city in the rain\n\nOptional flags: --portrait, --landscape, --seed=42");
      return;
    }
    let prompt = raw;
    let size = SIZES.square;
    if (/--portrait\b/i.test(prompt)) { size = SIZES.portrait; prompt = prompt.replace(/--portrait\b/gi, ""); }
    if (/--landscape\b/i.test(prompt)) { size = SIZES.landscape; prompt = prompt.replace(/--landscape\b/gi, ""); }
    if (/--square\b/i.test(prompt)) { size = SIZES.square; prompt = prompt.replace(/--square\b/gi, ""); }
    let seed = Math.floor(Math.random() * 1_000_000);
    const seedMatch = prompt.match(/--seed=(\d+)/i);
    if (seedMatch) { seed = Number(seedMatch[1]) % 2147483647; prompt = prompt.replace(/--seed=\d+/i, ""); }
    prompt = prompt.replace(/\s+/g, " ").trim().slice(0, 700);
    if (prompt.length < 2) { await ctx.reply("Please include a description after removing flags."); return; }
    await ctx.sendChatAction("upload_photo").catch(() => {});
    const fullPrompt = prompt + STYLE_HINTS[seed % STYLE_HINTS.length];
    const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(fullPrompt) + "?width=" + size[0] + "&height=" + size[1] + "&nologo=true&seed=" + seed + "&model=flux";
    try {
      const image = await getBuffer(url, {}, 60000);
      const type = image.contentType || "";
      if (!/^image\//i.test(type) && !(image.buffer[0] === 0xff && image.buffer[1] === 0xd8) && !(image.buffer[0] === 0x89 && image.buffer[1] === 0x50)) {
        throw new Error("The image service returned an unexpected response.");
      }
      await ctx.replyWithPhoto({ source: image.buffer, filename: "ai-image.jpg" }, { caption: "🎨 <b>" + escapeHtml(prompt) + "</b>\nSeed: " + seed + " · " + size[0] + "×" + size[1], parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("Image generation failed right now (" + String(error.message || error).slice(0, 120) + "). Please try again in a moment.");
    }
  });
}
`,
};

const tts: TemplateDef = {
  id: "text-to-speech",
  name: "Text to Speech Bot (TBH)",
  description: "Convert any text into natural sounding speech audio.",
  price: 20,
  category: "Audio",
  tags: ["tts", "voice", "audio"],
  origin: "telebot",
  howItWorks: "Synthesizes text to MP3 using Google Translate's public TTS voice and sends it as a Telegram voice note. Supports 25+ languages: /tts <lang> <text>, for example /tts es Hola mundo. Long text is split into 200-character chunks and sent as multiple voice notes. You can also reply /tts to any text message.",
  commands: [
    { command: "tts", description: "Convert text to speech (/tts Hello world or /tts es Hola)" },
    { command: "voices", description: "List supported language codes" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml } from "./kit.js";

const LANGUAGES = {
  en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian", pt: "Portuguese", ru: "Russian", ar: "Arabic",
  hi: "Hindi", bn: "Bengali", id: "Indonesian", ja: "Japanese", ko: "Korean", tr: "Turkish", nl: "Dutch", pl: "Polish",
  sv: "Swedish", uk: "Ukrainian", vi: "Vietnamese", zh: "Chinese", yo: "Yoruba", ha: "Hausa", ig: "Igbo", sw: "Swahili",
  fil: "Filipino", el: "Greek", he: "Hebrew", th: "Thai", ms: "Malay", cs: "Czech",
};

function splitTts(text, max = 190) {
  const chunks = [];
  let rest = String(text || "").replace(/\s+/g, " ").trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf(". ", max);
    if (cut < max * 0.4) cut = rest.lastIndexOf(" ", max);
    if (cut < 20) cut = max;
    chunks.push(rest.slice(0, cut + 1).trim());
    rest = rest.slice(cut + 1).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

async function synthesize(text, lang) {
  const url = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" + encodeURIComponent(lang) + "&q=" + encodeURIComponent(text) + "&total=1&idx=0&textlen=" + text.length;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", Referer: "https://translate.google.com/" }, signal: controller.signal });
    if (!response.ok) throw new Error("TTS service returned HTTP " + response.status);
    const type = response.headers.get("content-type") || "";
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length) throw new Error("TTS service returned empty audio");
    if (/text\/html/i.test(type)) throw new Error("TTS service rejected the text");
    return buffer;
  } finally { clearTimeout(timer); }
}

export const commandList = [
  ["tts", "Convert text to speech (/tts Hello world or /tts es Hola)"],
  ["voices", "List supported language codes for TTS"],
];

export async function registerHandlers(bot) {
  bot.command("voices", async (ctx) => {
    const list = Object.entries(LANGUAGES).map(([code, name]) => code + " — " + name).join("\n");
    await ctx.reply("Supported language codes:\n" + list + "\n\nUse /tts <code> <text>, e.g. /tts fr Bonjour le monde");
  });

  bot.command(["tts", "say"], async (ctx) => {
    let raw = String(ctx.payload || "").trim();
    const replied = ctx.message.reply_to_message && (ctx.message.reply_to_message.text || ctx.message.reply_to_message.caption);
    if (!raw && replied) raw = String(replied).trim();
    let lang = (config.defaultLanguage || "en").toLowerCase();
    const match = raw.match(/^([a-z]{2})(?:\s+([\s\S]+))?$/i);
    if (match && LANGUAGES[match[1].toLowerCase()]) {
      lang = match[1].toLowerCase();
      raw = (match[2] || replied || "").trim();
    }
    if (!raw) {
      await ctx.reply("Send text to speak:\n/tts Hello from Telegram!\n/tts es Hola mundo\nOr reply to a text message with /tts.");
      return;
    }
    if (raw.length > 1200) raw = raw.slice(0, 1200);
    const chunks = splitTts(raw).slice(0, 4);
    await ctx.sendChatAction("record_voice").catch(() => {});
    let sent = 0;
    for (let i = 0; i < chunks.length; i += 1) {
      try {
        const audio = await synthesize(chunks[i], lang);
        const caption = chunks.length > 1 ? "🔊 " + (i + 1) + "/" + chunks.length + " · " + lang : "";
        await ctx.replyWithVoice({ source: audio, filename: "speech.mp3" }, caption ? { caption } : {});
        sent += 1;
      } catch (error) {
        if (!sent) { await ctx.reply("Text-to-speech failed right now (" + String(error.message || error).slice(0, 100) + "). Try again in a moment."); return; }
        break;
      }
    }
  });
}
`,
};

const nasaSatellite: TemplateDef = {
  id: "nasa-satellite",
  name: "Name To NASA satellite Pictures",
  description: "Get NASA satellite imagery by just typing a place name.",
  price: 2,
  category: "Utilities",
  tags: ["nasa", "satellite", "maps"],
  origin: "telebot",
  howItWorks: "Geocodes a place name with Open-Meteo, then requests a real MODIS Terra true-colour satellite snapshot from NASA EOSDIS Worldview centred on those coordinates. /sat <place> uses the latest available date (about 2 days behind today); /sat <place> YYYY-MM-DD picks a specific date.",
  commands: [
    { command: "sat", description: "Get NASA satellite imagery of a place (/sat Lagos)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getBuffer, getJson } from "./kit.js";

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

async function locate(place) {
  const data = await getJson("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(place) + "&count=1&language=en&format=json", {}, 15000);
  const item = data && Array.isArray(data.results) ? data.results[0] : null;
  if (!item) return null;
  return { name: [item.name, item.admin1, item.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(", "), lat: Number(item.latitude), lon: Number(item.longitude) };
}

function snapshotUrl(lat, lon, date) {
  const clampLat = Math.max(-85, Math.min(85, lat));
  const half = 0.8;
  const west = Math.max(-180, lon - half);
  const east = Math.min(180, lon + half);
  const south = Math.max(-90, clampLat - half);
  const north = Math.min(90, clampLat + half);
  const bbox = [west.toFixed(4), south.toFixed(4), east.toFixed(4), north.toFixed(4)].join(",");
  const layers = config.satelliteLayer || "MODIS_Terra_CorrectedReflectance_TrueColor";
  return "https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&LAYERS=" + layers + "&CRS=EPSG:4326&TIME=" + date + "&BBOX=" + bbox + "&WIDTH=1024&HEIGHT=1024&FORMAT=image/jpeg&ts=" + Date.now();
}

export const commandList = [
  ["sat", "NASA satellite picture of a place (/sat Lagos [YYYY-MM-DD])"],
];

export async function registerHandlers(bot) {
  bot.command(["sat", "satellite"], async (ctx) => {
    const args = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const dateArg = args.length > 1 && /^\d{4}-\d{2}-\d{2}$/.test(args[args.length - 1]) ? args.pop() : "";
    const query = args.join(" ").trim();
    if (!query) { await ctx.reply("Send a place name: /sat Lagos\nOptional date: /sat Lagos 2024-06-01"); return; }
    const date = dateArg || config.satelliteDate || isoDaysAgo(2);
    const parsed = new Date(date + "T00:00:00Z");
    if (Number.isNaN(parsed.getTime()) || date > isoDaysAgo(0)) { await ctx.reply("Use a real date in the past: /sat Lagos 2024-06-01"); return; }
    await ctx.sendChatAction("upload_photo").catch(() => {});
    try {
      const place = await locate(query);
      if (!place) { await ctx.reply("I could not find \"" + query + "\". Try a city or region name."); return; }
      const image = await getBuffer(snapshotUrl(place.lat, place.lon, date), {}, 30000);
      const isJpeg = image.buffer[0] === 0xff && image.buffer[1] === 0xd8;
      if (!isJpeg) throw new Error("NASA did not return a JPEG image");
      await ctx.replyWithPhoto({ source: image.buffer, filename: "nasa-satellite.jpg" }, {
        caption: "🛰 <b>NASA satellite view</b>\n" + escapeHtml(place.name) + "\nDate: " + escapeHtml(date) + " · MODIS Terra true colour\nImagery: NASA EOSDIS Worldview",
        parse_mode: "HTML",
      });
    } catch (error) {
      await ctx.reply("Could not fetch satellite imagery for that place right now (" + String(error.message || error).slice(0, 100) + "). Try another place or date.");
    }
  });
}
`,
};

const githubToZip: TemplateDef = {
  id: "github-to-zip",
  name: "GitHub To Zip Tools Bot",
  description: "Download any GitHub repository as a ready zip file.",
  price: 2,
  category: "Developer",
  tags: ["github", "zip", "download"],
  origin: "telebot",
  howItWorks: "Accepts /gh owner/repo, a full github.com URL, or a /tree/branch URL. Reads repo metadata from the GitHub API, downloads the branch archive from codeload.github.com and uploads it as a zip document (up to Telegram's 50 MB bot upload limit).",
  commands: [
    { command: "gh", description: "Download a GitHub repo as zip (/gh owner/repo [branch])" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, formatBytes, getBuffer, getJson } from "./kit.js";

function parseRepoInput(input) {
  let raw = String(input || "").trim();
  if (!raw) return null;
  raw = raw.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/^github\.com\//i, "");
  const tree = raw.match(/^([^/\s]+)\/([^/\s]+)\/(?:tree|blob)\/([^/\s]+)/i);
  if (tree) return { owner: tree[1], repo: tree[2].replace(/\.git$/, ""), branch: tree[3] };
  const plain = raw.split(/\s+/);
  const parts = plain[0].replace(/\.git$/, "").split("/");
  if (parts.length < 2) return null;
  return { owner: parts[0], repo: parts[1], branch: plain[1] || "" };
}

export const commandList = [
  ["gh", "Download a GitHub repository as a zip (/gh owner/repo [branch])"],
];

export async function registerHandlers(bot) {
  bot.command(["gh", "githubzip"], async (ctx) => {
    const parsed = parseRepoInput(String(ctx.payload || ""));
    if (!parsed || !/^[A-Za-z0-9_.-]+$/.test(parsed.owner) || !/^[A-Za-z0-9_.-]+$/.test(parsed.repo)) {
      await ctx.reply("Send a GitHub repo:\n/gh telegraf/telegraf\n/gh https://github.com/owner/repo/tree/branch\n/gh owner/repo branch");
      return;
    }
    if (parsed.branch && !/^[A-Za-z0-9_./-]{1,100}$/.test(parsed.branch)) { await ctx.reply("That branch name contains unsupported characters."); return; }
    await ctx.sendChatAction("upload_document").catch(() => {});
    let info;
    try {
      info = await getJson("https://api.github.com/repos/" + parsed.owner + "/" + parsed.repo, { headers: { "User-Agent": "TeleBotCreator-GitHubZip", Accept: "application/vnd.github+json" } }, 15000);
    } catch (error) {
      await ctx.reply("GitHub repo not found or GitHub is rate-limiting requests. Check the spelling: " + parsed.owner + "/" + parsed.repo);
      return;
    }
    const branch = parsed.branch || info.default_branch || "main";
    const zipUrl = "https://codeload.github.com/" + parsed.owner + "/" + parsed.repo + "/zip/refs/heads/" + branch.split("/").map(encodeURIComponent).join("/");
    try {
      const zip = await getBuffer(zipUrl, { headers: { "User-Agent": "TeleBotCreator-GitHubZip" } }, 60000);
      if (zip.buffer.length > 49 * 1024 * 1024) throw new Error("The zip is larger than Telegram's 50 MB bot upload limit.");
      const filename = (parsed.repo + "-" + branch.replace(/[^A-Za-z0-9._-]/g, "-")).slice(0, 60) + ".zip";
      const caption = "📦 <b>" + escapeHtml(info.full_name || parsed.owner + "/" + parsed.repo) + "</b>\n" + escapeHtml(String(info.description || "").slice(0, 180)) + "\nBranch: " + escapeHtml(branch) + " · " + formatBytes(zip.buffer.length) + (info.stargazers_count ? " · ⭐ " + info.stargazers_count : "");
      await ctx.replyWithDocument({ source: zip.buffer, filename }, { caption, parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("Could not download that zip (" + String(error.message || error).slice(0, 140) + "). Check the branch name or try a smaller repository.");
    }
  });
}
`,
};

const websiteCloner: TemplateDef = {
  id: "website-ui-cloner",
  name: "Website UI Cloner website to source code bot",
  description: "Clone any website's UI into downloadable source code.",
  price: 80,
  category: "Developer",
  tags: ["clone", "html", "css", "zip"],
  origin: "telebot",
  howItWorks: "Fetches the public HTML of a URL, downloads its linked stylesheets, inline-style <style> blocks, images and CSS background images, rewrites references to local relative paths, and packages everything into a zip with index.html and README.txt. Static HTML/CSS sites clone faithfully; JavaScript-rendered apps only capture their initial HTML shell.",
  commands: [
    { command: "clone", description: "Clone a website's HTML/CSS/images into a zip (/clone https://example.com)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { createZip, escapeHtml, getBuffer, hostOf, normalizeUrl } from "./kit.js";

const MAX_HTML = 3 * 1024 * 1024;
const MAX_ASSET = 4 * 1024 * 1024;
const MAX_ASSETS = 24;
const MAX_TOTAL = 24 * 1024 * 1024;

function safeName(url, fallback) {
  try {
    const u = new URL(url);
    const base = (u.pathname.split("/").pop() || fallback).replace(/[^A-Za-z0-9._-]/g, "_").slice(-50) || fallback;
    return base;
  } catch (error) { return fallback; }
}

function extFromType(type, fallback) {
  if (/css/i.test(type)) return ".css";
  if (/png/i.test(type)) return ".png";
  if (/webp/i.test(type)) return ".webp";
  if (/gif/i.test(type)) return ".gif";
  if (/svg/i.test(type)) return ".svg";
  if (/jpe?g/i.test(type)) return ".jpg";
  if (/font|woff/i.test(type)) return ".woff2";
  return fallback;
}

export const commandList = [
  ["clone", "Clone a public website's UI to a zip (/clone https://example.com)"],
];

export async function registerHandlers(bot) {
  bot.command(["clone", "cloneweb"], async (ctx) => {
    const url = normalizeUrl(String(ctx.payload || "").trim());
    if (!url) { await ctx.reply("Send the website URL:\n/clone https://example.com\nOnly publicly reachable HTML pages can be cloned."); return; }
    await ctx.sendChatAction("upload_document").catch(() => {});
    let htmlRes;
    try {
      htmlRes = await getBuffer(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; TeleBotCreatorCloner/1.0)" } }, 25000);
    } catch (error) {
      await ctx.reply("Could not reach that website (" + String(error.message || error).slice(0, 120) + ").");
      return;
    }
    const type = htmlRes.contentType || "";
    if (!/html|xml|text\/plain/i.test(type) && !/^\s*<!doctype html/i.test(htmlRes.buffer.toString("utf8", 0, 200))) {
      await ctx.reply("That URL did not return an HTML page (content-type: " + type + ").");
      return;
    }
    if (htmlRes.buffer.length > MAX_HTML) { await ctx.reply("That page's HTML is too large to clone (3 MB max)."); return; }
    let html = htmlRes.buffer.toString("utf8");
    const baseUrl = htmlRes.finalUrl || url;
    const files = [];
    let total = 0;
    const downloaded = new Map();
    let skipped = 0;

    async function grab(assetUrl, fallbackExt, prefix) {
      let absolute;
      try { absolute = new URL(assetUrl, baseUrl).href; } catch (error) { return null; }
      if (!/^https?:/i.test(absolute)) return null;
      if (downloaded.has(absolute)) return downloaded.get(absolute);
      if (downloaded.size >= MAX_ASSETS) { skipped += 1; return null; }
      try {
        const asset = await getBuffer(absolute, { headers: { "User-Agent": "Mozilla/5.0 (compatible; TeleBotCreatorCloner/1.0)" } }, 20000);
        if (asset.buffer.length > MAX_ASSET || total + asset.buffer.length > MAX_TOTAL) { skipped += 1; return null; }
        let ext = fallbackExt;
        const fromUrl = (() => { try { const p = new URL(absolute).pathname; const m = p.match(/(\.[A-Za-z0-9]{2,5})$/); return m ? m[1].toLowerCase() : ""; } catch (error) { return ""; } })();
        if (!fallbackExt) ext = extFromType(asset.contentType, fromUrl || ".bin");
        const local = "assets/" + prefix + "-" + String(downloaded.size + 1).padStart(2, "0") + (safeName(absolute, "file").includes(".") ? "" : "") + "-" + safeName(absolute, "file").slice(0, 36) + ext;
        const entry = { name: local, data: asset.buffer };
        files.push(entry);
        total += asset.buffer.length;
        downloaded.set(absolute, local);
        return local;
      } catch (error) {
        skipped += 1;
        return null;
      }
    }

    // 1. Stylesheets: replace <link rel=stylesheet> with inline <style> containing rewritten CSS.
    const linkRe = /<link\b[^>]*>/gi;
    const links = [...html.matchAll(linkRe)].map((m) => m[0]);
    for (const tag of links) {
      if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) continue;
      const hrefMatch = tag.match(/href\s*=\s*["']([^"']+)["']/i);
      if (!hrefMatch) continue;
      let cssUrl;
      try { cssUrl = new URL(hrefMatch[1], baseUrl).href; } catch (error) { continue; }
      if (downloaded.size >= MAX_ASSETS) break;
      try {
        const cssRes = await getBuffer(cssUrl, { headers: { "User-Agent": "Mozilla/5.0 (compatible; TeleBotCreatorCloner/1.0)" } }, 20000);
        if (cssRes.buffer.length > MAX_ASSET) continue;
        let css = cssRes.buffer.toString("utf8");
        downloaded.set(cssUrl, "inline-css");
        // Download CSS url(...) assets (background images, fonts).
        const urlRe = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
        const urls = [...new Set([...css.matchAll(urlRe)].map((m) => m[1]).filter((u) => !/^data:/i.test(u)))];
        for (const assetRef of urls) {
          const local = await grab(assetRef, "", "css");
          if (local) css = css.split(assetRef).join(local.replace("assets/", "../assets/"));
        }
        const safeCss = css.replace(/<\/style/gi, "<\\/style");
        html = html.replace(tag, "<style data-cloned-from=\"" + escapeHtml(cssUrl) + "\">\n" + safeCss + "\n</style>");
      } catch (error) { skipped += 1; }
    }

    // 2. Images referenced by <img src>, <source srcset> and poster attributes.
    const imgRe = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
    const imgMatches = [...html.matchAll(imgRe)];
    for (const match of imgMatches) {
      const ref = match[1];
      if (/^data:/i.test(ref)) continue;
      const local = await grab(ref, "", "img");
      if (local) html = html.replace(match[0], match[0].replace("src=\"" + ref + "\"", "src=\"" + local + "\"").replace("src='" + ref + "'", "src='" + local + "'"));
    }
    const srcRe = /\bsrc\s*=\s*["']([^"']+\.(?:png|jpe?g|gif|webp|svg)(?:\?[^"']*)?)["']/gi;
    const otherSrc = [...html.matchAll(srcRe)].filter((m) => !m[0].includes("assets/"));
    for (const match of otherSrc) {
      const ref = match[1];
      const local = await grab(ref, "", "img");
      if (local) html = html.replace(match[0], match[0].replace(ref, local));
    }

    // 3. Strip scripts that would break offline viewing, and annotate the clone.
    html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "<!-- script removed by TeleBot Creator cloner -->");
    const note = "<!-- Cloned from " + escapeHtml(baseUrl) + " by TeleBot Creator on " + new Date().toISOString() + " -->";
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, "<head$1>\n" + note) : note + "\n" + html;
    const readme = "Website UI clone\nSource: " + baseUrl + "\nCloned: " + new Date().toISOString() + "\n\nOpen index.html in a browser. CSS is inlined; images and fonts are under assets/.\nDynamic JavaScript behaviour is not copied. Respect the original site's terms and copyright when reusing assets.\n";
    const zip = createZip([{ name: "index.html", data: html }, { name: "README.txt", data: readme }, ...files]);
    const fileBase = (hostOf(baseUrl) || "website").replace(/[^A-Za-z0-9.-]/g, "_");
    await ctx.replyWithDocument({ source: zip, filename: fileBase + "-clone.zip" }, { caption: "🧬 <b>UI clone ready</b>\n" + escapeHtml(baseUrl) + "\n" + files.length + " asset(s) downloaded" + (skipped ? " · " + skipped + " skipped" : "") + " · zip " + (zip.length / 1024).toFixed(1) + " KB\nUnzip and open index.html.", parse_mode: "HTML" });
  });
}
`,
};

const apkDownloader: TemplateDef = {
  id: "apk-downloader",
  name: "APK DOWNLOADER Bot",
  description: "Download APK files for apps quickly and safely.",
  price: 10,
  category: "Downloaders",
  tags: ["apk", "fdroid", "android"],
  origin: "telebot",
  howItWorks: "Searches F-Droid's catalogue of open-source Android apps by name or package ID, resolves the recommended version, downloads the signed APK from F-Droid's official repository and uploads it to you. /apk <app name> searches; /apk <package.id> downloads directly.",
  commands: [
    { command: "apk", description: "Search F-Droid or download an app APK (/apk notes)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, formatBytes, getBuffer, getJson, getText } from "./kit.js";

async function searchApps(query) {
  const html = await getText("https://search.f-droid.org/?q=" + encodeURIComponent(query) + "&lang=en", { headers: { "User-Agent": "Mozilla/5.0 TeleBotCreator" } }, 20000);
  const items = [];
  const seen = new Set();
  const re = /<a[^>]+href="\/en\/packages\/([^/"]+)\/"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const pkg = m[1];
    if (seen.has(pkg)) continue;
    seen.add(pkg);
    const title = (m[2].match(/<div[^>]*class="[^"]*browse-name[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || m[2].match(/<h4[^>]*>([\s\S]*?)<\/h4>/i) || [null, m[2]])[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (title) items.push({ pkg, title: title.slice(0, 60) });
    if (items.length >= 8) break;
  }
  return items;
}

async function downloadApk(ctx, pkg) {
  if (!/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(pkg)) { await ctx.reply("That does not look like an Android package name (example: org.fdroid.fdroid)."); return; }
  await ctx.sendChatAction("upload_document").catch(() => {});
  let meta;
  try {
    meta = await getJson("https://f-droid.org/api/v1/packages/" + encodeURIComponent(pkg), {}, 15000);
  } catch (error) {
    await ctx.reply("F-Droid has no app with package " + pkg + ". Search by name with /apk notes.");
    return;
  }
  const versions = Array.isArray(meta.packages) ? meta.packages : [];
  const versionCode = meta.suggestedVersionCode || (versions[0] && versions[0].versionCode);
  const version = versions.find((v) => v.versionCode === versionCode) || versions[0] || {};
  if (!versionCode) { await ctx.reply("Could not find a downloadable version for " + pkg + " on F-Droid."); return; }
  const url = "https://f-droid.org/repo/" + pkg + "_" + versionCode + ".apk";
  try {
    const apk = await getBuffer(url, { headers: { "User-Agent": "TeleBotCreator-APK/1.0" } }, 90000);
    if (apk.buffer.length > 49 * 1024 * 1024) throw new Error("APK is larger than Telegram's 50 MB bot upload limit.");
    if (apk.buffer.length < 1000 || apk.buffer[0] !== 0x50 || apk.buffer[1] !== 0x4b) throw new Error("F-Droid did not return a valid APK archive");
    const filename = (pkg + "_" + (version.versionName || versionCode) + ".apk").replace(/[^A-Za-z0-9._-]/g, "_");
    await ctx.replyWithDocument({ source: apk.buffer, filename }, { caption: "📦 <b>" + escapeHtml(pkg) + "</b>\nVersion " + escapeHtml(String(version.versionName || versionCode)) + " (code " + versionCode + ")\n" + formatBytes(apk.buffer.length) + " · official F-Droid signed build\nSource: f-droid.org", parse_mode: "HTML" });
  } catch (error) {
    await ctx.reply("APK download failed: " + String(error.message || error).slice(0, 150));
  }
}

export const commandList = [
  ["apk", "Search F-Droid or download an APK (/apk notes or /apk org.fdroid.fdroid)"],
];

export async function registerHandlers(bot) {
  bot.command("apk", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Search F-Droid for an open-source Android app:\n/apk notes\nOr download directly by package name:\n/apk org.fdroid.fdroid"); return; }
    if (/^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(query) && !/\s/.test(query)) {
      await downloadApk(ctx, query);
      return;
    }
    await ctx.sendChatAction("typing").catch(() => {});
    let results;
    try { results = await searchApps(query); } catch (error) { await ctx.reply("F-Droid search is unavailable right now. Try again shortly."); return; }
    if (!results.length) { await ctx.reply("No F-Droid apps found for \"" + query + "\". Try a different name."); return; }
    await ctx.reply("<b>F-Droid results for \"" + escapeHtml(query) + "\"</b>\n\nTap an app to download its APK, or use /apk &lt;package&gt;.", {
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: results.map((item) => [{ text: item.title + " — " + item.pkg, callback_data: "apk:dl:" + item.pkg.slice(0, 50) }]) },
    });
  });

  bot.action(/^apk:dl:([A-Za-z0-9_.]+)$/, async (ctx) => {
    const pkg = ctx.match[1];
    await ctx.answerCbQuery("Fetching " + pkg + " from F-Droid...");
    await downloadApk(ctx, pkg);
  });
}
`,
};

const shazamBot: TemplateDef = {
  id: "shazam-song-finder",
  name: "Shazam Song Finder & Recognize Bot",
  description: "Recognize any song by sending an audio clip.",
  price: 100,
  category: "Audio",
  tags: ["shazam", "music", "recognition"],
  origin: "telebot",
  featured: true,
  dependencies: { "shazamio-api": "^1.0.0" },
  howItWorks: "Send or forward an audio file, voice note or audio document (8–30 seconds of music works best). The bot downloads it from Telegram, fingerprints it with the open-source shazamio-core WASM engine, queries Shazam and replies with title, artist, album, genre, cover art and links. /find <song or artist> returns iTunes previews and links.",
  commands: [
    { command: "shazam", description: "How to recognize a song from audio" },
    { command: "find", description: "Find a song by name or artist (/find Coldplay Yellow)" },
  ],
  commandsCode: String.raw`import shazam, { NoMatchesFoundError } from "shazamio-api";
import config from "./config.js";
import { cleanUser, displayName, downloadTelegramFile, escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("shazam", { history: {} });
store.history = store.history || {};

function pickMetadata(track) {
  const meta = {};
  for (const section of track.sections || []) {
    for (const item of section.metadata || []) {
      if (item && item.title && item.text && !meta[item.title]) meta[item.title] = item.text;
    }
  }
  return meta;
}

function trackText(track) {
  const meta = pickMetadata(track);
  const title = track.title || meta.Title || "Unknown title";
  const artist = track.subtitle || meta.Artist || "Unknown artist";
  const lines = ["🎵 <b>" + escapeHtml(title) + "</b>", "by <b>" + escapeHtml(artist) + "</b>"];
  if (meta.Album) lines.push("Album: " + escapeHtml(meta.Album));
  if (meta.Released) lines.push("Released: " + escapeHtml(meta.Released));
  if (meta.Genre) lines.push("Genre: " + escapeHtml(meta.Genre));
  const actions = (track.hub && track.hub.actions) || [];
  const links = actions.filter((a) => a && a.uri && /^https?:/i.test(a.uri)).slice(0, 3).map((a) => "• " + escapeHtml(a.name || "Listen") + ": " + escapeHtml(a.uri));
  if (links.length) lines.push("", ...links);
  return lines.join("\n");
}

async function recognizeBuffer(bot, ctx, fileId, label) {
  await ctx.sendChatAction("typing").catch(() => {});
  let audio;
  try {
    audio = await downloadTelegramFile(bot, fileId, 20 * 1024 * 1024);
  } catch (error) {
    await ctx.reply("Could not download that audio from Telegram: " + String(error.message || error).slice(0, 120));
    return;
  }
  if (audio.buffer.length < 2000) { await ctx.reply("That audio clip is too small to recognize. Send at least 8 seconds of music."); return; }
  const status = await ctx.reply("🎧 Listening" + (label ? " to " + escapeHtml(label) : "") + "... fingerprinting audio");
  try {
    const result = await shazam.recognize(audio.buffer);
    const track = result && result.track;
    if (!track) throw new NoMatchesFoundError();
    const cover = track.images && (track.images.coverart || track.images.coverarthq || track.images.background);
    const caption = trackText(track);
    await ctx.telegram.deleteMessage(ctx.chat.id, status.message_id).catch(() => {});
    if (cover && /^https?:/i.test(cover)) {
      await ctx.replyWithPhoto(cover, { caption, parse_mode: "HTML" });
    } else {
      await ctx.reply(caption, { parse_mode: "HTML" });
    }
    const user = cleanUser(ctx);
    store.history[user.id] = [{ title: track.title || "Unknown", artist: track.subtitle || "", at: new Date().toISOString() }, ...(store.history[user.id] || [])].slice(0, 15);
    store.save();
  } catch (error) {
    await ctx.telegram.deleteMessage(ctx.chat.id, status.message_id).catch(() => {});
    if (error instanceof NoMatchesFoundError || /no match/i.test(String(error && error.message))) {
      await ctx.reply("No match found. Try a clearer clip of 8–30 seconds with less background noise, or use /find <song name>.");
    } else {
      await ctx.reply("Song recognition is unavailable right now (" + String((error && error.message) || error).slice(0, 120) + "). Try again in a moment.");
    }
  }
}

export const commandList = [
  ["shazam", "How to recognize a song from an audio clip"],
  ["find", "Find a song by name or artist (/find Coldplay Yellow)"],
];

export async function registerHandlers(bot) {
  bot.command("shazam", async (ctx) => {
    await ctx.reply("<b>Shazam Song Finder</b>\n\nSend or forward an audio file, music voice note or audio document (mp3, m4a, ogg, wav, flac). About 8–30 seconds of the song works best — I fingerprint it and reply with the track details.\n\nWant to search by text instead? Use /find Coldplay Yellow", { parse_mode: "HTML" });
  });

  bot.command("find", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (query.length < 2) { await ctx.reply("Search for a song or artist:\n/find Coldplay Yellow"); return; }
    await ctx.sendChatAction("typing").catch(() => {});
    try {
      const data = await getJson("https://itunes.apple.com/search?term=" + encodeURIComponent(query) + "&entity=song&limit=3", {}, 15000);
      const results = (data && Array.isArray(data.results) ? data.results : []).filter((r) => r.trackName);
      if (!results.length) { await ctx.reply("No songs found for \"" + query + "\". Try another spelling or artist name."); return; }
      for (let i = 0; i < results.length; i += 1) {
        const r = results[i];
        const caption = "<b>" + escapeHtml(r.trackName) + "</b>\nby " + escapeHtml(r.artistName || "Unknown") + (r.collectionName ? "\nAlbum: " + escapeHtml(r.collectionName) : "") + (r.releaseDate ? "\nReleased: " + escapeHtml(String(r.releaseDate).slice(0, 10)) : "") + (r.trackViewUrl ? "\n" + escapeHtml(r.trackViewUrl) : "");
        if (i === 0 && r.artworkUrl100) {
          await ctx.replyWithPhoto(String(r.artworkUrl100).replace("100x100", "600x600"), { caption, parse_mode: "HTML" }).catch(async () => {
            await ctx.reply(caption, { parse_mode: "HTML" });
          });
        } else {
          await ctx.reply(caption, { parse_mode: "HTML" });
        }
        if (r.previewUrl) await ctx.replyWithAudio(r.previewUrl, { caption: escapeHtml(r.trackName + " — " + (r.artistName || "")).slice(0, 200) }).catch(() => {});
      }
    } catch (error) {
      await ctx.reply("Song search failed right now. Please try again in a moment.");
    }
  });

  async function handleAudio(ctx, next) {
    const msg = ctx.message;
    if (!msg) return next();
    const audio = msg.audio || msg.voice || (msg.document && /audio\/|\.(mp3|m4a|ogg|wav|flac)$/i.test((msg.document.mime_type || "") + " " + (msg.document.file_name || "")) ? msg.document : null);
    if (!audio) return next();
    // Commands sent as captions are handled elsewhere; plain audio triggers recognition.
    await recognizeBuffer(bot, ctx, audio.file_id, audio.title || audio.file_name || "");
  }
  bot.on("message", handleAudio);
}
`,
};

export const mediaTemplates: TemplateDef[] = [gifSearch, tiktokDownloader, aiImage, tts, nasaSatellite, githubToZip, websiteCloner, apkDownloader, shazamBot];
