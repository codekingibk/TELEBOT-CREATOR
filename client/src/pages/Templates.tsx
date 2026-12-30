import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  CreditCard,
  ExternalLink,
  Search,
  Send,
  Sparkles,
  Star,
  Terminal,
  Wrench,
} from "lucide-react";
import { PublicShell } from "../components/PublicShell";
import { EmptyState, ErrorAlert, Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  api,
  errorMessage,
  type CheckoutResponse,
  type DeployResponse,
  type PaystackCheckoutResponse,
  type Purchase,
  type PurchaseVerifyResponse,
  type Template,
  type TemplateDetail,
  type TemplatesResponse,
} from "../lib/api";

function priceLabel(price: number): string {
  return price <= 0 ? "Free" : `${price} Stars`;
}

function nairaLabel(amount: number): string {
  return `₦${Math.max(0, Math.round(amount)).toLocaleString("en-US")}`;
}

function priceChipClass(price: number): string {
  return price <= 0
    ? "inline-flex shrink-0 items-center gap-1 rounded-md border border-signal-400/30 bg-signal-400/[0.08] px-2 py-0.5 text-[11px] font-semibold text-signal-200"
    : "inline-flex shrink-0 items-center gap-1 rounded-md border border-sand-300/30 bg-sand-300/[0.08] px-2 py-0.5 text-[11px] font-semibold text-sand-200";
}

function scrollBehavior(): ScrollBehavior {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

export function TemplatesPage() {
  const { user, applyUser } = useAuth();
  const { push } = useToast();
  const search = useSearch();
  const [, setLocation] = useLocation();

  const [data, setData] = useState<TemplatesResponse | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [listTick, setListTick] = useState(0);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [priceFilter, setPriceFilter] = useState<"all" | "free" | "paid">("all");

  const [detail, setDetail] = useState<TemplateDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailTick, setDetailTick] = useState(0);

  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [paystackBusy, setPaystackBusy] = useState(false);
  const [returnCheck, setReturnCheck] = useState<{ state: "idle" | "checking" | "failed" | "paid"; message?: string }>({
    state: "idle",
  });
  const [verifyTick, setVerifyTick] = useState(0);

  const [deployName, setDeployName] = useState("");
  const [deployToken, setDeployToken] = useState("");
  const [deployOwner, setDeployOwner] = useState(user?.telegramId || "");
  const [deploying, setDeploying] = useState(false);
  const [deployError, setDeployError] = useState("");
  const [deployed, setDeployed] = useState<DeployResponse | null>(null);

  const detailRef = useRef<HTMLElement>(null);

  const requestedId = useMemo(() => new URLSearchParams(search).get("t"), [search]);
  const returnToken = useMemo(() => new URLSearchParams(search).get("purchase"), [search]);

  /* ---------------------------------- list ---------------------------------- */

  useEffect(() => {
    let cancelled = false;
    setListLoading(true);
    setListError("");
    api<TemplatesResponse>("/templates")
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setListError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setListLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, listTick]);

  const unlocked = useMemo(() => new Set(data?.unlocked || []), [data]);

  const filtered = useMemo(() => {
    const list = data?.templates || [];
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter((tpl) => {
      if (category !== "All" && tpl.category !== category) return false;
      if (priceFilter === "free" && tpl.price > 0) return false;
      if (priceFilter === "paid" && tpl.price <= 0) return false;
      if (!terms.length) return true;
      const haystack = [tpl.id, tpl.name, tpl.description, tpl.category, tpl.howItWorks, tpl.originBadge, ...tpl.tags].join(" ").toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [data, query, category, priceFilter]);

  const selectedId = useMemo(() => {
    if (!filtered.length) return null;
    if (requestedId && filtered.some((tpl) => tpl.id === requestedId)) return requestedId;
    return filtered[0].id;
  }, [filtered, requestedId]);

  const selectedSummary: Template | null = useMemo(
    () => filtered.find((tpl) => tpl.id === selectedId) || null,
    [filtered, selectedId]
  );

  /* --------------------------------- detail --------------------------------- */

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailLoading(false);
      setDetailError("");
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError("");
    api<TemplateDetail>(`/templates/${encodeURIComponent(selectedId)}`)
      .then((result) => {
        if (!cancelled) setDetail(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setDetail(null);
          setDetailError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, user?.id, detailTick]);

  // Reset transient action state when switching template or account.
  useEffect(() => {
    setCheckout(null);
    setCheckoutError("");
    setCheckoutBusy(false);
    setPaystackBusy(false);
    setReturnCheck({ state: "idle" });
    setDeployError("");
    setDeployed(null);
    setDeployToken("");
    setDeployName("");
  }, [selectedId]);

  useEffect(() => {
    setCheckout(null);
    setPaystackBusy(false);
    setReturnCheck({ state: "idle" });
    setDeployError("");
    setDeployed(null);
    setDeployToken("");
  }, [user?.id]);

  // Returning from a Paystack tab or bfcache restore: re-enable the Paystack button.
  useEffect(() => {
    const onPageShow = () => setPaystackBusy(false);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const stripPaystackParams = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    params.delete("purchase");
    params.delete("trxref");
    params.delete("reference");
    const next = params.toString();
    setLocation(`/templates${next ? `?${next}` : ""}`, { replace: true });
  }, [setLocation]);

  // A Paystack checkout that is still pending (e.g. the buyer closed the Paystack tab and came back later).
  const pendingPaystack =
    detail && detail.purchase && detail.purchase.status === "pending" && detail.purchase.method === "paystack"
      ? detail.purchase
      : null;
  const pendingPaystackToken = pendingPaystack?.token || "";

  // Paystack sends the buyer back with ?t=<id>&purchase=<token>&trxref=…&reference=…; confirm server-side.
  useEffect(() => {
    if (!returnToken || !user?.id) return;
    let cancelled = false;
    setReturnCheck({ state: "checking" });
    api<PurchaseVerifyResponse>(`/purchases/${encodeURIComponent(returnToken)}/verify`, { method: "POST" })
      .then((result) => {
        if (cancelled) return;
        if (result.verified || result.unlocked) {
          setReturnCheck({ state: "paid", message: result.message });
          push(`${result.template?.name || "Template"} unlocked. You can deploy it now.`, "success");
          setDetailTick((value) => value + 1);
          setListTick((value) => value + 1);
          stripPaystackParams();
        } else {
          setReturnCheck({ state: "failed", message: result.message || "Payment has not completed yet." });
          setDetailTick((value) => value + 1);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setReturnCheck({ state: "failed", message: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [returnToken, user?.id, verifyTick, push, stripPaystackParams]);

  // Manual status check for a pending Paystack purchase when there is no ?purchase= token in the URL.
  const checkPendingPaystack = async () => {
    if (!pendingPaystackToken || returnCheck.state === "checking") return;
    setReturnCheck({ state: "checking" });
    try {
      const result = await api<PurchaseVerifyResponse>(`/purchases/${encodeURIComponent(pendingPaystackToken)}/verify`, {
        method: "POST",
      });
      if (result.verified || result.unlocked) {
        setReturnCheck({ state: "paid", message: result.message });
        push(`${result.template?.name || detail?.template.name || "Template"} unlocked. You can deploy it now.`, "success");
        setDetailTick((value) => value + 1);
        setListTick((value) => value + 1);
      } else {
        setReturnCheck({ state: "failed", message: result.message || "Payment has not completed yet." });
        setDetailTick((value) => value + 1);
      }
    } catch (err) {
      setReturnCheck({ state: "failed", message: errorMessage(err) });
    }
  };

  /* ------------------------------ checkout polling ------------------------------ */

  const checkoutToken = checkout?.purchase.token || null;
  const checkoutStatus = checkout?.purchase.status || null;

  useEffect(() => {
    if (!checkoutToken || checkoutStatus !== "pending") return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      try {
        const result = await api<{ purchase: Purchase; template: Template | null; unlocked: boolean }>(
          `/purchases/${encodeURIComponent(checkoutToken)}`
        );
        if (stopped) return;
        setCheckout((current) => {
          if (!current || current.purchase.token !== checkoutToken) return current;
          return { ...current, purchase: result.purchase };
        });
        if (result.purchase.status === "paid" || result.unlocked) {
          stopped = true;
          window.clearInterval(timer);
          push(`${result.template?.name || "Template"} unlocked. You can deploy it now.`, "success");
          setCheckout(null);
          setDetailTick((value) => value + 1);
          setListTick((value) => value + 1);
        } else if (result.purchase.status === "expired" || result.purchase.status === "cancelled") {
          stopped = true;
          window.clearInterval(timer);
        }
      } catch {
        /* transient network hiccup: keep waiting */
      }
    };
    timer = window.setInterval(() => {
      void tick();
    }, 3000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [checkoutToken, checkoutStatus, push]);

  /* --------------------------------- actions --------------------------------- */

  const selectTemplate = (id: string) => {
    setLocation(`/templates?t=${encodeURIComponent(id)}`, { replace: true });
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches) {
      window.setTimeout(() => detailRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "start" }), 60);
    }
  };

  const startCheckout = async () => {
    if (!detail || checkoutBusy) return;
    setCheckoutBusy(true);
    setCheckoutError("");
    try {
      const result = await api<CheckoutResponse>(`/templates/${encodeURIComponent(detail.template.id)}/checkout`, { method: "POST" });
      setCheckout(result);
    } catch (err) {
      setCheckoutError(errorMessage(err));
      setDetailTick((value) => value + 1);
      setListTick((value) => value + 1);
    } finally {
      setCheckoutBusy(false);
    }
  };

  const startPaystackCheckout = async () => {
    if (!detail || paystackBusy) return;
    setPaystackBusy(true);
    setCheckoutError("");
    try {
      const result = await api<PaystackCheckoutResponse>(`/templates/${encodeURIComponent(detail.template.id)}/paystack/checkout`, {
        method: "POST",
      });
      window.location.assign(result.authorizationUrl);
    } catch (err) {
      setCheckoutError(errorMessage(err));
      setPaystackBusy(false);
      setDetailTick((value) => value + 1);
      setListTick((value) => value + 1);
    }
  };

  const dismissReturnCheck = () => {
    setReturnCheck({ state: "idle" });
    if (returnToken) stripPaystackParams();
  };

  const submitDeploy = async (event: FormEvent) => {
    event.preventDefault();
    if (!detail || !user || deploying) return;
    setDeploying(true);
    setDeployError("");
    try {
      const result = await api<DeployResponse>(`/templates/${encodeURIComponent(detail.template.id)}/deploy`, {
        method: "POST",
        json: { name: deployName.trim(), token: deployToken.trim(), ownerId: deployOwner.trim() },
      });
      setDeployed(result);
      setDeployToken("");
      applyUser(result.user);
      push(`Deployed ${result.template.name}. Open the workspace to install and run it.`, "success");
      setListTick((value) => value + 1);
    } catch (err) {
      setDeployError(errorMessage(err));
    } finally {
      setDeploying(false);
    }
  };

  const retryList = useCallback(() => setListTick((value) => value + 1), []);
  const retryDetail = useCallback(() => setDetailTick((value) => value + 1), []);

  const counts = data?.counts;
  const unlockedNow = detail ? detail.unlocked : Boolean(selectedSummary && unlocked.has(selectedSummary.id));
  const paystackOn = Boolean(detail?.payments?.paystackEnabled && detail.template.price > 0);
  const priceNgn = detail?.template.priceNgn ?? 0;
  const nairaPerStar = detail?.payments?.nairaPerStar ?? data?.payments?.nairaPerStar ?? 20;

  return (
    <PublicShell>
      <div className="max-w-3xl">
        <p className="eyebrow">
          <Sparkles size={13} aria-hidden="true" /> Template library
        </p>
        <h1 className="mt-3 font-display text-3xl font-extrabold leading-[1.05] tracking-[-0.03em] text-white sm:text-[42px]">
          Working bots, ready to deploy.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-400">
          Every template writes a complete Node.js bot with real commands, then installs and runs on the same runner as your
          generated bots. Free templates deploy with no credits. Paid templates unlock once with Telegram Stars
          {data?.payments?.paystackEnabled ? " or Paystack in Naira" : ""} and stay yours.
        </p>
        {counts && (
          <p className="mt-4 font-mono text-xs text-slate-500">
            {counts.total} templates · {counts.free} free · {counts.paid} with Stars · {counts.featured} staff picks
          </p>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        {/* Catalogue column */}
        <div className="min-w-0 lg:sticky lg:top-24">
          <div className="panel p-4">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                className="input !pl-9"
                placeholder="Search templates, tags or features"
                aria-label="Search templates"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="sr-only" htmlFor="template-category">
                  Category
                </label>
                <select
                  id="template-category"
                  className="input !py-2"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  <option value="All">All categories</option>
                  {(data?.categories || []).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-[10px] border border-white/[0.1] bg-ink-950 p-1" role="group" aria-label="Filter by price">
                {(
                  [
                    ["all", "All"],
                    ["free", "Free"],
                    ["paid", "Stars"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPriceFilter(value)}
                    aria-pressed={priceFilter === value}
                    className={`rounded-md px-1.5 py-1.5 text-xs font-medium transition-colors ${
                      priceFilter === value ? "bg-white/[0.08] text-white" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500" aria-live="polite">
              Showing {filtered.length} of {data?.templates.length ?? 0} templates
            </p>
          </div>

          <div className="panel mt-3 overflow-hidden">
            {listLoading && !data ? (
              <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm text-slate-400">
                <Spinner size={16} /> Loading templates…
              </div>
            ) : listError ? (
              <div className="space-y-3 p-4">
                <ErrorAlert message={listError} />
                <button type="button" className="btn-ghost btn-sm" onClick={retryList}>
                  Retry
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-slate-200">No templates match these filters.</p>
                <button
                  type="button"
                  className="btn-ghost btn-sm mt-3"
                  onClick={() => {
                    setQuery("");
                    setCategory("All");
                    setPriceFilter("all");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <ul className="lg:max-h-[calc(100vh-15rem)] lg:overflow-y-auto" aria-label="Templates">
                {filtered.map((tpl) => {
                  const active = tpl.id === selectedId;
                  const isUnlocked = unlocked.has(tpl.id);
                  return (
                    <li key={tpl.id} className="border-b border-white/[0.05] last:border-b-0">
                      <button
                        type="button"
                        data-template-id={tpl.id}
                        onClick={() => selectTemplate(tpl.id)}
                        aria-current={active ? "true" : undefined}
                        className={`block w-full px-4 py-3 text-left transition-colors ${
                          active ? "bg-signal-400/[0.08] shadow-[inset_2px_0_0_#ff6a2a]" : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className={`min-w-0 break-words text-sm font-semibold ${active ? "text-white" : "text-slate-100"}`}>
                            {tpl.name}
                          </span>
                          <span className={priceChipClass(tpl.price)}>{priceLabel(tpl.price)}</span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                          <span>{tpl.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{tpl.origin === "github-inspired" ? "GitHub-inspired" : "TeleBot original"}</span>
                          {isUnlocked && (
                            <span className="inline-flex items-center gap-1 text-signal-300">
                              <Check size={11} aria-hidden="true" /> Unlocked
                            </span>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Detail column */}
        <section ref={detailRef} className="min-w-0 scroll-mt-32" aria-live="polite" data-testid="template-detail">
          {!selectedId && !listLoading ? (
            <EmptyState
              icon={Search}
              title="Nothing selected"
              description="Adjust the search or filters to find a working bot template."
            />
          ) : detailError ? (
            <div className="panel space-y-3 p-5">
              <ErrorAlert message={detailError} />
              <button type="button" className="btn-ghost btn-sm" onClick={retryDetail}>
                Retry
              </button>
            </div>
          ) : !detail || detail.template.id !== selectedId ? (
            selectedSummary ? (
              <div className="panel p-6">
                <div className="flex items-center gap-2 text-sm text-slate-400">
                  <Spinner size={16} /> Loading {selectedSummary.name}…
                </div>
              </div>
            ) : (
              <div className="panel flex items-center gap-2 p-6 text-sm text-slate-400">
                <Spinner size={16} /> Loading template…
              </div>
            )
          ) : (
            <div className="panel overflow-hidden">
              <div className="border-b border-white/[0.07] p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip">{detail.template.category}</span>
                  <span className="chip">{detail.template.originBadge}</span>
                  {detail.template.featured && (
                    <span className="chip !border-signal-400/30 !bg-signal-400/[0.08] !text-signal-200">
                      <Star size={11} aria-hidden="true" /> Staff pick
                    </span>
                  )}
                  {unlockedNow && (
                    <span className="chip !border-signal-400/30 !bg-signal-400/[0.08] !text-signal-200">
                      <Check size={11} aria-hidden="true" /> Unlocked
                    </span>
                  )}
                </div>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-white sm:text-[28px]">
                      {detail.template.name}
                    </h2>
                    <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-300">{detail.template.description}</p>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <p className={`font-mono text-lg font-semibold ${detail.template.price <= 0 ? "text-signal-300" : "text-sand-200"}`}>
                      {priceLabel(detail.template.price)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {detail.template.price <= 0
                        ? "No credits, no Stars"
                        : paystackOn
                          ? `One-time unlock · ${nairaLabel(priceNgn)} with Paystack`
                          : "One-time unlock via Telegram Stars"}
                    </p>
                  </div>
                </div>
                {detail.template.tags.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {detail.template.tags.map((tag) => (
                      <span key={tag} className="rounded-md border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-slate-400">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-6 p-5 sm:p-6">
                <div>
                  <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                    <Terminal size={14} className="text-signal-300" aria-hidden="true" /> How it works
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{detail.template.howItWorks}</p>
                  {detail.template.sourceNote && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-500">{detail.template.sourceNote}</p>
                  )}
                  {detail.template.sourceUrl && (
                    <a
                      href={detail.template.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-signal-300 transition-colors hover:text-signal-200"
                    >
                      <Code2 size={12} aria-hidden="true" /> View source or inspiration <ExternalLink size={11} aria-hidden="true" />
                    </a>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-sm font-semibold text-white">Commands</h3>
                  <ul className="mt-2 divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.07] bg-ink-950/60">
                    {detail.template.commands.map((cmd) => (
                      <li key={cmd.command} className="grid grid-cols-1 gap-1 px-3.5 py-2.5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-3">
                        <span className="break-all font-mono text-xs font-medium text-signal-200">/{cmd.command}</span>
                        <span className="text-sm leading-relaxed text-slate-400">{cmd.description}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.015] p-4">
                    <h3 className="font-display text-sm font-semibold text-white">What you need</h3>
                    <ul className="mt-2 space-y-1.5">
                      {detail.template.needs.map((item) => (
                        <li key={item} className="flex items-start gap-2 text-xs leading-relaxed text-slate-400">
                          <Check size={13} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
                          <span className="break-words">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-white/[0.07] bg-white/[0.015] p-4">
                    <h3 className="font-display text-sm font-semibold text-white">Extra packages</h3>
                    {detail.template.dependencies.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {detail.template.dependencies.map((dep) => (
                          <span key={dep} className="chip font-mono !text-[11px]">
                            {dep}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">
                        None beyond Telegraf and the bundled helpers — <span className="font-mono text-slate-300">npm install</span> stays lean.
                      </p>
                    )}
                    <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
                      <Wrench size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                      Deploying writes package.json, config.js, index.js, kit.js, commands.js and README.md to a new project.
                    </p>
                  </div>
                </div>

                {/* Action zone */}
                <div className="rounded-xl border border-signal-400/20 bg-signal-400/[0.04] p-4 sm:p-5">
                  {returnCheck.state === "checking" && (
                    <div className="mb-4 flex items-center gap-2 text-sm text-sand-200" role="status">
                      <Spinner size={14} /> Confirming your Paystack payment…
                    </div>
                  )}
                  {returnCheck.state === "failed" && (
                    <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/[0.06] p-3" role="alert">
                      <p className="text-sm font-medium text-amber-100">We could not confirm your Paystack payment yet.</p>
                      <p className="mt-1 text-xs leading-relaxed text-amber-100/80">{returnCheck.message}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {(returnToken || pendingPaystackToken) && (
                          <button
                            type="button"
                            className="btn-ghost btn-sm"
                            onClick={() => {
                              if (returnToken) setVerifyTick((value) => value + 1);
                              else void checkPendingPaystack();
                            }}
                          >
                            Check payment status again
                          </button>
                        )}
                        <button type="button" className="btn-ghost btn-sm" onClick={dismissReturnCheck}>
                          Dismiss
                        </button>
                      </div>
                    </div>
                  )}
                  {deployed ? (
                    <div>
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-signal-300" aria-hidden="true" />
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-semibold text-white">Project deployed</h3>
                          <p className="mt-1 break-words text-sm leading-relaxed text-slate-300">
                            <span className="font-semibold text-white">{deployed.project.name}</span> is ready with{" "}
                            {deployed.project.files.length} files and @{deployed.project.username}. Install and start it from the
                            workspace.
                          </p>
                          {deployed.warning && <p className="mt-2 text-xs leading-relaxed text-amber-200">{deployed.warning}</p>}
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link href={`/app/projects/${deployed.project.id}`} className="btn-primary btn-sm">
                          Open workspace <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() => {
                            setDeployed(null);
                            setDeployName("");
                            setDeployOwner(user?.telegramId || "");
                          }}
                        >
                          Deploy another copy
                        </button>
                      </div>
                    </div>
                  ) : unlockedNow && user ? (
                    <form onSubmit={submitDeploy}>
                      <h3 className="font-display text-base font-semibold text-white">Deploy to your workspace</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        {detail.template.price <= 0 ? "Free template · " : "Unlocked · "}
                        no credits are charged. We verify the token with Telegram and create a stopped project you can install and
                        run.
                      </p>
                      {deployError && <ErrorAlert message={deployError} className="mt-3" />}
                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="label" htmlFor="deploy-name">
                            Bot name (optional)
                          </label>
                          <input
                            id="deploy-name"
                            className="input"
                            placeholder={detail.template.name.slice(0, 60)}
                            maxLength={60}
                            value={deployName}
                            onChange={(event) => setDeployName(event.target.value)}
                          />
                        </div>
                        <div>
                          <label className="label" htmlFor="deploy-owner">
                            Numeric Telegram owner ID
                          </label>
                          <input
                            id="deploy-owner"
                            className="input font-mono"
                            inputMode="numeric"
                            placeholder="e.g. 555000111"
                            value={deployOwner}
                            onChange={(event) => setDeployOwner(event.target.value)}
                            required
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="label" htmlFor="deploy-token">
                            Bot token from @BotFather
                          </label>
                          <input
                            id="deploy-token"
                            type="password"
                            className="input font-mono"
                            placeholder="123456789:AAF…"
                            autoComplete="off"
                            value={deployToken}
                            onChange={(event) => setDeployToken(event.target.value)}
                            required
                          />
                          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                            Verified with Telegram getMe, stored server-side and injected as BOT_TOKEN at runtime — never written into
                            generated files.
                          </p>
                        </div>
                      </div>
                      <button type="submit" className="btn-primary btn-sm mt-4" disabled={deploying}>
                        {deploying ? (
                          <>
                            <Spinner size={13} /> Verifying and deploying…
                          </>
                        ) : (
                          <>
                            Deploy template <ArrowRight size={13} aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </form>
                  ) : unlockedNow && !user ? (
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">This template is free</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        Sign in to deploy {detail.template.name}. You only need a Telegram bot token from @BotFather and your numeric
                        Telegram ID.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/login" className="btn-primary btn-sm">
                          Sign in to deploy
                        </Link>
                        <Link href="/register" className="btn-ghost btn-sm">
                          Create an account
                        </Link>
                      </div>
                    </div>
                  ) : !user ? (
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        Unlock for {priceLabel(detail.template.price)}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        Sign in, then pay once with Telegram Stars inside @{`Telebot_officialBot`}
                        {paystackOn ? ` or ${nairaLabel(priceNgn)} by card or bank transfer through Paystack` : ""}. The unlock is
                        tied to your account and never expires.
                      </p>
                      {returnToken && (
                        <p className="mt-2 text-xs leading-relaxed text-sand-200">
                          Sign in with the account that started this Paystack checkout to confirm your payment.
                        </p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/login" className="btn-primary btn-sm">
                          Sign in to unlock
                        </Link>
                        <Link href="/register" className="btn-ghost btn-sm">
                          Create an account
                        </Link>
                      </div>
                    </div>
                  ) : checkout ? (
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {checkout.purchase.status === "pending"
                          ? `Pay ${priceLabel(checkout.purchase.priceStars)} in Telegram`
                          : checkout.purchase.status === "expired"
                            ? "Checkout expired"
                            : checkout.purchase.status === "cancelled"
                              ? "Checkout cancelled"
                              : "Payment received"}
                      </h3>
                      {checkout.purchase.status === "pending" ? (
                        <>
                          <p className="mt-1 text-sm leading-relaxed text-slate-400">
                            Open @{checkout.botUsername} on Telegram and confirm the {checkout.purchase.priceStars}-Star invoice for{" "}
                            {checkout.template.name}. Keep this page open — it unlocks automatically once Telegram confirms payment.
                          </p>
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <a href={checkout.deepLink} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                              <Send size={13} aria-hidden="true" /> Open @{checkout.botUsername}
                            </a>
                            <span className="inline-flex items-center gap-2 text-xs font-medium text-sand-200" role="status">
                              <Spinner size={13} /> Waiting for payment…
                            </span>
                          </div>
                          <p className="mt-3 break-all font-mono text-[11px] text-slate-500">{checkout.deepLink}</p>
                          <p className="mt-1.5 text-[11px] text-slate-500">
                            Invoice expires at {new Date(checkout.purchase.expiresAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}.
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" className="btn-ghost btn-sm" onClick={() => setCheckout(null)}>
                              Hide checkout
                            </button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="mt-1 text-sm leading-relaxed text-slate-400">
                            {checkout.purchase.status === "expired"
                              ? "Telegram invoices stay payable for 30 minutes. Start a fresh checkout to get a new link."
                              : "Start a new checkout to unlock this template."}
                          </p>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <button type="button" className="btn-primary btn-sm" onClick={startCheckout} disabled={checkoutBusy}>
                              {checkoutBusy ? <Spinner size={13} /> : <Star size={13} aria-hidden="true" />} Start a new checkout
                            </button>
                            <button type="button" className="btn-ghost btn-sm" onClick={() => setCheckout(null)}>
                              Dismiss
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        Unlock for {priceLabel(detail.template.price)}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">
                        {paystackOn
                          ? `Pay once with Telegram Stars in @Telebot_officialBot or ${nairaLabel(priceNgn)} by card or bank transfer through Paystack. The unlock is tied to your account on every device, with no credits charged when you deploy.`
                          : "Pay once with Telegram Stars in @Telebot_officialBot. The invoice is created for your account and unlocks this template on every device, with no credits charged when you deploy."}
                      </p>
                      {detail.purchase && detail.purchase.status === "pending" && detail.purchase.method !== "paystack" && (
                        <p className="mt-2 text-xs leading-relaxed text-sand-200">
                          You have a pending checkout started at{" "}
                          {new Date(detail.purchase.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} —
                          resuming reuses the same invoice.
                        </p>
                      )}
                      {paystackOn && pendingPaystack && (
                        <p className="mt-2 text-xs leading-relaxed text-sand-200">
                          You have a pending Paystack checkout started at{" "}
                          {new Date(pendingPaystack.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} —
                          already paid? Check the payment status to finish unlocking.
                        </p>
                      )}
                      {checkoutError && <ErrorAlert message={checkoutError} className="mt-3" />}
                      {paystackOn && priceNgn > 0 ? (
                        <>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn-primary btn-sm"
                              onClick={startPaystackCheckout}
                              disabled={paystackBusy}
                            >
                              {paystackBusy ? (
                                <>
                                  <Spinner size={13} /> Opening Paystack…
                                </>
                              ) : (
                                <>
                                  <CreditCard size={13} aria-hidden="true" /> Pay {nairaLabel(priceNgn)} with Paystack
                                </>
                              )}
                            </button>
                            <button type="button" className="btn-ghost btn-sm" onClick={startCheckout} disabled={checkoutBusy}>
                              {checkoutBusy ? (
                                <>
                                  <Spinner size={13} /> Creating invoice…
                                </>
                              ) : (
                                <>
                                  <Star size={13} aria-hidden="true" /> Unlock for {detail.template.price} Stars
                                </>
                              )}
                            </button>
                            {pendingPaystackToken && (
                              <button
                                type="button"
                                className="btn-ghost btn-sm"
                                onClick={checkPendingPaystack}
                                disabled={returnCheck.state === "checking"}
                              >
                                {returnCheck.state === "checking" ? (
                                  <>
                                    <Spinner size={13} /> Checking payment…
                                  </>
                                ) : (
                                  "Check payment status"
                                )}
                              </button>
                            )}
                          </div>
                          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
                            {nairaLabel(priceNgn)} is the Naira equivalent of {detail.template.price} Stars ({nairaLabel(nairaPerStar)} per
                            Star). Paystack handles card, bank transfer and USSD payments — TeleBot Creator never sees your card
                            details. Telegram Stars still works if you prefer to pay inside Telegram.
                          </p>
                        </>
                      ) : (
                        <>
                          <button type="button" className="btn-primary btn-sm mt-4" onClick={startCheckout} disabled={checkoutBusy}>
                            {checkoutBusy ? (
                              <>
                                <Spinner size={13} /> Creating invoice…
                              </>
                            ) : (
                              <>
                                <Star size={13} aria-hidden="true" /> Unlock for {detail.template.price} Stars
                              </>
                            )}
                          </button>
                          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
                            Telegram processes the payment. TeleBot Creator never sees your card or payment credentials.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </PublicShell>
  );
}
