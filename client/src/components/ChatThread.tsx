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

const STATUS_CHIP: Record<string, string> = {
  pending: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  applied: "border-signal-400/25 bg-signal-400/10 text-signal-300",
  dismissed: "border-white/10 bg-white/[0.04] text-slate-400",
};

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
      <div className="flex flex-col items-center justify-center px-2 py-4 text-center sm:px-6 sm:py-12">
        <div className="mb-2.5 grid h-10 w-10 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300 sm:mb-4 sm:h-12 sm:w-12">
          <MessageSquareText size={18} />
        </div>
        <h3 className="font-display text-[15px] font-semibold text-white sm:text-base">{emptyTitle}</h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400 sm:text-sm">{emptyDescription}</p>
        {suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:mt-5 sm:gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSuggestion(suggestion)}
                className="rounded-lg border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-[11px] leading-snug text-slate-300 transition-colors hover:border-signal-400/35 hover:bg-signal-400/[0.06] hover:text-signal-200 sm:px-3 sm:text-xs"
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
      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border ${
        isUser
          ? "border-signal-400/25 bg-signal-400/[0.08] text-signal-300"
          : "border-white/[0.1] bg-white/[0.04] text-slate-300"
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
                className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? "rounded-tr-sm border border-signal-400/25 bg-signal-400/[0.1] text-slate-100"
                    : "rounded-tl-sm border border-white/[0.08] bg-ink-900 text-slate-200"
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
                        className="rounded-xl border border-white/[0.1] bg-ink-950 p-3.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <FileCode2 size={14} className="text-signal-300" />
                          <span className="font-mono text-[12.5px] font-medium text-slate-100">{change.path}</span>
                          <span
                            className={`ml-auto rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              STATUS_CHIP[change.status] || STATUS_CHIP.dismissed
                            }`}
                          >
                            {change.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{change.explanation}</p>

                        <details className="mt-2.5 rounded-lg border border-white/[0.06] bg-[#0a0b0d]">
                          <summary className="cursor-pointer select-none px-3 py-2 text-[11px] font-medium text-slate-400">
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
                          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-signal-300">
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
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-white/[0.1] bg-white/[0.04] text-slate-300">
            <Sparkles size={15} />
          </span>
          <div className="flex items-center gap-2.5 rounded-xl rounded-tl-sm border border-white/[0.08] bg-ink-900 px-4 py-3 text-sm text-slate-400">
            <Spinner size={14} className="text-signal-300" /> Thinking…
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}
