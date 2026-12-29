import type { TemplateDef } from "./types.js";

const ticTacToe: TemplateDef = {
  id: "tic-tac-toe",
  name: "Tic Tac Toe Bot",
  description: "Play classic Tic Tac Toe against a friend or the bot, right inside Telegram.",
  price: 0,
  category: "Games",
  tags: ["game", "multiplayer", "inline-keyboard"],
  origin: "telebot",
  featured: true,
  howItWorks: "Send /ttt to play the bot as X, or /ttt friend to open a two-player board. Buttons edit one live message; wins, blocks, draws and turn order are enforced server-side.",
  commands: [
    { command: "ttt", description: "Start a Tic Tac Toe game (/ttt or /ttt friend)" },
    { command: "tttstop", description: "Abandon your current game" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("ttt", { games: {}, active: {} });
store.games = store.games || {};
store.active = store.active || {};

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function newId() {
  return Math.random().toString(36).slice(2, 8);
}

function winnerOf(board) {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return { mark: board[a], line };
  }
  return board.every(Boolean) ? { mark: "draw", line: [] } : null;
}

function renderBoard(board, winningLine = []) {
  const show = (i) => {
    const mark = board[i] ? board[i] : "·";
    return winningLine.includes(i) ? "[" + mark + "]" : mark;
  };
  return [0, 1, 2].map((r) => [0, 1, 2].map((c) => show(r * 3 + c)).join("  ")).join("\n");
}

function renderText(game) {
  const head = "<b>Tic Tac Toe</b> — " + escapeHtml(game.mode === "bot" ? "You (X) vs Bot (O)" : "X: " + escapeHtml(game.xName) + " · O: " + escapeHtml(game.oName || "waiting for a friend"));
  const result = winnerOf(game.board);
  if (game.finished) {
    return head + "\n\n" + renderBoard(game.board, game.winLine) + "\n\n" + escapeHtml(game.resultText);
  }
  return head + "\n\n" + renderBoard(game.board) + "\n\nTurn: " + game.turn + (game.mode === "friend" && !game.oId ? " — a friend must tap a square to join as O" : "");
}

function buildKeyboard(game) {
  if (game.finished) {
    return { inline_keyboard: [[{ text: "Play again", callback_data: "ttt:rematch:" + game.id }, { text: "Close", callback_data: "ttt:close:" + game.id }]] };
  }
  const rows = [];
  for (let r = 0; r < 3; r += 1) {
    const row = [];
    for (let c = 0; c < 3; c += 1) {
      const i = r * 3 + c;
      const cell = game.board[i];
      row.push({ text: cell || "⬜", callback_data: cell ? "ttt:noop:" + i : "ttt:move:" + game.id + ":" + i });
    }
    rows.push(row);
  }
  return { inline_keyboard: rows };
}

function bestBotMove(board) {
  const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  for (const mark of ["O", "X"]) {
    for (const line of LINES) {
      const vals = line.map((i) => board[i]);
      if (vals.filter((v) => v === mark).length === 2 && vals.includes("")) {
        return line[vals.indexOf("")];
      }
    }
  }
  if (empty.includes(4)) return 4;
  const corners = [0, 2, 6, 8].filter((i) => empty.includes(i));
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  return empty[Math.floor(Math.random() * empty.length)];
}

function finishIfOver(game) {
  const result = winnerOf(game.board);
  if (!result) return false;
  game.finished = true;
  if (result.mark === "draw") {
    game.resultText = "It is a draw. Good game!";
    game.winLine = [];
  } else {
    game.winLine = result.line;
    const botWon = game.mode === "bot" && result.mark === "O";
    const name = result.mark === "X" ? game.xName : botWon ? "Bot" : game.oName;
    game.resultText = (botWon ? "Bot wins!" : name + " (" + result.mark + ") wins!") + (game.mode === "friend" ? "" : " Tap Play again for a rematch.");
  }
  return true;
}

function createGame(chatId, user, mode) {
  const game = {
    id: newId(),
    chatId: String(chatId),
    mode,
    board: Array(9).fill(""),
    turn: "X",
    xId: String(user.id),
    xName: displayName(user.raw),
    oId: mode === "bot" ? "bot" : "",
    oName: mode === "bot" ? "Bot" : "",
    finished: false,
    winLine: [],
    resultText: "",
    createdAt: Date.now(),
  };
  store.games[game.id] = game;
  store.active[String(chatId)] = game.id;
  const keys = Object.keys(store.games);
  if (keys.length > 400) {
    for (const key of keys.slice(0, keys.length - 400)) delete store.games[key];
  }
  store.save();
  return game;
}

function currentGame(ctx) {
  const id = store.active[String(ctx.chat.id)];
  return id ? store.games[id] : null;
}

function rematch(chatId, game, user) {
  if (game.mode === "bot") {
    return game.xId === String(user.id) ? createGame(chatId, user, "bot") : null;
  }
  return createGame(chatId, { id: game.xId, raw: { id: game.xId, first_name: game.xName } }, "friend");
}

export const commandList = [
  ["ttt", "Start Tic Tac Toe vs the bot, or /ttt friend for two players"],
  ["tttstop", "Abandon your current Tic Tac Toe game"],
];

export async function registerHandlers(bot) {
  bot.command("ttt", async (ctx) => {
    const args = String(ctx.payload || "").trim().toLowerCase();
    const mode = /^(friend|2p|two|multi|duo)$/.test(args) ? "friend" : "bot";
    const existing = currentGame(ctx);
    if (existing && !existing.finished) {
      await ctx.reply("This chat already has a running game. Finish it or send /tttstop first.", {
        reply_parameters: { message_id: ctx.message.message_id },
      });
      return;
    }
    const game = createGame(ctx.chat.id, { id: ctx.from.id, raw: ctx.from }, mode);
    await ctx.reply(renderText(game), { parse_mode: "HTML", reply_markup: buildKeyboard(game) });
  });

  bot.command("tttstop", async (ctx) => {
    const game = currentGame(ctx);
    if (!game || game.finished) {
      await ctx.reply("No running Tic Tac Toe game in this chat. Start one with /ttt.");
      return;
    }
    game.finished = true;
    game.resultText = "Game abandoned.";
    store.save();
    await ctx.reply("Game abandoned. Send /ttt to start fresh.");
  });

  bot.action(/^ttt:(noop|close|rematch|move):?(.*)$/, async (ctx) => {
    const user = cleanUser(ctx);
    const kind = ctx.match[1];
    const rest = ctx.match[2] || "";
    if (kind === "noop") {
      await ctx.answerCbQuery("That square is already taken.");
      return;
    }
    if (kind === "close") {
      const game = store.games[rest];
      if (game && game.xId === user.id) {
        await ctx.answerCbQuery("Closed");
        await ctx.editMessageText("Tic Tac Toe board closed. Send /ttt anytime to play again.");
      } else {
        await ctx.answerCbQuery("Only the player who started this game can close it.", { show_alert: true });
      }
      return;
    }
    if (kind === "rematch") {
      const game = store.games[rest];
      if (!game) {
        await ctx.answerCbQuery("That board expired. Send /ttt to start a new game.");
        return;
      }
      const chatId = game.chatId;
      let next;
      if (game.mode === "bot") {
        next = game.xId === user.id ? createGame(chatId, { id: ctx.from.id, raw: ctx.from }, "bot") : null;
      } else if (game.xId === user.id || game.oId === user.id) {
        next = createGame(chatId, { id: ctx.from.id, raw: ctx.from }, "friend");
        if (game.xId !== user.id) {
          next.xId = String(ctx.from.id);
          next.xName = game.oName || displayName(ctx.from);
        }
      }
      if (!next) {
        await ctx.answerCbQuery("Only players from that game can request a rematch.", { show_alert: true });
        return;
      }
      await ctx.answerCbQuery("New game");
      await ctx.editMessageText(renderText(next), { parse_mode: "HTML", reply_markup: buildKeyboard(next) });
      return;
    }
    const parts = rest.split(":");
    const gameId = parts[0];
    const index = Number(parts[1]);
    const game = store.games[gameId];
    if (!game) {
      await ctx.answerCbQuery("This game expired. Send /ttt to start a new one.", { show_alert: true });
      return;
    }
    if (game.finished) {
      await ctx.answerCbQuery("This game is already over.");
      return;
    }
    if (!Number.isInteger(index) || index < 0 || index > 8 || game.board[index]) {
      await ctx.answerCbQuery("Pick an empty square.");
      return;
    }
    let mark;
    if (game.mode === "bot") {
      if (game.xId !== user.id) {
        await ctx.answerCbQuery("This is " + game.xName + "'s game against the bot. Start your own with /ttt.", { show_alert: true });
        return;
      }
      mark = "X";
    } else {
      let joined = false;
      if (!game.oId) {
        if (game.xId === user.id) {
          await ctx.answerCbQuery("Waiting for a friend to tap a square and join as O.");
          return;
        }
        game.oId = user.id;
        game.oName = displayName(ctx.from);
        mark = "O";
        joined = true;
      } else if (game.xId === user.id) {
        mark = "X";
      } else if (game.oId === user.id) {
        mark = "O";
      } else {
        await ctx.answerCbQuery("This board belongs to " + game.xName + " and " + game.oName + ". Start your own with /ttt friend.", { show_alert: true });
        return;
      }
      if (!joined && mark !== game.turn) {
        await ctx.answerCbQuery("It is " + game.turn + "'s turn.");
        return;
      }
    }
    game.board[index] = mark;
    if (game.mode === "bot") {
      if (!finishIfOver(game)) {
        const botIndex = bestBotMove(game.board);
        if (botIndex !== undefined) game.board[botIndex] = "O";
        finishIfOver(game);
      }
    } else {
      if (!finishIfOver(game)) game.turn = mark === "X" ? "O" : "X";
    }
    store.active[game.chatId] = game.id;
    store.save();
    await ctx.answerCbQuery(game.finished ? game.resultText : "Placed " + mark);
    try {
      await ctx.editMessageText(renderText(game), { parse_mode: "HTML", reply_markup: buildKeyboard(game) });
    } catch (error) {
      // Message may be unchanged if Telegram retried the same callback.
    }
  });
}
`,
};

const imposterGame: TemplateDef = {
  id: "imposter-game",
  name: "Imposter Game Bot",
  description: "Play a fun Among Us-style impostor guessing game in groups.",
  price: 0,
  category: "Games",
  tags: ["game", "group", "social-deduction"],
  origin: "telebot",
  featured: true,
  howItWorks: "In a group, /imposter starts a lobby and players tap Join. The bot privately deals a secret word to crewmates and a related decoy word to the impostor. Players discuss, then /vote opens a secret ballot; the bot DMs everyone a ballot, counts votes and reveals whether the impostor was ejected. /imposter start begins with 3+ players (4+ recommended).",
  commands: [
    { command: "imposter", description: "Start a lobby, join, check status, or start the round" },
    { command: "imposterword", description: "Privately resend your secret word" },
    { command: "imposterstop", description: "Cancel the lobby or round in this chat" },
    { command: "vote", description: "Open the secret ejection vote during a round" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("imposter", { lobbies: {} });
store.lobbies = store.lobbies || {};
const WORD_PAIRS = [
  ["Pizza", "Burger"], ["Beach", "Swimming pool"], ["Airplane", "Rocket"], ["Coffee", "Tea"], ["Football", "Basketball"],
  ["Cat", "Dog"], ["Doctor", "Nurse"], ["Guitar", "Violin"], ["Snow", "Ice"], ["Library", "Bookstore"],
  ["Phone", "Tablet"], ["Wedding", "Birthday party"], ["Train", "Bus"], ["Rain", "Snowstorm"], ["Chess", "Checkers"],
  ["Cinema", "Theatre"], ["Mountain", "Hill"], ["Bread", "Cake"], ["Police officer", "Security guard"], ["Ocean", "Sea"],
];
const ROUND_MS = 10 * 60_000;

function shortId() {
  return Math.random().toString(36).slice(2, 7);
}

function lobbyOf(chatId) {
  return store.lobbies[String(chatId)];
}

function lobbyText(lobby) {
  const names = lobby.players.map((p) => "• " + escapeHtml(p.name) + (p.id === lobby.hostId ? " (host)" : "")).join("\n") || "No players yet.";
  if (lobby.phase === "lobby") {
    return "<b>Imposter Game — lobby</b>\n\nPlayers (" + lobby.players.length + "):\n" + names + "\n\nTap Join below or send /imposter join. The host starts with /imposter start once at least 3 players joined.";
  }
  if (lobby.phase === "playing") {
    return "<b>Imposter Game — round in progress</b>\n\nPlayers (" + lobby.players.length + "):\n" + names + "\n\nEveryone: check your private message for your secret word. Discuss who has the decoy word.\nWhen ready, send /vote to open the secret ballot.";
  }
  if (lobby.phase === "voting") {
    const votes = Object.keys(lobby.votes || {}).length;
    return "<b>Imposter Game — voting</b>\n\n" + votes + " of " + lobby.players.length + " players voted.\nEveryone check your private message and tap who you think is the impostor.\nHost can send /vote again to resend ballots or /impostertally to reveal the result.";
  }
  return "<b>Imposter Game</b>\n\nRound finished. Host can run /imposter new to open a fresh lobby.";
}

function kbFor(lobby) {
  if (lobby.phase === "lobby") {
    return { inline_keyboard: [[{ text: "Join lobby", callback_data: "imp:join:" + lobby.id }], [{ text: "Leave", callback_data: "imp:leave:" + lobby.id }]] };
  }
  if (lobby.phase === "voting") {
    const rows = lobby.players.map((p) => [{ text: p.name, callback_data: "imp:vote:" + lobby.id + ":" + p.id }]);
    return { inline_keyboard: rows };
  }
  return { inline_keyboard: [] };
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function dealWords(bot, lobby) {
  const pair = WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)];
  const crewWord = Math.random() < 0.5 ? pair[0] : pair[1];
  const impWord = crewWord === pair[0] ? pair[1] : pair[0];
  const impostor = lobby.players[Math.floor(Math.random() * lobby.players.length)];
  lobby.impostorId = impostor.id;
  lobby.crewWord = crewWord;
  lobby.impWord = impWord;
  lobby.phase = "playing";
  lobby.startedAt = Date.now();
  lobby.votes = {};
  lobby.revealed = false;
  const failed = [];
  for (const p of lobby.players) {
    const word = p.id === impostor.id ? impWord : crewWord;
    const role = p.id === impostor.id ? "You are the IMPOSTOR. Blend in — you got a similar but different word." : "You are a crewmate. Find the impostor.";
    try {
      await bot.telegram.sendMessage(p.id, "<b>Your secret word</b>\n\n<code>" + escapeHtml(word) + "</code>\n\n" + role + "\n\nDo not share it in the group.", { parse_mode: "HTML" });
    } catch (error) {
      failed.push(p.name);
    }
  }
  return failed;
}

function tally(lobby) {
  const counts = {};
  for (const target of Object.values(lobby.votes || {})) counts[target] = (counts[target] || 0) + 1;
  let top = null;
  let topCount = 0;
  let tie = false;
  for (const [id, count] of Object.entries(counts)) {
    if (count > topCount) { top = id; topCount = count; tie = false; }
    else if (count === topCount) tie = true;
  }
  const imp = lobby.players.find((p) => p.id === lobby.impostorId);
  const accused = top ? lobby.players.find((p) => p.id === top) : null;
  let verdict;
  if (!accused || tie) verdict = "The vote was tied, so nobody was ejected. The impostor was " + (imp ? imp.name : "unknown") + " and escapes!";
  else if (accused.id === lobby.impostorId) verdict = "The group ejected " + accused.name + " — that was the IMPOSTOR! Crewmates win.";
  else verdict = "The group ejected " + accused.name + " — innocent! The impostor was " + (imp ? imp.name : "unknown") + " and wins.";
  return { verdict, counts, imp, accused };
}

export const commandList = [
  ["imposter", "Imposter game: open lobby, join, start, new"],
  ["imposterword", "Privately resend your secret word"],
  ["imposterstop", "Cancel the lobby or round in this chat"],
  ["vote", "Open the secret ballot during a round"],
  ["impostertally", "Reveal the vote result (host)"],
];

export async function registerHandlers(bot) {
  bot.command("imposter", async (ctx) => {
    if (ctx.chat.type === "private") {
      await ctx.reply("Add me to a group and send /imposter there. I need at least 3 players in the group to run a round.");
      return;
    }
    const chatId = String(ctx.chat.id);
    const sub = String(ctx.payload || "").trim().toLowerCase().split(/\s+/)[0] || "";
    let lobby = lobbyOf(chatId);
    const user = { id: String(ctx.from.id), name: displayName(ctx.from) };
    if (!lobby || sub === "new") {
      if (lobby && lobby.phase !== "finished" && sub !== "new") {
        await ctx.reply("A game is already running in this group. Send /imposter join to join or /imposterstop to cancel it.");
        return;
      }
      lobby = { id: shortId(), chatId, hostId: user.id, hostName: user.name, phase: "lobby", players: [{ id: user.id, name: user.name }], votes: {}, createdAt: Date.now() };
      store.lobbies[chatId] = lobby;
      store.save();
      await ctx.reply(lobbyText(lobby), { parse_mode: "HTML", reply_markup: kbFor(lobby) });
      return;
    }
    if (sub === "join") {
      if (lobby.phase !== "lobby") { await ctx.reply("Joining is closed — this round already started."); return; }
      if (lobby.players.some((p) => p.id === user.id)) { await ctx.reply("You are already in this lobby."); return; }
      lobby.players.push(user);
      store.save();
      await ctx.reply(lobbyText(lobby), { parse_mode: "HTML", reply_markup: kbFor(lobby) });
      return;
    }
    if (sub === "start") {
      if (lobby.hostId !== user.id) { await ctx.reply("Only the host (" + lobby.hostName + ") can start the round."); return; }
      if (lobby.phase !== "lobby") { await ctx.reply("This round is already running."); return; }
      if (lobby.players.length < 3) { await ctx.reply("You need at least 3 players. Current players: " + lobby.players.length + ". Share this chat and send /imposter join."); return; }
      await ctx.reply("Dealing secret words privately to " + lobby.players.length + " players...");
      const failed = await dealWords(bot, lobby);
      store.save();
      let note = "";
      if (failed.length) note = "\n\nCould not DM: " + failed.join(", ") + ". Those players must open a private chat with me, send /start, then the host should run /imposter new and start again.";
      await ctx.reply(lobbyText(lobby) + note, { parse_mode: "HTML", reply_markup: kbFor(lobby) });
      return;
    }
    if (sub === "status" || !sub) {
      await ctx.reply(lobbyText(lobby), { parse_mode: "HTML", reply_markup: kbFor(lobby) });
      return;
    }
    await ctx.reply("Usage: /imposter [join|start|status|new]");
  });

  bot.command("imposterword", async (ctx) => {
    if (ctx.chat.type !== "private") { await ctx.reply("Send /imposterword to me in a private chat so your word stays secret."); return; }
    let found = null;
    for (const lobby of Object.values(store.lobbies)) {
      if ((lobby.phase === "playing" || lobby.phase === "voting") && lobby.players.some((p) => p.id === String(ctx.from.id))) { found = lobby; break; }
    }
    if (!found) { await ctx.reply("You are not in an active Imposter round. Join one in a group first."); return; }
    const isImp = String(ctx.from.id) === found.impostorId;
    const word = isImp ? found.impWord : found.crewWord;
    await ctx.reply("Your secret word: <code>" + escapeHtml(word) + "</code>\nRole: " + (isImp ? "IMPOSTOR" : "Crewmate"), { parse_mode: "HTML" });
  });

  bot.command("imposterstop", async (ctx) => {
    const lobby = lobbyOf(ctx.chat.id);
    if (!lobby) { await ctx.reply("There is no Imposter game in this chat."); return; }
    if (lobby.hostId !== String(ctx.from.id) && !(ctx.chat.type === "private")) {
      await ctx.reply("Only the host (" + lobby.hostName + ") can stop this game.");
      return;
    }
    delete store.lobbies[String(ctx.chat.id)];
    store.save();
    await ctx.reply("Imposter game stopped. Start a new lobby with /imposter.");
  });

  bot.command("vote", async (ctx) => {
    if (ctx.chat.type === "private") { await ctx.reply("Send /vote in the group where the round is running."); return; }
    const lobby = lobbyOf(ctx.chat.id);
    if (!lobby || (lobby.phase !== "playing" && lobby.phase !== "voting")) { await ctx.reply("There is no round ready for voting. Start or join one with /imposter."); return; }
    if (lobby.phase === "playing") {
      lobby.phase = "voting";
      lobby.votes = {};
      lobby.voteMessageIds = {};
      store.save();
      let sent = 0;
      const unreachable = [];
      for (const p of lobby.players) {
        try {
          const msg = await bot.telegram.sendMessage(p.id, "<b>Vote: who is the impostor?</b>\n\nTap a name below. Your vote is secret and cannot be changed.", { parse_mode: "HTML", reply_markup: kbFor(lobby) });
          lobby.voteMessageIds[p.id] = msg.message_id;
          sent += 1;
        } catch (error) {
          unreachable.push(p.name);
        }
      }
      store.save();
      let note = "Secret ballots sent to " + sent + " players. " + (ctx.chat.type !== "private" ? "Everyone check your private chat with me." : "");
      if (unreachable.length) note += " Could not DM: " + unreachable.join(", ") + ".";
      await ctx.reply(lobbyText(lobby) + "\n\n" + note, { parse_mode: "HTML" });
    } else {
      let sent = 0;
      for (const p of lobby.players) {
        if (lobby.votes && lobby.votes[p.id]) continue;
        try {
          await bot.telegram.sendMessage(p.id, "<b>Vote: who is the impostor?</b>\n\nTap a name below.", { parse_mode: "HTML", reply_markup: kbFor(lobby) });
          sent += 1;
        } catch (error) { /* unreachable */ }
      }
      await ctx.reply("Voting is already open. Reminded " + sent + " players who have not voted yet.");
    }
  });

  bot.command("impostertally", async (ctx) => {
    const lobby = lobbyOf(ctx.chat.id);
    if (!lobby || lobby.phase !== "voting") { await ctx.reply("There is no open vote to tally."); return; }
    if (lobby.hostId !== String(ctx.from.id)) { await ctx.reply("Only the host (" + lobby.hostName + ") can reveal the result."); return; }
    lobby.phase = "finished";
    const result = tally(lobby);
    store.save();
    const lines = ["<b>Imposter Game — result</b>", "", result.verdict, "", "Votes:"];
    for (const [voterId, targetId] of Object.entries(lobby.votes || {})) {
      const voter = lobby.players.find((p) => p.id === voterId);
      const target = lobby.players.find((p) => p.id === targetId);
      lines.push("• " + escapeHtml(voter ? voter.name : voterId) + " → " + escapeHtml(target ? target.name : targetId));
    }
    lines.push("", "Host: send /imposter new for another round.");
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" });
  });

  bot.action(/^imp:(join|leave|vote):([^:]+)(?::(.+))?$/, async (ctx) => {
    const kind = ctx.match[1];
    const lobbyId = ctx.match[2];
    const targetId = ctx.match[3] || "";
    const user = cleanUser(ctx);
    const lobby = store.lobbies[String(ctx.chat && ctx.chat.id)] || Object.values(store.lobbies).find((l) => l.id === lobbyId && l.players.some((p) => p.id === user.id));
    if (!lobby || lobby.id !== lobbyId) {
      await ctx.answerCbQuery("This lobby is no longer active.", { show_alert: true });
      return;
    }
    if (kind === "join") {
      if (lobby.phase !== "lobby") { await ctx.answerCbQuery("Joining closed — the round already started.", { show_alert: true }); return; }
      if (!lobby.players.some((p) => p.id === user.id)) {
        lobby.players.push({ id: user.id, name: displayName(ctx.callbackQuery.from) });
        store.save();
        await ctx.answerCbQuery("You joined the lobby.");
        await ctx.editMessageText(lobbyText(lobby), { parse_mode: "HTML", reply_markup: kbFor(lobby) }).catch(() => {});
      } else {
        await ctx.answerCbQuery("You are already in the lobby.");
      }
      return;
    }
    if (kind === "leave") {
      if (lobby.phase !== "lobby") { await ctx.answerCbQuery("The round already started — you cannot leave now.", { show_alert: true }); return; }
      if (lobby.hostId === user.id) { await ctx.answerCbQuery("The host cannot leave. Use /imposterstop to cancel the lobby.", { show_alert: true }); return; }
      lobby.players = lobby.players.filter((p) => p.id !== user.id);
      store.save();
      await ctx.answerCbQuery("You left the lobby.");
      await ctx.editMessageText(lobbyText(lobby), { parse_mode: "HTML", reply_markup: kbFor(lobby) }).catch(() => {});
      return;
    }
    // vote
    if (lobby.phase !== "voting") { await ctx.answerCbQuery("Voting is not open.", { show_alert: true }); return; }
    if (!lobby.players.some((p) => p.id === user.id)) { await ctx.answerCbQuery("Only players in this round can vote.", { show_alert: true }); return; }
    if (targetId === user.id) { await ctx.answerCbQuery("You cannot vote for yourself.", { show_alert: true }); return; }
    if (lobby.votes[user.id]) { await ctx.answerCbQuery("You already voted for " + (lobby.players.find((p) => p.id === lobby.votes[user.id]) || {}).name + ".", { show_alert: true }); return; }
    const target = lobby.players.find((p) => p.id === targetId);
    if (!target) { await ctx.answerCbQuery("That player is not in this round.", { show_alert: true }); return; }
    lobby.votes[user.id] = targetId;
    store.save();
    const done = Object.keys(lobby.votes).length;
    await ctx.answerCbQuery("Vote locked: " + target.name);
    await ctx.editMessageText("Your vote for " + target.name + " is locked. (" + done + "/" + lobby.players.length + " voted)", { reply_markup: { inline_keyboard: [] } }).catch(() => {});
    if (done >= lobby.players.length) {
      lobby.phase = "finished";
      const result = tally(lobby);
      store.save();
      await bot.telegram.sendMessage(lobby.chatId, "<b>All votes are in!</b>\n\n" + result.verdict + "\n\nHost: send /imposter new for another round.", { parse_mode: "HTML" }).catch(() => {});
    }
  });
}
`,
};

const wordChain: TemplateDef = {
  id: "word-chain",
  name: "Word ChainBot Game",
  description: "Compete with friends in a word-chain vocabulary game.",
  price: 0,
  category: "Games",
  tags: ["game", "words", "group"],
  origin: "telebot",
  howItWorks: "Send /wordchain in a group to start. Each answer must be an English word (checked against the free dictionaryapi.dev dictionary) starting with the last letter of the previous word, unused in this round, and sent before the 60-second timer expires. Wrong answers cost a life; /wordchain stop ends the round with scores.",
  commands: [
    { command: "wordchain", description: "Start, join, check or stop a word chain round" },
    { command: "wcscore", description: "Show the current scores" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, getJson, loadStore } from "./kit.js";

const store = loadStore("wordchain", { games: {} });
store.games = store.games || {};
const TURN_MS = 60_000;
const timers = new Map();

function clearTimer(chatId) {
  const handle = timers.get(String(chatId));
  if (handle) clearTimeout(handle);
  timers.delete(String(chatId));
}

function normalize(word) {
  return String(word || "").trim().toLowerCase().replace(/[^a-z'-]/g, "");
}

async function isRealWord(word) {
  try {
    const data = await getJson("https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word), {}, 8000);
    return Array.isArray(data) && data.length > 0;
  } catch (error) {
    if (/HTTP 404/.test(String(error.message))) return false;
    // If the dictionary is unreachable, fall back to a local sanity check instead of blocking play.
    return /^[a-z]{2,}$/.test(word);
  }
}

export const commandList = [
  ["wordchain", "Start/stop a word chain round in this group"],
  ["wcscore", "Show Word Chain scores"],
];

export async function registerHandlers(bot) {
  bot.command("wordchain", async (ctx) => {
    if (ctx.chat.type === "private") { await ctx.reply("Add me to a group and send /wordchain there so friends can take turns."); return; }
    const chatId = String(ctx.chat.id);
    const sub = String(ctx.payload || "").trim().toLowerCase();
    const user = { id: String(ctx.from.id), name: displayName(ctx.from) };
    let game = store.games[chatId];
    if (sub === "stop") {
      if (!game) { await ctx.reply("No Word Chain game is running in this chat."); return; }
      if (game.hostId !== user.id) { await ctx.reply("Only " + game.hostName + " can stop this game."); return; }
      delete store.games[chatId];
      clearTimer(chatId);
      store.save();
      await ctx.reply("Word Chain stopped. Final scores:\n" + scoreText(game) + "\n\nStart a new round with /wordchain.");
      return;
    }
    if (sub === "score") { await ctx.reply(game ? "Scores:\n" + scoreText(game) : "No game running. Start one with /wordchain."); return; }
    if (!game || sub === "new" || game.finished) {
      if (game && !game.finished && sub !== "new") { await ctx.reply("A round is already running. Send a word starting with " + String(game.lastLetter).toUpperCase() + ", or /wordchain stop to end it."); return; }
      game = {
        chatId, hostId: user.id, hostName: user.name, finished: false,
        lastWord: "", lastLetter: "", lastPlayer: "",
        used: [], scores: {}, turnDeadline: Date.now() + TURN_MS, players: {},
      };
      store.games[chatId] = game;
      store.save();
      clearTimer(chatId);
      scheduleTimeout(bot, chatId);
      await ctx.reply("<b>Word Chain started!</b>\n\nAny player in this group can answer. Rules:\n• Your word must be a real English word.\n• It must start with the last letter of the previous word.\n• No repeating words.\n• Answer within 60 seconds.\n\nFirst word: send any English word to begin!", { parse_mode: "HTML" });
      return;
    }
    await ctx.reply("Word Chain is running. Send a word starting with " + String(game.lastLetter || "").toUpperCase() + ", or use /wordchain stop.");
  });

  bot.command("wcscore", async (ctx) => {
    const game = store.games[String(ctx.chat.id)];
    if (!game) { await ctx.reply("No Word Chain game is running here. Start one with /wordchain."); return; }
    await ctx.reply("Word Chain scores:\n" + scoreText(game) + (game.lastLetter ? "\n\nNext letter: " + game.lastLetter.toUpperCase() : ""));
  });

  bot.hears(/^[A-Za-z][A-Za-z'-]{1,29}$/, async (ctx) => {
    if (ctx.chat.type === "private") return;
    const game = store.games[String(ctx.chat.id)];
    if (!game || game.finished) return;
    const raw = String(ctx.message.text || "").trim();
    // Ignore normal chat lines when a letter is required and the line does not start with it.
    if (game.lastLetter && normalize(raw)[0] !== game.lastLetter) return;
    if (!game.lastLetter && ctx.message.reply_to_message) return;
    const word = normalize(raw);
    const user = { id: String(ctx.from.id), name: displayName(ctx.from) };
    if (word.length < 2) return;
    if (game.used.includes(word)) {
      await ctx.reply(word + " was already used in this round. Try another word.");
      return;
    }
    if (game.lastLetter && word[0] !== game.lastLetter) {
      await ctx.reply("That word starts with " + word[0].toUpperCase() + ", but you need " + (game.lastLetter ? game.lastLetter.toUpperCase() : "any letter") + ".", { reply_parameters: { message_id: ctx.message.message_id } });
      return;
    }
    const checkMessage = await ctx.reply("Checking \"" + word + "\"...", { reply_parameters: { message_id: ctx.message.message_id } });
    const valid = await isRealWord(word);
    if (!valid) {
      await ctx.telegram.editMessageText(ctx.chat.id, checkMessage.message_id, undefined, "\"" + word + "\" is not in the English dictionary. Try again — chain still needs " + (game.lastLetter || "any word").toUpperCase() + ".").catch(() => {});
      return;
    }
    game.used.push(word);
    game.scores[user.id] = (game.scores[user.id] || 0) + Math.max(1, Math.min(10, word.length - 2));
    game.players[user.id] = user.name;
    game.lastWord = word;
    game.lastPlayer = user.name;
    game.lastLetter = word[word.length - 1] === "y" && word.length > 2 ? "y" : word[word.length - 1];
    game.turnDeadline = Date.now() + TURN_MS;
    store.save();
    const chatId = String(ctx.chat.id);
    clearTimer(chatId);
    scheduleTimeout(bot, chatId);
    const next = game.lastLetter.toUpperCase();
    await ctx.telegram.editMessageText(ctx.chat.id, checkMessage.message_id, undefined, "<b>Valid!</b> " + escapeHtml(user.name) + " played <b>" + escapeHtml(word) + "</b> (+" + Math.max(1, Math.min(10, word.length - 2)) + ").\nNext word must start with <b>" + next + "</b>. 60 seconds on the clock.", { parse_mode: "HTML" }).catch(async () => {
      await ctx.reply("<b>Valid!</b> " + escapeHtml(user.name) + " played <b>" + escapeHtml(word) + "</b>. Next letter: <b>" + next + "</b>", { parse_mode: "HTML" });
    });
  });
}

function scoreText(game) {
  const entries = Object.entries(game.scores || {}).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return "No words played yet.";
  return entries.map(([id, score], i) => (i + 1) + ". " + (game.players[id] || "Player") + " — " + score + " pts").join("\n");
}

function scheduleTimeout(bot, chatId) {
  clearTimer(chatId);
  const game = store.games[chatId];
  if (!game) return;
  const remaining = Math.max(1000, game.turnDeadline - Date.now());
  const handle = setTimeout(async () => {
    timers.delete(String(chatId));
    const current = store.games[chatId];
    if (!current || current.finished) return;
    if (Date.now() < current.turnDeadline) { scheduleTimeout(bot, chatId); return; }
    current.finished = true;
    store.save();
    const last = current.lastWord ? "Last word: " + current.lastWord : "Nobody played a word";
    await bot.telegram.sendMessage(chatId, "Time is up! " + last + ".\n\n<b>Final scores</b>\n" + escapeHtml(scoreText(current)) + "\n\nSend /wordchain to play again.", { parse_mode: "HTML" }).catch(() => {});
  }, remaining);
  if (handle.unref) handle.unref();
  timers.set(String(chatId), handle);
}
`,
};

const hangman: TemplateDef = {
  id: "hangman",
  name: "Hangman Game Bot",
  description: "Play the classic Hangman word game in the chat.",
  price: 10,
  category: "Games",
  tags: ["game", "words", "single-player"],
  origin: "telebot",
  commands: [
    { command: "hangman", description: "Start a Hangman game, or /hangman stop to quit" },
  ],
  howItWorks: "Start with /hangman. Guess one letter per message (or the whole word with /guess). Six wrong letters draw the gallows and lose the round; correct guesses reveal every matching letter.",
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, loadStore } from "./kit.js";

const store = loadStore("hangman", { games: {} });
store.games = store.games || {};
const WORDS = [
  ["telegram", "A messaging app with bots and channels"],
  ["javascript", "The language of the web and Node.js"],
  ["keyboard", "You type on it"],
  ["elephant", "The largest land animal"],
  ["pyramid", "Ancient Egyptian monument"],
  ["volcano", "Mountain that erupts lava"],
  ["diamond", "Hardest natural gemstone"],
  ["guitar", "Six-stringed instrument"],
  ["penguin", "Flightless Antarctic bird"],
  ["library", "A place full of books"],
  ["rainbow", "Seven colours in the sky"],
  ["astronaut", "A person who travels to space"],
  ["chocolate", "Sweet treat made from cocoa"],
  ["bicycle", "Two-wheeled pedal vehicle"],
  ["sunflower", "Tall yellow flower"],
  ["telescope", "Tool for watching stars"],
  ["internet", "Global network of computers"],
  ["mountain", "Very tall landform"],
  ["sandwich", "Food between two slices of bread"],
  ["octopus", "Eight-armed sea creature"],
  ["festival", "A celebration with events"],
  ["hospital", "Where doctors treat patients"],
  ["umbrella", "Keeps rain off you"],
  ["crocodile", "Large river reptile"],
  ["satellite", "Orbits a planet"],
];
const ART = [
  "  +---+\n  |   |\n      |\n      |\n      |\n      |\n=========",
  "  +---+\n  |   |\n  O   |\n      |\n      |\n      |\n=========",
  "  +---+\n  |   |\n  O   |\n  |   |\n      |\n      |\n=========",
  "  +---+\n  |   |\n  O   |\n /|   |\n      |\n      |\n=========",
  "  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n      |\n=========",
  "  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n      |\n=========",
  "  +---+\n  |   |\n  O   |\n /|\\  |\n / \\  |\n      |\n=========",
];
const MAX_WRONG = 6;

function maskWord(word, guessed) {
  return word.split("").map((ch) => (guessed.includes(ch) ? ch.toUpperCase() : "_")).join(" ");
}

function hangmanText(game) {
  const wrong = game.wrong || [];
  const guessed = game.guessed || [];
  const lines = [
    "<b>Hangman</b>",
    "<pre>" + ART[Math.min(wrong.length, MAX_WRONG)] + "</pre>",
    "<code>" + maskWord(game.word, guessed) + "</code>",
    "Hint: " + escapeHtml(game.hint),
    "Wrong letters (" + wrong.length + "/" + MAX_WRONG + "): " + (wrong.length ? wrong.map((c) => c.toUpperCase()).join(" ") : "none"),
  ];
  return lines.join("\n");
}

export const commandList = [
  ["hangman", "Start Hangman, or /hangman stop to quit"],
  ["guess", "Guess the whole word (/guess word)"],
];

export async function registerHandlers(bot) {
  bot.command("hangman", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const sub = String(ctx.payload || "").trim().toLowerCase();
    if (sub === "stop") {
      if (!store.games[chatId]) { await ctx.reply("No Hangman game is running here."); return; }
      delete store.games[chatId];
      store.save();
      await ctx.reply("Hangman stopped. Send /hangman to start again.");
      return;
    }
    const existing = store.games[chatId];
    if (existing && !existing.finished) {
      await ctx.reply(hangmanText(existing) + "\n\nGuess a letter or send /hangman stop.", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }
    const [word, hint] = WORDS[Math.floor(Math.random() * WORDS.length)];
    const game = { word, hint, guessed: [], wrong: [], finished: false, createdAt: Date.now(), startedBy: String(ctx.from.id) };
    store.games[chatId] = game;
    store.save();
    await ctx.reply(hangmanText(game) + "\n\nSend one letter to guess, or /guess word to solve it.", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.command("guess", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const game = store.games[chatId];
    if (!game || game.finished) { await ctx.reply("No active Hangman game. Start one with /hangman."); return; }
    const guess = String(ctx.payload || "").trim().toLowerCase();
    if (!/^[a-z]{2,}$/.test(guess)) { await ctx.reply("Send /guess followed by the whole word, for example /guess telegram."); return; }
    if (guess === game.word) {
      game.finished = true;
      game.guessed = game.word.split("");
      store.save();
      await ctx.reply("Correct! The word was <b>" + escapeHtml(game.word) + "</b>. You saved the hangman!\n\nSend /hangman for a new round.", { parse_mode: "HTML" });
      return;
    }
    game.wrong.push("?");
    if (game.wrong.length >= MAX_WRONG) {
      game.finished = true;
      store.save();
      await ctx.reply("<pre>" + ART[MAX_WRONG] + "</pre>\nGame over! The word was <b>" + escapeHtml(game.word) + "</b>.\n\nSend /hangman to try again.", { parse_mode: "HTML" });
      return;
    }
    store.save();
    await ctx.reply("Wrong word guess — that costs a life.\n\n" + hangmanText(game), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });

  bot.on("text", async (ctx, next) => {
    const text = String(ctx.message.text || "").trim();
    if (text.startsWith("/")) return next();
    const chatId = String(ctx.chat.id);
    const game = store.games[chatId];
    if (!game || game.finished) return next();
    const guess = text.toLowerCase();
    if (!/^[a-z]$/.test(guess)) {
      // Only nudge if the message looks like a single wrong character or short attempt.
      if (/^[a-z]{1,2}$/.test(guess)) await ctx.reply("Guess one letter at a time (A–Z).");
      return;
    }
    if (game.guessed.includes(guess) || game.wrong.includes(guess)) {
      await ctx.reply("You already guessed " + guess.toUpperCase() + ".");
      return;
    }
    if (game.word.includes(guess)) {
      game.guessed.push(guess);
      const solved = game.word.split("").every((ch) => game.guessed.includes(ch));
      if (solved) game.finished = true;
      store.save();
      const body = hangmanText(game);
      await ctx.reply(solved ? body + "\n\nYou solved it! Send /hangman for another round." : body + "\n\nNice! Keep going.", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
      return;
    }
    game.wrong.push(guess);
    if (game.wrong.length >= MAX_WRONG) game.finished = true;
    store.save();
    const body = hangmanText(game);
    await ctx.reply(game.finished ? body + "\n\nGame over! The word was <b>" + escapeHtml(game.word) + "</b>.\n\nSend /hangman to try again." : body + "\n\nNot in the word. Try again.", { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
}
`,
};

const triviaQuiz: TemplateDef = {
  id: "trivia-quiz",
  name: "Trivia Quiz Bot",
  description: "Test your knowledge with fun quizzes across many topics.",
  price: 0,
  category: "Games",
  tags: ["game", "quiz", "trivia", "group"],
  origin: "telebot",
  featured: true,
  howItWorks: "Send /quiz for a random multiple-choice question from a larger built-in bank (science, geography, history, tech, arts, sports). Tap A–D; correct answers score a point and reveal a fact. /quiz <topic> picks a topic, /quizscore shows the chat leaderboard, /quizstop ends.",
  commands: [
    { command: "quiz", description: "Start a trivia question, or /quiz <topic>" },
    { command: "quizscore", description: "Show this chat's trivia leaderboard" },
    { command: "quizstop", description: "End the current trivia session" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { escapeHtml, loadStore } from "./kit.js";

const store = loadStore("trivia", { chats: {} });
store.chats = store.chats || {};
const TOPICS = ["science", "geography", "history", "tech", "arts", "sports"];
const QUESTIONS = [
  { topic: "science", q: "Which planet is known as the Red Planet?", options: ["Venus", "Mars", "Jupiter", "Mercury"], answer: 1, fact: "Mars looks red because of iron oxide (rust) on its surface." },
  { topic: "science", q: "What is the chemical symbol for gold?", options: ["Go", "Gd", "Au", "Ag"], answer: 2, fact: "Au comes from the Latin word aurum." },
  { topic: "science", q: "How many bones are in the adult human body?", options: ["186", "206", "226", "246"], answer: 1, fact: "Babies are born with about 300 bones; many fuse as they grow." },
  { topic: "science", q: "What gas do plants absorb from the atmosphere for photosynthesis?", options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], answer: 2, fact: "Photosynthesis turns CO2 and water into glucose and oxygen." },
  { topic: "science", q: "What is the speed of light in a vacuum (rounded)?", options: ["300,000 km/s", "150,000 km/s", "30,000 km/s", "3,000 km/s"], answer: 0, fact: "Light covers about 299,792 kilometres every second." },
  { topic: "science", q: "Which organ produces insulin?", options: ["Liver", "Pancreas", "Kidney", "Spleen"], answer: 1, fact: "Insulin is made by beta cells in the pancreas." },
  { topic: "geography", q: "What is the capital of Australia?", options: ["Sydney", "Melbourne", "Canberra", "Perth"], answer: 2, fact: "Canberra was purpose-built as a compromise between Sydney and Melbourne." },
  { topic: "geography", q: "Which is the longest river in the world?", options: ["Amazon", "Nile", "Yangtze", "Mississippi"], answer: 1, fact: "The Nile is about 6,650 km long; some studies argue the Amazon is longer." },
  { topic: "geography", q: "Which country has the most people?", options: ["China", "India", "United States", "Indonesia"], answer: 1, fact: "India passed China as the most populous country in 2023." },
  { topic: "geography", q: "What is the largest ocean on Earth?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], answer: 3, fact: "The Pacific covers more area than all land on Earth combined." },
  { topic: "geography", q: "Mount Kilimanjaro is in which country?", options: ["Kenya", "Tanzania", "Uganda", "Ethiopia"], answer: 1, fact: "Kilimanjaro is Africa's highest peak at 5,895 m." },
  { topic: "geography", q: "Which desert is the largest hot desert?", options: ["Gobi", "Kalahari", "Sahara", "Mojave"], answer: 2, fact: "The Sahara is roughly the size of the United States." },
  { topic: "history", q: "In which year did World War II end?", options: ["1918", "1939", "1945", "1949"], answer: 2, fact: "Japan formally surrendered in September 1945." },
  { topic: "history", q: "Who was the first President of the United States?", options: ["Thomas Jefferson", "George Washington", "John Adams", "Abraham Lincoln"], answer: 1, fact: "Washington served from 1789 to 1797." },
  { topic: "history", q: "The ancient pyramids of Giza are in which country?", options: ["Sudan", "Mexico", "Egypt", "Iraq"], answer: 2, fact: "The Great Pyramid was built around 2560 BCE." },
  { topic: "history", q: "Who painted the Mona Lisa?", options: ["Michelangelo", "Raphael", "Leonardo da Vinci", "Vincent van Gogh"], answer: 2, fact: "The painting hangs in the Louvre in Paris." },
  { topic: "history", q: "The Berlin Wall fell in which year?", options: ["1979", "1985", "1989", "1991"], answer: 2, fact: "The wall was opened on 9 November 1989." },
  { topic: "tech", q: "What does HTTP stand for?", options: ["HyperText Transfer Protocol", "High Tech Transfer Process", "Hyperlink Text Type Protocol", "Host Transfer Text Protocol"], answer: 0, fact: "It was invented by Tim Berners-Lee at CERN." },
  { topic: "tech", q: "Which company created the JavaScript language?", options: ["Microsoft", "Netscape", "Sun Microsystems", "Google"], answer: 1, fact: "Brendan Eich wrote JavaScript in 10 days at Netscape." },
  { topic: "tech", q: "How many bits are in a byte?", options: ["4", "8", "16", "32"], answer: 1, fact: "One byte can store 256 different values." },
  { topic: "tech", q: "What does CPU stand for?", options: ["Central Processing Unit", "Computer Power Unit", "Core Program Utility", "Central Program Uploader"], answer: 0, fact: "The CPU fetches, decodes and executes instructions." },
  { topic: "tech", q: "Which of these is a version control system?", options: ["Docker", "Git", "Redis", "Nginx"], answer: 1, fact: "Linus Torvalds created Git in 2005." },
  { topic: "tech", q: "What does 'AI' stand for?", options: ["Automatic Input", "Artificial Intelligence", "Advanced Interface", "Applied Internet"], answer: 1, fact: "The term was coined at the 1956 Dartmouth workshop." },
  { topic: "arts", q: "Who wrote the play Romeo and Juliet?", options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"], answer: 1, fact: "Shakespeare wrote it around 1595." },
  { topic: "arts", q: "Which instrument has 88 keys?", options: ["Violin", "Piano", "Flute", "Cello"], answer: 1, fact: "A standard piano has 52 white keys and 36 black keys." },
  { topic: "arts", q: "The Starry Night was painted by which artist?", options: ["Claude Monet", "Pablo Picasso", "Vincent van Gogh", "Salvador Dali"], answer: 2, fact: "Van Gogh painted it while staying at Saint-Paul-de-Mausole asylum." },
  { topic: "arts", q: "How many strings does a standard guitar have?", options: ["4", "5", "6", "7"], answer: 2, fact: "Standard tuning is E A D G B E." },
  { topic: "arts", q: "Which language has the most native speakers?", options: ["English", "Mandarin Chinese", "Spanish", "Hindi"], answer: 1, fact: "Around 940 million people speak Mandarin as a first language." },
  { topic: "sports", q: "How many players are on a football (soccer) pitch per team?", options: ["9", "10", "11", "12"], answer: 2, fact: "Each team has 10 outfield players and a goalkeeper." },
  { topic: "sports", q: "In which sport would you perform a slam dunk?", options: ["Tennis", "Basketball", "Golf", "Swimming"], answer: 1, fact: "A slam dunk is worth two points." },
  { topic: "sports", q: "How often are the Summer Olympic Games normally held?", options: ["Every 2 years", "Every 3 years", "Every 4 years", "Every 5 years"], answer: 2, fact: "The modern Olympics began in Athens in 1896." },
  { topic: "sports", q: "Which country has won the most FIFA World Cups?", options: ["Germany", "Italy", "Argentina", "Brazil"], answer: 3, fact: "Brazil has won five titles: 1958, 1962, 1970, 1994 and 2002." },
  { topic: "sports", q: "In tennis, what is a score of zero called?", options: ["Nil", "Love", "Duck", "Blank"], answer: 1, fact: "The origin of 'love' is uncertain; one theory traces it to French l'oeuf." },
  { topic: "sports", q: "How long is an Olympic swimming pool?", options: ["25 m", "40 m", "50 m", "100 m"], answer: 2, fact: "Olympic pools are 50 metres long with 10 lanes." },
];

function newId() {
  return Math.random().toString(36).slice(2, 9);
}

function normalizeTopic(raw) {
  const value = String(raw || "").trim().toLowerCase();
  if (!value) return "";
  return TOPICS.find((topic) => topic.startsWith(value)) || "";
}

function leaderboard(chat) {
  const rows = Object.entries(chat.scores || {}).sort((a, b) => b[1].score - a[1].score || a[1].since - b[1].since);
  if (!rows.length) return "No scores yet — be the first to answer correctly!";
  return rows.map(([id, info], i) => (i + 1) + ". " + escapeHtml(info.name) + " — " + info.score + " pt" + (info.score === 1 ? "" : "s") + (i === 0 ? " 👑" : "")).join("\n");
}

function sendQuestion(chatId, chat) {
  if (chat.current) {
    chat.skipped = (chat.skipped || 0) + 1;
  }
  const topic = normalizeTopic(chat.topic) || TOPICS[Math.floor(Math.random() * TOPICS.length)];
  let pool = QUESTIONS.filter((q) => q.topic === topic && !(chat.asked || []).includes(q.q));
  if (!pool.length) { chat.asked = []; pool = QUESTIONS.filter((q) => q.topic === topic); }
  const question = pool[Math.floor(Math.random() * pool.length)];
  const round = { id: newId(), question, answered: false, topic: question.topic };
  chat.current = round;
  chat.asked = [...(chat.asked || []), question.q].slice(-25);
  store.save();
  return round;
}

function questionText(round, prefix = "") {
  const q = round.question;
  const labels = ["A", "B", "C", "D"];
  return (prefix ? prefix + "\n\n" : "") + "<b>" + escapeHtml(q.topic.toUpperCase()) + " quiz</b>\n\n" + escapeHtml(q.q) + "\n\n" + q.options.map((opt, i) => "<b>" + labels[i] + ".</b> " + escapeHtml(opt)).join("\n");
}

function questionKeyboard(round) {
  return { inline_keyboard: [0, 1].map((row) => [0, 1].map((col) => {
    const i = row * 2 + col;
    return { text: ["A", "B", "C", "D"][i] + ". " + round.question.options[i].slice(0, 18), callback_data: "quiz:" + round.id + ":" + i };
  })) };
}

export const commandList = [
  ["quiz", "Start a trivia question, or /quiz <topic>"],
  ["quizscore", "Show this chat's trivia leaderboard"],
  ["quizstop", "Stop the current trivia session"],
];

export async function registerHandlers(bot) {
  bot.command("quiz", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const chat = store.chats[chatId] || (store.chats[chatId] = { scores: {}, asked: [], current: null, topic: "", skipped: 0 });
    const arg = String(ctx.payload || "").trim().toLowerCase();
    if (arg === "stop" || arg === "end") {
      chat.current = null;
      store.save();
      await ctx.reply("Trivia session stopped. Leaderboard:\n" + leaderboard(chat));
      return;
    }
    if (arg) {
      const topic = normalizeTopic(arg);
      if (!topic) { await ctx.reply("Pick a topic: " + TOPICS.join(", ") + ". Example: /quiz science"); return; }
      chat.topic = topic;
    }
    const round = sendQuestion(chatId, chat);
    await ctx.reply(questionText(round) + (chat.topic ? "\n\nTopic: " + chat.topic : ""), { parse_mode: "HTML", reply_markup: questionKeyboard(round) });
  });

  bot.command("quizscore", async (ctx) => {
    const chat = store.chats[String(ctx.chat.id)] || { scores: {} };
    await ctx.reply("<b>Trivia leaderboard</b>\n\n" + leaderboard(chat), { parse_mode: "HTML" });
  });

  bot.command("quizstop", async (ctx) => {
    const chat = store.chats[String(ctx.chat.id)];
    if (!chat) { await ctx.reply("No trivia session in this chat."); return; }
    chat.current = null;
    chat.topic = "";
    store.save();
    await ctx.reply("Trivia stopped.\n\n<b>Leaderboard</b>\n" + leaderboard(chat), { parse_mode: "HTML" });
  });

  bot.action(/^quiz:([^:]+):([0-4])$/, async (ctx) => {
    const chatId = String(ctx.chat && ctx.chat.id);
    const chat = store.chats[chatId];
    const roundId = ctx.match[1];
    const choice = Number(ctx.match[2]);
    if (!chat || !chat.current || chat.current.id !== roundId) {
      await ctx.answerCbQuery("This question is no longer active. Send /quiz for a new one.", { show_alert: true });
      return;
    }
    const round = chat.current;
    if (round.answered) {
      await ctx.answerCbQuery("This question was already answered. Send /quiz for the next one.");
      return;
    }
    round.answered = true;
    const user = ctx.callbackQuery.from;
    const correct = choice === round.question.answer;
    const labels = ["A", "B", "C", "D"];
    if (correct) {
      const existing = chat.scores[String(user.id)] || { name: user.first_name || user.username || "Player", score: 0, since: Date.now() };
      existing.score += 1;
      existing.name = user.first_name || existing.name;
      chat.scores[String(user.id)] = existing;
    }
    store.save();
    await ctx.answerCbQuery(correct ? "Correct! +1 point" : "Wrong — the answer was " + labels[round.question.answer] + ".", { show_alert: !correct });
    const outcome = correct
      ? "✅ " + escapeHtml(user.first_name || "Player") + " got it right! +1 point."
      : "❌ " + escapeHtml(user.first_name || "Player") + " picked " + labels[choice] + ".";
    const text = questionText(round, outcome) + "\n\n<b>Correct answer:</b> " + labels[round.question.answer] + ". " + escapeHtml(round.question.options[round.question.answer]) + "\n<i>" + escapeHtml(round.question.fact) + "</i>\n\nSend /quiz for the next question.";
    await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: { inline_keyboard: [] } }).catch(() => {});
  });
}
`,
};

const connectFour: TemplateDef = {
  id: "connect-four",
  name: "Connect Four Bot",
  description: "Drop discs and connect four in a row against a friend or the bot on an inline board.",
  price: 0,
  category: "Games",
  tags: ["game", "strategy", "github-inspired"],
  origin: "github-inspired",
  sourceUrl: "https://github.com/search?q=telegram+connect+four+bot&type=repositories",
  sourceNote: "Ported from popular open-source Telegram Connect Four bots; fresh implementation for TeleBot Creator.",
  howItWorks:
    "A full Connect Four engine in a single inline message. /connect4 starts a solo game against a bot that checks immediate wins, blocks your winning moves and scores every window with a one-move lookahead; /connect4 friend starts a two-player game in any chat — the first friend to tap a column joins as yellow and turns alternate automatically. Tap columns 1–7 to drop a disc, the board redraws in place, and wins, draws and blocked columns are called out. Finished games offer a New game button and only players from that game can start a rematch. Boards are saved in data/connect4.json with a 300-game cap.",
  commands: [
    { command: "connect4", description: "Start Connect Four vs the bot, or /connect4 friend" },
    { command: "c4stop", description: "Stop the current Connect Four game" },
  ],
  commandsCode: String.raw`import config from "./config.js";
import { cleanUser, displayName, escapeHtml, loadStore } from "./kit.js";

const store = loadStore("connect4", { games: {}, active: {} });
store.games = store.games || {};
store.active = store.active || {};
const ROWS = 6;
const COLS = 7;
const EMPTY = "⬜";
const P1 = "🔴";
const P2 = "🟡";

function newId() { return Math.random().toString(36).slice(2, 8); }
function blankBoard() { return Array.from({ length: ROWS }, () => Array(COLS).fill("")); }

function drop(board, col, mark) {
  for (let r = ROWS - 1; r >= 0; r -= 1) {
    if (!board[r][col]) { board[r][col] = mark; return r; }
  }
  return -1;
}

function checkWin(board, mark) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (board[r][c] !== mark) continue;
      for (const [dr, dc] of dirs) {
        const cells = [];
        for (let k = 0; k < 4; k += 1) {
          const nr = r + dr * k, nc = c + dc * k;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== mark) { cells.length = 0; break; }
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return null;
}

function boardFull(board) { return board[0].every(Boolean); }

function renderBoard(board) {
  return board.map((row) => row.map((cell) => cell === "X" ? P1 : cell === "O" ? P2 : EMPTY).join("")).join("\n");
}

function validMoves(board) {
  const moves = [];
  for (let c = 0; c < COLS; c += 1) if (!board[0][c]) moves.push(c);
  return moves;
}

function scoreBoard(board, me, opp) {
  let score = 0;
  const center = board.map((row) => row[3]);
  score += center.filter((v) => v === me).length * 3;
  const windows = [];
  for (let r = 0; r < ROWS; r += 1) for (let c = 0; c < COLS - 3; c += 1) windows.push([[r, c], [r, c + 1], [r, c + 2], [r, c + 3]]);
  for (let c = 0; c < COLS; c += 1) for (let r = 0; r < ROWS - 3; r += 1) windows.push([[r, c], [r + 1, c], [r + 2, c], [r + 3, c]]);
  for (let r = 0; r < ROWS - 3; r += 1) for (let c = 0; c < COLS - 3; c += 1) { windows.push([[r, c], [r + 1, c + 1], [r + 2, c + 2], [r + 3, c + 3]]); windows.push([[r + 3, c], [r + 2, c + 1], [r + 1, c + 2], [r, c + 3]]); }
  for (const win of windows) {
    const vals = win.map(([r, c]) => board[r][c]);
    const mine = vals.filter((v) => v === me).length;
    const theirs = vals.filter((v) => v === opp).length;
    if (mine && !theirs) score += mine === 3 ? 12 : mine === 2 ? 2 : 0;
    if (theirs && !mine) score -= theirs === 3 ? 15 : theirs === 2 ? 2 : 0;
  }
  return score;
}

function botChoose(board) {
  const moves = validMoves(board);
  // Win immediately if possible.
  for (const c of moves) {
    const copy = board.map((r) => [...r]);
    drop(copy, c, "O");
    if (checkWin(copy, "O")) return c;
  }
  // Block player's winning move.
  for (const c of moves) {
    const copy = board.map((r) => [...r]);
    drop(copy, c, "X");
    if (checkWin(copy, "X")) return c;
  }
  let best = moves[0];
  let bestScore = -Infinity;
  for (const c of moves) {
    const copy = board.map((r) => [...r]);
    drop(copy, c, "O");
    let value = scoreBoard(copy, "O", "X");
    // Look one move ahead for opponent's best reply.
    const replies = validMoves(copy);
    let worst = 0;
    for (const reply of replies) {
      const next = copy.map((r) => [...r]);
      drop(next, reply, "X");
      const v = scoreBoard(next, "O", "X");
      if (v < worst) worst = v;
    }
    value += worst * 0.9;
    value += Math.random() * 0.5;
    if (value > bestScore) { bestScore = value; best = c; }
  }
  return best;
}

function statusLine(game) {
  if (game.winner === "draw") return "It is a draw! The board is full.";
  if (game.winner) {
    if (game.mode === "bot" && game.winner === "O") return "🤖 Bot wins with yellow! Tap New game for a rematch.";
    const name = game.winner === "X" ? game.xName : game.oName;
    return name + " wins with " + (game.winner === "X" ? "red" : "yellow") + "!";
  }
  if (game.mode === "friend" && !game.oId) return "Waiting for a friend to tap a column and join as yellow.";
  const turnName = game.turn === "X" ? game.xName : game.mode === "bot" ? "Bot" : game.oName;
  return "Turn: " + turnName + " (" + (game.turn === "X" ? "red" : "yellow") + ") — tap a column.";
}

function textFor(game) {
  return "<b>Connect Four</b> — " + escapeHtml(game.mode === "bot" ? game.xName + " vs Bot" : game.xName + " vs " + (game.oName || "waiting")) + "\n\n<pre>" + renderBoard(game.board) + "</pre>\n" + escapeHtml(statusLine(game));
}

function keyboardFor(game) {
  if (game.finished) {
    return { inline_keyboard: [[{ text: "New game", callback_data: "c4:new:" + game.id }, { text: "Close", callback_data: "c4:close:" + game.id }]] };
  }
  const row = [];
  for (let c = 0; c < COLS; c += 1) row.push({ text: String(c + 1), callback_data: "c4:drop:" + game.id + ":" + c });
  return { inline_keyboard: [row] };
}

function setResult(game, mark) {
  game.winner = mark;
  game.finished = true;
}

function createGame(chatId, user, mode) {
  const game = {
    id: newId(), chatId: String(chatId), mode,
    board: blankBoard(), turn: "X",
    xId: String(user.id), xName: displayName(user.raw),
    oId: mode === "bot" ? "bot" : "", oName: mode === "bot" ? "Bot" : "",
    finished: false, winner: "", createdAt: Date.now(),
  };
  store.games[game.id] = game;
  store.active[String(chatId)] = game.id;
  const ids = Object.keys(store.games);
  if (ids.length > 300) for (const id of ids.slice(0, ids.length - 300)) delete store.games[id];
  store.save();
  return game;
}

export const commandList = [
  ["connect4", "Start Connect Four vs the bot, or /connect4 friend"],
  ["c4stop", "Stop the Connect Four game in this chat"],
];

export async function registerHandlers(bot) {
  bot.command("connect4", async (ctx) => {
    const chatId = String(ctx.chat.id);
    const mode = /^friend|2p|duo/i.test(String(ctx.payload || "").trim()) ? "friend" : "bot";
    const active = store.games[store.active[chatId]];
    if (active && !active.finished) {
      await ctx.reply("A Connect Four game is already running here. Finish it or send /c4stop first.");
      return;
    }
    const game = createGame(chatId, { id: ctx.from.id, raw: ctx.from }, mode);
    await ctx.reply(textFor(game), { parse_mode: "HTML", reply_markup: keyboardFor(game) });
  });

  bot.command("c4stop", async (ctx) => {
    const active = store.games[store.active[String(ctx.chat.id)]];
    if (!active || active.finished) { await ctx.reply("No running Connect Four game here. Start one with /connect4."); return; }
    active.finished = true;
    active.winner = "abandoned";
    store.save();
    await ctx.reply("Connect Four stopped. Send /connect4 to start a new game.");
  });

  bot.action(/^c4:(drop|new|close):([^:]+)(?::(\d))?$/, async (ctx) => {
    const kind = ctx.match[1];
    const gameId = ctx.match[2];
    const col = ctx.match[3] !== undefined ? Number(ctx.match[3]) : -1;
    const user = cleanUser(ctx);
    const from = ctx.callbackQuery.from;
    if (kind === "close") {
      const game = store.games[gameId];
      if (!game) { await ctx.answerCbQuery("Board expired."); return; }
      if (game.xId !== user.id && game.oId !== user.id) { await ctx.answerCbQuery("Only players in this game can close it.", { show_alert: true }); return; }
      game.finished = true;
      store.save();
      await ctx.answerCbQuery("Closed");
      await ctx.editMessageText("Connect Four board closed. Send /connect4 for a new game.").catch(() => {});
      return;
    }
    if (kind === "new") {
      const old = store.games[gameId];
      if (!old) { await ctx.answerCbQuery("Game expired. Send /connect4 to start a new one.", { show_alert: true }); return; }
      if (old.xId !== user.id && old.oId !== user.id) { await ctx.answerCbQuery("Only players from that game can start a rematch.", { show_alert: true }); return; }
      const next = createGame(old.chatId, { id: from.id, raw: from }, old.mode);
      await ctx.answerCbQuery("New game");
      await ctx.editMessageText(textFor(next), { parse_mode: "HTML", reply_markup: keyboardFor(next) }).catch(() => {});
      return;
    }
    const game = store.games[gameId];
    if (!game) { await ctx.answerCbQuery("This board expired. Send /connect4 to start a new one.", { show_alert: true }); return; }
    if (game.finished) { await ctx.answerCbQuery("This game is over — tap New game."); return; }
    if (col < 0 || col >= COLS) { await ctx.answerCbQuery("Invalid column."); return; }
    if (game.board[0][col]) { await ctx.answerCbQuery("That column is full. Pick another."); return; }
    let mark;
    if (game.mode === "bot") {
      if (game.xId !== user.id) { await ctx.answerCbQuery("This is " + game.xName + "'s game vs the bot. Start your own with /connect4.", { show_alert: true }); return; }
      mark = "X";
    } else {
      let joined = false;
      if (!game.oId) {
        if (game.xId === user.id) { await ctx.answerCbQuery("Waiting for a friend to tap a column and join as yellow."); return; }
        game.oId = user.id;
        game.oName = displayName(from);
        mark = "O";
        joined = true;
      } else if (game.xId === user.id) mark = "X";
      else if (game.oId === user.id) mark = "O";
      else { await ctx.answerCbQuery("You are not a player in this game.", { show_alert: true }); return; }
      if (!joined && mark !== game.turn) { await ctx.answerCbQuery("It is " + game.turn + "'s turn."); return; }
    }
    drop(game.board, col, mark);
    let win = checkWin(game.board, mark);
    if (win) setResult(game, mark);
    else if (boardFull(game.board)) setResult(game, "draw");
    else if (game.mode === "bot") {
      const botCol = botChoose(game.board);
      drop(game.board, botCol, "O");
      win = checkWin(game.board, "O");
      if (win) setResult(game, "O");
      else if (boardFull(game.board)) setResult(game, "draw");
    } else {
      game.turn = mark === "X" ? "O" : "X";
    }
    store.save();
    await ctx.answerCbQuery(game.finished ? statusLine(game) : "Dropped in column " + (col + 1) + (game.mode === "bot" ? " — bot replied." : "."));
    await ctx.editMessageText(textFor(game), { parse_mode: "HTML", reply_markup: keyboardFor(game) }).catch(() => {});
  });
}
`,
};

export const gameTemplates: TemplateDef[] = [ticTacToe, imposterGame, wordChain, hangman, triviaQuiz, connectFour];
