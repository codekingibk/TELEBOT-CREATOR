import type { TemplateDef } from "./types.js";

/* -------------------------------------------------------------------------- */
/*  QR Code Generator Bot                                                      */
/* -------------------------------------------------------------------------- */

const qrCodeGenerator: TemplateDef = {
  id: "qr-code-generator",
  name: "QR Code Generator Bot",
  description: "Turn any text, link, Wi-Fi login or contact card into a downloadable QR code image.",
  price: 0,
  category: "Utilities",
  tags: ["qr", "tools", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+qr+code+generator+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram QR code bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Send /qr followed by any text, URL, phone number, Wi-Fi string or vCard. The bot requests a PNG from api.qrserver.com (size 512×512 by default) and falls back to quickchart.io if the first provider is down, then uploads the image with a caption showing what was encoded. Pick a custom square size from 128 to 1024 px with /qr your text | 800. Inputs are limited to 900 characters so the code stays scannable. Nothing is stored on the server.",
  commands: [
    { command: "qr", description: "Create a QR code (/qr text or link, optional: | size)" },
    { command: "qrhelp", description: "Show QR options, sizes and tips" },
  ],
  configExtras: { defaultSize: 512, maxLength: 900 },
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, getBuffer } from "./kit.js";

function defaultSize() {
  const value = Number(config.defaultSize) || 512;
  return Math.max(128, Math.min(1024, Math.round(value / 2) * 2));
}
function maxLength() { return Math.max(100, Math.min(1500, Number(config.maxLength) || 900)); }

function providerUrl(index, data, size) {
  if (index === 0) return "https://api.qrserver.com/v1/create-qr-code/?size=" + size + "x" + size + "&margin=12&data=" + encodeURIComponent(data);
  return "https://quickchart.io/qr?size=" + size + "&margin=2&text=" + encodeURIComponent(data);
}

function parseArgs(raw) {
  const value = String(raw || "").trim();
  if (!value) return { text: "", size: defaultSize() };
  const match = /^(.*?)\s*\|\s*(\d{2,4})$/.exec(value);
  if (match) return { text: match[1].trim(), size: Number(match[2]) };
  return { text: value, size: defaultSize() };
}

export const commandList = [
  ["qr", "Create a QR code (/qr text or link, optional: | size)"],
  ["qrhelp", "Show QR options, sizes and tips"],
];

export async function registerHandlers(bot) {
  bot.command("qrhelp", async (ctx) => {
    const lines = [
      "📱 <b>QR Code Generator</b>",
      "",
      "Send <code>/qr</code> followed by anything you want encoded:",
      "• <code>/qr https://example.com</code>",
      "• <code>/qr 100g flour, 2 eggs, 250ml milk</code>",
      "• <code>/qr WIFI:T:WPA;S:MyNetwork;P:my-password;;</code>",
      "• <code>/qr BEGIN:VCARD ... END:VCARD</code>",
      "",
      "Choose a size from 128 to 1024 px: <code>/qr https://example.com | 800</code>",
      "Default: " + defaultSize() + "×" + defaultSize() + " px · maximum text length: " + maxLength() + " characters.",
      "",
      "Images are generated on demand by api.qrserver.com with quickchart.io as a fallback. Nothing is saved.",
    ];
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("qr", async (ctx) => {
    const parsed = parseArgs(ctx.payload);
    if (!parsed.text) {
      await ctx.reply("Usage: /qr text or link\nExample: /qr https://telebot-creator.vercel.app\nOptional size: /qr https://example.com | 800", { link_preview_options: { is_disabled: true } });
      return;
    }
    if (parsed.text.length > maxLength()) {
      await ctx.reply("That text is " + parsed.text.length + " characters — the limit is " + maxLength() + ". Shorten it or split it into two QR codes.");
      return;
    }
    const requested = Number.isFinite(parsed.size) ? parsed.size : defaultSize();
    const size = Math.max(128, Math.min(1024, Math.round(requested / 2) * 2));
    let downloaded = null;
    let lastError = null;
    for (let index = 0; index < 2; index += 1) {
      try {
        downloaded = await getBuffer(providerUrl(index, parsed.text, size), { headers: { "User-Agent": "TeleBotCreator/1.0" } }, 20000);
        if (downloaded.buffer.length > 500) break;
        lastError = new Error("empty image");
        downloaded = null;
      } catch (error) {
        lastError = error;
        downloaded = null;
      }
    }
    if (!downloaded) {
      await ctx.reply("Could not generate the QR code right now" + (lastError ? " (" + String(lastError.message || lastError).slice(0, 120) + ")" : "") + ". Please try again in a moment.");
      return;
    }
    const preview = parsed.text.length > 120 ? parsed.text.slice(0, 117) + "…" : parsed.text;
    const caption = "📱 <b>QR code ready</b>\n<code>" + escapeHtml(preview) + "</code>\n" + size + "×" + size + " px · " + Math.round(downloaded.buffer.length / 1024) + " KB";
    try {
      await ctx.replyWithPhoto({ source: downloaded.buffer, filename: "qr-" + size + ".png" }, { caption: caption, parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("The QR image was generated but Telegram rejected the upload. Try a smaller size such as /qr " + parsed.text + " | 256");
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Wikipedia Search Bot                                                       */
/* -------------------------------------------------------------------------- */

const wikipediaSearch: TemplateDef = {
  id: "wikipedia-search",
  name: "Wikipedia Search Bot",
  description: "Search Wikipedia and get instant article summaries, photos and links inside Telegram.",
  price: 0,
  category: "Reference",
  tags: ["wikipedia", "search", "knowledge", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+wikipedia+search+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram Wikipedia bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Uses the official Wikipedia Action API (en.wikipedia.org/w/api.php) to search articles and the REST summary endpoint for extracts and lead images. /wiki query returns the top article with its description, lead photo (when available) and a link. /wikilist query shows the top five matches with inline buttons — tap one to open its summary. /randomwiki pulls a random article. Works in private chats and groups; no API key required.",
  commands: [
    { command: "wiki", description: "Get the top Wikipedia article for a query (/wiki Ada Lovelace)" },
    { command: "wikilist", description: "List top 5 Wikipedia matches with buttons (/wikilist black hole)" },
    { command: "randomwiki", description: "Open a random Wikipedia article" },
  ],
  commandsCode: String.raw`import { cleanUser, escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("wiki", { searches: {} });
store.searches = store.searches || {};
const HEADERS = { "User-Agent": "TeleBotCreator/1.0 (https://telebot-creator.vercel.app)" };

async function searchPages(query, limit) {
  const url = "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=" + limit + "&srsearch=" + encodeURIComponent(query);
  const data = await getJson(url, { headers: HEADERS }, 15000);
  return (data && data.query && data.query.search) || [];
}

async function getSummary(title) {
  const url = "https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(String(title).replace(/ /g, "_"));
  return getJson(url, { headers: HEADERS }, 15000);
}

function summaryText(data) {
  const title = data.title || data.titles && data.titles.canonical || "Article";
  const lines = ["📚 <b>" + escapeHtml(title) + "</b>"];
  if (data.description) lines.push("<i>" + escapeHtml(data.description) + "</i>");
  lines.push("");
  lines.push(escapeHtml(data.extract || "No summary is available for this article yet — open the link to read it on Wikipedia."));
  const page = data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page;
  if (page) lines.push("", "🔗 " + page);
  return lines.join("\n");
}

async function sendSummary(ctx, title) {
  let data;
  try {
    data = await getSummary(title);
  } catch (error) {
    await ctx.reply("Could not load the Wikipedia article \"" + title + "\" right now. It may have been renamed.");
    return;
  }
  const captionUrl = data.thumbnail && data.thumbnail.source;
  const text = summaryText(data);
  if (captionUrl) {
    try {
      await ctx.replyWithPhoto(captionUrl, { caption: text.slice(0, 1024), parse_mode: "HTML" });
      return;
    } catch (error) {
      // Fall through to a plain text reply if Telegram cannot fetch the image.
    }
  }
  const parts = [];
  for (let i = 0; i < text.length; i += 3900) parts.push(text.slice(i, i + 3900));
  for (const part of parts) await ctx.reply(part, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
}

export const commandList = [
  ["wiki", "Get the top Wikipedia article for a query (/wiki Ada Lovelace)"],
  ["wikilist", "List top 5 Wikipedia matches with buttons (/wikilist black hole)"],
  ["randomwiki", "Open a random Wikipedia article"],
];

export async function registerHandlers(bot) {
  bot.command("wiki", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Usage: /wiki search terms\nExample: /wiki Ada Lovelace\nUse /wikilist query to pick from the top 5 matches."); return; }
    let results;
    try {
      results = await searchPages(query, 5);
    } catch (error) {
      await ctx.reply("Wikipedia search failed right now (" + String(error.message || error).slice(0, 120) + "). Try again in a moment.");
      return;
    }
    if (!results.length) { await ctx.reply("No Wikipedia articles matched \"" + query + "\". Try different keywords."); return; }
    await sendSummary(ctx, results[0].title);
  });

  bot.command("wikilist", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Usage: /wikilist search terms\nExample: /wikilist space exploration"); return; }
    let results;
    try {
      results = await searchPages(query, 5);
    } catch (error) {
      await ctx.reply("Wikipedia search failed right now. Try again in a moment.");
      return;
    }
    if (!results.length) { await ctx.reply("No Wikipedia articles matched \"" + query + "\". Try different keywords."); return; }
    const user = cleanUser(ctx);
    store.searches[user.id] = results.map((entry) => entry.title);
    const keys = Object.keys(store.searches);
    if (keys.length > 500) for (const key of keys.slice(0, keys.length - 500)) delete store.searches[key];
    store.save();
    const lines = ["🔎 <b>Wikipedia results for \"" + escapeHtml(query) + "\"</b>", ""];
    const rows = [];
    results.forEach((entry, index) => {
      const snippet = String(entry.snippet || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      lines.push((index + 1) + ". <b>" + escapeHtml(entry.title) + "</b>" + (snippet ? " — " + escapeHtml(snippet) : ""));
      rows.push([{ text: (index + 1) + ". " + entry.title.slice(0, 40), callback_data: "wk:" + index }]);
    });
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: { inline_keyboard: rows }, link_preview_options: { is_disabled: true } });
  });

  bot.action(/^wk:(\d)$/, async (ctx) => {
    const user = cleanUser(ctx);
    const list = store.searches[user.id] || [];
    const title = list[Number(ctx.match[1])];
    if (!title) { await ctx.answerCbQuery("That result expired. Run /wikilist again.", { show_alert: true }); return; }
    await ctx.answerCbQuery("Loading " + title.slice(0, 30) + "…");
    await sendSummary(ctx, title);
  });

  bot.command("randomwiki", async (ctx) => {
    try {
      const data = await getJson("https://en.wikipedia.org/w/api.php?action=query&list=random&rnnamespace=0&rnlimit=1&format=json&origin=*", { headers: HEADERS }, 15000);
      const item = data && data.query && data.query.random && data.query.random[0];
      if (!item) throw new Error("No random article returned");
      await sendSummary(ctx, item.title);
    } catch (error) {
      await ctx.reply("Could not fetch a random Wikipedia article right now. Try again in a moment.");
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Currency Converter Bot                                                     */
/* -------------------------------------------------------------------------- */

const currencyConverter: TemplateDef = {
  id: "currency-converter",
  name: "Currency Converter Bot",
  description: "Convert between 160+ world currencies with live exchange rates.",
  price: 0,
  category: "Utilities",
  tags: ["currency", "finance", "converter", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+currency+converter+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram currency bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Fetches live mid-market rates from open.er-api.com (160+ currencies, updated daily) and automatically falls back to frankfurter.app (ECB reference rates) if that service is down. /convert 100 USD EUR prints the converted amount, the exact rate and when the rate was last updated. /rates GBP shows popular currencies against a base, and /currencies lists every supported ISO 4217 code. No API key required.",
  commands: [
    { command: "convert", description: "Convert money (/convert 100 USD EUR)" },
    { command: "rates", description: "Show popular rates for a base currency (/rates USD)" },
    { command: "currencies", description: "List supported currency codes" },
  ],
  commandsCode: String.raw`import { escapeHtml, formatNumber, getJson } from "./kit.js";

const POPULAR = ["USD", "EUR", "GBP", "JPY", "CNY", "CAD", "AUD", "CHF", "NGN", "KES", "GHS", "ZAR", "EGP", "INR", "PKR", "BDT", "AED", "SAR", "TRY", "BRL", "MXN", "SGD", "HKD", "KRW", "IDR", "PHP", "THB", "VND", "SEK", "NOK", "PLN", "RUB", "ARS", "COP", "PEN"];
const SYMBOLS = { USD: "$", EUR: "€", GBP: "£", JPY: "¥", CNY: "¥", NGN: "₦", INR: "₹", KRW: "₩", TRY: "₺", RUB: "₽", PHP: "₱", THB: "฿", VND: "₫", BRL: "R$", ZAR: "R", KES: "KSh", GHS: "GH₵", CAD: "C$", AUD: "A$", HKD: "HK$", MXN: "MX$", SGD: "S$", CHF: "Fr", SEK: "kr", NOK: "kr", DKK: "kr", PLN: "zł" };

async function fetchRates(base) {
  let primaryError = null;
  try {
    const data = await getJson("https://open.er-api.com/v6/latest/" + base, {}, 15000);
    if (data && data.result === "success" && data.rates && Object.keys(data.rates).length) {
      return { rates: data.rates, updated: data.time_last_update_utc || "", source: "open.er-api.com" };
    }
    primaryError = new Error((data && data["error-type"]) || "unsupported currency");
  } catch (error) {
    primaryError = error;
  }
  try {
    const data = await getJson("https://api.frankfurter.app/latest?from=" + base, {}, 15000);
    if (data && data.rates && Object.keys(data.rates).length) {
      const rates = Object.assign({}, data.rates);
      rates[base] = 1;
      return { rates: rates, updated: data.date || "", source: "frankfurter.app (ECB reference rates)" };
    }
  } catch (error) {
    if (!primaryError) primaryError = error;
  }
  throw new Error("Exchange rates for " + base + " are unavailable right now (" + String((primaryError && primaryError.message) || "no data").slice(0, 100) + ").");
}

function money(amount, code) {
  const digits = amount >= 1000 ? 2 : amount >= 1 ? 2 : 4;
  const formatted = Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits });
  const symbol = SYMBOLS[code];
  return (symbol ? symbol + " " : "") + formatted + (symbol ? "" : " " + code);
}

function validCode(value) { return /^[a-zA-Z]{3}$/.test(value); }

export const commandList = [
  ["convert", "Convert money (/convert 100 USD EUR)"],
  ["rates", "Show popular rates for a base currency (/rates USD)"],
  ["currencies", "List supported currency codes"],
];

export async function registerHandlers(bot) {
  bot.command("convert", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    const match = /^([0-9][0-9,._]*)\s*([a-zA-Z]{3})\s+(?:to|in|into|→|->|=)?\s*([a-zA-Z]{3})$/i.exec(raw);
    if (!match) { await ctx.reply("Usage: /convert AMOUNT FROM TO\nExamples: /convert 100 USD EUR · /convert 25000 NGN GBP\nSee supported codes with /currencies."); return; }
    const amount = Number(match[1].replace(/,/g, ""));
    const from = match[2].toUpperCase();
    const to = match[3].toUpperCase();
    if (!Number.isFinite(amount) || amount < 0 || amount > 1e15) { await ctx.reply("Enter a valid non-negative amount, for example /convert 100 USD EUR."); return; }
    if (from === to) { await ctx.reply("Same currency: " + money(amount, from) + " equals " + money(amount, to) + "."); return; }
    try {
      const result = await fetchRates(from);
      const rate = result.rates[to];
      if (typeof rate !== "number") { await ctx.reply("Unknown currency code \"" + escapeHtml(to) + "\" for base " + from + ". Send /currencies to see supported codes."); return; }
      const converted = amount * rate;
      const lines = [
        "💱 <b>Currency conversion</b>",
        "",
        escapeHtml(money(amount, from)) + " = <b>" + escapeHtml(money(converted, to)) + "</b>",
        "",
        "1 " + from + " = " + formatNumber(rate, 8) + " " + to,
        "1 " + to + " = " + formatNumber(1 / rate, 8) + " " + from,
        result.updated ? "Rates updated: " + escapeHtml(result.updated) : "",
        "<i>Source: " + escapeHtml(result.source) + " · mid-market rate; banks add their own fees.</i>",
      ].filter(Boolean);
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not convert right now: " + String(error.message || error).slice(0, 200));
    }
  });

  bot.command("rates", async (ctx) => {
    const raw = String(ctx.payload || "USD").trim().toUpperCase().split(/\s+/)[0];
    const base = raw && validCode(raw) ? raw : "USD";
    try {
      const result = await fetchRates(base);
      const codes = POPULAR.filter((code) => code !== base && typeof result.rates[code] === "number");
      Object.keys(result.rates).sort().forEach((code) => { if (codes.length < 30 && code !== base && !codes.includes(code)) codes.push(code); });
      const lines = ["💱 <b>Exchange rates — base " + base + "</b>", ""];
      codes.forEach((code) => lines.push("1 " + base + " = <b>" + formatNumber(result.rates[code], 6) + "</b> " + code));
      lines.push("", result.updated ? "Updated: " + escapeHtml(result.updated) : "", "<i>Source: " + escapeHtml(result.source) + "</i>", "Convert with /convert AMOUNT " + base + " TARGET");
      await ctx.reply(lines.filter(Boolean).join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Could not load rates for " + base + ": " + String(error.message || error).slice(0, 200) + "\nUsage: /rates USD");
    }
  });

  bot.command("currencies", async (ctx) => {
    try {
      const result = await fetchRates("USD");
      const codes = Object.keys(result.rates).sort();
      const lines = ["🌐 <b>Supported currencies (" + codes.length + ")</b>", "", codes.join(" · "), "", "Use any code with /convert 100 USD EUR."];
      const text = lines.join("\n");
      if (text.length <= 3900) await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      else {
        const mid = Math.ceil(codes.length / 2);
        await ctx.reply("🌐 <b>Supported currencies (" + codes.length + ")</b>\n\n" + codes.slice(0, mid).join(" · "), { parse_mode: "HTML" });
        await ctx.reply(codes.slice(mid).join(" · "), { parse_mode: "HTML" });
      }
    } catch (error) {
      await ctx.reply("Could not load the currency list right now. Try again in a moment.");
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Unit Converter Bot                                                         */
/* -------------------------------------------------------------------------- */

const unitConverter: TemplateDef = {
  id: "unit-converter",
  name: "Unit Converter Bot",
  description: "Convert length, weight, temperature, speed, data, area, volume, time, energy and pressure units offline.",
  price: 0,
  category: "Utilities",
  tags: ["units", "converter", "calculator", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+unit+converter+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram unit converter bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "A fully local converter — no external API, works even when other services are down. /unit 10 km mi converts length, weight, temperature, speed, data size, area, volume, time, energy and pressure using exact standard factors (SI, imperial and US customary). Temperature handles Celsius, Fahrenheit and Kelvin with proper offset maths. /units lists the 11 categories and their aliases; /units temperature shows every alias in one category. Handles negative values, commas and decimals.",
  commands: [
    { command: "unit", description: "Convert units (/unit 10 km mi, /unit 100 f c)" },
    { command: "units", description: "List categories and unit aliases (/units or /units length)" },
  ],
  commandsCode: String.raw`import { escapeHtml, formatNumber } from "./kit.js";

const CATEGORIES = {
  length: { base: "m", units: { m: 1, meter: 1, meters: 1, metre: 1, metres: 1, km: 1000, kilometer: 1000, kilometers: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, mile: 1609.344, miles: 1609.344, yd: 0.9144, yard: 0.9144, yards: 0.9144, ft: 0.3048, foot: 0.3048, feet: 0.3048, "in": 0.0254, inch: 0.0254, inches: 0.0254, nmi: 1852, nauticalmile: 1852, nauticalmiles: 1852 } },
  mass: { base: "kg", units: { kg: 1, kilogram: 1, kilograms: 1, g: 0.001, gram: 0.001, grams: 0.001, mg: 0.000001, t: 1000, tonne: 1000, tonnes: 1000, ton: 1000, lb: 0.45359237, lbs: 0.45359237, pound: 0.45359237, pounds: 0.45359237, oz: 0.028349523125, ounce: 0.028349523125, ounces: 0.028349523125, st: 6.35029318, stone: 6.35029318, stones: 6.35029318 } },
  temperature: { base: "c", units: { c: 1, celsius: 1, centigrade: 1, f: 1, fahrenheit: 1, k: 1, kelvin: 1 } },
  speed: { base: "m/s", units: { mps: 1, "m/s": 1, kmh: 0.2777777778, kph: 0.2777777778, "km/h": 0.2777777778, mph: 0.44704, "mi/h": 0.44704, knot: 0.5144444444, knots: 0.5144444444, kn: 0.5144444444 } },
  data: { base: "byte", units: { b: 1, byte: 1, bytes: 1, kb: 1000, kilobyte: 1000, kilobytes: 1000, mb: 1000000, megabyte: 1000000, megabytes: 1000000, gb: 1000000000, gigabyte: 1000000000, gigabytes: 1000000000, tb: 1000000000000, terabyte: 1000000000000, terabytes: 1000000000000, kib: 1024, mib: 1048576, gib: 1073741824, tib: 1099511627776, bit: 0.125, bits: 0.125 } },
  area: { base: "m2", units: { m2: 1, sqm: 1, km2: 1000000, sqkm: 1000000, cm2: 0.0001, ha: 10000, hectare: 10000, hectares: 10000, acre: 4046.8564224, acres: 4046.8564224, sqft: 0.09290304, ft2: 0.09290304, sqmi: 2589988.110336, mi2: 2589988.110336, sqyd: 0.83612736 } },
  volume: { base: "l", units: { l: 1, liter: 1, liters: 1, litre: 1, litres: 1, ml: 0.001, m3: 1000, gal: 3.785411784, gallon: 3.785411784, gallons: 3.785411784, qt: 0.946352946, quart: 0.946352946, quarts: 0.946352946, pt: 0.473176473, pint: 0.473176473, pints: 0.473176473, cup: 0.2365882365, cups: 0.2365882365, floz: 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375 } },
  time: { base: "s", units: { s: 1, sec: 1, second: 1, seconds: 1, ms: 0.001, min: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hour: 3600, hours: 3600, d: 86400, day: 86400, days: 86400, week: 604800, weeks: 604800, month: 2629800, months: 2629800, year: 31557600, years: 31557600 } },
  energy: { base: "j", units: { j: 1, joule: 1, joules: 1, kj: 1000, cal: 4.184, calorie: 4.184, calories: 4.184, kcal: 4184, wh: 3600, kwh: 3600000, btu: 1055.05585262, ev: 0.0000000000000000001602176634 } },
  pressure: { base: "pa", units: { pa: 1, pascal: 1, kpa: 1000, mpa: 1000000, bar: 100000, atm: 101325, psi: 6894.757293168, mmhg: 133.322387415, torr: 133.322387415 } },
};

function normalizeUnit(value) {
  return String(value || "").trim().toLowerCase().replace(/°/g, "").replace(/²/g, "2").replace(/³/g, "3").replace(/\.$/, "");
}

function findCategory(unit) {
  const key = normalizeUnit(unit);
  for (const [name, info] of Object.entries(CATEGORIES)) {
    if (Object.prototype.hasOwnProperty.call(info.units, key)) return { name: name, info: info, key: key };
  }
  return null;
}

function convertTemperature(value, from, to) {
  let celsius;
  if (from === "f" || from === "fahrenheit") celsius = (value - 32) * 5 / 9;
  else if (from === "k" || from === "kelvin") celsius = value - 273.15;
  else celsius = value;
  if (to === "f" || to === "fahrenheit") return celsius * 9 / 5 + 32;
  if (to === "k" || to === "kelvin") return celsius + 273.15;
  return celsius;
}

function parseQuery(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;
  let match = /^([-+]?[0-9][0-9,._]*)\s*([^\s]+)\s+(?:to|in|into|→|->|=)\s*([^\s]+)$/i.exec(text);
  if (!match) match = /^([-+]?[0-9][0-9,._]*)\s*([^\s]+)\s+([^\s]+)$/i.exec(text);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return { value: value, from: match[2], to: match[3] };
}

function unitLabel(category, key) {
  if (category === "data") return key === "b" ? "B" : key.toUpperCase();
  if (category === "temperature") return key === "f" || key === "fahrenheit" ? "°F" : key === "k" || key === "kelvin" ? "K" : "°C";
  return key;
}

export const commandList = [
  ["unit", "Convert units (/unit 10 km mi, /unit 100 f c)"],
  ["units", "List categories and unit aliases (/units or /units length)"],
];

export async function registerHandlers(bot) {
  bot.command("units", async (ctx) => {
    const query = String(ctx.payload || "").trim().toLowerCase();
    if (!query) {
      const lines = ["📐 <b>Unit converter</b>", "", "Usage: <code>/unit 10 km mi</code> or <code>/unit 100 f c</code>", "", "<b>Categories</b>"];
      Object.keys(CATEGORIES).forEach((name) => lines.push("• <b>" + name + "</b> — " + Object.keys(CATEGORIES[name].units).slice(0, 8).join(", ") + "…"));
      lines.push("", "Send /units CATEGORY to see every alias, e.g. /units temperature.");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }
    const category = CATEGORIES[query];
    if (!category) { await ctx.reply("Unknown category \"" + escapeHtml(query) + "\". Categories: " + Object.keys(CATEGORIES).join(", ")); return; }
    await ctx.reply("📐 <b>" + query + "</b> (base unit: " + category.base + ")\n\n" + Object.keys(category.units).join(" · ") + "\n\nExample: /unit 1 " + Object.keys(category.units)[0] + " " + (Object.keys(category.units)[1] || Object.keys(category.units)[0]), { parse_mode: "HTML" });
  });

  bot.command("unit", async (ctx) => {
    const parsed = parseQuery(ctx.payload);
    if (!parsed) { await ctx.reply("Usage: /unit VALUE FROM TO\nExamples: /unit 10 km mi · /unit 100 f c · /unit 2.5 gb mb · /unit 70 kg lb\nSend /units to see categories and aliases."); return; }
    const from = findCategory(parsed.from);
    const to = findCategory(parsed.to);
    if (!from || !to) {
      const missing = !from ? parsed.from : parsed.to;
      await ctx.reply("Unknown unit \"" + escapeHtml(missing) + "\". Send /units to see every supported alias.");
      return;
    }
    if (from.name !== to.name) {
      await ctx.reply("Those units measure different things (" + from.name + " vs " + to.name + "). Both units must be in the same category — send /units for the list.");
      return;
    }
    let result;
    if (from.name === "temperature") result = convertTemperature(parsed.value, from.key, to.key);
    else {
      const baseValue = parsed.value * from.info.units[from.key];
      result = baseValue / to.info.units[to.key];
    }
    if (!Number.isFinite(result)) { await ctx.reply("That conversion produced an invalid number. Check the value and units."); return; }
    const pretty = Number.isInteger(result) && Math.abs(result) < 1e15 ? result.toLocaleString("en-US") : formatNumber(result, 12);
    let extra = "";
    if (from.name === "temperature") {
      const celsius = convertTemperature(parsed.value, from.key, "c");
      extra = "\n\nIn Celsius: " + formatNumber(celsius, 8) + " °C · Fahrenheit: " + formatNumber(convertTemperature(parsed.value, from.key, "f"), 8) + " °F · Kelvin: " + formatNumber(convertTemperature(parsed.value, from.key, "k"), 8) + " K";
    }
    await ctx.reply("📐 <b>" + escapeHtml(formatNumber(parsed.value, 12)) + " " + escapeHtml(unitLabel(from.name, from.key)) + " = " + escapeHtml(pretty) + " " + escapeHtml(unitLabel(to.name, to.key)) + "</b>\n<i>" + from.name + " → " + to.name + "</i>" + extra, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  IP Info Bot                                                                */
/* -------------------------------------------------------------------------- */

const ipInfo: TemplateDef = {
  id: "ip-info",
  name: "IP Info Bot",
  description: "Look up IP geolocation, ISP, ASN and timezone, and resolve domain names to IP addresses.",
  price: 0,
  category: "Developer",
  tags: ["ip", "dns", "network", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+ip+lookup+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram IP lookup bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Validates the address locally with node:net isIP, then queries the keyless ipwho.is API for country, city, ISP, organisation, ASN, timezone and coordinates. Private, reserved or malformed addresses are rejected before any request is made. /ipdomain example.com resolves A and AAAA records through Google Public DNS-over-HTTPS (dns.google) and lists up to 8 addresses, reporting NXDOMAIN or empty answers honestly. No user data is stored.",
  commands: [
    { command: "ip", description: "Look up an IP address (/ip 8.8.8.8)" },
    { command: "ipdomain", description: "Resolve a domain to IPv4 and IPv6 addresses (/ipdomain example.com)" },
  ],
  commandsCode: String.raw`import { isIP } from "node:net";
import { escapeHtml, getJson } from "./kit.js";

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

async function lookupIp(ip) {
  const data = await getJson("https://ipwho.is/" + encodeURIComponent(ip), {}, 15000);
  if (!data || data.success === false) throw new Error((data && data.message) || "IP lookup failed");
  return data;
}

async function resolveDns(name, type) {
  return getJson("https://dns.google/resolve?name=" + encodeURIComponent(name) + "&type=" + type, { headers: { Accept: "application/dns-json" } }, 12000);
}

function statusText(status) {
  if (status === 0) return "OK";
  if (status === 3) return "NXDOMAIN (domain does not exist)";
  return "DNS status " + status;
}

export const commandList = [
  ["ip", "Look up an IP address (/ip 8.8.8.8)"],
  ["ipdomain", "Resolve a domain to IPv4 and IPv6 addresses (/ipdomain example.com)"],
];

export async function registerHandlers(bot) {
  bot.command("ip", async (ctx) => {
    const input = String(ctx.payload || "").trim().split(/\s+/)[0] || "";
    if (!input) { await ctx.reply("Usage: /ip ADDRESS\nExample: /ip 8.8.8.8\nShows country, city, ISP, ASN, timezone and coordinates via ipwho.is."); return; }
    const version = isIP(input);
    if (!version) { await ctx.reply("\"" + escapeHtml(input) + "\" is not a valid IPv4 or IPv6 address. Example: /ip 1.1.1.1"); return; }
    try {
      const data = await lookupIp(input);
      const connection = data.connection || {};
      const timezone = data.timezone || {};
      const flag = data.flag && data.flag.emoji ? data.flag.emoji + " " : "";
      const lines = [
        "🌍 <b>IP lookup — " + escapeHtml(data.ip || input) + "</b>",
        "",
        flag + escapeHtml(data.country || "Unknown country") + (data.country_code ? " (" + escapeHtml(data.country_code) + ")" : ""),
        [data.region, data.city].filter(Boolean).length ? "📍 " + escapeHtml([data.region, data.city].filter(Boolean).join(", ")) + (data.postal ? " · " + escapeHtml(data.postal) : "") : "",
        connection.isp ? "🏢 ISP: " + escapeHtml(connection.isp) : "",
        connection.org ? "🏛 Organisation: " + escapeHtml(connection.org) : "",
        connection.asn ? "🔢 ASN: AS" + escapeHtml(connection.asn) + (connection.domain ? " · " + escapeHtml(connection.domain) : "") : "",
        timezone.id ? "🕒 Timezone: " + escapeHtml(timezone.id) + (timezone.utc ? " (UTC" + escapeHtml(timezone.utc) + ")" : "") : "",
        typeof data.latitude === "number" && typeof data.longitude === "number" ? "🧭 Coordinates: " + data.latitude.toFixed(4) + ", " + data.longitude.toFixed(4) : "",
        "🔖 Type: " + escapeHtml(data.type || (version === 6 ? "IPv6" : "IPv4")),
        "",
        "<i>Geolocation via ipwho.is · city-level accuracy, not a precise device location.</i>",
      ].filter(Boolean);
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("Lookup failed for " + escapeHtml(input) + ": " + escapeHtml(String(error.message || error).slice(0, 200)));
    }
  });

  bot.command("ipdomain", async (ctx) => {
    const name = String(ctx.payload || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
    if (!name) { await ctx.reply("Usage: /ipdomain DOMAIN\nExample: /ipdomain example.com\nResolves IPv4 (A) and IPv6 (AAAA) records via Google DNS."); return; }
    if (/^[0-9.]+$/.test(name) || name.includes(":")) { await ctx.reply("That is an IP address, not a domain. Use /ip " + name + " instead."); return; }
    if (!DOMAIN_RE.test(name)) { await ctx.reply("\"" + escapeHtml(name) + "\" does not look like a valid domain name. Example: /ipdomain example.com"); return; }
    try {
      const results = await Promise.all([
        resolveDns(name, "A").catch(() => null),
        resolveDns(name, "AAAA").catch(() => null),
      ]);
      const a = results[0];
      const aaaa = results[1];
      const v4 = ((a && a.Answer) || []).filter((r) => r.type === 1).map((r) => r.data);
      const v6 = ((aaaa && aaaa.Answer) || []).filter((r) => r.type === 28).map((r) => r.data);
      const cname = ((a && a.Answer) || []).filter((r) => r.type === 5).map((r) => r.data);
      const lines = ["🌐 <b>DNS lookup — " + escapeHtml(name) + "</b>", ""];
      if (cname.length) lines.push("CNAME: " + escapeHtml(cname.join(", ")));
      lines.push("<b>IPv4 (A)</b>: " + (v4.length ? v4.slice(0, 8).map((ip) => "<code>" + escapeHtml(ip) + "</code>").join(", ") : "none"));
      lines.push("<b>IPv6 (AAAA)</b>: " + (v6.length ? v6.slice(0, 8).map((ip) => "<code>" + escapeHtml(ip) + "</code>").join(", ") : "none"));
      if (a && a.Status !== 0) lines.push("", "A record status: " + escapeHtml(statusText(a.Status)));
      if (aaaa && aaaa.Status !== 0 && aaaa.Status !== 3) lines.push("AAAA record status: " + escapeHtml(statusText(aaaa.Status)));
      if (!v4.length && !v6.length && !cname.length) lines.push("", "No A or AAAA records were returned for this domain.");
      lines.push("", "<i>Resolved via dns.google · TTL values omitted.</i>");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    } catch (error) {
      await ctx.reply("DNS lookup failed for " + escapeHtml(name) + ": " + escapeHtml(String(error.message || error).slice(0, 200)));
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Lyrics Finder Bot                                                          */
/* -------------------------------------------------------------------------- */

const lyricsFinder: TemplateDef = {
  id: "lyrics-finder",
  name: "Lyrics Finder Bot",
  description: "Find song lyrics by artist and title, or search by a few words of the song.",
  price: 0,
  category: "Media",
  tags: ["lyrics", "music", "search", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+lyrics+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram lyrics bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Uses the keyless lyrics.ovh API. Write /lyrics Artist - Title for a direct lookup, or /lyrics some words from the song and the bot searches the lyrics.ovh suggest index, picks the best match and fetches the full lyrics. Long lyrics are split safely across multiple messages, HTML is escaped, and missing songs get a clear message with a suggestion to check the spelling. No API key or storage needed.",
  commands: [{ command: "lyrics", description: "Find lyrics (/lyrics Artist - Title or /lyrics song words)" }],
  commandsCode: String.raw`import { escapeHtml, getJson, sendLongHtml } from "./kit.js";

function splitQuery(raw) {
  const text = String(raw || "").trim();
  const match = /^(.+?)\s+(?:-|–|—|\||by)\s+(.+)$/i.exec(text);
  if (match) return { artist: match[1].trim(), title: match[2].trim(), direct: true };
  return { artist: "", title: text, direct: false };
}

async function fetchLyrics(artist, title) {
  const data = await getJson("https://api.lyrics.ovh/v1/" + encodeURIComponent(artist) + "/" + encodeURIComponent(title), {}, 18000);
  const lyrics = String((data && data.lyrics) || "").replace(/\r\n/g, "\n").trim();
  if (!lyrics) throw new Error("No lyrics text returned");
  return lyrics;
}

function cleanTitle(title) {
  return String(title || "").replace(/\s*[\(\[].*?[\)\]]\s*/g, " ").replace(/\s+/g, " ").trim();
}

async function suggest(query) {
  const data = await getJson("https://api.lyrics.ovh/suggest/" + encodeURIComponent(query), {}, 18000);
  const list = (data && data.data) || [];
  return list.slice(0, 5).map((item) => ({ artist: (item.artist && item.artist.name) || "", title: item.title || "", album: (item.album && item.album.title) || "" })).filter((item) => item.artist && item.title);
}

export const commandList = [
  ["lyrics", "Find lyrics (/lyrics Artist - Title or /lyrics song words)"],
];

export async function registerHandlers(bot) {
  bot.command("lyrics", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage:\n/lyrics Artist - Title\n/lyrics words from the song\n\nExamples:\n/lyrics Adele - Hello\n/lyrics blinding lights"); return; }
    const parsed = splitQuery(raw);
    let found = null;
    let lastError = null;
    if (parsed.direct) {
      try {
        const lyrics = await fetchLyrics(parsed.artist, parsed.title);
        found = { artist: parsed.artist, title: parsed.title, lyrics: lyrics };
      } catch (error) {
        lastError = error;
      }
    }
    if (!found) {
      let suggestions = [];
      try {
        suggestions = await suggest(parsed.direct ? parsed.artist + " " + parsed.title : raw);
      } catch (error) {
        if (!lastError) lastError = error;
      }
      for (const item of suggestions.slice(0, 3)) {
        const candidates = [item.title, cleanTitle(item.title)].filter((value, index, arr) => value && arr.indexOf(value) === index);
        for (const title of candidates) {
          try {
            const lyrics = await fetchLyrics(item.artist, title);
            found = { artist: item.artist, title: item.title, lyrics: lyrics };
            break;
          } catch (error) {
            lastError = error;
          }
        }
        if (found) break;
      }
    }
    if (!found) {
      const hint = parsed.direct ? "" : "\nTry the format /lyrics Artist - Title for an exact lookup.";
      const reason = lastError ? " (" + String(lastError.message || lastError).slice(0, 120) + ")" : "";
      await ctx.reply("No lyrics found for \"" + raw + "\"" + reason + "." + hint);
      return;
    }
    const header = "🎵 <b>" + escapeHtml(found.title) + "</b> — " + escapeHtml(found.artist) + "\n\n";
    await sendLongHtml(ctx, header + escapeHtml(found.lyrics), {});
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Urban Dictionary Bot                                                       */
/* -------------------------------------------------------------------------- */

const urbanDictionary: TemplateDef = {
  id: "urban-dictionary",
  name: "Urban Dictionary Bot",
  description: "Look up slang and informal definitions with examples, straight from Urban Dictionary.",
  price: 0,
  category: "Reference",
  tags: ["slang", "dictionary", "urban", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+urban+dictionary+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram slang dictionary bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Queries the unofficial Urban Dictionary JSON API (api.urbandictionary.com/v0/define and /random) with no key. /urban word returns the top two definitions with examples, author, thumbs-up/down counts and a link to the full entry; square-bracket cross-reference links are flattened so the text reads cleanly. /urbanrandom sends a random entry. Definitions are escaped for HTML and chunked to fit Telegram; words with no entries get a clear message.",
  commands: [
    { command: "urban", description: "Look up a slang word (/urban rizz)" },
    { command: "urbanrandom", description: "Show a random Urban Dictionary entry" },
  ],
  commandsCode: String.raw`import { escapeHtml, getJson, sendLongHtml } from "./kit.js";

const HEADERS = { "User-Agent": "TeleBotCreator/1.0", Accept: "application/json" };

function cleanText(value) {
  return String(value || "").replace(/\[|\]/g, "").replace(/\r\n/g, "\n").trim();
}

function formatEntry(entry, index) {
  const lines = [];
  if (index !== null) lines.push("<b>" + index + ". " + escapeHtml(entry.word || "Entry") + "</b>");
  else lines.push("<b>" + escapeHtml(entry.word || "Entry") + "</b>");
  lines.push(escapeHtml(cleanText(entry.definition) || "(no definition)"));
  if (entry.example) lines.push("", "<i>Example:</i> " + escapeHtml(cleanText(entry.example)));
  const meta = [];
  if (typeof entry.thumbs_up === "number") meta.push("👍 " + entry.thumbs_up);
  if (typeof entry.thumbs_down === "number") meta.push("👎 " + entry.thumbs_down);
  if (entry.author) meta.push("by " + escapeHtml(entry.author));
  if (meta.length) lines.push("", meta.join(" · "));
  if (entry.permalink) lines.push(entry.permalink);
  return lines.join("\n");
}

async function define(term) {
  const data = await getJson("https://api.urbandictionary.com/v0/define?term=" + encodeURIComponent(term), { headers: HEADERS }, 15000);
  return (data && Array.isArray(data.list) ? data.list : []).filter((entry) => entry && entry.definition);
}

async function randomEntries() {
  const data = await getJson("https://api.urbandictionary.com/v0/random", { headers: HEADERS }, 15000);
  return (data && Array.isArray(data.list) ? data.list : []).filter((entry) => entry && entry.definition);
}

export const commandList = [
  ["urban", "Look up a slang word (/urban rizz)"],
  ["urbanrandom", "Show a random Urban Dictionary entry"],
];

export async function registerHandlers(bot) {
  bot.command("urban", async (ctx) => {
    const term = String(ctx.payload || "").trim();
    if (!term) { await ctx.reply("Usage: /urban WORD OR PHRASE\nExample: /urban ghosting\nUse /urbanrandom for a random entry."); return; }
    try {
      const entries = await define(term);
      if (!entries.length) { await ctx.reply("Urban Dictionary has no entry for \"" + term + "\". Check the spelling or try /urbanrandom."); return; }
      const blocks = entries.slice(0, 2).map((entry, index) => formatEntry(entry, index + 1));
      const text = "📖 <b>Urban Dictionary — " + escapeHtml(term) + "</b>\n\n" + blocks.join("\n\n➖➖➖\n\n");
      await sendLongHtml(ctx, text, {});
    } catch (error) {
      await ctx.reply("Urban Dictionary lookup failed right now (" + String(error.message || error).slice(0, 140) + "). Try again in a moment.");
    }
  });

  bot.command("urbanrandom", async (ctx) => {
    try {
      const entries = await randomEntries();
      if (!entries.length) { await ctx.reply("Urban Dictionary did not return a random entry. Try again."); return; }
      const text = "🎲 <b>Random Urban Dictionary entry</b>\n\n" + formatEntry(entries[0], null);
      await sendLongHtml(ctx, text, {});
    } catch (error) {
      await ctx.reply("Could not fetch a random Urban Dictionary entry right now. Try again in a moment.");
    }
  });
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Todo & Reminder Bot                                                        */
/* -------------------------------------------------------------------------- */

const todoReminder: TemplateDef = {
  id: "todo-reminder",
  name: "Todo & Reminder Bot",
  description: "Keep a personal to-do list and get private Telegram reminders at the right time.",
  price: 0,
  category: "Productivity",
  tags: ["todo", "reminders", "productivity", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+todo+reminder+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram to-do and reminder bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Each user gets a private to-do list and reminder queue saved in data/todo.json, so everything survives restarts. /todo add text, /todo list, /todo done ID, /todo del ID and /todo clear manage tasks (up to 100 open per user). /remind 10m text, /remind 2h text, /remind 1d text or /remind 2026-12-31 09:00 text schedule a reminder (up to 50 pending per user, date format uses the server's local timezone). A background tick runs every 20 seconds and DMs the user when a reminder is due, even if the bot is in groups. /reminders lists pending reminders and /unremind ID cancels one.",
  commands: [
    { command: "todo", description: "Manage your to-do list (/todo add|list|done|del|clear)" },
    { command: "remind", description: "Schedule a reminder (/remind 10m text or /remind 2026-12-31 09:00 text)" },
    { command: "reminders", description: "List your pending reminders" },
    { command: "unremind", description: "Cancel a reminder (/unremind ID)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, loadStore } from "./kit.js";

const store = loadStore("todo", { users: {} });
store.users = store.users || {};

function getUser(from) {
  const id = String(from.id);
  if (!store.users[id]) store.users[id] = { todos: [], reminders: [], nextTodoId: 1, nextReminderId: 1 };
  const user = store.users[id];
  user.todos = Array.isArray(user.todos) ? user.todos : [];
  user.reminders = Array.isArray(user.reminders) ? user.reminders : [];
  user.nextTodoId = Number(user.nextTodoId) || 1;
  user.nextReminderId = Number(user.nextReminderId) || 1;
  return user;
}

function parseWhen(payload) {
  const text = String(payload || "").trim();
  const duration = /^(\d+)\s*(s|m|h|d)\s+([\s\S]+)$/i.exec(text);
  if (duration) {
    const amount = Number(duration[1]);
    const unit = duration[2].toLowerCase();
    const mult = unit === "s" ? 1000 : unit === "m" ? 60000 : unit === "h" ? 3600000 : 86400000;
    const dueAt = Date.now() + amount * mult;
    if (amount <= 0) return { error: "Duration must be at least 1 second." };
    if (dueAt - Date.now() > 365 * 86400000) return { error: "Reminders can be at most 365 days ahead." };
    return { dueAt: dueAt, text: duration[3].trim() };
  }
  const absolute = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})\s+([\s\S]+)$/.exec(text);
  if (absolute) {
    const year = Number(absolute[1]);
    const month = Number(absolute[2]);
    const day = Number(absolute[3]);
    const hour = Number(absolute[4]);
    const minute = Number(absolute[5]);
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return { error: "Invalid date or time. Use YYYY-MM-DD HH:MM (24-hour)." };
    const date = new Date(year, month - 1, day, hour, minute, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return { error: "That calendar date does not exist." };
    if (date.getTime() <= Date.now()) return { error: "That time is already in the past (server local time)." };
    return { dueAt: date.getTime(), text: absolute[6].trim() };
  }
  return { error: "Could not read the time. Examples: /remind 10m stretch · /remind 2h call mum · /remind 1d submit report · /remind 2026-12-31 09:00 party" };
}

function formatDue(timestamp) {
  try {
    return new Date(timestamp).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  } catch (error) {
    return new Date(timestamp).toISOString();
  }
}

function remainingText(timestamp) {
  const diff = Math.max(0, timestamp - Date.now());
  const minutes = Math.ceil(diff / 60000);
  if (minutes < 60) return "in " + minutes + " min";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return "in " + hours + "h " + (minutes % 60) + "m";
  return "in " + Math.floor(hours / 24) + "d " + (hours % 24) + "h";
}

let timer = null;
let sending = false;

async function tick(bot) {
  if (sending) return;
  sending = true;
  try {
    const now = Date.now();
    const due = [];
    Object.keys(store.users).forEach((uid) => {
      const user = store.users[uid];
      if (!user || !Array.isArray(user.reminders)) return;
      user.reminders.forEach((reminder) => {
        if (!reminder.sentAt && reminder.dueAt <= now) due.push({ uid: uid, reminder: reminder });
      });
    });
    if (!due.length) return;
    let changed = false;
    for (const item of due.slice(0, 30)) {
      const reminder = item.reminder;
      try {
        await bot.telegram.sendMessage(item.uid, "⏰ <b>Reminder</b>\n\n" + escapeHtml(reminder.text) + "\n\n<i>Set " + escapeHtml(formatDue(reminder.createdAt)) + " · /unremind " + reminder.id + "</i>", { parse_mode: "HTML" });
      } catch (error) {
        console.warn("[reminders] could not DM " + item.uid + ":", error && error.message ? error.message : error);
      }
      reminder.sentAt = Date.now();
      changed = true;
    }
    store.users = store.users || {};
    if (changed) {
      Object.keys(store.users).forEach((uid) => {
        const user = store.users[uid];
        if (user && Array.isArray(user.reminders)) user.reminders = user.reminders.filter((reminder) => !reminder.sentAt || Date.now() - reminder.sentAt < 86400000);
      });
      store.save();
    }
  } finally {
    sending = false;
  }
}

export const commandList = [
  ["todo", "Manage your to-do list (/todo add|list|done|del|clear)"],
  ["remind", "Schedule a reminder (/remind 10m text or /remind 2026-12-31 09:00 text)"],
  ["reminders", "List your pending reminders"],
  ["unremind", "Cancel a reminder (/unremind ID)"],
];

export async function registerHandlers(bot) {
  bot.command("todo", async (ctx) => {
    const user = getUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const space = raw.indexOf(" ");
    const action = (space === -1 ? raw : raw.slice(0, space)).toLowerCase();
    const rest = space === -1 ? "" : raw.slice(space + 1).trim();
    if (action === "add") {
      if (!rest) { await ctx.reply("Usage: /todo add buy milk and eggs"); return; }
      const open = user.todos.filter((item) => !item.done).length;
      if (open >= 100) { await ctx.reply("You already have 100 open tasks. Finish or delete some first with /todo list."); return; }
      const item = { id: user.nextTodoId, text: rest.slice(0, 300), done: false, createdAt: Date.now(), doneAt: null };
      user.nextTodoId += 1;
      user.todos.push(item);
      store.save();
      await ctx.reply("✅ Added task #" + item.id + ": " + escapeHtml(item.text) + "\n\nSee it with /todo list.");
      return;
    }
    if (action === "list" || action === "") {
      if (!user.todos.length) { await ctx.reply("Your to-do list is empty. Add a task with /todo add buy milk."); return; }
      const open = user.todos.filter((item) => !item.done);
      const done = user.todos.filter((item) => item.done).slice(-10);
      const lines = ["📝 <b>Your to-do list</b> — " + open.length + " open · " + user.todos.filter((item) => item.done).length + " done", ""];
      open.slice(0, 25).forEach((item) => lines.push("⬜ <b>#" + item.id + "</b> " + escapeHtml(item.text)));
      if (open.length > 25) lines.push("… and " + (open.length - 25) + " more open tasks.");
      if (done.length) { lines.push("", "<b>Recently done</b>"); done.forEach((item) => lines.push("✅ #" + item.id + " " + escapeHtml(item.text))); }
      lines.push("", "/todo done ID · /todo del ID · /todo clear (removes completed) · /todo clearall");
      await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }
    if (action === "done") {
      const item = user.todos.find((entry) => entry.id === Number(rest));
      if (!item) { await ctx.reply("Task not found. Use /todo list to see task IDs, then /todo done ID."); return; }
      if (item.done) { await ctx.reply("Task #" + item.id + " is already done."); return; }
      item.done = true;
      item.doneAt = Date.now();
      store.save();
      await ctx.reply("🎉 Completed task #" + item.id + ": " + escapeHtml(item.text));
      return;
    }
    if (action === "del") {
      const index = user.todos.findIndex((entry) => entry.id === Number(rest));
      if (index === -1) { await ctx.reply("Task not found. Use /todo list to see task IDs."); return; }
      const removed = user.todos.splice(index, 1)[0];
      store.save();
      await ctx.reply("🗑 Deleted task #" + removed.id + ": " + escapeHtml(removed.text));
      return;
    }
    if (action === "clear") {
      const before = user.todos.length;
      user.todos = user.todos.filter((item) => !item.done);
      store.save();
      await ctx.reply("🧹 Removed " + (before - user.todos.length) + " completed task(s). " + user.todos.length + " open task(s) remain.");
      return;
    }
    if (action === "clearall") {
      const count = user.todos.length;
      user.todos = [];
      store.save();
      await ctx.reply("🧹 Cleared all " + count + " task(s). Start fresh with /todo add.");
      return;
    }
    await ctx.reply("Unknown todo action \"" + escapeHtml(action) + "\".\nUse: /todo add TEXT · /todo list · /todo done ID · /todo del ID · /todo clear · /todo clearall");
  });

  bot.command("remind", async (ctx) => {
    const user = getUser(ctx.from);
    const parsed = parseWhen(ctx.payload);
    if (parsed.error) { await ctx.reply(parsed.error); return; }
    const pending = user.reminders.filter((reminder) => !reminder.sentAt);
    if (pending.length >= 50) { await ctx.reply("You already have 50 pending reminders. Cancel one with /unremind ID before adding more."); return; }
    const reminder = { id: user.nextReminderId, text: parsed.text.slice(0, 500), createdAt: Date.now(), dueAt: parsed.dueAt, sentAt: null };
    user.nextReminderId += 1;
    user.reminders.push(reminder);
    store.save();
    await ctx.reply("⏰ <b>Reminder #" + reminder.id + " set</b>\n" + escapeHtml(reminder.text) + "\n\nWhen: " + escapeHtml(formatDue(reminder.dueAt)) + " (" + remainingText(reminder.dueAt) + ")\nCancel with /unremind " + reminder.id, { parse_mode: "HTML" });
  });

  bot.command("reminders", async (ctx) => {
    const user = getUser(ctx.from);
    const pending = user.reminders.filter((reminder) => !reminder.sentAt).sort((a, b) => a.dueAt - b.dueAt);
    if (!pending.length) { await ctx.reply("You have no pending reminders. Create one with /remind 10m stretch."); return; }
    const lines = ["⏰ <b>Pending reminders</b>", ""];
    pending.slice(0, 30).forEach((reminder) => lines.push("#" + reminder.id + " · " + escapeHtml(formatDue(reminder.dueAt)) + " (" + remainingText(reminder.dueAt) + ") — " + escapeHtml(reminder.text)));
    if (pending.length > 30) lines.push("… and " + (pending.length - 30) + " more.");
    lines.push("", "Cancel one with /unremind ID.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("unremind", async (ctx) => {
    const user = getUser(ctx.from);
    const raw = String(ctx.payload || "").trim();
    const id = Number(raw.replace(/^#/, ""));
    if (!raw || !Number.isInteger(id)) { await ctx.reply("Usage: /unremind ID\nSee your reminder IDs with /reminders."); return; }
    const index = user.reminders.findIndex((reminder) => reminder.id === id && !reminder.sentAt);
    if (index === -1) { await ctx.reply("No pending reminder #" + id + ". Check /reminders for IDs."); return; }
    const removed = user.reminders.splice(index, 1)[0];
    store.save();
    await ctx.reply("🗑 Cancelled reminder #" + removed.id + ": " + escapeHtml(removed.text));
  });
}

export async function startBackground(bot) {
  if (timer) clearInterval(timer);
  timer = setInterval(() => { tick(bot).catch((error) => console.error("[reminders] tick failed:", error && error.message ? error.message : error)); }, 20000);
  setTimeout(() => { tick(bot).catch(() => {}); }, 4000).unref();
  return function stop() { if (timer) clearInterval(timer); timer = null; };
}

export async function stopBackground() {
  if (timer) clearInterval(timer);
  timer = null;
}
`,
};

/* -------------------------------------------------------------------------- */
/*  Text Tools Bot                                                             */
/* -------------------------------------------------------------------------- */

const textTools: TemplateDef = {
  id: "text-tools",
  name: "Text Tools Bot",
  description: "Transform, encode and analyse text: case changes, Base64, hex, ROT13, slugs and word counts.",
  price: 0,
  category: "Text Tools",
  tags: ["text", "base64", "encoding", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+text+tools+bot&type=repositories",
  sourceNote: "Inspired by popular open-source Telegram text utility bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "Every command works on either the text after the command or the message you reply to. /upper, /lower, /title, /reverse and /slugify reformat text; /b64encode, /b64decode, /hexencode, /hexdecode and /rot13 encode or decode UTF-8 safely; /count reports characters with and without spaces, words, lines, sentences, paragraphs and estimated reading time. Everything runs locally in the bot with no external API, results are HTML-escaped and long output is truncated cleanly.",
  commands: [
    { command: "upper", description: "UPPERCASE text (reply or /upper text)" },
    { command: "lower", description: "lowercase text (reply or /lower text)" },
    { command: "title", description: "Title Case text (reply or /title text)" },
    { command: "reverse", description: "Reverse text character by character" },
    { command: "count", description: "Count characters, words, lines and reading time" },
    { command: "slugify", description: "Turn text into a URL slug" },
    { command: "b64encode", description: "Encode text to Base64" },
    { command: "b64decode", description: "Decode Base64 to text" },
    { command: "hexencode", description: "Encode text to hexadecimal" },
    { command: "hexdecode", description: "Decode hexadecimal to text" },
    { command: "rot13", description: "Apply ROT13 letter rotation" },
  ],
  commandsCode: String.raw`import { escapeHtml } from "./kit.js";

function inputOf(ctx) {
  const msg = ctx.message || {};
  if (msg.reply_to_message) {
    const replied = msg.reply_to_message;
    const value = replied.text != null ? replied.text : replied.caption != null ? replied.caption : "";
    if (String(value).trim()) return String(value);
  }
  return String(ctx.payload || "").trim();
}

async function sendResult(ctx, title, text, extraNote) {
  const full = String(text);
  const limit = 3500;
  const shown = full.length > limit ? full.slice(0, limit) + "…" : full;
  const lines = [title];
  if (extraNote) lines.push(extraNote);
  lines.push("", "<pre>" + escapeHtml(shown) + "</pre>");
  if (full.length > limit) lines.push("<i>Output truncated: showing " + limit + " of " + full.length + " characters.</i>");
  await ctx.reply(lines.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
}

function cleanBase64(value) {
  return String(value).replace(/\s+/g, "");
}

export const commandList = [
  ["upper", "UPPERCASE text (reply or /upper text)"],
  ["lower", "lowercase text (reply or /lower text)"],
  ["title", "Title Case text (reply or /title text)"],
  ["reverse", "Reverse text character by character"],
  ["count", "Count characters, words, lines and reading time"],
  ["slugify", "Turn text into a URL slug"],
  ["b64encode", "Encode text to Base64"],
  ["b64decode", "Decode Base64 to text"],
  ["hexencode", "Encode text to hexadecimal"],
  ["hexdecode", "Decode hexadecimal to text"],
  ["rot13", "Apply ROT13 letter rotation"],
];

export async function registerHandlers(bot) {
  const usage = "Reply to a text message or put the text after the command, for example:\n/upper hello world";

  bot.command("upper", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /upper TEXT\n" + usage); return; }
    await sendResult(ctx, "🔠 <b>UPPERCASE</b>", input.toUpperCase());
  });

  bot.command("lower", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /lower TEXT\n" + usage); return; }
    await sendResult(ctx, "🔡 <b>lowercase</b>", input.toLowerCase());
  });

  bot.command("title", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /title TEXT\n" + usage); return; }
    const output = input.toLowerCase().replace(/(^|[\s\-_/(\[\{"'])([a-z])/g, (match, prefix, letter) => prefix + letter.toUpperCase());
    await sendResult(ctx, "🔤 <b>Title Case</b>", output);
  });

  bot.command("reverse", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /reverse TEXT\n" + usage); return; }
    await sendResult(ctx, "↩️ <b>Reversed</b>", Array.from(input).reverse().join(""));
  });

  bot.command("slugify", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /slugify TEXT\n" + usage); return; }
    const slug = input.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
    if (!slug) { await ctx.reply("That text has no Latin letters or digits to build a slug from."); return; }
    await sendResult(ctx, "🔗 <b>URL slug</b>", slug);
  });

  bot.command("count", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /count TEXT\nReply to any message with /count to analyse it."); return; }
    const chars = Array.from(input).length;
    const noSpaces = Array.from(input.replace(/\s/g, "")).length;
    const words = (input.match(/\S+/g) || []).length;
    const lines = input.split(/\r?\n/).length;
    const sentences = (input.match(/[^.!?]+[.!?]+(\s|$)/g) || []).filter((part) => part.trim()).length || (input.trim() ? 1 : 0);
    const paragraphs = input.split(/\n\s*\n/).filter((part) => part.trim()).length;
    const uniqueWords = new Set((input.toLowerCase().match(/[a-z0-9']+/g) || [])).size;
    const readingSeconds = Math.max(1, Math.round((words / 200) * 60));
    const text = [
      "📊 <b>Text statistics</b>",
      "",
      "Characters: <b>" + chars + "</b> (without spaces: " + noSpaces + ")",
      "Words: <b>" + words + "</b> (unique: " + uniqueWords + ")",
      "Lines: " + lines + " · Paragraphs: " + paragraphs + " · Sentences: " + sentences,
      "Reading time: ~" + readingSeconds + " second" + (readingSeconds === 1 ? "" : "s") + " at 200 words/min",
      "UTF-8 size: " + Buffer.byteLength(input, "utf8") + " bytes",
    ];
    await ctx.reply(text.join("\n"), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("b64encode", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /b64encode TEXT\n" + usage); return; }
    await sendResult(ctx, "🔐 <b>Base64 encoded</b>", Buffer.from(input, "utf8").toString("base64"));
  });

  bot.command("b64decode", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /b64decode BASE64\nReply to a message containing Base64 with /b64decode."); return; }
    const value = cleanBase64(input);
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 === 1) { await ctx.reply("That does not look like valid Base64. Check for missing characters and try again."); return; }
    const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
    const decoded = Buffer.from(padded, "base64").toString("utf8");
    if (decoded.includes("\uFFFD")) { await ctx.reply("The Base64 decoded successfully but is binary data, not readable UTF-8 text."); return; }
    await sendResult(ctx, "🔓 <b>Base64 decoded</b>", decoded);
  });

  bot.command("hexencode", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /hexencode TEXT\n" + usage); return; }
    await sendResult(ctx, "🧬 <b>Hex encoded</b>", Buffer.from(input, "utf8").toString("hex"));
  });

  bot.command("hexdecode", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /hexdecode HEX\nReply to a message containing hex with /hexdecode."); return; }
    const value = cleanBase64(input).replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]+$/.test(value) || value.length % 2 !== 0) { await ctx.reply("Hex input must contain an even number of characters using only 0-9 and a-f."); return; }
    const decoded = Buffer.from(value, "hex").toString("utf8");
    if (decoded.includes("\uFFFD")) { await ctx.reply("The hex decoded successfully but is binary data, not readable UTF-8 text."); return; }
    await sendResult(ctx, "🔓 <b>Hex decoded</b>", decoded);
  });

  bot.command("rot13", async (ctx) => {
    const input = inputOf(ctx);
    if (!input) { await ctx.reply("Usage: /rot13 TEXT\n" + usage); return; }
    const output = input.replace(/[a-zA-Z]/g, (ch) => {
      const base = ch <= "Z" ? 65 : 97;
      return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
    });
    await sendResult(ctx, "🔄 <b>ROT13</b>", output);
  });
}
`,
};

export const extraATemplates: TemplateDef[] = [
  qrCodeGenerator,
  wikipediaSearch,
  currencyConverter,
  unitConverter,
  ipInfo,
  lyricsFinder,
  urbanDictionary,
  todoReminder,
  textTools,
];
