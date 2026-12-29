import type { TemplateDef } from "./types.js";

const premiumEmoji: TemplateDef = {
  id: "premium-emoji",
  name: "Premium Emoji Bot",
  description: "Access a large library of premium emojis and stickers.",
  price: 300,
  category: "Text Tools",
  tags: ["emoji", "custom-emoji", "search"],
  origin: "telebot",
  featured: true,
  howItWorks: "Ships with a searchable catalogue of 180+ Unicode emojis organised into 10 categories: /emoji fire, /emoji happy or /emoji food returns matching emojis with their names, and /emojis lists every category. For Telegram custom (premium) emojis, the owner imports any custom emoji sticker set with /addpack set_name (the bot reads every custom_emoji_id via getStickerSet) or registers an ID manually with /addemoji alias custom_emoji_id [fallback]. /premium query then sends those emojis as real custom_emoji entities; if Telegram does not allow this bot to use a particular emoji ID, it falls back to the Unicode emoji and explains why. /packs lists imported packs and /delpack removes one.",
  commands: [
    { command: "emoji", description: "Search the emoji library (/emoji fire)" },
    { command: "emojis", description: "List emoji categories" },
    { command: "premium", description: "Send imported custom emojis (/premium query)" },
    { command: "packs", description: "List custom emoji packs" },
    { command: "addpack", description: "Owner: import a custom emoji sticker set (/addpack set_name)" },
    { command: "addemoji", description: "Owner: register one custom emoji (/addemoji alias custom_emoji_id [fallback])" },
    { command: "delpack", description: "Owner: remove an imported pack (/delpack name)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("premiumemoji", { packs: {} });
store.packs = store.packs || {};

const CATALOG = {
  smileys: [
    ["😀", "grinning face", "happy smile"], ["😃", "grinning face with big eyes", "happy joy"], ["😄", "grinning face with smiling eyes", "happy laugh"],
    ["😁", "beaming face", "grin teeth"], ["😆", "grinning squinting face", "laugh"], ["😅", "grinning face with sweat", "phew"], ["😂", "face with tears of joy", "lol laugh cry"],
    ["🤣", "rolling on the floor laughing", "rofl"], ["😊", "smiling face with smiling eyes", "blush"], ["😇", "smiling face with halo", "angel"], ["🙂", "slightly smiling face", "smile"],
    ["😉", "winking face", "wink"], ["😍", "smiling face with heart-eyes", "love crush"], ["🥰", "smiling face with hearts", "love adore"], ["😘", "face blowing a kiss", "kiss"],
    ["😋", "face savoring food", "yum"], ["😜", "winking face with tongue", "silly"], ["🤪", "zany face", "crazy"], ["🤔", "thinking face", "hmm"], ["🤨", "face with raised eyebrow", "sus"],
    ["😐", "neutral face", "meh"], ["😴", "sleeping face", "sleep tired"], ["😎", "smiling face with sunglasses", "cool"], ["🤩", "star-struck", "wow excited"], ["🥳", "partying face", "party"],
    ["😭", "loudly crying face", "sad cry"], ["😤", "face with steam from nose", "hmph"], ["😡", "enraged face", "angry mad"], ["🤯", "exploding head", "mind blown"], ["😱", "face screaming in fear", "shock"],
    ["🤗", "hugging face", "hug"], ["🤫", "shushing face", "quiet secret"], ["🤭", "face with hand over mouth", "oops"], ["🫡", "saluting face", "yes sir"], ["🤠", "cowboy hat face", "yeehaw"],
    ["😈", "smiling face with horns", "devil"], ["👻", "ghost", "boo"], ["💀", "skull", "dead"], ["🤖", "robot", "bot ai"], ["👽", "alien", "ufo"], ["🤡", "clown face", "clown"], ["💩", "pile of poo", "poop"],
  ],
  gestures: [
    ["👍", "thumbs up", "like ok yes"], ["👎", "thumbs down", "dislike no"], ["👌", "OK hand", "ok perfect"], ["✌️", "victory hand", "peace"], ["🤞", "crossed fingers", "luck"],
    ["🤟", "love-you gesture", "rock"], ["🤘", "sign of the horns", "rock"], ["👏", "clapping hands", "applause clap"], ["🙌", "raising hands", "hooray"], ["🙏", "folded hands", "please thanks pray"],
    ["🤝", "handshake", "deal"], ["💪", "flexed biceps", "strong"], ["🫶", "heart hands", "love"], ["👀", "eyes", "look see"], ["🧠", "brain", "smart"], ["🫀", "anatomical heart", "heart organ"],
    ["👶", "baby", "child"], ["🧑", "person", "user"], ["🧔", "person beard", "beard"], ["👩", "woman", "female"], ["👨", "man", "male"], ["👵", "old woman", "grandma"], ["👴", "old man", "grandpa"],
  ],
  hearts: [
    ["❤️", "red heart", "love"], ["🧡", "orange heart", "love"], ["💛", "yellow heart", "love"], ["💚", "green heart", "love"], ["💙", "blue heart", "love"], ["💜", "purple heart", "love"],
    ["🖤", "black heart", "love"], ["🤍", "white heart", "love"], ["🤎", "brown heart", "love"], ["💔", "broken heart", "sad breakup"], ["❣️", "heart exclamation", "love"], ["💕", "two hearts", "love"],
    ["💞", "revolving hearts", "love"], ["💓", "beating heart", "love"], ["💗", "growing heart", "love"], ["💖", "sparkling heart", "love"], ["💘", "heart with arrow", "cupid"], ["💝", "heart with ribbon", "gift"], ["💟", "heart decoration", "love"], ["❤️‍🔥", "heart on fire", "passion"],
  ],
  animals: [
    ["🐶", "dog face", "puppy pet"], ["🐱", "cat face", "kitten pet"], ["🐭", "mouse face", "rodent"], ["🐹", "hamster", "pet"], ["🐰", "rabbit face", "bunny"], ["🦊", "fox", "clever"],
    ["🐻", "bear", "grizzly"], ["🐼", "panda", "bamboo"], ["🐨", "koala", "australia"], ["🐯", "tiger face", "roar"], ["🦁", "lion", "king"], ["🐮", "cow face", "moo"],
    ["🐷", "pig face", "oink"], ["🐸", "frog", "ribbit"], ["🐵", "monkey face", "ape"], ["🐔", "chicken", "hen"], ["🐧", "penguin", "cold"], ["🐦", "bird", "tweet"],
    ["🦆", "duck", "quack"], ["🦅", "eagle", "usa"], ["🦉", "owl", "wise"], ["🦄", "unicorn", "magic"], ["🐝", "honeybee", "bee"], ["🦋", "butterfly", "pretty"],
    ["🐢", "turtle", "slow"], ["🐍", "snake", "python"], ["🐙", "octopus", "sea"], ["🦑", "squid", "sea"], ["🦀", "crab", "sea"], ["🐬", "dolphin", "sea"], ["🐳", "spouting whale", "sea"], ["🐟", "fish", "sea"],
    ["🦈", "shark", "sea"], ["🐊", "crocodile", "alligator"], ["🐘", "elephant", "big"], ["🦒", "giraffe", "tall"], ["🦓", "zebra", "stripes"], ["🐆", "leopard", "spots"], ["🐎", "horse", "race"],
  ],
  food: [
    ["🍏", "green apple", "fruit"], ["🍎", "red apple", "fruit"], ["🍐", "pear", "fruit"], ["🍊", "tangerine", "orange fruit"], ["🍋", "lemon", "sour"], ["🍌", "banana", "fruit"],
    ["🍉", "watermelon", "fruit"], ["🍇", "grapes", "fruit"], ["🍓", "strawberry", "fruit"], ["🫐", "blueberries", "fruit"], ["🍒", "cherries", "fruit"], ["🍑", "peach", "fruit"], ["🥭", "mango", "fruit"],
    ["🍍", "pineapple", "fruit"], ["🥥", "coconut", "fruit"], ["🥝", "kiwi fruit", "fruit"], ["🍅", "tomato", "fruit"], ["🥑", "avocado", "toast"], ["🥦", "broccoli", "vegetable"], ["🌽", "ear of corn", "maize"],
    ["🥕", "carrot", "rabbit"], ["🍞", "bread", "loaf"], ["🧀", "cheese wedge", "cheese"], ["🥚", "egg", "breakfast"], ["🍳", "cooking", "fried egg"], ["🥞", "pancakes", "breakfast"], ["🥓", "bacon", "breakfast"],
    ["🍔", "hamburger", "burger"], ["🍟", "french fries", "chips"], ["🍕", "pizza", "slice"], ["🌭", "hot dog", "sausage"], ["🥪", "sandwich", "lunch"], ["🌮", "taco", "mexican"], ["🌯", "burrito", "wrap"],
    ["🥗", "green salad", "healthy"], ["🍿", "popcorn", "cinema"], ["🍦", "soft ice cream", "dessert"], ["🍩", "doughnut", "donut"], ["🍪", "cookie", "biscuit"], ["🎂", "birthday cake", "cake"], ["🍰", "shortcake", "cake"],
    ["🍫", "chocolate bar", "sweet"], ["🍬", "candy", "sweet"], ["🍭", "lollipop", "sweet"], ["☕", "hot beverage", "coffee tea"], ["🍵", "teacup without handle", "green tea"], ["🧋", "bubble tea", "boba"], ["🥤", "cup with straw", "soda"], ["🍺", "beer mug", "drink"], ["🍷", "wine glass", "drink"], ["🥂", "clinking glasses", "cheers"],
  ],
  travel: [
    ["🚗", "automobile", "car red"], ["🚕", "taxi", "cab"], ["🚌", "bus", "school"], ["🚎", "trolleybus", "bus"], ["🏎️", "racing car", "fast"], ["🚓", "police car", "cop"], ["🚑", "ambulance", "hospital"],
    ["🚒", "fire engine", "fire"], ["🚚", "delivery truck", "truck"], ["🚜", "tractor", "farm"], ["🛴", "kick scooter", "scooter"], ["🚲", "bicycle", "bike"], ["🛵", "motor scooter", "vespa"], ["🏍️", "motorcycle", "bike"],
    ["✈️", "airplane", "flight travel"], ["🚀", "rocket", "launch space"], ["🛸", "flying saucer", "ufo"], ["🚁", "helicopter", "chopper"], ["⛵", "sailboat", "boat"], ["🚤", "speedboat", "boat"], ["🛳️", "passenger ship", "cruise"],
    ["🗽", "Statue of Liberty", "new york"], ["🗼", "Tokyo tower", "japan"], ["🏰", "castle", "fortress"], ["🎡", "ferris wheel", "fair"], ["🎢", "roller coaster", "theme park"], ["🎠", "carousel horse", "merry go round"],
    ["⛲", "fountain", "park"], ["🏝️", "desert island", "beach"], ["🏖️", "beach with umbrella", "holiday"], ["🌋", "volcano", "eruption"], ["⛰️", "mountain", "peak"], ["🏔️", "snow-capped mountain", "alps"],
    ["🌍", "globe showing Europe-Africa", "earth world"], ["🌎", "globe showing Americas", "earth world"], ["🌏", "globe showing Asia-Australia", "earth world"], ["🌕", "full moon", "moon"], ["🌙", "crescent moon", "night"], ["⭐", "star", "favorite"],
    ["🌟", "glowing star", "shine"], ["✨", "sparkles", "shiny magic"], ["⚡", "high voltage", "lightning power"], ["🔥", "fire", "hot lit"], ["🌈", "rainbow", "pride"], ["☀️", "sun", "sunny"], ["🌤️", "sun behind small cloud", "weather"], ["⛈️", "cloud with lightning and rain", "storm"], ["❄️", "snowflake", "cold winter"],
  ],
  activities: [
    ["⚽", "soccer ball", "football"], ["🏀", "basketball", "hoop"], ["🏈", "american football", "nfl"], ["⚾", "baseball", "mlb"], ["🎾", "tennis", "racket"], ["🏐", "volleyball", "ball"],
    ["🏉", "rugby football", "ball"], ["🎱", "pool 8 ball", "billiards"], ["🏓", "ping pong", "table tennis"], ["🏸", "badminton", "shuttlecock"], ["🥊", "boxing glove", "fight"], ["🥋", "martial arts uniform", "karate"],
    ["🎯", "direct hit", "target dart"], ["🎮", "video game", "controller gaming"], ["🕹️", "joystick", "arcade gaming"], ["🎲", "game die", "dice random"], ["🧩", "puzzle piece", "jigsaw"], ["🎨", "artist palette", "art paint"],
    ["🎬", "clapper board", "movie film"], ["🎤", "microphone", "sing karaoke"], ["🎧", "headphone", "music"], ["🎸", "guitar", "music"], ["🎹", "musical keyboard", "piano"], ["🥁", "drum", "music"], ["🎺", "trumpet", "music"], ["🎻", "violin", "music"],
    ["🎭", "performing arts", "theatre masks"], ["🏆", "trophy", "win champion"], ["🥇", "1st place medal", "gold"], ["🥈", "2nd place medal", "silver"], ["🥉", "3rd place medal", "bronze"], ["🏅", "sports medal", "award"],
  ],
  objects: [
    ["📱", "mobile phone", "smartphone"], ["💻", "laptop", "computer"], ["⌨️", "keyboard", "typing"], ["🖥️", "desktop computer", "monitor"], ["🖨️", "printer", "print"], ["🖱️", "computer mouse", "click"], ["💾", "floppy disk", "save"],
    ["💿", "optical disk", "cd"], ["📷", "camera", "photo"], ["📹", "video camera", "film"], ["🎥", "movie camera", "film"], ["📞", "telephone receiver", "call"], ["📺", "television", "tv"], ["📻", "radio", "fm"],
    ["⏰", "alarm clock", "time"], ["⌚", "watch", "time"], ["💡", "light bulb", "idea"], ["🔦", "flashlight", "torch"], ["🔋", "battery", "power"], ["🔌", "electric plug", "power"], ["💎", "gem stone", "diamond"],
    ["💰", "money bag", "cash"], ["💳", "credit card", "pay"], ["💸", "money with wings", "spend"], ["🧾", "receipt", "bill"], ["📈", "chart increasing", "growth"], ["📉", "chart decreasing", "loss"], ["📊", "bar chart", "stats"],
    ["📌", "pushpin", "pin"], ["📎", "paperclip", "attach"], ["✂️", "scissors", "cut"], ["📏", "straight ruler", "measure"], ["📚", "books", "study"], ["📖", "open book", "read"], ["📝", "memo", "write note"], ["✏️", "pencil", "write"],
    ["🖊️", "pen", "write"], ["📅", "calendar", "date"], ["🗂️", "card index dividers", "files"], ["📦", "package", "box"], ["🎁", "wrapped gift", "present"], ["🎈", "balloon", "party"], ["🎉", "party popper", "celebrate"], ["🎊", "confetti ball", "celebrate"],
    ["🔑", "key", "lock"], ["🔒", "locked", "secure"], ["🔓", "unlocked", "open"], ["🔨", "hammer", "tool"], ["🛠️", "hammer and wrench", "tools"], ["🧲", "magnet", "attract"], ["🧪", "test tube", "science"], ["🔬", "microscope", "science"], ["🔭", "telescope", "space"], ["🩺", "stethoscope", "doctor"], ["💊", "pill", "medicine"], ["🧬", "dna", "science"],
  ],
  symbols: [
    ["✅", "check mark button", "done yes"], ["❌", "cross mark", "no wrong"], ["⚠️", "warning", "caution"], ["❓", "red question mark", "question"], ["❗", "red exclamation mark", "important"], ["💯", "hundred points", "100 perfect"],
    ["🔔", "bell", "notification"], ["🔕", "bell with slash", "mute"], ["➕", "plus", "add"], ["➖", "minus", "subtract"], ["➗", "divide", "division"], ["✖️", "multiply", "times"], ["♾️", "infinity", "forever"],
    ["🔴", "red circle", "dot"], ["🟠", "orange circle", "dot"], ["🟡", "yellow circle", "dot"], ["🟢", "green circle", "dot"], ["🔵", "blue circle", "dot"], ["🟣", "purple circle", "dot"], ["⚫", "black circle", "dot"], ["⚪", "white circle", "dot"],
    ["🔺", "red triangle pointed up", "up"], ["🔻", "red triangle pointed down", "down"], ["🔶", "large orange diamond", "diamond"], ["🔷", "large blue diamond", "diamond"], ["🏁", "chequered flag", "finish"], ["🚩", "triangular flag", "flag"], ["♻️", "recycling symbol", "recycle"],
    ["🔞", "no one under eighteen", "18 adult"], ["📵", "no mobile phones", "no phone"], ["🚫", "prohibited", "forbidden"], ["⛔", "no entry", "stop"], ["💤", "zzz", "sleep"], ["💢", "anger symbol", "angry"], ["💥", "collision", "boom"], ["💫", "dizzy", "stars"], ["💦", "sweat droplets", "water"], ["💨", "dashing away", "wind"],
  ],
};

const CATEGORY_NAMES = { smileys: "Smileys & faces", gestures: "People & gestures", hearts: "Hearts", animals: "Animals", food: "Food & drink", travel: "Travel & weather", activities: "Activities", objects: "Objects & tech", symbols: "Symbols" };

function isOwner(ctx) { return ownerOnly(ctx, config); }

function searchUnicode(query) {
  const q = String(query || "").toLowerCase().trim();
  const tokens = q.split(/\s+/).filter(Boolean);
  const results = [];
  for (const [category, list] of Object.entries(CATALOG)) {
    for (const [emoji, name, keys] of list) {
      const haystack = (name + " " + keys + " " + category + " " + CATEGORY_NAMES[category]).toLowerCase();
      const ok = tokens.length ? tokens.every((t) => haystack.includes(t) || emoji === t) || [...q].some((ch) => ch.length > 1 && emoji.includes(ch)) : true;
      if (ok) results.push({ emoji, name, category });
    }
  }
  return results;
}

function allCustom() {
  const entries = [];
  for (const [pack, items] of Object.entries(store.packs)) {
    for (const item of items || []) entries.push({ ...item, pack });
  }
  return entries;
}

function searchCustom(query) {
  const q = String(query || "").trim().toLowerCase();
  return allCustom().filter((item) => !q || item.emoji === query.trim() || String(item.alias || "").toLowerCase().includes(q) || item.emoji.includes(q) || item.pack.toLowerCase().includes(q));
}

async function sendCustom(ctx, entries) {
  let sent = 0;
  for (const item of entries.slice(0, 5)) {
    const fallback = item.fallback || (item.emoji && !/[a-zA-Z0-9]/.test(item.emoji) ? Array.from(item.emoji)[0] : "⭐");
    try {
      await ctx.reply(fallback, { entities: [{ type: "custom_emoji", offset: 0, length: fallback.length, custom_emoji_id: String(item.id) }] });
      sent += 1;
    } catch (error) {
      await ctx.reply("⚠️ Telegram did not allow this bot to send custom emoji \"" + item.alias + "\" (ID " + item.id + "). Unicode fallback: " + item.emoji + "\nYour bot may need to be added to the emoji pack's owner account or the ID may be outdated.");
    }
  }
  return sent;
}

export const commandList = [
  ["emoji", "Search the emoji library (/emoji fire)"],
  ["emojis", "List emoji categories"],
  ["premium", "Send imported custom emojis (/premium query)"],
  ["packs", "List custom emoji packs"],
  ["addpack", "Owner: import a custom emoji sticker set (/addpack set_name)"],
  ["addemoji", "Owner: register one custom emoji (/addemoji alias id [fallback])"],
  ["delpack", "Owner: remove an imported pack (/delpack name)"],
];

export async function registerHandlers(bot) {
  bot.command("emojis", async (ctx) => {
    const lines = ["<b>Emoji library</b>", ""];
    let total = 0;
    for (const [category, list] of Object.entries(CATALOG)) {
      total += list.length;
      lines.push("<b>" + escapeHtml(CATEGORY_NAMES[category]) + "</b> — /emoji " + category + "\n" + list.slice(0, 8).map((e) => e[0]).join(" "));
    }
    const customCount = allCustom().length;
    lines.push("", "Total Unicode emojis: " + total + " · Custom emoji IDs imported: " + customCount, "Search with /emoji fire or /emoji happy.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("emoji", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    if (!query) { await ctx.reply("Search the emoji library:\n/emoji fire\n/emoji happy\n/emoji cat\n/emoji food\n\nOr send /emojis to list categories."); return; }
    const results = searchUnicode(query);
    if (!results.length) { await ctx.reply("No emojis matched \"" + query + "\". Try a simpler word like fire, love, cat, food, car or star."); return; }
    const lines = results.slice(0, 40).map((r) => r.emoji + "  " + r.name);
    await ctx.reply("<b>Emojis matching \"" + escapeHtml(query) + "\"</b> (" + results.length + ")\n\n" + escapeHtml(lines.join("\n")), { parse_mode: "HTML" });
  });

  bot.command("addpack", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can import custom emoji packs."); return; }
    const name = String(ctx.payload || "").trim().replace(/^https?:\/\/t\.me\/addemoji\//i, "").replace(/^@/, "");
    if (!name) { await ctx.reply("Usage: /addpack set_name\nUse the custom emoji sticker set's short name from its t.me/addemoji/NAME link."); return; }
    try {
      const set = await ctx.telegram.getStickerSet(name);
      const items = (set.stickers || []).filter((s) => s.custom_emoji_id).slice(0, 200).map((s) => ({ alias: s.emoji || "emoji", emoji: s.emoji || "⭐", id: String(s.custom_emoji_id), fallback: s.emoji || "⭐" }));
      if (!items.length) { await ctx.reply("That sticker set has no custom emojis I can read. Make sure it is a custom emoji pack (t.me/addemoji/...)."); return; }
      store.packs[set.name || name] = items;
      store.save();
      await ctx.reply("✅ Imported <b>" + escapeHtml(set.title || name) + "</b> (" + escapeHtml(set.name || name) + ") with " + items.length + " custom emoji" + (items.length === 1 ? "" : "s") + ".\n\nTry /premium " + escapeHtml(items[0].alias) + " or /packs.", { parse_mode: "HTML" });
    } catch (error) {
      await ctx.reply("Could not read that sticker set (" + String(error.message || error).slice(0, 130) + "). Check the set name — custom emoji packs look like t.me/addemoji/Name.");
    }
  });

  bot.command("addemoji", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can register custom emojis."); return; }
    const parts = String(ctx.payload || "").trim().split(/\s+/).filter(Boolean);
    const alias = parts[0] || "";
    const id = (parts[1] || "").replace(/[^0-9]/g, "");
    if (!alias || !id) { await ctx.reply("Usage: /addemoji alias custom_emoji_id [fallback emoji]\nExample: /addemoji party 5368324170671202286 🎉"); return; }
    const fallback = parts[2] || "⭐";
    const pack = store.packs.manual || (store.packs.manual = []);
    pack.push({ alias: alias.slice(0, 40), emoji: fallback, id, fallback, pack: "manual" });
    store.save();
    await ctx.reply("✅ Registered custom emoji \"" + alias.slice(0, 40) + "\" (ID " + id + "). Test it with:\n/premium " + alias.slice(0, 40));
  });

  bot.command("delpack", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can remove packs."); return; }
    const name = String(ctx.payload || "").trim();
    if (!name || !store.packs[name]) { await ctx.reply("Usage: /delpack pack_name\nSee /packs for imported packs."); return; }
    delete store.packs[name];
    store.save();
    await ctx.reply("Removed pack " + name + ".");
  });

  bot.command("packs", async (ctx) => {
    const packs = Object.entries(store.packs);
    if (!packs.length) { await ctx.reply("No custom emoji packs imported yet.\n" + (isOwner(ctx) ? "Import one with /addpack set_name (from a t.me/addemoji/... link) or register an ID with /addemoji alias id." : "The bot owner can add custom emoji packs. Meanwhile, browse " + allCustom().length + " custom emojis (none yet) and the Unicode library with /emojis.")); return; }
    const lines = ["<b>Custom emoji packs</b>", ""];
    for (const [name, items] of packs) lines.push("• <b>" + escapeHtml(name) + "</b> — " + (items || []).length + " emojis" + (items && items.length ? " · " + items.slice(0, 6).map((i) => i.emoji).join(" ") : ""));
    lines.push("", "Send /premium query to try them.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.command("premium", async (ctx) => {
    const query = String(ctx.payload || "").trim();
    const custom = allCustom();
    if (!custom.length) {
      await ctx.reply("No custom (premium) emojis are imported yet.\n" + (isOwner(ctx) ? "Import a custom emoji sticker set with /addpack set_name, or register an ID with /addemoji alias custom_emoji_id." : "Ask the bot owner to import a custom emoji pack with /addpack. Meanwhile search the built-in library with /emoji fire or /emojis."));
      return;
    }
    const matches = searchCustom(query);
    if (!matches.length) { await ctx.reply("No imported custom emoji matched \"" + query + "\". Send /packs to see what is available."); return; }
    const sent = await sendCustom(ctx, matches);
    const list = matches.slice(0, 5).map((m) => m.emoji + " " + m.alias + " · " + m.pack).join("\n");
    await ctx.reply("✨ <b>Premium emojis</b> (" + sent + "/" + Math.min(5, matches.length) + " sent as custom_emoji)\n\n" + escapeHtml(list), { parse_mode: "HTML" });
  });
}
`,
};

const pollMaker: TemplateDef = {
  id: "poll-maker-advanced",
  name: "Poll Maker Advanced Bot",
  description: "Create advanced multi-option polls for any channel or group.",
  price: 120,
  category: "Channels",
  tags: ["polls", "quiz", "channel", "groups"],
  origin: "telebot",
  howItWorks: "Creates real native Telegram polls through the Bot API sendPoll method. One command builds everything: /poll Question | Option A | Option B | Option C. Flags: --multi (multiple answers), --public (non-anonymous), --quiz --correct 2 (quiz with 1-based correct option), --explain text, --shuffle, --seconds 300 (auto-close in 5–600s) and --target @channel or -100... to post in another chat where the bot is an admin (owner only). Question ≤300 chars, 2–10 options ≤100 chars each. Quiz polls reject multiple answers and require a valid correct option.",
  commands: [
    { command: "poll", description: "Create a poll (/poll Question | Opt 1 | Opt 2 [flags])" },
    { command: "pollhelp", description: "Full syntax, flags and examples" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, ownerOnly } from "./kit.js";

function parsePollPayload(input) {
  let text = String(input || "");
  const flags = { isAnonymous: true, allowsMultipleAnswers: false, type: "regular", shuffle: false, correct: null, seconds: null, target: null, explanation: "" };
  const explain = text.match(/\s*--explain(?:=|\s+)([\s\S]*?)(?=\s+--[a-z]+(?:=|\s|$)|$)/i);
  if (explain) { flags.explanation = explain[1].trim(); text = text.replace(explain[0], " "); }
  const target = text.match(/\s*--target(?:=|\s+)(@?[A-Za-z0-9_-]+)/i);
  if (target) { flags.target = target[1]; text = text.replace(target[0], " "); }
  const correct = text.match(/\s*--correct(?:=|\s+)(\d+)/i);
  if (correct) { flags.correct = Number(correct[1]); text = text.replace(correct[0], " "); }
  const seconds = text.match(/\s*--seconds(?:=|\s+)(\d+)/i);
  if (seconds) { flags.seconds = Number(seconds[1]); text = text.replace(seconds[0], " "); }
  text = text.replace(/\s*--(public|anon|anonymous|multi|quiz|shuffle)\b/gi, (full, name) => {
    const flag = String(name).toLowerCase();
    if (flag === "public") flags.isAnonymous = false;
    if (flag === "ano" || flag === "anon" || flag === "anonymous") flags.isAnonymous = true;
    if (flag === "multi") flags.allowsMultipleAnswers = true;
    if (flag === "quiz") flags.type = "quiz";
    if (flag === "shuffle") flags.shuffle = true;
    return " ";
  });
  let parts;
  if (text.includes("|")) parts = text.split("|").map((s) => s.replace(/\s+/g, " ").trim());
  else parts = text.split(/\r?\n/).map((s) => s.trim());
  parts = parts.filter(Boolean);
  return { flags, parts };
}

function validatePoll(flags, parts) {
  if (parts.length < 3) return "Need a question and at least 2 options separated by | (or new lines).";
  const question = parts[0];
  const options = parts.slice(1);
  if (question.length > 300) return "The question is too long (" + question.length + "/300 characters).";
  if (options.length > 10) return "A poll can have at most 10 options (you gave " + options.length + ").";
  for (let i = 0; i < options.length; i += 1) {
    if (!options[i]) return "Option " + (i + 1) + " is empty.";
    if (options[i].length > 100) return "Option " + (i + 1) + " is too long (" + options[i].length + "/100 characters).";
  }
  if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) return "Two options are identical — make every option unique.";
  if (flags.type === "quiz") {
    if (flags.allowsMultipleAnswers) return "Quiz polls cannot allow multiple answers. Remove --multi or --quiz.";
    if (!flags.correct) return "Quiz polls need the correct option number: add --correct 2 (1-based option index).";
    if (flags.correct < 1 || flags.correct > options.length) return "--correct must be between 1 and " + options.length + ".";
    if (flags.explanation && flags.explanation.length > 200) return "The explanation is too long (200 characters max).";
  } else if (flags.correct) {
    return "--correct only works together with --quiz.";
  }
  if (flags.seconds !== null && (flags.seconds < 5 || flags.seconds > 600)) return "--seconds must be between 5 and 600 (Telegram's limit for auto-closing polls).";
  return "";
}

function usage(configBotUsername) {
  return [
    "<b>Poll Maker Advanced — syntax</b>",
    "",
    "<code>/poll Question | Option 1 | Option 2 | Option 3</code>",
    "",
    "Separate the question and options with <b>|</b> — or put each on its own line.",
    "",
    "<b>Flags</b> (anywhere in the command):",
    "• <code>--multi</code> — allow multiple answers",
    "• <code>--public</code> — show who voted (default is anonymous)",
    "• <code>--quiz --correct 2</code> — quiz mode; option 2 is correct",
    "• <code>--explain text</code> — explanation shown after a quiz answer",
    "• <code>--shuffle</code> — shuffle option order",
    "• <code>--seconds 300</code> — auto-close in 5–600 seconds",
    "• <code>--target @channel</code> — post to another chat where I am admin (owner only)",
    "",
    "<b>Examples</b>",
    "<code>/poll Best language? | Python | JavaScript | Go --multi</code>",
    "<code>/poll 2 + 2 = ? | 3 | 4 | 5 --quiz --correct 2 --explain Four is correct.</code>",
    "<code>/poll Movie night | Inception | Interstellar | Dune --public --shuffle --seconds 120</code>",
    "<code>/poll Launch day? | Yes | No --target @mychannel</code>",
    "",
    "Limits: question ≤300 chars, 2–10 options ≤100 chars each.",
  ].join("\n");
}

export const commandList = [
  ["poll", "Create a poll (/poll Question | Opt 1 | Opt 2 [flags])"],
  ["pollhelp", "Full poll syntax, flags and examples"],
];

export async function registerHandlers(bot) {
  bot.command("pollhelp", async (ctx) => {
    await ctx.reply(usage(), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("poll", async (ctx) => {
    const raw = String(ctx.payload || "").trim();
    if (!raw) {
      await ctx.reply("Send a poll in one line:\n/poll Question | Option 1 | Option 2 | Option 3\n\nAdd --multi, --public, --quiz --correct 2, --shuffle, --seconds 300, --explain text, or --target @channel.\nFull guide: /pollhelp", {});
      return;
    }
    const { flags, parts } = parsePollPayload(raw);
    const problem = validatePoll(flags, parts);
    if (problem) { await ctx.reply("⚠️ " + problem + "\n\nSend /pollhelp for syntax and examples."); return; }
    const question = parts[0];
    const options = parts.slice(1);
    let target = ctx.chat.id;
    if (flags.target) {
      const targetValue = /^-?\d+$/.test(flags.target) ? Number(flags.target) : flags.target;
      if (String(targetValue) !== String(ctx.chat.id) && !ownerOnly(ctx, config)) {
        await ctx.reply("Only the bot owner can post polls into a different chat with --target.");
        return;
      }
      target = targetValue;
    }
    const extra = {
      is_anonymous: flags.type === "quiz" ? flags.isAnonymous : flags.isAnonymous,
      allows_multiple_answers: flags.type === "quiz" ? false : flags.allowsMultipleAnswers,
      type: flags.type,
      shuffle: flags.shuffle,
      disable_notification: false,
    };
    if (flags.type === "quiz") {
      extra.correct_option_id = flags.correct - 1;
      if (flags.explanation) extra.explanation = flags.explanation;
      extra.explanation_parse_mode = "HTML";
    }
    if (flags.seconds !== null) extra.open_period = flags.seconds;
    if (flags.seconds !== null || flags.correct || flags.explanation) extra.is_closed = false;
    try {
      const sent = await ctx.telegram.sendPoll(target, question, options, extra);
      const kind = flags.type === "quiz" ? "Quiz poll" : flags.allowsMultipleAnswers ? "Multi-answer poll" : "Poll";
      const where = String(target) === String(ctx.chat.id) ? "this chat" : escapeHtml(String(flags.target));
      const bits = [kind + " sent to " + where + "."];
      bits.push(flags.isAnonymous ? "Anonymous" : "Public votes");
      if (flags.allowsMultipleAnswers && flags.type !== "quiz") bits.push("Multiple answers");
      if (flags.shuffle) bits.push("Shuffled options");
      if (flags.seconds !== null) bits.push("Auto-closes in " + flags.seconds + "s");
      await ctx.reply("📊 " + bits.join(" · ") + " · " + options.length + " options.\nMessage ID: " + (sent && sent.message_id ? sent.message_id : "sent"));
    } catch (error) {
      const message = String(error.message || error);
      let hint = "";
      if (/CHAT_ADMIN_REQUIRED|not enough rights|chat not found/i.test(message)) hint = "\nMake sure I am an admin in the target channel/group and that the @username or ID is correct.";
      if (/quiz|correct_option/i.test(message)) hint = "\nCheck --quiz and --correct settings.";
      await ctx.reply("Could not send the poll: " + message.slice(0, 180) + hint);
    }
  });
}
`,
};

const channelPost: TemplateDef = {
  id: "channel-post-bot",
  name: "Channel Post Bot",
  description: "All-in-one Telegram Bot powered template. Deploy now.",
  price: 0,
  category: "Channels",
  tags: ["channel", "publishing", "broadcast"],
  origin: "telebot",
  howItWorks: "A real publishing console for channel owners. As owner, add every channel where this bot is an admin: /addchannel @mychannel, /addchannel -100123456789, or forward a post from the channel and reply /addchannel. /channels lists connected channels. /post text publishes an HTML-formatted message to all channels; reply /post to any message (photo, video, document, album item, poll, any media with caption or buttons) and the bot copies it to every channel without changing its content. /post --to 2 text targets only the second channel. Each publish reports per-channel success or the exact Telegram error.",
  commands: [
    { command: "addchannel", description: "Owner: connect a channel (/addchannel @name, ID, or forward + /addchannel)" },
    { command: "channels", description: "Owner: list connected channels" },
    { command: "removechannel", description: "Owner: disconnect a channel (/removechannel 2, @name or ID)" },
    { command: "post", description: "Owner: publish to all channels (/post text or reply /post to a message)" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, loadStore, ownerOnly } from "./kit.js";

const store = loadStore("channelpost", { channels: [], published: 0 });
store.channels = Array.isArray(store.channels) ? store.channels : [];

function isOwner(ctx) { return ownerOnly(ctx, config); }

function chatFromForward(msg) {
  if (!msg) return null;
  if (msg.forward_from_chat) return msg.forward_from_chat;
  if (msg.forward_origin && msg.forward_origin.chat) return msg.forward_origin.chat;
  return null;
}

async function resolveChannel(ctx, raw) {
  const forwarded = chatFromForward(ctx.message && ctx.message.reply_to_message);
  if (forwarded) {
    try { return await ctx.telegram.getChat(forwarded.id); } catch (error) { return forwarded; }
  }
  const value = String(raw || "").trim();
  if (!value) return null;
  const target = /^-?\d+$/.test(value) ? Number(value) : value.startsWith("@") ? value : "@" + value;
  try { return await ctx.telegram.getChat(target); } catch (error) { return null; }
}

function channelLabel(ch) {
  return "<b>" + escapeHtml(ch.title || String(ch.id)) + "</b>" + (ch.username ? " (@" + escapeHtml(ch.username) + ")" : "") + " · <code>" + ch.id + "</code>";
}

function listText() {
  if (!store.channels.length) return "No channels connected yet. Add one with /addchannel @yourchannel — I must be an admin there with permission to post.";
  return store.channels.map((ch, i) => (i + 1) + ". " + channelLabel(ch)).join("\n");
}

async function publish(bot, target, sourceMessage, text, fromChatId) {
  if (sourceMessage) {
    const result = await bot.telegram.copyMessage(target.id, fromChatId, sourceMessage.message_id);
    return result;
  }
  return bot.telegram.sendMessage(target.id, text, { parse_mode: "HTML", link_preview_options: { is_disabled: false } });
}

export const commandList = [
  ["addchannel", "Owner: connect a channel (/addchannel @name, ID, or forward + /addchannel)"],
  ["channels", "Owner: list connected channels"],
  ["removechannel", "Owner: disconnect a channel (/removechannel 2, @name or ID)"],
  ["post", "Owner: publish to all channels (/post text or reply /post to a message)"],
];

export async function registerHandlers(bot) {
  bot.command("addchannel", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can connect channels."); return; }
    const chat = await resolveChannel(ctx, ctx.payload);
    if (!chat) { await ctx.reply("Could not find that chat. Use:\n/addchannel @mychannel\n/addchannel -1001234567890\nOr forward a post from the channel and reply /addchannel to it.\n\nMake sure I am an admin in the channel first."); return; }
    if (chat.type === "private") { await ctx.reply("That is a private chat. Add me to a channel as an admin with post permission, then connect it."); return; }
    const id = String(chat.id);
    const existing = store.channels.find((c) => String(c.id) === id);
    const entry = { id: chat.id, title: chat.title || chat.username || id, username: chat.username || "", type: chat.type };
    if (existing) Object.assign(existing, entry);
    else store.channels.push(entry);
    store.save();
    await ctx.reply("✅ Connected " + channelLabel(entry) + "\nTotal channels: " + store.channels.length + ".\nPublish with /post text or reply /post to any message.", { parse_mode: "HTML" });
  });

  bot.command("channels", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can view connected channels."); return; }
    await ctx.reply("<b>Connected channels</b>\n\n" + listText() + "\n\nPublished posts so far: " + (store.published || 0), { parse_mode: "HTML" });
  });

  bot.command("removechannel", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can disconnect channels."); return; }
    const raw = String(ctx.payload || "").trim();
    if (!raw) { await ctx.reply("Usage: /removechannel 2 (the number from /channels), @username or -100... ID."); return; }
    let index = -1;
    if (/^\d+$/.test(raw)) {
      const number = Number(raw);
      index = store.channels.findIndex((c, i) => i + 1 === number);
      if (index < 0) index = store.channels.findIndex((c) => String(c.id) === raw);
    } else {
      const handle = raw.replace(/^@/, "").toLowerCase();
      index = store.channels.findIndex((c) => (c.username || "").toLowerCase() === handle || String(c.id) === raw);
    }
    if (index < 0) { await ctx.reply("No connected channel matches \"" + escapeHtml(raw) + "\". See /channels.", { parse_mode: "HTML" }); return; }
    const [removed] = store.channels.splice(index, 1);
    store.save();
    await ctx.reply("Removed " + (removed.title || removed.id) + ".");
  });

  bot.command("post", async (ctx) => {
    if (!isOwner(ctx)) { await ctx.reply("Only the bot owner can publish posts."); return; }
    if (!store.channels.length) { await ctx.reply("No channels connected yet. Add one with /addchannel @yourchannel first."); return; }
    let raw = String(ctx.payload || "").trim();
    const reply = ctx.message.reply_to_message;
    let onlyIndex = 0;
    const toMatch = raw.match(/^--to\s+(\d+)\s*/i);
    if (toMatch) {
      onlyIndex = Number(toMatch[1]);
      raw = raw.slice(toMatch[0].length).trim();
      if (onlyIndex < 1 || onlyIndex > store.channels.length) { await ctx.reply("--to must be a channel number between 1 and " + store.channels.length + " (see /channels)."); return; }
    }
    const source = reply || null;
    if (!source && !raw) {
      await ctx.reply("Publish something:\n/post Hello subscribers! (HTML allowed: <b>bold</b>, <a href=\"...\">link</a>)\nOr reply /post to any message (photo, video, file, poll...) to copy it to all channels.\nTarget one channel with /post --to 2 text.");
      return;
    }
    const targets = onlyIndex ? [store.channels[onlyIndex - 1]] : store.channels;
    const ok = [];
    const failed = [];
    for (const ch of targets) {
      try {
        await publish(bot, ch, source, raw, ctx.chat.id);
        ok.push(ch.title || String(ch.id));
      } catch (error) {
        failed.push((ch.title || String(ch.id)) + ": " + String(error.message || error).slice(0, 120));
      }
    }
    if (ok.length) { store.published = (store.published || 0) + 1; store.save(); }
    const lines = ["📣 <b>Publish report</b>", "", "✅ Sent to " + ok.length + "/" + targets.length + " channel" + (targets.length === 1 ? "" : "s") + (ok.length ? ": " + escapeHtml(ok.join(", ")) : "")];
    if (failed.length) lines.push("", "❌ Failed:", ...failed.map((f) => "• " + escapeHtml(f)));
    if (failed.length) lines.push("", "Make sure I am an admin in each channel with 'Post messages' permission.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });
}
`,
};

export const communityDTemplates: TemplateDef[] = [premiumEmoji, pollMaker, channelPost];
