import { useEffect, useRef, type ReactNode } from "react";
import { Bot, Check, FileCode2, MessageSquareText, Sparkles, User, X } from "lucide-react";
import type { ChatMessage } from "../lib/api";
import { Spinner } from "./ui";

interface ChatThreadProps {
  messages: ChatMessage[];
  busy: boolean;
  emptyTitle: string;
  emptyDescription: string;
  suggestions: string[];
  onSuggestion: (text: string) => void;
  onApply?: (messageId: string, changeId: string) => void;
  onDismiss?: (messageId: string, changeId: string) => void;
  changeBusyId?: string | null;
}

export function ChatThread({
  messages,
  busy,
  emptyTitle,
  emptyDescription,
  suggestions,
  onSuggestion,
  onApply,
  onDismiss,
  changeBusyId,
}: ChatThreadProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  if (messages.length === 0 && !busy) {
    return (
      <div className="relative flex flex-col items-center justify-center px-2 py-4 text-center sm:px-6 sm:py-12">
        <div className="pointer-events-none absolute left-1/2 top-6 h-40 w-64 -translate-x-1/2 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative mb-2.5 grid h-9 w-9 place-items-center rounded-2xl border border-violet-400/25 bg-violet-400/[0.1] text-violet-300 shadow-[0_0_30px_-10px_rgba(167,139,250,0.6)] sm:mb-4 sm:h-12 sm:w-12">
          <MessageSquareText size={18} />
        </div>
        <h3 className="relative font-display text-[15px] font-semibold text-white sm:text-base">{emptyTitle}</h3>
        <p className="relative mt-1.5 max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm">{emptyDescription}</p>
        {suggestions.length > 0 && (
          <div className="relative mt-3 flex flex-wrap justify-center gap-1.5 sm:mt-5 sm:gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSuggestion(suggestion)}
                className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] leading-snug text-slate-300 transition hover:border-violet-400/35 hover:bg-violet-400/[0.07] hover:text-violet-200 sm:px-3 sm:py-1.5 sm:text-xs"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const avatar = (isUser: boolean): ReactNode => (
    <span
      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
        isUser
          ? "border-mint-400/25 bg-mint-400/10 text-mint-300"
          : "border-violet-400/25 bg-violet-400/10 text-violet-300"
      }`}
    >
      {isUser ? <User size={15} /> : <Bot size={15} />}
    </span>
  );

  return (
    <div className="space-y-4">
      {messages.map((message) => {
        const isUser = message.role === "user";
        return (
          <div key={message.id} className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
            {avatar(isUser)}
            <div className={`min-w-0 max-w-[88%] ${isUser ? "items-end" : ""}`}>
              <div
                className={`relative overflow-hidden rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-[0_8px_24px_-18px_rgba(0,0,0,0.9)] ${
                  isUser
                    ? "rounded-tr-sm border border-mint-400/25 bg-gradient-to-br from-mint-400/[0.14] via-mint-400/[0.07] to-sky-400/[0.06] text-slate-100"
                    : "rounded-tl-sm border border-white/[0.08] bg-ink-900/90 text-slate-200"
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
              </div>

              {message.changes && message.changes.length > 0 && (
                <div className="mt-2.5 space-y-2.5">
                  {message.changes.map((change) => {
                    const changeBusy = changeBusyId === change.id;
                    return (
                      <div
                        key={change.id}
                        className="relative overflow-hidden rounded-xl border border-sky-400/20 bg-gradient-to-br from-sky-400/[0.07] via-ink-900/70 to-violet-400/[0.04] p-3.5"
                      >
                        <span className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/60 to-transparent" />
                        <div className="flex flex-wrap items-center gap-2">
                          <FileCode2 size={14} className="text-sky-400" />
                          <span className="font-mono text-[12.5px] font-medium text-sky-300">{change.path}</span>
                          <span
                            className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              change.status === "pending"
                                ? "border-amber-400/25 bg-amber-400/10 text-amber-300"
                                : change.status === "applied"
                                  ? "border-mint-400/25 bg-mint-400/10 text-mint-300"
                                  : "border-white/10 bg-white/[0.04] text-slate-400"
                            }`}
                          >
                            {change.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{change.explanation}</p>

                        <details className="mt-2.5 rounded-lg border border-white/[0.06] bg-[#04070d]">
                          <summary className="cursor-pointer px-3 py-2 text-[11px] font-medium text-slate-400 select-none">
                            Preview new file content
                          </summary>
                          <pre className="max-h-64 overflow-auto border-t border-white/[0.06] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                            {change.content.length > 12000 ? `${change.content.slice(0, 12000)}\n… truncated preview` : change.content}
                          </pre>
                        </details>

                        {change.status === "pending" && onApply && onDismiss && (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              className="btn-primary btn-sm"
                              onClick={() => onApply(message.id, change.id)}
                              disabled={Boolean(changeBusyId)}
                            >
                              {changeBusy ? <Spinner size={13} /> : <Check size={13} />} Apply patch
                            </button>
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() => onDismiss(message.id, change.id)}
                              disabled={Boolean(changeBusyId)}
                            >
                              <X size={13} /> Dismiss
                            </button>
                            <span className="text-[11px] text-slate-500">Syntax-checked before writing</span>
                          </div>
                        )}
                        {change.status === "applied" && (
                          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-mint-300">
                            <Check size={12} /> Applied to {change.path}. Restart the bot to load the change.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {busy && (
        <div className="flex gap-3">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-violet-400/25 bg-violet-400/10 text-violet-300">
            <Sparkles size={15} />
          </span>
          <div className="flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-white/[0.08] bg-ink-900/90 px-4 py-3 text-sm text-slate-400">
            <Spinner size={14} className="text-violet-300" /> Thinking…
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}
