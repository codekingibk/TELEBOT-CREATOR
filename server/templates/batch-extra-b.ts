import type { TemplateDef } from "./types.js";

/* -------------------------------------------------------------------------- */
/*  Book Search Bot                                                            */
/* -------------------------------------------------------------------------- */

const bookSearch: TemplateDef = {
  id: "book-search",
  name: "Book Search Bot",
  description: "Search millions of books on Open Library with covers, authors, years and summaries.",
  price: 0,
  category: "Reference",
  tags: ["books", "openlibrary", "search", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+book+search+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram book lookup bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Uses the keyless Open Library search API (openlibrary.org/search.json) and cover archive. /book query sends the best match with cover image, authors, first publish year, edition count, average rating and an Open Library link. /books query lists the top five matches with inline buttons; tapping a button fetches the work record from openlibrary.org/works/<id>.json and shows its description, subjects, first publish date and links. Handles missing covers, empty results and API errors cleanly.",
  commands: [
    { command: "book", description: "Find a book with cover and details (/book Dune)" },
    { command: "books", description: "List top 5 book matches with buttons (/books things fall apart)" },
  ],
  commandsCode: String.raw`import { escapeHtml, getJson } from "./kit.js";

const HEADERS = { "User-Agent": "TeleBotCreator/1.0 (https://telebot-creator.vercel.app)" };
const FIELDS = "key,title,author_name,first_publish_year,cover_i,edition_count,ratings_average,ratings_count,language";

async function searchBooks(query) {
  const url = "https://openlibrary.org/search.json?q=" + encodeURIComponent(query) + "&limit=5&fields=" + encodeURIComponent(FIELDS);
  const data = await getJson(url, { headers: HEADERS }, 18000);
  return Array.isArray(data && data.docs) ? data.docs : [];
}

function authorsOf(doc, max) {
  const list = Array.isArray(doc.author_name) ? doc.author_name : [];
  if (!list.length) return "Unknown author";
  const shown = list.slice(0, max || 3).join(", ");
  return list.length > (max || 3) ? shown + " and " + (list.length - (max || 3)) + " more" : shown;
}

function coverUrl(doc) { return doc.cover_i ? "https://covers.openlibrary.org/b/id/" + doc.cover_i + "-L.jpg" : ""; }
function workLink(key) { return "https://openlibrary.org" + String(key || ""); }
function workIdOf(key) { return String(key || "").replace(/^\/works\//, ""); }

function descriptionOf(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value.value || "");
}

function topBookText(doc) {
  const lines = ["📚 <b>" + escapeHtml(doc.title || "Untitled") + "</b>", ""];
  lines.push("✍️ " + escapeHtml(authorsOf(doc, 4)));
  const facts = [];
  if (doc.first_publish_year) facts.push("First published: " + doc.first_publish_year);
  if (doc.edition_count) facts.push(doc.edition_count + " edition" + (doc.edition_count === 1 ? "" : "s"));
  if (typeof doc.ratings_average === "number" && doc.ratings_count) facts.push("★ " + doc.ratings_average.toFixed(2) + " (" + doc.ratings_count + " ratings)");
  if (Array.isArray(doc.language) && doc.language.length) facts.push("Languages: " + doc.language.slice(0, 4).join(", "));
  if (facts.length) lines.push(...facts.map((fact) => "• " + escapeHtml(fact)));
  const link = workLink(doc.key);
  if (doc.key) lines.push("", "🔗 " + link);
  lines.push("", "<i>Send /books " + escapeHtml(String(doc.title || "").slice(0, 60)) + " to browse more matches.</i>");
  return lines.join("\n");
}

export const commandList = [
  ["book", "Find a book with cover and details (/book Dune)"],
  ["books", "List top 5 book matches with buttons (/books things fall apart)"],
];

export async function registerHandlers(bot) {
  bot.command("book", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Usage: /book TITLE OR AUTHOR\nExamples: /book Dune · /book Chinua Achebe\nUse /books query to browse five matches."); return; }
    let docs;
    try {
      docs = await searchBooks(query);
    } catch (error) {
      await ctx.reply("Open Library search failed right now (" + String(error.message || error).slice(0, 120) + "). Try again in a moment.");
      return;
    }
    if (!docs.length) { await ctx.reply("No books found for \"" + query + "\". Try a shorter title or the author's name."); return; }
    const doc = docs[0];
    const text = topBookText(doc);
    const cover = coverUrl(doc);
    if (cover) {
      try {
        if (text.length <= 1024) {
          await ctx.replyWithPhoto(cover, { caption: text, parse_mode: "HTML" });
        } else {
          await ctx.replyWithPhoto(cover);
          await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
        }
        return;
      } catch (error) {
        // Fall back to a text reply when the cover cannot be sent.
      }
    }
    await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("books", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Usage: /books TITLE OR AUTHOR\nExample: /books things fall apart"); return; }
    let docs;
    try {
      docs = await searchBooks(query);
    } catch (error) {
      await ctx.reply("Open Library search failed right now. Try again in a moment.");
      return;
    }
    if (!docs.length) { await ctx.reply("No books found for \"" + query + "\". Try a shorter title or the author's name."); return; }
    const lines = ["🔎 <b>Book results for \"" + escapeHtml(query) + "\"</b>", ""];
    const rows = [];
    docs.forEach((doc, index) => {
      const year = doc.first_publish_year ? " (" + doc.first_publish_year + ")" : "";
      lines.push((index + 1) + ". <b>" + escapeHtml(doc.title || "Untitled") + "</b>" + year + " — " + escapeHtml(authorsOf(doc, 2)));
      const id = workIdOf(doc.key);
      if (id) rows.push([{ text: (index + 1) + ". " + String(doc.title || "Untitled").slice(0, 40), callback_data: "bk:" + id.slice(0, 40) }]);
    });
    lines.push("", "Tap a button for the summary, subjects and links.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: rows.length ? { inline_keyboard: rows } : undefined, link_preview_options: { is_disabled: true } });
  });

  bot.action(/^bk:([A-Za-z0-9]+)$/, async (ctx) => {
    const id = ctx.match[1];
    if (!/^OL[A-Za-z0-9]+W$/.test(id)) { await ctx.answerCbQuery("Unknown book id.", { show_alert: true }); return; }
    await ctx.answerCbQuery("Loading book details…");
    try {
      const work = await getJson("https://openlibrary.org/works/" + encodeURIComponent(id) + ".json", { headers: HEADERS }, 15000);
      const lines = ["📖 <b>" + escapeHtml(work.title || "Untitled") + "</b>", ""];
      const description = descriptionOf(work.description).replace(/\s+/g, " ").trim();
      if (description) lines.push(escapeHtml(description.slice(0, 650)) + (description.length > 650 ? "…" : ""), "");
      if (work.first_publish_date) lines.push("📅 First published: " + escapeHtml(work.first_publish_date));
      const subjects = Array.isArray(work.subjects) ? work.subjects.slice(0, 8) : [];
      if (subjects.length) lines.push("🏷 Subjects: " + escapeHtml(subjects.join(", ")));
      const places = Array.isArray(work.subject_places) ? work.subject_places.slice(0, 5) : [];
      if (places.length) lines.push("📍 Places: " + escapeHtml(places.join(", ")));
      const links = Array.isArray(work.links) ? work.links.slice(0, 3) : [];
      links.forEach((entry) => { if (entry && entry.url) lines.push("🔗 " + escapeHtml(entry.title || "Related link") + ": " + escapeHtml(entry.url)); });
      lines.push("", "🔗 https://openlibrary.org/works/" + id);
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not load that book's details right now. Try searching again with /book.");
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Timezone Info Bot                                                          */
/* -------------------------------------------------------------------------- */

const timezoneInfo: TemplateDef = {
  id: "timezone-info",
  name: "Timezone Info Bot",
  description: "Check the current time anywhere and convert times between cities and time zones.",
  price: 0,
  category: "Utilities",
  tags: ["time", "timezone", "converter", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+timezone+converter+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram timezone bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Uses the IANA time zone database built into Node.js (Intl) — no external time API, so it keeps working when other services are down and respects daylight saving automatically. /time London shows the local date, time and UTC offset for 75+ major cities or any IANA zone like Europe/Berlin. /timezones [filter] lists supported cities. /timeconvert 14:30 London to Tokyo converts a wall-clock time between two zones using real offset maths, reporting the source time, target time and UTC instant. Unknown places get a clear hint to use an IANA zone name.",
  commands: [
    { command: "time", description: "Current time in a city or zone (/time Tokyo or /time Europe/Paris)" },
    { command: "timezones", description: "List supported cities and zones (/timezones europe)" },
    { command: "timeconvert", description: "Convert a time between zones (/timeconvert 14:30 London to Tokyo)" },
  ],
  commandsCode: String.raw`import { escapeHtml } from "./kit.js";

const CITY_ZONES = {
  london: "Europe/London", paris: "Europe/Paris", berlin: "Europe/Berlin", madrid: "Europe/Madrid", rome: "Europe/Rome", amsterdam: "Europe/Amsterdam", brussels: "Europe/Brussels", zurich: "Europe/Zurich", stockholm: "Europe/Stockholm", oslo: "Europe/Oslo", copenhagen: "Europe/Copenhagen", helsinki: "Europe/Helsinki", warsaw: "Europe/Warsaw", prague: "Europe/Prague", vienna: "Europe/Vienna", athens: "Europe/Athens", istanbul: "Europe/Istanbul", moscow: "Europe/Moscow", kyiv: "Europe/Kyiv", lisbon: "Europe/Lisbon", dublin: "Europe/Dublin",
  lagos: "Africa/Lagos", abuja: "Africa/Lagos", accra: "Africa/Accra", nairobi: "Africa/Nairobi", johannesburg: "Africa/Johannesburg", "cape town": "Africa/Johannesburg", cairo: "Africa/Cairo", casablanca: "Africa/Casablanca", addis: "Africa/Addis_Ababa", "addis ababa": "Africa/Addis_Ababa", khartoum: "Africa/Khartoum", algiers: "Africa/Algiers", tunis: "Africa/Tunis", kampala: "Africa/Kampala", kigali: "Africa/Kigali", "dar es salaam": "Africa/Dar_es_Salaam", dakar: "Africa/Dakar", abidjan: "Africa/Abidjan",
  dubai: "Asia/Dubai", "abu dhabi": "Asia/Dubai", riyadh: "Asia/Riyadh", doha: "Asia/Qatar", kuwait: "Asia/Kuwait", "tel aviv": "Asia/Jerusalem", jerusalem: "Asia/Jerusalem", baghdad: "Asia/Baghdad", tehran: "Asia/Tehran", karachi: "Asia/Karachi", lahore: "Asia/Karachi", delhi: "Asia/Kolkata", "new delhi": "Asia/Kolkata", mumbai: "Asia/Kolkata", kolkata: "Asia/Kolkata", bengaluru: "Asia/Kolkata", chennai: "Asia/Kolkata", dhaka: "Asia/Dhaka", kathmandu: "Asia/Kathmandu", colombo: "Asia/Colombo", bangkok: "Asia/Bangkok", jakarta: "Asia/Jakarta", singapore: "Asia/Singapore", "kuala lumpur": "Asia/Kuala_Lumpur", manila: "Asia/Manila", hanoi: "Asia/Ho_Chi_Minh", "ho chi minh": "Asia/Ho_Chi_Minh", "hong kong": "Asia/Hong_Kong", shanghai: "Asia/Shanghai", beijing: "Asia/Shanghai", taipei: "Asia/Taipei", seoul: "Asia/Seoul", tokyo: "Asia/Tokyo", osaka: "Asia/Tokyo",
  sydney: "Australia/Sydney", melbourne: "Australia/Melbourne", brisbane: "Australia/Brisbane", perth: "Australia/Perth", adelaide: "Australia/Adelaide", auckland: "Pacific/Auckland", honolulu: "Pacific/Honolulu", fiji: "Pacific/Fiji",
  anchorage: "America/Anchorage", "los angeles": "America/Los_Angeles", "san francisco": "America/Los_Angeles", seattle: "America/Los_Angeles", vancouver: "America/Vancouver", denver: "America/Denver", phoenix: "America/Phoenix", chicago: "America/Chicago", dallas: "America/Chicago", houston: "America/Chicago", "mexico city": "America/Mexico_City", toronto: "America/Toronto", "new york": "America/New_York", newyork: "America/New_York", washington: "America/New_York", miami: "America/New_York", atlanta: "America/New_York", boston: "America/New_York", bogota: "America/Bogota", lima: "America/Lima", santiago: "America/Santiago", "buenos aires": "America/Argentina/Buenos_Aires", "sao paulo": "America/Sao_Paulo", rio: "America/Sao_Paulo", "rio de janeiro": "America/Sao_Paulo", caracas: "America/Caracas", havana: "America/Havana", utc: "UTC", gmt: "UTC",
};

let zoneList = null;
function supportedZones() {
  if (zoneList) return zoneList;
  try { zoneList = Intl.supportedValuesOf("timeZone"); } catch (error) { zoneList = ["UTC", "Europe/London", "Europe/Paris", "Africa/Lagos", "Africa/Nairobi", "Africa/Johannesburg", "Africa/Cairo", "Asia/Dubai", "Asia/Kolkata", "Asia/Shanghai", "Asia/Tokyo", "Asia/Singapore", "Australia/Sydney", "Pacific/Auckland", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Sao_Paulo"]; }
  return zoneList;
}

function resolveZone(raw) {
  const cleaned = String(raw || "").trim().replace(/\s+/g, " ");
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (CITY_ZONES[lower]) return CITY_ZONES[lower];
  const zones = supportedZones();
  const direct = zones.find((zone) => zone.toLowerCase() === lower || zone.toLowerCase().replace(/_/g, " ") === lower);
  if (direct) return direct;
  const aliased = zones.find((zone) => zone.toLowerCase().split("/").pop().replace(/_/g, " ") === lower);
  return aliased || null;
}

function pad(value) { return String(value).padStart(2, "0"); }

function partsOf(date, zone) {
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", weekday: "short" });
  const parts = {};
  formatter.formatToParts(date).forEach((part) => { parts[part.type] = part.value; });
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour) % 24, minute: Number(parts.minute), second: Number(parts.second), weekday: parts.weekday || "" };
}

function offsetMinutes(date, zone) {
  const parts = partsOf(date, zone);
  const wallAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const actual = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((wallAsUtc - actual) / 60000);
}

function offsetText(minutes) {
  const sign = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  return "UTC" + sign + pad(Math.floor(abs / 60)) + ":" + pad(abs % 60);
}

function dateText(date, zone) {
  const parts = partsOf(date, zone);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return parts.weekday + ", " + parts.day + " " + months[parts.month - 1] + " " + parts.year;
}

function fullTime(date, zone) {
  const parts = partsOf(date, zone);
  return pad(parts.hour) + ":" + pad(parts.minute) + ":" + pad(parts.second);
}

function zoneLine(date, zone) {
  return "<b>" + escapeHtml(zone) + "</b>\n🕒 " + fullTime(date, zone) + " (" + offsetText(offsetMinutes(date, zone)) + ")\n📅 " + escapeHtml(dateText(date, zone));
}

function wallToUtc(year, month, day, hour, minute, zone) {
  const target = Date.UTC(year, month - 1, day, hour, minute, 0);
  let stamp = target - offsetMinutes(new Date(target), zone) * 60000;
  stamp = target - offsetMinutes(new Date(stamp), zone) * 60000;
  return new Date(stamp);
}

const USAGE_TIME = "Usage: /time PLACE\nExamples: /time Tokyo · /time New York · /time Europe/Paris · /time (no place shows UTC and server time)\nSee supported cities with /timezones.";

export const commandList = [
  ["time", "Current time in a city or zone (/time Tokyo or /time Europe/Paris)"],
  ["timezones", "List supported cities and zones (/timezones europe)"],
  ["timeconvert", "Convert a time between zones (/timeconvert 14:30 London to Tokyo)"],
];

export async function registerHandlers(bot) {
  bot.command("time", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    const now = new Date();
    if (!raw) {
      let serverZone = "UTC";
      try { serverZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (error) { serverZone = "UTC"; }
      const lines = ["🕰 <b>Current time</b>", "", zoneLine(now, "UTC")];
      if (serverZone !== "UTC" && resolveZone(serverZone)) lines.push("", zoneLine(now, serverZone));
      lines.push("", "Ask for any city: /time Lagos · /time London · /time Tokyo", "Or convert times: /timeconvert 14:30 London to Tokyo");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }
    const zone = resolveZone(raw);
    if (!zone) {
      await ctx.reply("Unknown city or time zone \"" + escapeHtml(raw) + "\".\nSend /timezones to list supported cities, or use an IANA zone name like Europe/Berlin or America/Toronto.");
      return;
    }
    const lines = ["🕰 <b>Time in " + escapeHtml(raw) + "</b>", "", zoneLine(now, zone), "", "<i>Daylight saving is applied automatically from the IANA time zone database.</i>"];
    try {
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not format that time zone. Try an IANA name like Europe/Paris.");
    }
  });

  bot.command("timezones", async (ctx) => {
    const filter = String(ctx.payload || "").trim().toLowerCase();
    const pairs = [];
    const seen = new Set();
    Object.keys(CITY_ZONES).sort().forEach((city) => {
      const zone = CITY_ZONES[city];
      if (seen.has(city)) return;
      seen.add(city);
      pairs.push({ city: city, zone: zone });
    });
    const filtered = filter ? pairs.filter((pair) => pair.city.includes(filter) || pair.zone.toLowerCase().includes(filter)) : pairs;
    if (!filtered.length) { await ctx.reply("No supported city matches \"" + escapeHtml(filter) + "\". You can still use any IANA zone like Europe/Berlin or America/Toronto."); return; }
    const shown = filtered.slice(0, 80);
    const lines = ["🌍 <b>Supported cities" + (filter ? " matching \"" + escapeHtml(filter) + "\"" : "") + "</b>", ""];
    shown.forEach((pair) => lines.push(pair.city.replace(/\b[a-z]/g, (ch) => ch.toUpperCase()) + " — " + pair.zone));
    if (filtered.length > shown.length) lines.push("", "… and " + (filtered.length - shown.length) + " more. Add a filter, e.g. /timezones asia");
    lines.push("", "Any IANA zone name also works: /time Europe/Berlin");
    const text = lines.join("\n");
    if (text.length <= 3900) await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    else {
      await ctx.reply(text.slice(0, 3800), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      await ctx.reply(text.slice(3800), { parse_mode: "HTML" });
    }
  });

  bot.command("timeconvert", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /timeconvert HH:MM FROM to TO\nExamples: /timeconvert 14:30 London to Tokyo · /timeconvert 09:00 New York to Lagos"); return; }
    const match = /^(\d{1,2}):(\d{2})\s+(.+?)\s+(?:to|in|into|→|->)\s+(.+)$/i.exec(raw);
    if (!match) { await ctx.reply("Could not read that. Use 24-hour time and the word \"to\":\n/timeconvert 14:30 London to Tokyo"); return; }
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) { await ctx.reply("Time must be in 24-hour format: 00:00 to 23:59. Example: /timeconvert 14:30 London to Tokyo"); return; }
    const fromZone = resolveZone(match[3]);
    const toZone = resolveZone(match[4]);
    if (!fromZone || !toZone) {
      const bad = !fromZone ? match[3] : match[4];
      await ctx.reply("Unknown city or time zone \"" + escapeHtml(String(bad).trim()) + "\". Send /timezones for supported cities, or use an IANA name like Europe/Paris.");
      return;
    }
    const now = new Date();
    const sourceParts = partsOf(now, fromZone);
    const instant = wallToUtc(sourceParts.year, sourceParts.month, sourceParts.day, hour, minute, fromZone);
    const target = partsOf(instant, toZone);
    const sourceLabel = pad(hour) + ":" + pad(minute);
    const targetLabel = pad(target.hour) + ":" + pad(target.minute);
    const lines = [
      "🔄 <b>Time conversion</b>",
      "",
      "<b>" + escapeHtml(sourceLabel) + "</b> " + escapeHtml(match[3].trim()) + " (" + escapeHtml(fromZone) + ", " + offsetText(offsetMinutes(instant, fromZone)) + ")",
      "= <b>" + escapeHtml(targetLabel) + "</b> " + escapeHtml(match[4].trim()) + " (" + escapeHtml(toZone) + ", " + offsetText(offsetMinutes(instant, toZone)) + ")",
      "",
      "📅 " + escapeHtml(dateText(instant, toZone)) + " in " + escapeHtml(match[4].trim()),
      "🌐 UTC: " + fullTime(instant, "UTC") + " · " + escapeHtml(dateText(instant, "UTC")),
      "",
      "<i>Based on today's date and daylight-saving rules in both zones.</i>",
    ];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Rock Paper Scissors Bot                                                    */
/* -------------------------------------------------------------------------- */

const rockPaperScissors: TemplateDef = {
  id: "rock-paper-scissors",
  name: "Rock Paper Scissors Bot",
  description: "Play Rock Paper Scissors against the bot with inline buttons and track your win record.",
  price: 0,
  category: "Games",
  tags: ["game", "rps", "inline", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+rock+paper+scissors+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram Rock Paper Scissors bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Send /rps to get three inline buttons: 🪨 Rock, 📄 Paper and ✂️ Scissors. The bot picks its move with crypto.randomInt, answers your tap with the round result, updates the message with the score and keeps the buttons so you can play again immediately. Wins, losses and draws are stored per user in data/rps.json, and /rpsstats shows your record and win rate. Works in private chats and groups.",
  commands: [
    { command: "rps", description: "Start a Rock Paper Scissors round with buttons" },
    { command: "rpsstats", description: "Show your Rock Paper Scissors record" },
  ],
  commandsCode: String.raw`import { randomInt } from "node:crypto";
import { cleanUser, loadStore } from "./kit.js";

const store = loadStore("rps", { users: {} });
store.users = store.users || {};
const MOVES = ["rock", "paper", "scissors"];
const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
const EMOJI = { rock: "🪨", paper: "📄", scissors: "✂️" };
const LABEL = { rock: "Rock", paper: "Paper", scissors: "Scissors" };

function statsFor(id) {
  if (!store.users[id]) store.users[id] = { wins: 0, losses: 0, draws: 0 };
  const stats = store.users[id];
  stats.wins = Number(stats.wins) || 0;
  stats.losses = Number(stats.losses) || 0;
  stats.draws = Number(stats.draws) || 0;
  return stats;
}

function keyboard() {
  return { inline_keyboard: [[
    { text: "🪨 Rock", callback_data: "rps:rock" },
    { text: "📄 Paper", callback_data: "rps:paper" },
    { text: "✂️ Scissors", callback_data: "rps:scissors" },
  ]] };
}

function boardText(headline, stats) {
  const total = stats.wins + stats.losses + stats.draws;
  const rate = total ? Math.round((stats.wins / total) * 100) : 0;
  return headline + "\n\n📊 <b>Your record</b>\n✅ " + stats.wins + " wins · ❌ " + stats.losses + " losses · 🤝 " + stats.draws + " draws" + (total ? " (" + rate + "% wins)" : "") + "\n\nChoose your next move:";
}

export const commandList = [
  ["rps", "Start a Rock Paper Scissors round with buttons"],
  ["rpsstats", "Show your Rock Paper Scissors record"],
];

export async function registerHandlers(bot) {
  bot.command("rps", async (ctx) => {
    const user = cleanUser(ctx);
    const stats = statsFor(user.id);
    const total = stats.wins + stats.losses + stats.draws;
    const intro = total ? "🪨📄✂️ <b>Rock Paper Scissors</b>\n\nPick your move — first to tap plays against the bot." : "🪨📄✂️ <b>Rock Paper Scissors</b>\n\nPick your move. The bot chooses at random — can you beat it?";
    await ctx.reply(boardText(intro, stats), { parse_mode: "HTML", reply_markup: keyboard() });
  });

  bot.command("rpsstats", async (ctx) => {
    const user = cleanUser(ctx);
    const stats = statsFor(user.id);
    const total = stats.wins + stats.losses + stats.draws;
    if (!total) { await ctx.reply("You have not played Rock Paper Scissors yet. Start with /rps!"); return; }
    const rate = Math.round((stats.wins / total) * 100);
    await ctx.reply("🪨📄✂️ <b>Your Rock Paper Scissors record</b>\n\nGames: " + total + "\n✅ Wins: " + stats.wins + "\n❌ Losses: " + stats.losses + "\n🤝 Draws: " + stats.draws + "\n🏆 Win rate: " + rate + "%\n\nPlay again with /rps.", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.action(/^rps:(rock|paper|scissors)$/, async (ctx) => {
    const user = cleanUser(ctx);
    const player = ctx.match[1];
    const botMove = MOVES[randomInt(0, 3)];
    const stats = statsFor(user.id);
    let headline;
    if (player === botMove) {
      stats.draws += 1;
      headline = "🤝 <b>Draw!</b>\nYou played " + EMOJI[player] + " " + LABEL[player] + " and the bot played " + EMOJI[botMove] + " " + LABEL[botMove] + ".";
    } else if (BEATS[player] === botMove) {
      stats.wins += 1;
      headline = "🎉 <b>You win!</b>\nYou played " + EMOJI[player] + " " + LABEL[player] + " and the bot played " + EMOJI[botMove] + " " + LABEL[botMove] + ".";
    } else {
      stats.losses += 1;
      headline = "😅 <b>Bot wins!</b>\nYou played " + EMOJI[player] + " " + LABEL[player] + " and the bot played " + EMOJI[botMove] + " " + LABEL[botMove] + ".";
    }
    store.save();
    const text = boardText(headline, stats);
    await ctx.answerCbQuery(player === botMove ? "Draw!" : BEATS[player] === botMove ? "You win!" : "Bot wins!");
    try {
      await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: keyboard() });
    } catch (error) {
      await ctx.reply(text, { parse_mode: "HTML", reply_markup: keyboard() }).catch(() => {});
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Quote & Zen Bot                                                            */
/* -------------------------------------------------------------------------- */

const quoteZen: TemplateDef = {
  id: "quote-zen",
  name: "Quote & Zen Bot",
  description: "Get random quotes, the quote of the day and short practical advice whenever you need a nudge.",
  price: 0,
  category: "Fun",
  tags: ["quotes", "advice", "inspiration", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+quote+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram quote and advice bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Pulls live content from two keyless services: ZenQuotes (api/random and api/today) for quotes and Advice Slip (adviceslip.com/advice) for practical advice. /quote and /advice include an \"Another\" button that fetches a fresh result and edits the message in place. /quoteoftheday shows today's featured quote. ZenQuotes limits free traffic to 5 requests per 30 seconds per IP — if it answers 429 the bot says so plainly instead of failing silently.",
  commands: [
    { command: "quote", description: "Get a random quote with an Another button" },
    { command: "quoteoftheday", description: "Show today's featured quote" },
    { command: "advice", description: "Get a random piece of advice with an Another button" },
  ],
  commandsCode: String.raw`import { escapeHtml, getJson } from "./kit.js";

function quoteKeyboard() { return { inline_keyboard: [[{ text: "🔁 Another quote", callback_data: "qz:quote" }, { text: "💡 Advice", callback_data: "qz:advice" }]] }; }
function adviceKeyboard() { return { inline_keyboard: [[{ text: "🔁 Another advice", callback_data: "qz:advice" }, { text: "💬 Quote", callback_data: "qz:quote" }]] }; }

function cleanQuote(text) { return String(text || "").replace(/\r/g, "").trim(); }

async function randomQuote() {
  const data = await getJson("https://zenquotes.io/api/random", {}, 15000);
  const entry = Array.isArray(data) ? data[0] : data;
  if (!entry || !entry.q) throw new Error("The quote service returned an empty response.");
  return { text: cleanQuote(entry.q), author: cleanQuote(entry.a || "Unknown") };
}

async function todayQuote() {
  const data = await getJson("https://zenquotes.io/api/today", {}, 15000);
  const entry = Array.isArray(data) ? data[0] : data;
  if (!entry || !entry.q) throw new Error("The quote service returned an empty response.");
  return { text: cleanQuote(entry.q), author: cleanQuote(entry.a || "Unknown") };
}

async function randomAdvice() {
  const data = await getJson("https://api.adviceslip.com/advice", {}, 15000);
  const slip = data && data.slip;
  if (!slip || !slip.advice) throw new Error("The advice service returned an empty response.");
  return { id: Number(slip.id) || 0, text: cleanQuote(slip.advice) };
}

function quoteText(quote, title) {
  return (title || "💬 <b>Quote</b>") + "\n\n“" + escapeHtml(quote.text) + "”\n\n— <b>" + escapeHtml(quote.author) + "</b>";
}

function adviceText(advice, title) {
  return (title || "💡 <b>Advice</b>") + "\n\n" + escapeHtml(advice.text) + (advice.id ? "\n\n<i>Advice Slip #" + advice.id + "</i>" : "");
}

function friendlyError(error) {
  const message = String((error && error.message) || error || "");
  if (message.includes("429")) return "The quote service is rate-limited right now (it allows 5 requests per 30 seconds). Wait about 30 seconds and try again.";
  return "The service is unavailable right now (" + message.slice(0, 120) + "). Try again in a moment.";
}

export const commandList = [
  ["quote", "Get a random quote with an Another button"],
  ["quoteoftheday", "Show today's featured quote"],
  ["advice", "Get a random piece of advice with an Another button"],
];

export async function registerHandlers(bot) {
  bot.command("quote", async (ctx) => {
    try {
      const quote = await randomQuote();
      await ctx.reply(quoteText(quote, "💬 <b>Random quote</b>"), { parse_mode: "HTML", reply_markup: quoteKeyboard(), link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply(friendlyError(error));
    }
  });

  bot.command("quoteoftheday", async (ctx) => {
    try {
      const quote = await todayQuote();
      await ctx.reply(quoteText(quote, "🌅 <b>Quote of the day</b>"), { parse_mode: "HTML", reply_markup: quoteKeyboard(), link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply(friendlyError(error));
    }
  });

  bot.command("advice", async (ctx) => {
    try {
      const advice = await randomAdvice();
      await ctx.reply(adviceText(advice, "💡 <b>Random advice</b>"), { parse_mode: "HTML", reply_markup: adviceKeyboard(), link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("The advice service is unavailable right now. Try again in a moment.");
    }
  });

  bot.action(/^qz:(quote|advice)$/, async (ctx) => {
    const kind = ctx.match[1];
    await ctx.answerCbQuery(kind === "quote" ? "Fetching a fresh quote…" : "Fetching fresh advice…").catch(() => {});
    try {
      if (kind === "quote") {
        const quote = await randomQuote();
        const text = quoteText(quote, "💬 <b>Random quote</b>");
        await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: quoteKeyboard(), link_preview_options: { is_disabled: true } }).catch(() => ctx.reply(text, { parse_mode: "HTML", reply_markup: quoteKeyboard() }));
      } else {
        const advice = await randomAdvice();
        const text = adviceText(advice, "💡 <b>Random advice</b>");
        await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: adviceKeyboard(), link_preview_options: { is_disabled: true } }).catch(() => ctx.reply(text, { parse_mode: "HTML", reply_markup: adviceKeyboard() }));
      }
    } catch (error) {
      const text = friendlyError(error);
      await ctx.editMessageText(text).catch(() => ctx.reply(text).catch(() => {}));
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  RSS Feed Reader Bot                                                        */
/* -------------------------------------------------------------------------- */

const rssFeed: TemplateDef = {
  id: "rss-feed",
  name: "RSS Feed Reader Bot",
  description: "Subscribe to any RSS or Atom feed and get new posts delivered straight to Telegram.",
  price: 0,
  category: "Utilities",
  tags: ["rss", "atom", "news", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+rss+feed+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram RSS bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Includes its own RSS 2.0 and Atom XML parser (no third-party service): /rss add URL validates the feed, saves the title and remembers the newest item so you are not spammed with old posts. A background task checks every subscribed feed every 5 minutes (configurable via pollMinutes in config.js, up to 50 feeds per tick) and DMs you when new entries appear, up to five per update. /rss list shows subscriptions, /rss read ID fetches the latest 8 items, /rss remove ID unsubscribes and /rsslatest URL previews any feed without subscribing. Each user can keep up to 20 feeds.",
  commands: [{ command: "rss", description: "Manage feeds (/rss add URL · list · read ID · remove ID)" }],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, escapeHtml, fetchWithTimeout, loadStore, normalizeUrl } from "./kit.js";

const store = loadStore("rss", { users: {} });
store.users = store.users || {};
const MAX_SUBS = 20;
const HEADERS = {
  "User-Agent": "TeleBotCreator-RSS/1.0 (+https://telebot-creator.vercel.app)",
  Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.1",
};

function decodeXml(value) {
  return String(value == null ? "" : value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (match, hex) => { try { return String.fromCodePoint(parseInt(hex, 16)); } catch (error) { return ""; } })
    .replace(/&#(\d+);/g, (match, num) => { try { return String.fromCodePoint(Number(num)); } catch (error) { return ""; } })
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function stripHtml(value) {
  return decodeXml(String(value || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function firstTag(xml, tag) {
  const re = new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + ">", "i");
  const match = re.exec(xml);
  return match ? match[1] : "";
}

function attrOf(tag, name) {
  const re = new RegExp("\\b" + name + "\\s*=\\s*\"([^\"]*)\"", "i");
  const match = re.exec(tag);
  return match ? decodeXml(match[1]).trim() : "";
}

function parseFeed(xml) {
  const source = String(xml || "").slice(0, 2000000);
  const channel = firstTag(source, "channel");
  let feedTitle = stripHtml(firstTag(channel || source, "title"));
  const items = [];
  let match;
  const rssRe = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  while ((match = rssRe.exec(source)) && items.length < 30) {
    const block = match[1];
    const title = stripHtml(firstTag(block, "title")) || "(untitled)";
    let link = decodeXml(firstTag(block, "link")).trim();
    if (!link) link = stripHtml(firstTag(block, "guid"));
    if (!/^https?:\/\//i.test(link)) link = "";
    const guid = stripHtml(firstTag(block, "guid")) || link || title;
    const published = stripHtml(firstTag(block, "pubDate") || firstTag(block, "dc:date") || firstTag(block, "published") || firstTag(block, "updated"));
    const summary = stripHtml(firstTag(block, "description") || firstTag(block, "content:encoded") || firstTag(block, "summary")).slice(0, 280);
    items.push({ key: guid, title: title, link: link, published: published, summary: summary });
  }
  if (!items.length) {
    const atomRe = /<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi;
    while ((match = atomRe.exec(source)) && items.length < 30) {
      const block = match[1];
      const title = stripHtml(firstTag(block, "title")) || "(untitled)";
      let link = "";
      const linkTags = block.match(/<link\b[^>]*>/gi) || [];
      for (const tag of linkTags) {
        const href = attrOf(tag, "href");
        const rel = attrOf(tag, "rel");
        if (href && (!rel || rel === "alternate")) { link = href; break; }
      }
      if (!/^https?:\/\//i.test(link)) link = "";
      const guid = stripHtml(firstTag(block, "id")) || link || title;
      const published = stripHtml(firstTag(block, "published") || firstTag(block, "updated"));
      const summary = stripHtml(firstTag(block, "summary") || firstTag(block, "content")).slice(0, 280);
      items.push({ key: guid, title: title, link: link, published: published, summary: summary });
    }
  }
  if (!items.length) throw new Error("No RSS or Atom items found at that URL.");
  if (!feedTitle) feedTitle = stripHtml(firstTag(source, "title")) || "Feed";
  return { title: feedTitle, items: items };
}

async function fetchFeed(rawUrl) {
  const url = normalizeUrl(rawUrl);
  if (!url) throw new Error("That is not a valid http(s) URL.");
  const response = await fetchWithTimeout(url, { headers: HEADERS, redirect: "follow" }, 15000);
  const text = await response.text();
  if (!response.ok) throw new Error("The feed responded with HTTP " + response.status + ".");
  return parseFeed(text);
}

function getUser(ctx) {
  const id = cleanUser(ctx).id;
  if (!store.users[id]) store.users[id] = { subs: [], nextId: 1 };
  const user = store.users[id];
  user.subs = Array.isArray(user.subs) ? user.subs : [];
  user.nextId = Number(user.nextId) || 1;
  return user;
}

function linkedTitle(item) {
  if (item.link) return "<a href=\"" + escapeHtml(item.link) + "\">" + escapeHtml(item.title) + "</a>";
  return escapeHtml(item.title);
}

function formatItem(item, index) {
  const lines = [index + ". " + linkedTitle(item)];
  if (item.published) lines.push("   <i>" + escapeHtml(item.published) + "</i>");
  if (item.summary) lines.push("   " + escapeHtml(item.summary));
  return lines.join("\n");
}

function helpText() {
  return [
    "📰 <b>RSS Feed Reader</b>",
    "",
    "/rss add URL — subscribe (up to " + MAX_SUBS + " feeds)",
    "/rss list — show your subscriptions",
    "/rss read ID — latest 8 items from a feed",
    "/rss remove ID — unsubscribe",
    "/rsslatest URL — preview any feed without subscribing",
    "",
    "New posts are delivered automatically within about " + pollIntervalMinutes() + " minute(s) of publishing.",
  ].join("\n");
}

function pollIntervalMinutes() {
  const value = Number(config.pollMinutes) || 5;
  return Math.max(1, Math.min(120, Math.round(value)));
}

let polling = false;

async function poll(bot) {
  if (polling) return;
  polling = true;
  try {
    const jobs = [];
    Object.keys(store.users).forEach((uid) => {
      const user = store.users[uid];
      if (!user || !Array.isArray(user.subs)) return;
      user.subs.forEach((sub) => { if (jobs.length < 50) jobs.push({ uid: uid, sub: sub }); });
    });
    let changed = false;
    for (const job of jobs) {
      try {
        const feed = await fetchFeed(job.sub.url);
        changed = true;
        job.sub.title = feed.title || job.sub.title;
        job.sub.lastCheckedAt = Date.now();
        job.sub.lastError = "";
        const latest = feed.items[0];
        if (latest && latest.key !== job.sub.lastKey) {
          const fresh = [];
          for (const item of feed.items) { if (item.key === job.sub.lastKey) break; fresh.push(item); }
          job.sub.lastKey = latest.key;
          if (fresh.length) {
            const lines = ["📰 <b>New from " + escapeHtml(feed.title) + "</b>", ""];
            fresh.slice(0, 5).forEach((item) => {
              lines.push("• " + linkedTitle(item));
              if (item.summary) lines.push("  " + escapeHtml(item.summary.slice(0, 180)));
            });
            await bot.telegram.sendMessage(job.uid, lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } }).catch(() => {});
          }
        }
      } catch (error) {
        job.sub.lastError = String((error && error.message) || error).slice(0, 160);
        job.sub.lastCheckedAt = Date.now();
        changed = true;
      }
    }
    if (changed) store.save();
  } finally {
    polling = false;
  }
}

export async function pollFeeds(bot) { return poll(bot); }

export const commandList = [
  ["rss", "Manage feeds (/rss add URL · list · read ID · remove ID)"],
];

export async function registerHandlers(bot) {
  bot.command("rss", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    const space = raw.indexOf(" ");
    const action = (space === -1 ? raw : raw.slice(0, space)).toLowerCase();
    const arg = (space === -1 ? "" : raw.slice(space + 1)).trim();
    const user = getUser(ctx);

    if (!action || action === "help") {
      await ctx.reply(helpText(), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }

    if (action === "add" || action === "subscribe") {
      const url = normalizeUrl(arg);
      if (!url) { await ctx.reply("Usage: /rss add URL\nExample: /rss add https://hnrss.org/frontpage\nURL must start with http:// or https://."); return; }
      if (user.subs.length >= MAX_SUBS) { await ctx.reply("You already have " + user.subs.length + " feeds (limit " + MAX_SUBS + "). Remove one with /rss remove ID."); return; }
      if (user.subs.some((sub) => sub.url === url)) { await ctx.reply("You are already subscribed to that feed. See /rss list."); return; }
      let feed;
      try {
        feed = await fetchFeed(url);
      } catch (error) {
        await ctx.reply("Could not read that feed: " + String((error && error.message) || error).slice(0, 200));
        return;
      }
      const sub = { id: user.nextId, url: url, title: feed.title, addedAt: Date.now(), lastKey: feed.items[0].key, lastCheckedAt: Date.now(), lastError: "" };
      user.nextId += 1;
      user.subs.push(sub);
      store.save();
      await ctx.reply("✅ Subscribed to <b>" + escapeHtml(sub.title) + "</b> (#" + sub.id + ")\n" + escapeHtml(url) + "\n\nNew posts will be sent here automatically. Preview now with /rss read " + sub.id + ".", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }

    if (action === "list") {
      if (!user.subs.length) { await ctx.reply("You are not subscribed to any feeds yet. Add one with /rss add https://hnrss.org/frontpage"); return; }
      const lines = ["📰 <b>Your RSS subscriptions</b> (" + user.subs.length + "/" + MAX_SUBS + ")", ""];
      user.subs.forEach((sub) => {
        lines.push("<b>#" + sub.id + " " + escapeHtml(sub.title || sub.url) + "</b>");
        lines.push("<code>" + escapeHtml(sub.url) + "</code>");
        if (sub.lastError) lines.push("⚠️ Last check failed: " + escapeHtml(sub.lastError));
        else if (sub.lastCheckedAt) lines.push("Last checked: " + escapeHtml(new Date(sub.lastCheckedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })));
        lines.push("");
      });
      lines.push("/rss read ID — latest items · /rss remove ID — unsubscribe");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }

    if (action === "remove" || action === "rm" || action === "del" || action === "unsubscribe") {
      const id = Number(arg.replace(/^#/, ""));
      const index = user.subs.findIndex((sub) => sub.id === id);
      if (!Number.isInteger(id) || index === -1) { await ctx.reply("Feed not found. Use /rss list to see your subscription IDs, then /rss remove ID."); return; }
      const removed = user.subs.splice(index, 1)[0];
      store.save();
      await ctx.reply("🗑 Unsubscribed from <b>" + escapeHtml(removed.title || removed.url) + "</b> (#" + removed.id + ").", { parse_mode: "HTML" });
      return;
    }

    if (action === "read" || action === "latest" || action === "preview") {
      const id = Number(arg.replace(/^#/, ""));
      const sub = user.subs.find((entry) => entry.id === id);
      if (!Number.isInteger(id) || !sub) { await ctx.reply("Feed not found. Use /rss list to see your subscription IDs."); return; }
      try {
        const feed = await fetchFeed(sub.url);
        sub.title = feed.title || sub.title;
        sub.lastKey = feed.items[0].key;
        sub.lastCheckedAt = Date.now();
        sub.lastError = "";
        store.save();
        const lines = ["📰 <b>" + escapeHtml(feed.title) + "</b> — latest items", ""];
        feed.items.slice(0, 8).forEach((item, index) => lines.push(formatItem(item, index + 1)));
        const text = lines.join("\n");
        if (text.length <= 3900) await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
        else {
          await ctx.reply(lines.slice(0, 28).join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
          await ctx.reply("More items are available on the site: " + (feed.items[0].link || sub.url));
        }
      } catch (error) {
        await ctx.reply("Could not fetch that feed right now: " + String((error && error.message) || error).slice(0, 200));
      }
      return;
    }

    await ctx.reply(helpText(), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("rsslatest", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /rsslatest FEED_URL\nExample: /rsslatest https://hnrss.org/frontpage\nPreview any RSS or Atom feed without subscribing."); return; }
    try {
      const feed = await fetchFeed(raw);
      const lines = ["📰 <b>" + escapeHtml(feed.title) + "</b> — preview", ""];
      feed.items.slice(0, 5).forEach((item, index) => lines.push(formatItem(item, index + 1)));
      const text = lines.join("\n");
      await ctx.reply(text.length > 3900 ? text.slice(0, 3900) : text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not read that feed: " + String((error && error.message) || error).slice(0, 200));
    }
  });
}

let rssTimer = null;

export async function startBackground(bot) {
  if (rssTimer) clearInterval(rssTimer);
  rssTimer = setInterval(() => { poll(bot).catch((error) => console.error("[rss] poll failed:", error && error.message ? error.message : error)); }, pollIntervalMinutes() * 60000);
  return function stop() { if (rssTimer) clearInterval(rssTimer); rssTimer = null; };
}

export async function stopBackground() {
  if (rssTimer) clearInterval(rssTimer);
  rssTimer = null;
}
`,
};

/* -------------------------------------------------------------------------- */
/*  BMI & Health Bot                                                           */
/* -------------------------------------------------------------------------- */

const bmiHealth: TemplateDef = {
  id: "bmi-health",
  name: "BMI & Health Bot",
  description: "Calculate BMI with WHO categories, healthy weight range and daily calorie needs.",
  price: 0,
  category: "Health",
  tags: ["bmi", "calories", "health", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+bmi+calculator+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram BMI and calorie bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Pure local maths, no external API. /bmi 70 175 accepts kilograms or pounds and centimetres, metres, feet/inches (5ft10in, 5'10\") and returns BMI, the WHO weight category, your healthy weight range for that height in kg and lb, and how far you are from it. /calories m 30 70 175 1.55 computes BMR with the Mifflin-St Jeor equation and daily calories for cutting (-500 kcal), maintaining and gaining (+300 kcal) using your activity factor (1.2 sedentary to 1.9 extra active). Informational only — not a medical diagnosis.",
  commands: [
    { command: "bmi", description: "Calculate BMI (/bmi 70 175 or /bmi 154lb 5ft10in)" },
    { command: "calories", description: "Daily calorie needs (/calories m 30 70 175 1.55)" },
  ],
  commandsCode: String.raw`import { escapeHtml, formatNumber } from "./kit.js";

function parseWeight(token) {
  const match = /^([0-9]+(?:\.[0-9]+)?)\s*(kg|kgs|kilo|kilos|kilogram|kilograms|lb|lbs|pound|pounds)?$/i.exec(String(token || "").trim());
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = (match[2] || "kg").toLowerCase();
  const isPounds = unit.startsWith("lb") || unit.startsWith("pound");
  return { kg: isPounds ? value * 0.45359237 : value, input: value, unit: isPounds ? "lb" : "kg" };
}

function parseHeight(token) {
  const text = String(token || "").trim().toLowerCase().replace(/"/g, "in").replace(/'/g, "ft");
  const feetInches = /^([0-9]+(?:\.[0-9]+)?)ft\s*([0-9]+(?:\.[0-9]+)?)?\s*(?:in)?$/.exec(text);
  if (feetInches) {
    const feet = Number(feetInches[1]);
    const inches = Number(feetInches[2] || 0);
    return { cm: feet * 30.48 + inches * 2.54, label: feet + " ft " + inches + " in" };
  }
  const match = /^([0-9]+(?:\.[0-9]+)?)\s*(cm|m|ft|feet|foot|in|inch|inches)?$/.exec(text);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = match[2] || "";
  let cm = value;
  let label = value + " cm";
  if (unit === "m") { cm = value * 100; label = value + " m"; }
  else if (unit === "ft" || unit === "feet" || unit === "foot") { cm = value * 30.48; label = value + " ft"; }
  else if (unit === "in" || unit === "inch" || unit === "inches") { cm = value * 2.54; label = value + " in"; }
  else if (unit === "cm") { cm = value; label = value + " cm"; }
  else if (value < 3) { cm = value * 100; label = value + " m"; }
  else { cm = value; label = value + " cm"; }
  return { cm: cm, label: label };
}

function categoryFor(bmi) {
  if (bmi < 16) return { label: "Severe thinness", advice: "Your BMI is far below the healthy range. Please speak with a doctor or dietitian." };
  if (bmi < 18.5) return { label: "Underweight", advice: "Your BMI is below the healthy range. A doctor or dietitian can help with a safe plan." };
  if (bmi < 25) return { label: "Normal weight", advice: "Your BMI is inside the healthy range. Keep up steady activity and balanced meals." };
  if (bmi < 30) return { label: "Overweight", advice: "Your BMI is above the healthy range. Small, consistent changes in food and activity help." };
  if (bmi < 35) return { label: "Obesity class I", advice: "Your BMI is in the obesity range. A healthcare professional can support a safe plan." };
  if (bmi < 40) return { label: "Obesity class II", advice: "Your BMI is in the obesity range. Please consult a healthcare professional." };
  return { label: "Obesity class III", advice: "Your BMI is in the severe obesity range. Please consult a healthcare professional." };
}

function lb(kg) { return kg / 0.45359237; }

export const commandList = [
  ["bmi", "Calculate BMI (/bmi 70 175 or /bmi 154lb 5ft10in)"],
  ["calories", "Daily calorie needs (/calories m 30 70 175 1.55)"],
];

export async function registerHandlers(bot) {
  bot.command("bmi", async (ctx) => {
    const tokens = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 2) {
      await ctx.reply("Usage: /bmi WEIGHT HEIGHT\nExamples:\n/bmi 70 175 (kg, cm)\n/bmi 154lb 5ft10in\n/bmi 70kg 1.75m\nWeight: kg or lb · Height: cm, m, ft/in or inches.");
      return;
    }
    const weight = parseWeight(tokens[0]);
    const height = parseHeight(tokens.slice(1).join(""));
    if (!weight || !height) { await ctx.reply("Could not read that weight or height. Try /bmi 70 175 or /bmi 154lb 5ft10in."); return; }
    if (weight.kg < 2 || weight.kg > 500) { await ctx.reply("Weight looks out of range (2–500 kg / 4.4–1102 lb). Check the units and try again."); return; }
    if (height.cm < 50 || height.cm > 260) { await ctx.reply("Height looks out of range (50–260 cm / 1 ft 8 in – 8 ft 6 in). Check the units and try again."); return; }
    const meters = height.cm / 100;
    const bmi = weight.kg / (meters * meters);
    const category = categoryFor(bmi);
    const low = 18.5 * meters * meters;
    const high = 24.9 * meters * meters;
    let distance = "";
    if (weight.kg < low) distance = "You are " + formatNumber(low - weight.kg, 4) + " kg (" + formatNumber(lb(low - weight.kg), 4) + " lb) below the healthy range.";
    else if (weight.kg > high) distance = "You are " + formatNumber(weight.kg - high, 4) + " kg (" + formatNumber(lb(weight.kg - high), 4) + " lb) above the healthy range.";
    else distance = "You are within the healthy weight range for your height.";
    const lines = [
      "⚖️ <b>BMI result</b>",
      "",
      "Weight: <b>" + formatNumber(weight.kg, 6) + " kg</b>" + (weight.unit === "lb" ? " (from " + formatNumber(weight.input, 8) + " lb)" : ""),
      "Height: <b>" + formatNumber(height.cm, 6) + " cm</b> (" + escapeHtml(height.label) + ")",
      "",
      "BMI: <b>" + bmi.toFixed(1) + "</b> — " + escapeHtml(category.label),
      "Healthy weight range: <b>" + formatNumber(low, 4) + "–" + formatNumber(high, 4) + " kg</b> (" + formatNumber(lb(low), 4) + "–" + formatNumber(lb(high), 4) + " lb)",
      escapeHtml(distance),
      "",
      "<i>" + escapeHtml(category.advice) + "</i>",
      "<i>BMI is a screening tool, not a diagnosis; it can misclassify muscular, pregnant or older people.</i>",
    ];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("calories", async (ctx) => {
    const tokens = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const usage = "Usage: /calories SEX AGE WEIGHT HEIGHT [ACTIVITY]\nExample: /calories m 30 70 175 1.55\nSex: m or f · Age: 10–120 · Weight: kg or lb · Height: cm, m or ft/in\nActivity: 1.2 sedentary · 1.375 light · 1.55 moderate · 1.725 very active · 1.9 extra active (default 1.375).";
    if (tokens.length < 4) { await ctx.reply(usage); return; }
    const sexToken = tokens[0].toLowerCase();
    const isMale = ["m", "male", "man", "boy"].includes(sexToken);
    const isFemale = ["f", "female", "woman", "girl"].includes(sexToken);
    if (!isMale && !isFemale) { await ctx.reply("First value must be m or f for sex.\n" + usage); return; }
    const age = Number(tokens[1]);
    if (!Number.isInteger(age) || age < 10 || age > 120) { await ctx.reply("Age must be a whole number between 10 and 120.\n" + usage); return; }
    const weight = parseWeight(tokens[2]);
    const height = parseHeight(tokens[3]);
    if (!weight || !height) { await ctx.reply("Could not read that weight or height.\n" + usage); return; }
    if (weight.kg < 20 || weight.kg > 400 || height.cm < 90 || height.cm > 250) { await ctx.reply("Weight or height looks out of range for this calculator. Check the units and try again."); return; }
    let factor = 1.375;
    const activityRaw = tokens[4] ? tokens[4].toLowerCase() : "";
    if (activityRaw) {
      const byName = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, "very active": 1.725, extra: 1.9, athlete: 1.9 };
      const numeric = Number(activityRaw);
      if (Object.prototype.hasOwnProperty.call(byName, activityRaw)) factor = byName[activityRaw];
      else if (Number.isFinite(numeric) && numeric >= 1.1 && numeric <= 2.5) factor = numeric;
      else { await ctx.reply("Unknown activity value. Use 1.2, 1.375, 1.55, 1.725 or 1.9 (or sedentary, light, moderate, active, extra).\n" + usage); return; }
    }
    const bmr = 10 * weight.kg + 6.25 * height.cm - 5 * age + (isMale ? 5 : -161);
    const tdee = bmr * factor;
    const lines = [
      "🔥 <b>Daily calorie estimate</b>",
      "",
      "Profile: " + (isMale ? "male" : "female") + ", " + age + " years, " + formatNumber(weight.kg, 6) + " kg, " + formatNumber(height.cm, 6) + " cm",
      "BMR (Mifflin-St Jeor): <b>" + Math.round(bmr) + " kcal/day</b>",
      "Activity factor: " + formatNumber(factor, 4),
      "",
      "Maintain weight: <b>" + Math.round(tdee) + " kcal/day</b>",
      "Lose weight (~0.5 kg / 1 lb per week): <b>" + Math.round(tdee - 500) + " kcal/day</b>",
      "Gain weight (~0.25 kg / 0.5 lb per week): <b>" + Math.round(tdee + 300) + " kcal/day</b>",
      "",
      "<i>Estimates for healthy adults; needs vary with body composition, health conditions and pregnancy. Not medical or dietary advice.</i>",
    ];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Dice & Coin Bot                                                            */
/* -------------------------------------------------------------------------- */

const diceCoin: TemplateDef = {
  id: "dice-coin",
  name: "Dice & Coin Bot",
  description: "Roll dice in NdS notation, flip coins, pick random winners and shuffle lists with cryptographic randomness.",
  price: 0,
  category: "Games",
  tags: ["dice", "random", "coin", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+dice+coin+flip+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram dice and coin bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "All randomness comes from Node's crypto.randomInt — a cryptographically secure source, not Math.random, so results are fair and unpredictable. /roll 2d6+3 rolls two six-sided dice and adds 3 (default 1d6; up to 100 dice, 1–1000 sides, modifier ±10000) and shows every die plus the total. /coin 5 flips up to 20 coins and counts heads/tails. /pick a, b, c chooses one option at random and /shuffle a, b, c returns a fair shuffled order. Works in private chats and groups.",
  commands: [
    { command: "roll", description: "Roll dice in NdS notation (/roll 2d6+3, default /roll = 1d6)" },
    { command: "coin", description: "Flip coins (/coin or /coin 5)" },
    { command: "pick", description: "Pick one random option (/pick pizza, sushi, pasta)" },
    { command: "shuffle", description: "Shuffle a list (/shuffle a, b, c, d)" },
  ],
  commandsCode: String.raw`import { randomInt } from "node:crypto";
import { escapeHtml } from "./kit.js";

const MAX_DICE = 100;
const MAX_SIDES = 1000;
const MAX_MOD = 10000;

function randomBetween(min, max) { return randomInt(min, max + 1); }

function splitOptions(raw) {
  return String(raw || "").split(/[,\n|]+/).map((part) => part.trim()).filter(Boolean);
}

export const commandList = [
  ["roll", "Roll dice in NdS notation (/roll 2d6+3, default /roll = 1d6)"],
  ["coin", "Flip coins (/coin or /coin 5)"],
  ["pick", "Pick one random option (/pick pizza, sushi, pasta)"],
  ["shuffle", "Shuffle a list (/shuffle a, b, c, d)"],
];

export async function registerHandlers(bot) {
  bot.command("roll", async (ctx) => {
    const raw = String(ctx.payload || "").trim().toLowerCase() || "1d6";
    const compact = raw.replace(/\s+/g, "");
    const match = /^(\d{1,3})?d(\d{1,4})?([+-]\d{1,4})?$/.exec(compact);
    if (!match) { await ctx.reply("Usage: /roll NdS+M\nExamples: /roll · /roll 2d6 · /roll d20+5 · /roll 4d6-1\nFormats: up to " + MAX_DICE + " dice, 2–" + MAX_SIDES + " sides, modifier up to ±" + MAX_MOD + "."); return; }
    const count = match[1] ? Number(match[1]) : 1;
    const sides = match[2] ? Number(match[2]) : 6;
    const modifier = match[3] ? Number(match[3]) : 0;
    if (count < 1 || count > MAX_DICE) { await ctx.reply("Number of dice must be between 1 and " + MAX_DICE + "."); return; }
    if (sides < 2 || sides > MAX_SIDES) { await ctx.reply("Each die must have between 2 and " + MAX_SIDES + " sides."); return; }
    if (Math.abs(modifier) > MAX_MOD) { await ctx.reply("Modifier must be between -" + MAX_MOD + " and +" + MAX_MOD + "."); return; }
    const rolls = [];
    let sum = 0;
    for (let i = 0; i < count; i += 1) {
      const value = randomBetween(1, sides);
      rolls.push(value);
      sum += value;
    }
    const total = sum + modifier;
    const label = count + "d" + sides + (modifier > 0 ? "+" + modifier : modifier < 0 ? String(modifier) : "");
    let detail;
    if (modifier === 0) detail = rolls.join(" + ") + " = <b>" + total + "</b>";
    else detail = rolls.join(" + ") + " " + (modifier > 0 ? "+ " + modifier : "- " + Math.abs(modifier)) + " = <b>" + total + "</b>";
    const extra = count === 1 && sides === 6 && modifier === 0 ? " " + ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][rolls[0] - 1] : "";
    await ctx.reply("🎲 <b>" + escapeHtml(label) + "</b>" + extra + "\n\n" + detail, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("coin", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    const count = raw ? Number(raw.split(/\s+/)[0]) : 1;
    if (!Number.isInteger(count) || count < 1 || count > 20) { await ctx.reply("Usage: /coin or /coin N\nFlip between 1 and 20 coins. Example: /coin 5."); return; }
    const results = [];
    let heads = 0;
    for (let i = 0; i < count; i += 1) {
      const isHeads = randomBetween(0, 1) === 1;
      if (isHeads) heads += 1;
      results.push(isHeads ? "Heads" : "Tails");
    }
    const tails = count - heads;
    let lines;
    if (count === 1) lines = ["🪙 <b>" + results[0] + "!</b>", "", "<i>Fair 50/50 flip using crypto.randomInt.</i>"];
    else lines = ["🪙 <b>" + count + " coin flips</b>", "", escapeHtml(results.join(" · ")), "", "Heads: <b>" + heads + "</b> · Tails: <b>" + tails + "</b>"];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("pick", async (ctx) => {
    const options = splitOptions(ctx.payload);
    if (options.length < 2) { await ctx.reply("Usage: /pick option 1, option 2, option 3\nGive at least two choices separated by commas (or new lines / |).\nExample: /pick pizza, sushi, pasta"); return; }
    if (options.length > 50) { await ctx.reply("Give 50 or fewer options so the pick stays readable."); return; }
    const winner = options[randomBetween(0, options.length - 1)];
    const lines = ["🎯 <b>Random pick</b> from " + options.length + " options", "", "🏆 <b>" + escapeHtml(winner) + "</b>", "", "<i>Options: " + escapeHtml(options.join(" · ").slice(0, 300)) + (options.join(" · ").length > 300 ? "…" : "") + "</i>"];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("shuffle", async (ctx) => {
    const options = splitOptions(ctx.payload);
    if (options.length < 2) { await ctx.reply("Usage: /shuffle item 1, item 2, item 3\nGive at least two items separated by commas (or new lines / |).\nExample: /shuffle Alice, Bob, Chidi, Dara"); return; }
    if (options.length > 50) { await ctx.reply("Give 50 or fewer items so the shuffled list fits in one message."); return; }
    const list = options.slice();
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = randomBetween(0, i);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    const lines = ["🔀 <b>Shuffled order</b> (" + list.length + " items)", ""];
    list.forEach((item, index) => lines.push((index + 1) + ". " + escapeHtml(item)));
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  JSON Formatter Bot                                                         */
/* -------------------------------------------------------------------------- */

const jsonFormat: TemplateDef = {
  id: "json-format",
  name: "JSON Formatter Bot",
  description: "Format, minify, validate and inspect JSON — paste it or reply to any message.",
  price: 0,
  category: "Developer",
  tags: ["json", "formatter", "developer", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+json+formatter+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram JSON utility bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Parses input with V8's native JSON.parse — paste the JSON after the command or reply to any message containing it. /json pretty-prints with 2-space indentation, /jsonmin minifies, /jsonvalidate reports whether it is valid or the exact syntax error with the surrounding snippet, and /jsonkeys lists top-level keys with types and primitive previews. Results up to 3,500 characters appear in the chat; larger formatted or minified output is uploaded as a .json file. Inputs up to 100,000 characters are accepted.",
  commands: [
    { command: "json", description: "Pretty-print JSON (reply to JSON or /json {payload})" },
    { command: "jsonmin", description: "Minify JSON onto one line" },
    { command: "jsonvalidate", description: "Validate JSON and show syntax errors" },
    { command: "jsonkeys", description: "List top-level keys, types and previews" },
  ],
  commandsCode: String.raw`import { escapeHtml } from "./kit.js";

const MAX_INPUT = 100000;
const PREVIEW_LIMIT = 3500;

function inputOf(ctx) {
  const msg = ctx.message || {};
  if (msg.reply_to_message) {
    const replied = msg.reply_to_message;
    const value = replied.text != null ? replied.text : replied.caption != null ? replied.caption : "";
    if (String(value).trim()) return String(value).trim();
  }
  return String(ctx.payload || "").trim();
}

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function describe(value) {
  const type = typeOf(value);
  if (type === "array") return "array of " + value.length + " item" + (value.length === 1 ? "" : "s");
  if (type === "object") { const count = Object.keys(value).length; return "object with " + count + " key" + (count === 1 ? "" : "s"); }
  if (type === "string") return "string (" + Array.from(value).length + " characters)";
  return type + " · " + String(value);
}

function parseJson(ctx) {
  const raw = inputOf(ctx);
  if (!raw) return { error: "missing" };
  if (raw.length > MAX_INPUT) return { error: "too-large", length: raw.length };
  try {
    return { value: JSON.parse(raw), raw: raw };
  } catch (error) {
    return { error: "invalid", message: String((error && error.message) || error), raw: raw };
  }
}

async function sendMissing(ctx, example) {
  await ctx.reply("No JSON found. Reply to a message containing JSON, or put it after the command:\n" + example, { link_preview_options: { is_disabled: true } });
}

async function sendOutput(ctx, title, text, filename) {
  if (text.length > PREVIEW_LIMIT) {
    await ctx.replyWithDocument({ source: Buffer.from(text, "utf8"), filename: filename }, { caption: title });
    return;
  }
  await ctx.reply(title + "\n\n<pre>" + escapeHtml(text) + "</pre>", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
}

function errorSnippet(raw, message) {
  const match = /position (\d+)/i.exec(message);
  if (!match) return "";
  const position = Math.max(0, Math.min(raw.length, Number(match[1])));
  const start = Math.max(0, position - 40);
  const before = raw.slice(start, position);
  const after = raw.slice(position, position + 40);
  return (start > 0 ? "…" : "") + before + "▶" + after + (position + 40 < raw.length ? "…" : "");
}

export const commandList = [
  ["json", "Pretty-print JSON (reply to JSON or /json {payload})"],
  ["jsonmin", "Minify JSON onto one line"],
  ["jsonvalidate", "Validate JSON and show syntax errors"],
  ["jsonkeys", "List top-level keys, types and previews"],
];

export async function registerHandlers(bot) {
  bot.command("json", async (ctx) => {
    const example = "/json {\"name\":\"TeleBot\",\"stars\":5}";
    const parsed = parseJson(ctx);
    if (parsed.error === "missing") { await sendMissing(ctx, example); return; }
    if (parsed.error === "too-large") { await ctx.reply("That input is " + parsed.length + " characters — the limit is " + MAX_INPUT + " characters."); return; }
    if (parsed.error === "invalid") { await ctx.reply("❌ Invalid JSON — fix the syntax first.\n<code>" + escapeHtml(parsed.message.slice(0, 200)) + "</code>\n\nRun /jsonvalidate for the error position.", { parse_mode: "HTML" }); return; }
    const pretty = JSON.stringify(parsed.value, null, 2);
    await sendOutput(ctx, "✅ <b>Formatted JSON</b> · " + escapeHtml(describe(parsed.value)) + " · " + parsed.raw.length + " → " + pretty.length + " characters", pretty, "formatted.json");
  });

  bot.command("jsonmin", async (ctx) => {
    const example = "/jsonmin { \"a\": 1, \"b\": [2, 3] }";
    const parsed = parseJson(ctx);
    if (parsed.error === "missing") { await sendMissing(ctx, example); return; }
    if (parsed.error === "too-large") { await ctx.reply("That input is " + parsed.length + " characters — the limit is " + MAX_INPUT + " characters."); return; }
    if (parsed.error === "invalid") { await ctx.reply("❌ Invalid JSON — fix the syntax first.\n<code>" + escapeHtml(parsed.message.slice(0, 200)) + "</code>", { parse_mode: "HTML" }); return; }
    const minified = JSON.stringify(parsed.value);
    const saved = parsed.raw.length - minified.length;
    await sendOutput(ctx, "🗜 <b>Minified JSON</b> · " + escapeHtml(describe(parsed.value)) + " · " + parsed.raw.length + " → " + minified.length + " characters (" + (saved >= 0 ? "-" : "+") + Math.abs(saved) + ")", minified, "minified.json");
  });

  bot.command("jsonvalidate", async (ctx) => {
    const example = "/jsonvalidate {\"ok\":true}";
    const parsed = parseJson(ctx);
    if (parsed.error === "missing") { await sendMissing(ctx, example); return; }
    if (parsed.error === "too-large") { await ctx.reply("That input is " + parsed.length + " characters — the limit is " + MAX_INPUT + " characters."); return; }
    if (parsed.error === "invalid") {
      const snippet = errorSnippet(parsed.raw, parsed.message);
      const lines = ["❌ <b>Invalid JSON</b>", "", "<code>" + escapeHtml(parsed.message.slice(0, 240)) + "</code>"];
      if (snippet) lines.push("", "<pre>" + escapeHtml(snippet) + "</pre>", "<i>▶ marks where parsing stopped.</i>");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }
    const value = parsed.value;
    const lines = ["✅ <b>Valid JSON</b>", "", "Type: " + escapeHtml(describe(value)), "Input size: " + parsed.raw.length + " characters"];
    if (Array.isArray(value)) {
      const types = {};
      value.forEach((item) => { const key = typeOf(item); types[key] = (types[key] || 0) + 1; });
      lines.push("Item types: " + Object.keys(types).map((key) => key + " ×" + types[key]).join(", "));
    } else if (value && typeof value === "object") {
      lines.push("Keys: " + Object.keys(value).slice(0, 12).map((key) => escapeHtml(key)).join(", ") + (Object.keys(value).length > 12 ? ", …" : ""));
    }
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("jsonkeys", async (ctx) => {
    const example = "/jsonkeys {\"user\":{\"id\":1},\"active\":true}";
    const parsed = parseJson(ctx);
    if (parsed.error === "missing") { await sendMissing(ctx, example); return; }
    if (parsed.error === "too-large") { await ctx.reply("That input is " + parsed.length + " characters — the limit is " + MAX_INPUT + " characters."); return; }
    if (parsed.error === "invalid") { await ctx.reply("❌ Invalid JSON — run /jsonvalidate to see the syntax error.", { parse_mode: "HTML" }); return; }
    const value = parsed.value;
    const lines = [];
    if (Array.isArray(value)) {
      lines.push("🔑 <b>Array with " + value.length + " item(s)</b>", "");
      const counts = {};
      value.forEach((item) => { const key = typeOf(item); counts[key] = (counts[key] || 0) + 1; });
      Object.keys(counts).forEach((key) => lines.push("• " + key + ": " + counts[key]));
      const first = value[0];
      if (first && typeof first === "object" && !Array.isArray(first)) {
        lines.push("", "<b>Keys in first item</b>");
        Object.keys(first).slice(0, 40).forEach((key) => lines.push("• <code>" + escapeHtml(key) + "</code> — " + escapeHtml(describe(first[key]))));
      }
    } else if (value && typeof value === "object") {
      const keys = Object.keys(value);
      lines.push("🔑 <b>Top-level keys (" + keys.length + ")</b>", "");
      keys.slice(0, 40).forEach((key) => {
        const item = value[key];
        const type = typeOf(item);
        let preview = "";
        if (type !== "object" && type !== "array") preview = " = " + (typeof item === "string" ? "\"" + item.slice(0, 50) + (item.length > 50 ? "…" : "") + "\"" : String(item));
        lines.push("• <code>" + escapeHtml(key) + "</code> — " + escapeHtml(type === "object" || type === "array" ? describe(item) : type + preview));
      });
      if (keys.length > 40) lines.push("", "… and " + (keys.length - 40) + " more keys.");
    } else {
      lines.push("🔑 <b>Scalar value</b>", "", escapeHtml(describe(value)));
    }
    const text = lines.join("\n");
    await ctx.reply(text.length > 3900 ? text.slice(0, 3900) + "\n…" : text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  GitHub User Info Bot                                                       */
/* -------------------------------------------------------------------------- */

const githubUserInfo: TemplateDef = {
  id: "github-user-info",
  name: "GitHub User Info Bot",
  description: "Look up any GitHub profile and see their most-starred repositories inside Telegram.",
  price: 0,
  category: "Developer",
  tags: ["github", "developer", "profile", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+github+info+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram GitHub lookup bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Calls the official GitHub REST API (api.github.com). /github username shows the avatar, name, bio, company, location, website, follower and repository counts and join date; /githubrepos username lists the six most-starred public repositories with stars, forks, language and descriptions. Works anonymously at GitHub's 60 requests/hour per IP limit, or add a personal access token as githubToken in config.js for 5,000 requests/hour. Handles unknown users (404) and rate limits (403) with clear messages.",
  commands: [
    { command: "github", description: "Show a GitHub profile (/github torvalds)" },
    { command: "githubrepos", description: "Show top repositories for a user (/githubrepos vercel)" },
  ],
  configExtras: { githubToken: "" },
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getJson } from "./kit.js";

const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

function headers() {
  const value = { Accept: "application/vnd.github+json", "User-Agent": "TeleBotCreator/1.0", "X-GitHub-Api-Version": "2022-11-28" };
  const token = String(config.githubToken || process.env.GITHUB_TOKEN || "").trim();
  if (token) value.Authorization = "Bearer " + token;
  return value;
}

function explainError(error) {
  const message = String((error && error.message) || error || "");
  if (message.includes("404")) return "GitHub user not found. Check the username spelling (no @ or spaces).";
  if (message.includes("403")) return "GitHub API rate limit reached (60 requests/hour per IP without a token). Add a githubToken in config.js to raise it to 5,000/hour, or try again later.";
  return "GitHub lookup failed right now (" + message.slice(0, 140) + "). Try again in a moment.";
}

function joined(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export const commandList = [
  ["github", "Show a GitHub profile (/github torvalds)"],
  ["githubrepos", "Show top repositories for a user (/githubrepos vercel)"],
];

export async function registerHandlers(bot) {
  bot.command("github", async (ctx) => {
    const username = String(ctx.payload || "").trim().replace(/^@/, "").split(/\s+/)[0] || "";
    if (!username) { await ctx.reply("Usage: /github USERNAME\nExample: /github torvalds\nSee their most-starred repos with /githubrepos USERNAME."); return; }
    if (!USERNAME_RE.test(username)) { await ctx.reply("\"" + escapeHtml(username) + "\" is not a valid GitHub username. Use letters, numbers and hyphens (max 39 characters)."); return; }
    let user;
    try {
      user = await getJson("https://api.github.com/users/" + encodeURIComponent(username), { headers: headers() }, 15000);
    } catch (error) {
      await ctx.reply(explainError(error));
      return;
    }
    const lines = ["🐙 <b>" + escapeHtml(user.name || user.login) + "</b>" + (user.name ? " (@" + escapeHtml(user.login) + ")" : ""), ""];
    if (user.bio) lines.push(escapeHtml(user.bio), "");
    if (user.company) lines.push("🏢 " + escapeHtml(user.company));
    if (user.location) lines.push("📍 " + escapeHtml(user.location));
    if (user.blog) lines.push("🔗 " + escapeHtml(user.blog));
    if (user.twitter_username) lines.push("🐦 @" + escapeHtml(user.twitter_username));
    lines.push("👥 " + (user.followers || 0) + " followers · " + (user.following || 0) + " following");
    lines.push("📦 " + (user.public_repos || 0) + " public repos · " + (user.public_gists || 0) + " gists");
    if (user.created_at) lines.push("📅 Joined " + joined(user.created_at));
    lines.push("", "🔗 " + (user.html_url || "https://github.com/" + user.login));
    const text = lines.join("\n");
    if (user.avatar_url) {
      try {
        if (text.length <= 1024) {
          await ctx.replyWithPhoto(user.avatar_url, { caption: text, parse_mode: "HTML" });
          return;
        }
        await ctx.replyWithPhoto(user.avatar_url);
      } catch (error) {
        // Avatar upload failed; the text reply below still works.
      }
    }
    await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("githubrepos", async (ctx) => {
    const username = String(ctx.payload || "").trim().replace(/^@/, "").split(/\s+/)[0] || "";
    if (!username) { await ctx.reply("Usage: /githubrepos USERNAME\nExample: /githubrepos vercel\nLists the six most-starred public repositories."); return; }
    if (!USERNAME_RE.test(username)) { await ctx.reply("\"" + escapeHtml(username) + "\" is not a valid GitHub username. Use letters, numbers and hyphens."); return; }
    let repos;
    try {
      repos = await getJson("https://api.github.com/users/" + encodeURIComponent(username) + "/repos?per_page=100&sort=updated&type=owner", { headers: headers() }, 18000);
    } catch (error) {
      await ctx.reply(explainError(error));
      return;
    }
    const list = Array.isArray(repos) ? repos.filter((repo) => repo && !repo.disabled).sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0)) : [];
    if (!list.length) { await ctx.reply("@" + escapeHtml(username) + " has no public repositories to show."); return; }
    const lines = ["📦 <b>Top repositories — @" + escapeHtml(username) + "</b>", ""];
    list.slice(0, 6).forEach((repo, index) => {
      const linked = repo.html_url ? "<a href=\"" + escapeHtml(repo.html_url) + "\">" + escapeHtml(repo.name || "repo") + "</a>" : escapeHtml(repo.name || "repo");
      const meta = [];
      if (typeof repo.stargazers_count === "number") meta.push("⭐ " + repo.stargazers_count);
      if (typeof repo.forks_count === "number") meta.push("🍴 " + repo.forks_count);
      if (repo.language) meta.push("💻 " + escapeHtml(repo.language));
      if (repo.fork) meta.push("fork");
      lines.push((index + 1) + ". " + linked + (meta.length ? " — " + meta.join(" · ") : ""));
      if (repo.description) lines.push("   " + escapeHtml(String(repo.description).slice(0, 130)));
    });
    lines.push("", "<i>Ranked by stars across up to 100 recently updated public repositories.</i>");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

export const extraBTemplates: TemplateDef[] = [
  bookSearch,
  timezoneInfo,
  rockPaperScissors,
  quoteZen,
  rssFeed,
  bmiHealth,
  diceCoin,
  jsonFormat,
  githubUserInfo,
];
