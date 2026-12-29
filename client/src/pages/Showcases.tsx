import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  ArrowUp,
  Bot,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  Globe,
  Layers,
  Link2,
  Search,
  Send,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { PublicShell } from "../components/PublicShell";
import { ErrorAlert, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  api,
  errorMessage,
  type MyShowcase,
  type MyShowcasesResponse,
  type ShowcaseCounts,
  type ShowcaseItem,
  type ShowcaseKind,
  type ShowcaseStatus,
  type ShowcasesResponse,
  type Template,
  type TemplatesResponse,
} from "../lib/api";
import { timeAgo } from "../lib/format";

const STATUS_STYLE: Record<ShowcaseStatus, { label: string; classes: string; Icon: typeof Clock }> = {
  pending: { label: "Pending review", classes: "border-amber-400/30 bg-amber-400/[0.08] text-amber-200", Icon: Clock },
  approved: { label: "Approved", classes: "border-signal-400/30 bg-signal-400/[0.08] text-signal-200", Icon: CheckCircle2 },
  rejected: { label: "Rejected", classes: "border-rose-500/30 bg-rose-500/[0.08] text-rose-200", Icon: XCircle },
};

function priceText(price: number | null): string {
  if (price === null) return "";
  return price <= 0 ? "Free" : `${price} Stars`;
}

function VoteControl({
  item,
  loggedIn,
  busy,
  onVote,
}: {
  item: ShowcaseItem;
  loggedIn: boolean;
  busy: boolean;
  onVote: (item: ShowcaseItem) => void;
}) {
  const base =
    "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors";
  const look = item.voted
    ? "border-signal-400/40 bg-signal-400/[0.12] text-signal-200 hover:border-signal-400/60"
    : "border-white/[0.12] bg-white/[0.02] text-slate-300 hover:border-signal-400/40 hover:text-white";

  if (!loggedIn) {
    return (
      <Link
        href="/login"
        data-vote-id={item.id}
        className={`${base} ${look}`}
        aria-label={`Sign in to vote for ${item.name}`}
        title="Sign in to vote"
      >
        <ArrowUp size={13} aria-hidden="true" /> {item.votes}
      </Link>
    );
  }
  return (
    <button
      type="button"
      data-vote-id={item.id}
      onClick={() => onVote(item)}
      disabled={busy}
      aria-pressed={item.voted}
      aria-label={`${item.voted ? "Remove vote for" : "Vote for"} ${item.name}`}
      className={`${base} ${look} disabled:opacity-60`}
    >
      {busy ? <Spinner size={13} /> : <ArrowUp size={13} aria-hidden="true" />} {item.votes}
    </button>
  );
}

export function ShowcasesPage() {
  const { user } = useAuth();
  const { push } = useToast();

  const [official, setOfficial] = useState<ShowcaseItem[]>([]);
  const [community, setCommunity] = useState<ShowcaseItem[]>([]);
  const [categories, setCategories] = useState<string[]>(["Other"]);
  const [counts, setCounts] = useState<ShowcaseCounts | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [kind, setKind] = useState<"all" | ShowcaseKind>("all");

  const [my, setMy] = useState<MyShowcase[]>([]);
  const [myLoading, setMyLoading] = useState(false);
  const [myTick, setMyTick] = useState(0);

  const [votingId, setVotingId] = useState<string | null>(null);

  const [formKind, setFormKind] = useState<ShowcaseKind>("bot");
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState("Other");
  const [formTags, setFormTags] = useState("");
  const [formBot, setFormBot] = useState("");
  const [formRepo, setFormRepo] = useState("");
  const [formWebsite, setFormWebsite] = useState("");
  const [formTemplateId, setFormTemplateId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  /* ---------------------------------- loads ---------------------------------- */

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    api<ShowcasesResponse>("/showcases")
      .then((result) => {
        if (cancelled) return;
        setOfficial(result.official);
        setCommunity(result.community);
        setCategories(result.categories.length ? result.categories : ["Other"]);
        setCounts(result.counts);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, tick]);

  useEffect(() => {
    let cancelled = false;
    api<TemplatesResponse>("/templates")
      .then((result) => {
        if (!cancelled) setTemplates(result.templates);
      })
      .catch(() => {
        /* the select simply stays empty */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setMy([]);
      setMyLoading(false);
      return;
    }
    let cancelled = false;
    setMyLoading(true);
    api<MyShowcasesResponse>("/showcases/mine")
      .then((result) => {
        if (!cancelled) setMy(result.showcases);
      })
      .catch(() => {
        /* non-fatal: list stays as-is */
      })
      .finally(() => {
        if (!cancelled) setMyLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, myTick]);

  /* --------------------------------- filters --------------------------------- */

  const filteredOfficial = useMemo(() => {
    if (kind === "bot") return [];
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return official.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (kind === "template" && item.kind !== "template") return false;
      if (!terms.length) return true;
      const haystack = [item.name, item.description, item.category, item.authorName, ...item.tags].join(" ").toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [official, query, category, kind]);

  const filteredCommunity = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return community.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (kind !== "all" && item.kind !== kind) return false;
      if (!terms.length) return true;
      const haystack = [item.name, item.description, item.category, item.authorName, item.botUsername || "", ...item.tags]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [community, query, category, kind]);

  /* ---------------------------------- vote ----------------------------------- */

  const vote = useCallback(
    async (item: ShowcaseItem) => {
      if (!user) return;
      setVotingId(item.id);
      try {
        const result = await api<{ id: string; votes: number; voted: boolean }>(
          `/showcases/${encodeURIComponent(item.id)}/vote`,
          { method: "POST" }
        );
        const apply = <T extends ShowcaseItem,>(list: T[]): T[] =>
          list.map((entry) => (entry.id === item.id ? { ...entry, votes: result.votes, voted: result.voted } : entry));
        setOfficial(apply);
        setCommunity(apply);
        setMy(apply);
        setCounts((current) =>
          current
            ? { ...current, totalVotes: Math.max(0, current.totalVotes + (result.voted ? 1 : -1)) }
            : current
        );
      } catch (err) {
        push(errorMessage(err), "error");
      } finally {
        setVotingId(null);
      }
    },
    [user, push]
  );

  /* --------------------------------- submit ---------------------------------- */

  const submitShowcase = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    setSubmitSuccess("");
    try {
      await api("/showcases", {
        method: "POST",
        json: {
          kind: formKind,
          name: formName.trim(),
          description: formDescription.trim(),
          category: formCategory,
          tags: formTags,
          botUsername: formBot.trim(),
          repoUrl: formRepo.trim(),
          websiteUrl: formWebsite.trim(),
          templateId: formTemplateId,
        },
      });
      const success = `“${formName.trim()}” was submitted for review. It appears publicly once a moderator approves it.`;
      setSubmitSuccess(success);
      push("Showcase submitted for review.", "success");
      setFormName("");
      setFormDescription("");
      setFormTags("");
      setFormBot("");
      setFormRepo("");
      setFormWebsite("");
      setFormTemplateId("");
      setMyTick((value) => value + 1);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const refresh = () => {
    setTick((value) => value + 1);
    if (user) setMyTick((value) => value + 1);
  };

  const kindLabel = kind === "all" ? "all kinds" : kind === "bot" ? "bots" : "templates";

  return (
    <PublicShell>
      <div className="max-w-3xl">
        <p className="eyebrow">
          <Sparkles size={13} aria-hidden="true" /> Community showcases
        </p>
        <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.05] tracking-[-0.03em] text-white sm:text-[42px]">
          Bots people built. Templates they swear by.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-400">
          Staff picks from the TeleBot template library and real bots submitted by the community. Vote for what you would use,
          open a bot in Telegram, or deploy the same template in your own workspace.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="panel-soft px-4 py-3">
            <p className="font-mono text-2xl font-semibold text-white">{counts?.officialPicks ?? official.length}</p>
            <p className="mt-0.5 text-xs text-slate-400">Official template picks</p>
          </div>
          <div className="panel-soft px-4 py-3">
            <p className="font-mono text-2xl font-semibold text-white">{counts?.approved ?? community.length}</p>
            <p className="mt-0.5 text-xs text-slate-400">Approved community showcases</p>
          </div>
          <div className="panel-soft px-4 py-3">
            <p className="font-mono text-2xl font-semibold text-white">{(counts?.totalVotes ?? 0).toLocaleString()}</p>
            <p className="mt-0.5 text-xs text-slate-400">Votes cast by builders</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="panel mt-8 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-center">
          <div className="relative min-w-0">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              className="input !pl-9"
              placeholder="Search showcases, authors, tags or bots"
              aria-label="Search showcases"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="sr-only" htmlFor="showcase-category">
              Category
            </label>
            <select
              id="showcase-category"
              className="input !py-2"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="All">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-[10px] border border-white/[0.1] bg-ink-950 p-1" role="group" aria-label="Filter by kind">
            {(
              [
                ["all", "All"],
                ["bot", "Bots"],
                ["template", "Templates"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setKind(value)}
                aria-pressed={kind === value}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  kind === value ? "bg-white/[0.08] text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {error && <ErrorAlert message={error} className="mt-3" />}
      </div>

      {error && !official.length && !community.length ? (
        <div className="mt-6 panel flex flex-col items-start gap-3 p-5">
          <button type="button" className="btn-ghost btn-sm" onClick={refresh}>
            Retry
          </button>
        </div>
      ) : loading && !official.length && !community.length ? (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-400">
          <Spinner size={16} /> Loading showcases…
        </div>
      ) : (
        <>
          {/* Official picks */}
          {kind !== "bot" && (
            <section className="mt-10" aria-labelledby="official-picks-heading">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 id="official-picks-heading" className="font-display text-2xl font-bold tracking-[-0.025em] text-white">
                    Official picks
                  </h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Staff-picked templates from the {official.length ? `${official.length}` : "full"} template library. Vote for your
                    favourites or open one to deploy.
                  </p>
                </div>
              </div>
              {filteredOfficial.length === 0 ? (
                <p className="panel mt-4 px-4 py-8 text-center text-sm text-slate-400">
                  No official picks match these filters.
                </p>
              ) : (
                <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredOfficial.map((item) => (
                    <li key={item.id} className="panel flex min-w-0 flex-col p-4" data-showcase-id={item.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words font-display text-base font-semibold leading-snug text-white">{item.name}</h3>
                          <p className="mt-1 text-[11px] text-slate-500">{item.category}</p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                            (item.price ?? 0) <= 0
                              ? "border-signal-400/30 bg-signal-400/[0.08] text-signal-200"
                              : "border-sand-300/30 bg-sand-300/[0.08] text-sand-200"
                          }`}
                        >
                          {priceText(item.price)}
                        </span>
                      </div>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{item.description}</p>
                      {item.tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="rounded-md border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10.5px] text-slate-400">
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                        <VoteControl item={item} loggedIn={Boolean(user)} busy={votingId === item.id} onVote={vote} />
                        <Link
                          href={`/templates?t=${encodeURIComponent(item.templateId || "")}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-signal-300 transition-colors hover:text-signal-200"
                        >
                          Open template <ExternalLink size={12} aria-hidden="true" />
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Community */}
          <section className="mt-12" aria-labelledby="community-heading">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="community-heading" className="font-display text-2xl font-bold tracking-[-0.025em] text-white">
                  From the community
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Real bots and reusable templates submitted by builders, approved by a moderator. Showing {filteredCommunity.length}{" "}
                  of {community.length} for {kindLabel}.
                </p>
              </div>
              <a href="#submit" className="btn-primary btn-sm mt-2 shrink-0 self-start sm:mt-0">
                Submit yours <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>

            {filteredCommunity.length === 0 ? (
              <div className="panel mt-4 px-5 py-10 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-signal-400/25 bg-signal-400/[0.08] text-signal-300">
                  <Layers size={20} aria-hidden="true" />
                </div>
                <h3 className="mt-3 font-display text-base font-semibold text-white">
                  {community.length === 0 ? "No community showcases yet" : "Nothing matches these filters"}
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">
                  {community.length === 0
                    ? "Be the first to share a bot or template you built with TeleBot Creator. Submissions are reviewed before they appear here."
                    : "Try a different search, category or kind — or be the first to submit one that fits."}
                </p>
                <a href="#submit" className="btn-primary btn-sm mt-4">
                  Submit a showcase <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            ) : (
              <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredCommunity.map((item) => (
                  <li key={item.id} className="panel flex min-w-0 flex-col p-4" data-showcase-id={item.id}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="chip !text-[11px]">
                        {item.kind === "bot" ? <Bot size={11} aria-hidden="true" /> : <Code2 size={11} aria-hidden="true" />}
                        {item.kind === "bot" ? "Bot" : "Template"}
                      </span>
                      {item.featured && (
                        <span className="chip !border-signal-400/30 !bg-signal-400/[0.08] !text-[11px] !text-signal-200">
                          <Star size={11} aria-hidden="true" /> Staff pick
                        </span>
                      )}
                      <span className="ml-auto text-[11px] text-slate-500">{item.category}</span>
                    </div>
                    <h3 className="mt-3 break-words font-display text-base font-semibold leading-snug text-white">{item.name}</h3>
                    <p className="mt-1 text-[11px] text-slate-500">
                      by {item.authorName}
                      {item.approvedAt ? ` · approved ${timeAgo(item.approvedAt)}` : ""}
                    </p>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{item.description}</p>
                    {item.tags.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.tags.map((tag) => (
                          <span key={tag} className="rounded-md border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10.5px] text-slate-400">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-medium">
                      {item.botUsername && (
                        <a
                          href={`https://t.me/${item.botUsername}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-signal-300 transition-colors hover:text-signal-200"
                        >
                          <Send size={11} aria-hidden="true" /> @{item.botUsername}
                        </a>
                      )}
                      {item.templateId && (
                        <Link
                          href={`/templates?t=${encodeURIComponent(item.templateId)}`}
                          className="inline-flex items-center gap-1 text-signal-300 transition-colors hover:text-signal-200"
                        >
                          <Layers size={11} aria-hidden="true" /> {item.templateName || "Template"}
                        </Link>
                      )}
                      {item.repoUrl && (
                        <a
                          href={item.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-slate-300 transition-colors hover:text-white"
                        >
                          <Code2 size={11} aria-hidden="true" /> Repository
                        </a>
                      )}
                      {item.websiteUrl && (
                        <a
                          href={item.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-slate-300 transition-colors hover:text-white"
                        >
                          <Globe size={11} aria-hidden="true" /> Website
                        </a>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <VoteControl item={item} loggedIn={Boolean(user)} busy={votingId === item.id} onVote={vote} />
                      <span className="text-[11px] text-slate-500">submitted {timeAgo(item.createdAt)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {/* Submit + your submissions */}
      <section id="submit" className="mt-14 scroll-mt-32 border-t border-white/[0.06] pt-10" aria-labelledby="submit-heading">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <div className="panel min-w-0 p-5 sm:p-6">
            <h2 id="submit-heading" className="font-display text-2xl font-bold tracking-[-0.025em] text-white">
              Share your bot or template
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-400">
              Submissions go into a moderation queue. Approved shows appear in the community grid above and can be voted on by
              signed-in builders.
            </p>

            {!user ? (
              <div className="mt-5 rounded-xl border border-signal-400/20 bg-signal-400/[0.04] p-4">
                <h3 className="font-display text-base font-semibold text-white">Sign in to submit</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">
                  You need a TeleBot Creator account so moderators can attribute your showcase and you can track its review
                  status.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/login" className="btn-primary btn-sm">
                    Sign in
                  </Link>
                  <Link href="/register" className="btn-ghost btn-sm">
                    Create an account
                  </Link>
                </div>
              </div>
            ) : (
              <form className="mt-5 space-y-4" onSubmit={submitShowcase}>
                {submitSuccess && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-signal-400/25 bg-signal-400/[0.06] px-3.5 py-2.5 text-sm text-signal-100">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
                    <span>{submitSuccess}</span>
                  </div>
                )}
                {submitError && <ErrorAlert message={submitError} />}

                <div>
                  <span className="label">What are you sharing?</span>
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Showcase kind">
                    {(
                      [
                        ["bot", "A Telegram bot", "Link to a live bot username"],
                        ["template", "A reusable template", "Needs a repository or source URL"],
                      ] as const
                    ).map(([value, label, hint]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setFormKind(value)}
                        aria-pressed={formKind === value}
                        className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          formKind === value
                            ? "border-signal-400/45 bg-signal-400/[0.08]"
                            : "border-white/[0.08] bg-white/[0.015] hover:border-white/20"
                        }`}
                      >
                        <span className={`block text-sm font-semibold ${formKind === value ? "text-white" : "text-slate-200"}`}>{label}</span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="showcase-name">
                      Name
                    </label>
                    <input
                      id="showcase-name"
                      className="input"
                      placeholder="e.g. StudyMate Notes Bot"
                      minLength={2}
                      maxLength={60}
                      required
                      value={formName}
                      onChange={(event) => setFormName(event.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="showcase-form-category">
                      Category
                    </label>
                    <select
                      id="showcase-form-category"
                      className="input"
                      value={formCategory}
                      onChange={(event) => setFormCategory(event.target.value)}
                    >
                      {categories.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="showcase-description">
                    Description
                  </label>
                  <textarea
                    id="showcase-description"
                    className="input min-h-[110px] resize-y"
                    placeholder="What does it do, who is it for, and which commands or features matter most? (20–800 characters)"
                    minLength={20}
                    maxLength={800}
                    required
                    value={formDescription}
                    onChange={(event) => setFormDescription(event.target.value)}
                  />
                  <p className="mt-1 text-right text-[11px] text-slate-500">{formDescription.trim().length} / 800</p>
                </div>

                {formKind === "bot" ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="showcase-bot">
                        Bot username
                      </label>
                      <input
                        id="showcase-bot"
                        className="input font-mono"
                        placeholder="@my_bot or t.me/my_bot"
                        required
                        value={formBot}
                        onChange={(event) => setFormBot(event.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="showcase-template">
                        Built from a TeleBot template? (optional)
                      </label>
                      <select
                        id="showcase-template"
                        className="input"
                        value={formTemplateId}
                        onChange={(event) => setFormTemplateId(event.target.value)}
                      >
                        <option value="">Not based on a template</option>
                        {templates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name} ({priceText(tpl.price)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="showcase-repo">
                        Repository or source URL
                      </label>
                      <input
                        id="showcase-repo"
                        type="url"
                        className="input font-mono"
                        placeholder="https://github.com/you/template"
                        required
                        value={formRepo}
                        onChange={(event) => setFormRepo(event.target.value)}
                      />
                    </div>
                    <div>
                      <label className="label" htmlFor="showcase-template">
                        Uses a TeleBot template? (optional)
                      </label>
                      <select
                        id="showcase-template"
                        className="input"
                        value={formTemplateId}
                        onChange={(event) => setFormTemplateId(event.target.value)}
                      >
                        <option value="">Not based on a template</option>
                        {templates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name} ({priceText(tpl.price)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="showcase-tags">
                      Tags (optional)
                    </label>
                    <input
                      id="showcase-tags"
                      className="input"
                      placeholder="notes, study, ai"
                      value={formTags}
                      onChange={(event) => setFormTags(event.target.value)}
                    />
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">Comma separated, up to 6 tags, 24 characters each.</p>
                  </div>
                  <div>
                    <label className="label" htmlFor="showcase-website">
                      Website (optional)
                    </label>
                    <input
                      id="showcase-website"
                      type="url"
                      className="input font-mono"
                      placeholder="https://example.com"
                      value={formWebsite}
                      onChange={(event) => setFormWebsite(event.target.value)}
                    />
                  </div>
                </div>

                {formKind === "bot" && (
                  <div>
                    <label className="label" htmlFor="showcase-repo-optional">
                      Repository URL (optional)
                    </label>
                    <input
                      id="showcase-repo-optional"
                      type="url"
                      className="input font-mono"
                      placeholder="https://github.com/you/bot"
                      value={formRepo}
                      onChange={(event) => setFormRepo(event.target.value)}
                    />
                  </div>
                )}

                {formKind === "template" && (
                  <div>
                    <label className="label" htmlFor="showcase-bot-optional">
                      Demo bot username (optional)
                    </label>
                    <input
                      id="showcase-bot-optional"
                      className="input font-mono"
                      placeholder="@demo_bot"
                      value={formBot}
                      onChange={(event) => setFormBot(event.target.value)}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button type="submit" className="btn-primary btn-sm" disabled={submitting}>
                    {submitting ? (
                      <>
                        <Spinner size={13} /> Submitting…
                      </>
                    ) : (
                      <>
                        Submit for review <Send size={13} aria-hidden="true" />
                      </>
                    )}
                  </button>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    Submitting as <span className="font-medium text-slate-300">{user.username}</span>
                  </p>
                </div>
              </form>
            )}
          </div>

          <aside className="panel min-w-0 p-5" aria-label="Your submissions">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-white">Your submissions</h2>
              {user && my.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMyTick((value) => value + 1)}
                  className="text-xs font-medium text-slate-400 transition-colors hover:text-white"
                >
                  Refresh
                </button>
              )}
            </div>
            {!user ? (
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Sign in to see the review status and moderator notes for everything you have submitted.
              </p>
            ) : myLoading && !my.length ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-400">
                <Spinner size={14} /> Loading your submissions…
              </p>
            ) : my.length === 0 ? (
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                You have not submitted a showcase yet. Use the form to send your first bot or template for review.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {my.map((item) => {
                  const style = STATUS_STYLE[item.status];
                  const Icon = style.Icon;
                  return (
                    <li key={item.id} className="rounded-xl border border-white/[0.07] bg-ink-950/60 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-semibold text-white">{item.name}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.kind === "bot" ? "Bot" : "Template"} · {item.category} · {item.votes} vote{item.votes === 1 ? "" : "s"}
                          </p>
                        </div>
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${style.classes}`}>
                          <Icon size={11} aria-hidden="true" /> {style.label}
                        </span>
                      </div>
                      {item.moderationNote && (
                        <p className="mt-2 break-words rounded-lg border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 text-xs leading-relaxed text-slate-300">
                          <span className="font-semibold text-slate-200">Moderator note:</span> {item.moderationNote}
                        </p>
                      )}
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} aria-hidden="true" /> submitted {timeAgo(item.createdAt)}
                        </span>
                        {item.status === "approved" && item.botUsername && (
                          <a
                            href={`https://t.me/${item.botUsername}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-signal-300 hover:text-signal-200"
                          >
                            <Link2 size={11} aria-hidden="true" /> @{item.botUsername}
                          </a>
                        )}
                        {item.status === "approved" && item.repoUrl && (
                          <a
                            href={item.repoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-signal-300 hover:text-signal-200"
                          >
                            <Code2 size={11} aria-hidden="true" /> Repository
                          </a>
                        )}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        </div>
      </section>
    </PublicShell>
  );
}
