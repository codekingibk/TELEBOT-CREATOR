import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MessageSquareText, Send, Sparkles, Trash2, Zap } from "lucide-react";
import { ChatThread } from "../components/ChatThread";
import { ConfirmModal, ErrorAlert, PageHeader, Spinner } from "../components/ui";
import { Aurora, ShinyText } from "../components/reactbits";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, ApiError, errorMessage, type ChatMessage, type User } from "../lib/api";

const SUGGESTIONS = [
  "How does TeleBot Creator work?",
  "What can a generated bot do?",
  "How do I get my Telegram user ID?",
  "How do credits work?",
  "How do I debug a bot that will not start?",
];

export function AssistantPage() {
  const { user, settings, meta, applyUser, refresh } = useAuth();
  const { push } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const cost = settings?.chatCost ?? 1;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api<{ messages: ChatMessage[] }>("/ai/conversation");
      setMessages(data.messages);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const send = async (text?: string) => {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setInput("");
    try {
      const data = await api<{ messages: ChatMessage[]; user: User; provider: "ai" | "builtin"; charged: number }>("/ai/chat", {
        method: "POST",
        json: { message, mode: "chat" },
      });
      setMessages(data.messages);
      applyUser(data.user);
      if (data.provider === "builtin") {
        push("AI provider was unavailable — the built-in assistant answered without charging credits.", "info");
      }
    } catch (err) {
      setInput(message);
      setError(errorMessage(err));
      if (err instanceof ApiError && err.status === 402) void refresh();
    } finally {
      setSending(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void send();
  };

  const clear = async () => {
    setClearing(true);
    try {
      await api("/ai/conversation", { method: "DELETE" });
      setMessages([]);
      setClearOpen(false);
      push("Conversation cleared.", "success");
    } catch (err) {
      push(errorMessage(err), "error");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow={
          <span className="eyebrow">
            <Sparkles size={12} />
            <ShinyText speed={3.4} baseColor="rgba(196, 181, 253, 0.9)" shineColor="#ffffff">
              Always-on guide
            </ShinyText>
          </span>
        }
        title="AI Assistant"
        description="Ask about TeleBot Creator, bot ideas, generated files or debugging. For code-aware help with patches, open a project and use its AI tab."
        actions={
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => setClearOpen(true)}
            disabled={messages.length === 0}
          >
            <Trash2 size={14} /> Clear chat
          </button>
        }
      />

      <div className="panel relative overflow-hidden">
        <Aurora className="opacity-30" opacity={0.5} />
        <div className="relative flex flex-wrap items-center gap-3 border-b border-white/[0.06] bg-ink-950/40 px-4 py-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-violet-400/25 bg-violet-400/10 text-violet-300">
            <MessageSquareText size={16} />
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-white">General assistant</p>
            <p className="text-[11px] text-slate-500">Platform guide, pricing, workflow and ideas — no file editing here</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-2.5 py-1 text-[11px] font-medium text-amber-200">
            <Zap size={11} />
            {user?.isAdmin ? "Unlimited (admin)" : `${cost} credit${cost === 1 ? "" : "s"} per AI reply`}
          </span>
        </div>

        <div className="relative max-h-[56vh] min-h-[320px] overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-500">
              <Spinner size={22} />
            </div>
          ) : (
            <ChatThread
              messages={messages}
              busy={sending}
              emptyTitle="How can I help?"
              emptyDescription="I can explain how the platform works, what bots can do, how credits are charged and where to click when something breaks. Pick a question or type your own."
              suggestions={SUGGESTIONS}
              onSuggestion={(text) => void send(text)}
            />
          )}
        </div>

        {error && <div className="relative px-4 pb-3"><ErrorAlert message={error} /></div>}

        <form onSubmit={submit} className="relative border-t border-white/[0.06] bg-ink-950/50 p-3.5">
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
              placeholder="Ask anything about TeleBot Creator…"
              rows={1}
              disabled={sending}
            />
            <button type="submit" aria-label="Send" className="btn-primary h-[46px] shrink-0" disabled={sending || !input.trim()}>
              {sending ? <Spinner size={16} /> : <Send size={15} />}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Replies are free if the AI provider is offline. you can also use our services on telegram via{" "}
            <a href={meta?.officialBot.url || "https://t.me/Telebot_officialBot"} target="_blank" rel="noreferrer" className="text-mint-300 hover:text-mint-200">
              @Telebot_officialBot
            </a>
          </p>
        </form>
      </div>

      <ConfirmModal
        open={clearOpen}
        title="Clear conversation"
        message="Delete your general assistant conversation history?"
        confirmLabel="Clear chat"
        onConfirm={() => void clear()}
        onClose={() => setClearOpen(false)}
        busy={clearing}
      />
    </div>
  );
}
