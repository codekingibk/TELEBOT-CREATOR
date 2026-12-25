import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CornerDownLeft, SquareTerminal } from "lucide-react";
import { api, errorMessage, type ProjectDetail } from "../../lib/api";
import type { SocketEvent } from "../../lib/socket";
import { Spinner } from "../ui";

type LineKind = "input" | "output" | "bot" | "error" | "system";

interface TermLine {
  id: number;
  kind: LineKind;
  text: string;
}

interface TerminalTabProps {
  project: ProjectDetail;
  initialLogs: string[];
  subscribe: (listener: (event: SocketEvent) => void) => () => void;
  connected: boolean;
  onProjectRefresh: () => void;
}

const QUICK_COMMANDS = [
  "ls",
  "node -v",
  "node --check index.js",
  "node --check commands.js",
  "npm ls",
  "npm install",
  "cat config.js",
  "help",
];

const KIND_CLASSES: Record<LineKind, string> = {
  input: "text-mint-300",
  output: "text-slate-300",
  bot: "text-slate-400",
  error: "text-rose-300",
  system: "text-sky-400",
};

export function TerminalTab({ project, initialLogs, subscribe, connected, onProjectRefresh }: TerminalTabProps) {
  const [lines, setLines] = useState<TermLine[]>(() => {
    const seed: TermLine[] = initialLogs.map((text, index) => ({ id: index, kind: "bot", text }));
    if (seed.length === 0) {
      seed.push({ id: 0, kind: "system", text: `TeleBot Creator terminal — ${project.name}` });
      seed.push({ id: 1, kind: "system", text: 'Allowed: ls, pwd, cat <file>, node -v, node --check <file>, npm install, npm ls, clear, help' });
    }
    return seed;
  });
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const nextId = useRef(100000);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const runningRef = useRef(running);
  runningRef.current = running;
  const activeRunRef = useRef<string | null>(null);
  const finishedRunsRef = useRef<Set<string>>(new Set());
  const receivedCountRef = useRef<Map<string, number>>(new Map());

  const append = useCallback((kind: LineKind, text: string) => {
    const id = nextId.current++;
    setLines((current) => [...current.slice(-599), { id, kind, text }]);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      if (event.type === "log" && typeof event.line === "string") {
        append("bot", event.line);
        return;
      }
      if (event.type === "terminal-start" && typeof event.runId === "string") {
        activeRunRef.current = event.runId;
        return;
      }
      if (event.type === "terminal" && typeof event.runId === "string" && typeof event.line === "string") {
        if (finishedRunsRef.current.has(event.runId)) return;
        if (activeRunRef.current !== event.runId) return;
        receivedCountRef.current.set(event.runId, (receivedCountRef.current.get(event.runId) || 0) + 1);
        append("output", event.line);
        return;
      }
      if (event.type === "terminal-done" && typeof event.runId === "string") {
        // Final output and exit status are reconciled from the HTTP response.
      }
    });
    return unsubscribe;
  }, [subscribe, append]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [lines, running]);

  const runCommand = async (raw: string) => {
    const command = raw.trim();
    if (!command || running) return;
    if (command === "clear") {
      setLines([]);
      setInput("");
      return;
    }
    append("input", `$ ${command}`);
    setInput("");
    setHistory((current) => [...current, command].slice(-50));
    setHistoryIndex(-1);
    setRunning(true);
    activeRunRef.current = null;
    try {
      const result = await api<{ output: string; exitCode: number; durationMs: number; runId: string }>(
        `/projects/${project.id}/terminal`,
        { method: "POST", json: { command } }
      );
      finishedRunsRef.current.add(result.runId);
      const outputLines = result.output ? result.output.split("\n") : [];
      const alreadyShown = receivedCountRef.current.get(result.runId) || 0;
      for (let index = alreadyShown; index < outputLines.length; index += 1) {
        append("output", outputLines[index]);
      }
      if (result.exitCode !== 0) {
        append("error", `[exit code ${result.exitCode} · ${result.durationMs} ms]`);
      } else {
        append("system", `[done in ${result.durationMs} ms]`);
      }
      if (/^npm (install|i)\b/.test(command)) onProjectRefresh();
    } catch (err) {
      append("error", errorMessage(err));
    } finally {
      activeRunRef.current = null;
      setRunning(false);
      inputRef.current?.focus();
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void runCommand(input);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (history.length === 0) return;
      const next = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(next);
      setInput(history[next]);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIndex === -1) return;
      const next = historyIndex + 1;
      if (next >= history.length) {
        setHistoryIndex(-1);
        setInput("");
      } else {
        setHistoryIndex(next);
        setInput(history[next]);
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="panel overflow-hidden">
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/60 to-transparent" />
        <div className="flex items-center gap-2 border-b border-white/[0.06] bg-ink-950/50 px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-mint-400/70" />
          <span className="ml-2 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
            <SquareTerminal size={12} /> {project.name} — live terminal
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-mint-400" : "bg-amber-300 animate-pulse"}`} />
            {connected ? "streaming" : "reconnecting"}
          </span>
        </div>

        <div
          ref={scrollRef}
          className="h-[54vh] overflow-y-auto bg-[#03060b] bg-dots p-4 font-mono text-[12.5px] leading-relaxed"
          onClick={() => inputRef.current?.focus()}
        >
          {lines.length === 0 ? (
            <p className="text-slate-600">Terminal cleared. Type a command below.</p>
          ) : (
            lines.map((line) => (
              <p key={line.id} className={`whitespace-pre-wrap break-words ${KIND_CLASSES[line.kind]}`}>
                {line.text}
              </p>
            ))
          )}
          {running && (
            <p className="mt-1 inline-flex items-center gap-2 text-slate-500">
              <Spinner size={12} /> running…
            </p>
          )}
        </div>

        <form onSubmit={submit} className="flex items-center gap-2 border-t border-white/[0.06] bg-[#05090f] px-4 py-3">
          <span className="font-mono text-sm text-mint-300">$</span>
          <input
            ref={inputRef}
            className="min-w-0 flex-1 bg-transparent font-mono text-[13px] text-slate-100 placeholder:text-slate-600 outline-none"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Type a command, e.g. node --check index.js"
            spellCheck={false}
            autoComplete="off"
            disabled={running}
          />
          <button type="submit" className="btn-primary btn-sm" disabled={running || !input.trim()}>
            {running ? <Spinner size={13} /> : <CornerDownLeft size={13} />} Run
          </button>
        </form>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Quick commands</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((command) => (
            <button
              key={command}
              type="button"
              onClick={() => void runCommand(command)}
              disabled={running}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11.5px] text-slate-400 transition hover:border-mint-400/35 hover:bg-mint-400/[0.06] hover:text-mint-200 disabled:opacity-50"
            >
              {command}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        Commands run in your bot's workspace on the runner without a shell — shell operators like{" "}
        <span className="font-mono text-slate-400">;</span>, <span className="font-mono text-slate-400">|</span>,{" "}
        <span className="font-mono text-slate-400">&amp;&amp;</span> and redirection are rejected. Runner logs stream here live.
      </p>
    </div>
  );
}
