import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bug, MessageSquareText, Send, Trash2, Zap } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, ApiError, errorMessage, type ChatMessage, type FileEntry, type ProjectDetail, type User } from "../../lib/api";
import { nibReact } from "../../mascot/bus";
import { ChatThread } from "../ChatThread";
import { ConfirmModal, ErrorAlert, Spinner } from "../ui";

interface AITabProps {
  project: ProjectDetail;
  refreshProject: () => Promise<void>;
}

const CHAT_SUGGESTIONS = [
  "Add a /hello command that replies with a friendly greeting",
  "Explain what commands.js does in this project",
  "Summarise the features of this bot",
  "What happens when I press Start?",
];

const DEBUG_SUGGESTIONS = [
  "My bot exits immediately — what is wrong?",
  "Check why npm install might fail",
  "Review my recent logs for errors",
  "The bot is not replying in Telegram — diagnose it",
];

export function AITab({ project, refreshProject }: AITabProps) {
  const { user, settings, applyUser, refresh } = useAuth();
  const { push } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"chat" | "debug">(project.status === "error" ? "debug" : "chat");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [changeBusyId, setChangeBusyId] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const loadConversation = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ messages: ChatMessage[] }>(`/ai/conversation?projectId=${encodeURIComponent(project.id)}`);
      setMessages(data.messages);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => {
    void loadConversation();
  }, [loadConversation]);

  const chatCost = settings?.chatCost ?? 1;
  const debugCost = settings?.debugCost ?? 2;
  const cost = mode === "debug" ? debugCost : chatCost;

  const send = async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setInput("");
    nibReact("thinking", undefined, 6000);
    try {
      const data = await api<{
        messages: ChatMessage[];
        user: User;
        provider: "ai" | "builtin";
        charged: number;
        message?: ChatMessage;
      }>("/ai/chat", {
        method: "POST",
        json: { projectId: project.id, message, mode },
      });
      setMessages(data.messages);
      applyUser(data.user);
      if (data.provider === "builtin") {
        push("AI provider was unavailable — the built-in assistant answered without charging credits.", "info");
      }
      const applied = (data.message?.changes || []).filter((change) => change.status === "applied");
      if (applied.length > 0) {
        // Valid patches are written server-side as soon as the reply lands — celebrate the clean diff.
        nibReact("excited", `Patch applied to ${applied[0].path}. Clean diff!`, 5600);
      } else {
        nibReact("happy", undefined, 2600);
      }
    } catch (err) {
      setInput(message);
      setError(errorMessage(err));
      nibReact("sad", undefined, 2800);
      if (err instanceof ApiError && err.status === 402) void refresh();
    } finally {
      setSending(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };

  const applyChange = async (messageId: string, changeId: string) => {
    setChangeBusyId(changeId);
    try {
      const data = await api<{ messages: ChatMessage[]; file: { path: string }; files: FileEntry[] }>("/ai/changes/apply", {
        method: "POST",
        json: { projectId: project.id, messageId, changeId },
      });
      setMessages(data.messages);
      push(
        project.status === "running"
          ? `Applied patch to ${data.file.path}. Restart the bot to load it.`
          : `Applied patch to ${data.file.path}.`,
        "success"
      );
      nibReact("excited", `Patch applied to ${data.file.path}. Clean diff!`, 4600);
      await refreshProject();
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("sad", undefined, 2800);
    } finally {
      setChangeBusyId(null);
    }
  };

  const dismissChange = async (messageId: string, changeId: string) => {
    setChangeBusyId(changeId);
    try {
      const data = await api<{ messages: ChatMessage[] }>("/ai/changes/dismiss", {
        method: "POST",
        json: { projectId: project.id, messageId, changeId },
      });
      setMessages(data.messages);
      nibReact("curious", "No patch then — I'll leave the code as it is.", 5000);
    } catch (err) {
      push(errorMessage(err), "error");
      nibReact("sad", undefined, 2600);
    } finally {
      setChangeBusyId(null);
    }
  };

  const clearConversation = async () => {
    setClearing(true);
    try {
      await api(`/ai/conversation?projectId=${encodeURIComponent(project.id)}`, { method: "DELETE" });
      setMessages([]);
      setClearOpen(false);
      push("Conversation cleared.", "success");
      nibReact("curious", undefined, 2200);
    } catch (err) {
      push(errorMessage(err), "error");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] bg-ink-950/40 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
            <MessageSquareText size={15} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-white">Project assistant</p>
            <p className="text-[11px] text-slate-500">Reads this bot's files{project.status === "error" ? " and error state" : ""} — adds commands and fixes automatically</p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1 rounded-xl border border-white/[0.1] bg-ink-950/60 p-1">
          <button
            type="button"
            onClick={() => setMode("chat")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "chat" ? "bg-signal-400/[0.15] text-signal-200" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <MessageSquareText size={13} /> Chat
          </button>
          <button
            type="button"
            onClick={() => setMode("debug")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "debug" ? "bg-amber-400/15 text-amber-200" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Bug size={13} /> Debug
          </button>
        </div>

        <button
          type="button"
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/5 hover:text-rose-300 disabled:opacity-40"
          title="Clear conversation"
          aria-label="Clear conversation"
          onClick={() => setClearOpen(true)}
          disabled={messages.length === 0}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-white/[0.05] bg-white/[0.015] px-4 py-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Zap size={11} className="text-signal-300" />
          {user?.isAdmin ? "Admin — unlimited, no charge" : `${cost} credit${cost === 1 ? "" : "s"} per ${mode === "debug" ? "debug" : "assistant"} reply · free if the AI provider is offline`}
        </span>
        <span className="hidden sm:inline">·</span>
        <span>Patches are syntax-checked and applied automatically · config.js is never touched</span>
      </div>

      <div className="max-h-[58vh] min-h-[260px] overflow-y-auto p-3 sm:max-h-[52vh] sm:min-h-[280px] sm:p-4">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Spinner size={22} />
          </div>
        ) : (
          <ChatThread
            messages={messages}
            busy={sending}
            emptyTitle={mode === "debug" ? "Debug this bot" : "Ask about this bot"}
            emptyDescription={
              mode === "debug"
                ? "Describe the problem or simply send a message. The assistant reads your files and recent runner logs, then proposes validated fixes."
                : "Describe a command or feature you want — for example “add a /hello command that replies with a greeting” — and the assistant writes it into your bot files automatically."
            }
            suggestions={mode === "debug" ? DEBUG_SUGGESTIONS : CHAT_SUGGESTIONS}
            onSuggestion={(text) => void send(text)}
            onApply={(messageId, changeId) => void applyChange(messageId, changeId)}
            onDismiss={(messageId, changeId) => void dismissChange(messageId, changeId)}
            changeBusyId={changeBusyId}
          />
        )}
      </div>

      {error && <div className="px-4 pb-3"><ErrorAlert message={error} /></div>}

      <form onSubmit={submit} className="border-t border-white/[0.06] bg-ink-950/40 p-3.5">
        <div className="flex items-end gap-2">
          <textarea
            className="input min-h-[46px] max-h-36 flex-1 resize-y py-2.5"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder={mode === "debug" ? "Describe what went wrong, or ask for a diagnosis…" : "Ask about this bot or request a feature…"}
            rows={1}
            disabled={sending}
          />
          <button type="submit" aria-label="Send" className="btn-primary h-[46px] shrink-0" disabled={sending || !input.trim()}>
            {sending ? <Spinner size={16} /> : <Send size={15} />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Enter to send · Shift+Enter for a new line</p>
      </form>

      <ConfirmModal
        open={clearOpen}
        title="Clear conversation"
        message="Delete every message and pending patch in this project's assistant history?"
        confirmLabel="Clear conversation"
        onConfirm={() => void clearConversation()}
        onClose={() => setClearOpen(false)}
        busy={clearing}
      />
    </div>
  );
}
