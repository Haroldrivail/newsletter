'use client';

import {
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Info,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { SiteConfig } from '@/lib/sites';
import type { SubscriberRecord } from '@/lib/subscribers';
import ThemeToggle from './ThemeToggle';

export interface SiteWithCount extends SiteConfig {
  subscriberCount: number;
}

interface HubDashboardProps {
  initialSites: SiteWithCount[];
  initialSubscribers: SubscriberRecord[];
  storageMode: 'mailchimp' | 'local';
  hubOrigin: string;
  callbackBanner: {
    status: string;
    site: string;
    message?: string;
  } | null;
  devDataMode?: 'live' | 'worst';
}

type SnippetTab = 'redirect' | 'api' | 'embed';

const PAGE_SIZE = 15;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatCount(n: number): string {
  return new Intl.NumberFormat('fr-FR').format(n);
}

function formatSubscriberLabel(n: number): string {
  return `${formatCount(n)} ${n <= 1 ? 'abonné' : 'abonnés'}`;
}

export default function HubDashboard({
  initialSites,
  initialSubscribers,
  storageMode,
  hubOrigin,
  callbackBanner: initialBanner,
  devDataMode,
}: HubDashboardProps) {
  const [sites, setSites] = useState<SiteWithCount[]>(initialSites);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>(initialSubscribers);

  // Quick postal dispatch subscription state
  const [dispatchEmail, setDispatchEmail] = useState('');
  const [dispatchName, setDispatchName] = useState('');
  const [selectedDispatchSlugs, setSelectedDispatchSlugs] = useState<string[]>(
    initialSites[0] ? [initialSites[0].slug] : [],
  );
  const [emailTouched, setEmailTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [dispatchFeedback, setDispatchFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  // Subscribers directory & integration snippet state
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSites[0]?.slug || 'feeds');
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<SnippetTab>('redirect');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [callbackBanner, setCallbackBanner] = useState(initialBanner);

  const dispatchEmailId = useId();
  const dispatchEmailErrId = useId();
  const dispatchNameId = useId();
  const searchInputId = useId();
  const filterSelectId = useId();
  const integrationSiteId = useId();
  const redirectTabId = useId();
  const apiTabId = useId();
  const embedTabId = useId();
  const snippetPanelId = useId();

  const dispatchEmailRef = useRef<HTMLInputElement | null>(null);
  const redirectTabRef = useRef<HTMLButtonElement | null>(null);
  const apiTabRef = useRef<HTMLButtonElement | null>(null);
  const embedTabRef = useRef<HTMLButtonElement | null>(null);

  const showDispatchEmailError =
    (emailTouched || submitAttempted) && !EMAIL_RE.test(dispatchEmail.trim());
  const showDispatchSiteError = submitAttempted && selectedDispatchSlugs.length === 0;

  const activeSite = useMemo(
    () => sites.find((s) => s.slug === selectedSlug) || sites[0],
    [sites, selectedSlug],
  );

  const filteredSubscribers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscribers.filter((sub) => {
      if (siteFilter !== 'all' && sub.siteSlug !== siteFilter) return false;
      if (!q) return true;
      return (
        sub.email.toLowerCase().includes(q) ||
        (sub.name && sub.name.toLowerCase().includes(q)) ||
        sub.siteName.toLowerCase().includes(q)
      );
    });
  }, [subscribers, siteFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredSubscribers.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedSubscribers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredSubscribers.slice(start, start + PAGE_SIZE);
  }, [filteredSubscribers, safePage]);

  const totalSubscribers = useMemo(
    () => Math.max(subscribers.length, sites.reduce((acc, s) => acc + s.subscriberCount, 0)),
    [subscribers.length, sites],
  );

  const returnDemoUrl = `${hubOrigin}/`;
  const redirectExampleUrl = `${hubOrigin}/subscribe/${activeSite.slug}?returnUrl=${encodeURIComponent(
    activeSite.defaultReturnUrl || returnDemoUrl,
  )}`;
  const testRedirectHref = `/subscribe/${activeSite.slug}?returnUrl=${encodeURIComponent(
    returnDemoUrl,
  )}`;

  const apiSnippet = `const res = await fetch('${hubOrigin}/api/subscribe', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'lecteur@exemple.fr',
    site: '${activeSite.slug}',
    returnUrl: window.location.href,
  }),
});
const data = await res.json();
// { ok: true, status: 'subscribed', site: '${activeSite.slug}', redirectUrl }`;

  const embedSnippet = `<!-- Lien direct avec retour vérifié -->
<a href="${redirectExampleUrl}">
  S’abonner à ${activeSite.name}
</a>

<!-- Ou en iframe avec réception via postMessage -->
<iframe
  src="${hubOrigin}/subscribe/${activeSite.slug}?mode=embed&returnUrl=${encodeURIComponent(activeSite.defaultReturnUrl || returnDemoUrl)}"
  title="Inscription ${activeSite.name}"
  width="100%"
  height="420"
  style="border:0;"
></iframe>`;

  const currentSnippet =
    activeTab === 'redirect'
      ? redirectExampleUrl
      : activeTab === 'api'
        ? apiSnippet
        : embedSnippet;

  const toggleDispatchSlug = (slug: string) => {
    setSelectedDispatchSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
    if (dispatchFeedback?.kind === 'error') {
      setDispatchFeedback(null);
    }
  };

  const handleDispatchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setDispatchFeedback(null);

    const cleanEmail = dispatchEmail.trim();
    if (!EMAIL_RE.test(cleanEmail)) {
      dispatchEmailRef.current?.focus();
      return;
    }
    if (selectedDispatchSlugs.length === 0) {
      return;
    }

    if (devDataMode === 'worst') {
      const now = new Date().toISOString();
      const added: SubscriberRecord[] = selectedDispatchSlugs.map((slug) => {
        const target = sites.find((s) => s.slug === slug);
        return {
          id: `demo-${slug}-${Date.now()}`,
          siteSlug: slug,
          siteName: target?.name || slug,
          email: cleanEmail.toLowerCase(),
          name: dispatchName.trim() || undefined,
          source: 'direct-dispatch',
          status: 'subscribed',
          backend: storageMode,
          createdAt: now,
        };
      });
      setSubscribers((prev) => [...added, ...prev]);
      setSites((prev) =>
        prev.map((s) =>
          selectedDispatchSlugs.includes(s.slug)
            ? { ...s, subscriberCount: s.subscriberCount + 1 }
            : s,
        ),
      );
      setDispatchEmail('');
      setDispatchName('');
      setEmailTouched(false);
      setSubmitAttempted(false);
      setDispatchFeedback({
        kind: 'success',
        message: `Inscription simulée pour ${cleanEmail} (${added.map((a) => a.siteName).join(', ')}).`,
      });
      return;
    }

    setDispatchBusy(true);
    try {
      const createdRecords: SubscriberRecord[] = [];
      const subscribedNames: string[] = [];
      const existingNames: string[] = [];
      const errors: string[] = [];

      for (const slug of selectedDispatchSlugs) {
        const targetSite = sites.find((s) => s.slug === slug);
        const res = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            name: dispatchName.trim() || undefined,
            site: slug,
            source: 'direct-dispatch',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          errors.push(data.error || `Échec pour ${targetSite?.name || slug}.`);
          continue;
        }
        if (data.status === 'subscribed') {
          subscribedNames.push(data.siteName || targetSite?.name || slug);
          if (data.subscriber) createdRecords.push(data.subscriber as SubscriberRecord);
        } else {
          existingNames.push(data.siteName || targetSite?.name || slug);
        }
      }

      if (createdRecords.length > 0) {
        const addedBySite = new Map<string, number>();
        for (const rec of createdRecords) {
          addedBySite.set(rec.siteSlug, (addedBySite.get(rec.siteSlug) || 0) + 1);
        }
        setSubscribers((prev) => [...createdRecords, ...prev]);
        setSites((prev) =>
          prev.map((s) => ({
            ...s,
            subscriberCount: s.subscriberCount + (addedBySite.get(s.slug) || 0),
          })),
        );
      }

      if (errors.length > 0 && subscribedNames.length === 0 && existingNames.length === 0) {
        setDispatchFeedback({ kind: 'error', message: errors[0] });
        return;
      }

      const parts: string[] = [];
      if (subscribedNames.length > 0) {
        parts.push(`Inscrit à ${subscribedNames.join(', ')}`);
      }
      if (existingNames.length > 0) {
        parts.push(`déjà inscrit à ${existingNames.join(', ')}`);
      }
      if (errors.length > 0) {
        parts.push(`erreur : ${errors[0]}`);
      }

      setDispatchEmail('');
      setDispatchName('');
      setEmailTouched(false);
      setSubmitAttempted(false);
      setDispatchFeedback({
        kind: errors.length > 0 && subscribedNames.length === 0 ? 'error' : 'success',
        message: `${parts.join(' · ')}.`,
      });
    } catch {
      setDispatchFeedback({
        kind: 'error',
        message: 'Erreur réseau. Veuillez réessayer.',
      });
    } finally {
      setDispatchBusy(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const switchTab = (next: SnippetTab, moveFocus = false) => {
    setActiveTab(next);
    if (moveFocus) {
      const refMap = {
        redirect: redirectTabRef,
        api: apiTabRef,
        embed: embedTabRef,
      };
      refMap[next].current?.focus();
    }
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const order: SnippetTab[] = ['redirect', 'api', 'embed'];
    const idx = order.indexOf(activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      switchTab(order[(idx + 1) % order.length], true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      switchTab(order[(idx - 1 + order.length) % order.length], true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      switchTab('redirect', true);
    } else if (e.key === 'End') {
      e.preventDefault();
      switchTab('embed', true);
    }
  };

  const handleConfirmDelete = async (sub: SubscriberRecord) => {
    if (devDataMode === 'worst') {
      setSubscribers((prev) => prev.filter((item) => item.id !== sub.id));
      setSites((prev) =>
        prev.map((s) =>
          s.slug === sub.siteSlug
            ? { ...s, subscriberCount: Math.max(0, s.subscriberCount - 1) }
            : s,
        ),
      );
      setPendingDeleteId(null);
      return;
    }

    setBusyDelete(true);
    try {
      const res = await fetch(`/api/subscribers?id=${encodeURIComponent(sub.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSubscribers((prev) => prev.filter((item) => item.id !== sub.id));
        setSites((prev) =>
          prev.map((s) =>
            s.slug === sub.siteSlug
              ? { ...s, subscriberCount: Math.max(0, s.subscriberCount - 1) }
              : s,
          ),
        );
        setPendingDeleteId(null);
      }
    } finally {
      setBusyDelete(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['site', 'email', 'name', 'source', 'backend', 'createdAt'];
    const rows = filteredSubscribers.map((s) =>
      [s.siteSlug, s.email, s.name || '', s.source || '', s.backend, s.createdAt]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `subscribers-${siteFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-dvh border-t-4 border-accent bg-canvas pb-16 text-ink">
      <div className="mx-auto max-w-2xl px-5 sm:px-8">
        {/* Quiet Sheet Masthead */}
        <header className="flex items-center justify-between gap-4 border-b border-rule py-5">
          <div className="flex min-w-0 items-baseline gap-2">
            <Link
              href="/"
              className="font-serif text-xl font-semibold text-ink transition-colors hover:text-accent"
            >
              Newsletter Hub
            </Link>
            <span className="hidden font-serif text-base italic text-ink-muted sm:inline">
              Dispatch
            </span>
          </div>

          <ThemeToggle />
        </header>

        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          {/* Return callback notification when coming back from /subscribe */}
          {callbackBanner && (
            <div
              role="status"
              aria-live="polite"
              className={`enter-surface mt-6 flex items-start justify-between gap-3 border-l-2 py-3 pl-4 pr-3 text-sm ${
                callbackBanner.status === 'cancelled'
                  ? 'border-status-warn-border bg-status-warn-bg'
                  : callbackBanner.status === 'error'
                    ? 'border-status-error-border bg-status-error-bg'
                    : 'border-accent bg-accent-soft'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                {callbackBanner.status === 'cancelled' ? (
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-status-warn" aria-hidden="true" />
                ) : callbackBanner.status === 'error' ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-error" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    Retour reçu · {callbackBanner.site} ({callbackBanner.status})
                  </p>
                  {callbackBanner.message && (
                    <p className="mt-0.5 text-ink-secondary [overflow-wrap:anywhere]">
                      {callbackBanner.message}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCallbackBanner(null)}
                aria-label="Fermer la notification de retour"
                className="inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-[2px] text-ink-secondary hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Editorial Title & Inline Ledger */}
          <section className="py-7 sm:py-8">
            <h1 className="font-serif text-[clamp(1.75rem,1.45rem+1.4vw,2.375rem)] font-semibold leading-tight text-ink">
              Lettres &amp; inscriptions
            </h1>
            <p className="mt-2 max-w-[56ch] text-base leading-relaxed text-ink-secondary">
              Centralisez les abonnements de vos publications et vérifiez les redirections de retour.
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-ink-muted tabular-nums">
              <span>{formatCount(sites.length)} publications</span>
              <span aria-hidden="true">·</span>
              <span>{formatSubscriberLabel(totalSubscribers)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {storageMode === 'mailchimp' ? 'Mailchimp connecté' : 'Stockage local'}
              </span>
            </p>
          </section>

          {/* Connected Publications Index (Numbered Letterpress Rows) */}
          <section aria-labelledby="publications-heading">
            <div className="mb-2.5 flex items-baseline justify-between gap-4">
              <h2
                id="publications-heading"
                className="font-serif text-lg font-semibold text-ink"
              >
                Publications connectées
              </h2>
            </div>

            <ol className="divide-y divide-rule border-y border-rule">
              {sites.map((site, index) => (
                <li
                  key={site.slug}
                  className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                >
                  <div className="flex min-w-0 items-baseline gap-4">
                    <span
                      aria-hidden="true"
                      className="w-7 shrink-0 font-serif text-base italic text-accent tabular-nums"
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-serif text-lg font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
                        {site.name}
                      </h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-ink-secondary">
                        {site.tagline}
                      </p>
                      <p className="mt-1 text-sm text-ink-muted tabular-nums">
                        {site.frequency} · {formatSubscriberLabel(site.subscriberCount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-4 pl-11 sm:pl-0">
                    <Link
                      href={`/subscribe/${site.slug}`}
                      className="inline-flex min-h-9 items-center gap-1 whitespace-nowrap text-sm font-medium text-accent underline-offset-4 transition-colors hover:text-accent-hover hover:underline"
                    >
                      <span>S’inscrire</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Direct Postal Dispatch Subscription Form */}
          <section aria-labelledby="dispatch-heading" className="mt-9">
            <h2
              id="dispatch-heading"
              className="font-serif text-xl font-semibold text-ink"
            >
              Inscription rapide
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Enregistrez un lecteur sur une ou plusieurs lettres ci-dessous.
            </p>

            <form
              onSubmit={handleDispatchSubmit}
              noValidate
              aria-labelledby="dispatch-heading"
              className="mt-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={dispatchEmailId}
                    className="block text-sm font-medium text-ink"
                  >
                    Adresse e-mail{' '}
                    <span className="text-accent" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    ref={dispatchEmailRef}
                    id={dispatchEmailId}
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={dispatchEmail}
                    onChange={(e) => {
                      setDispatchEmail(e.target.value);
                      if (dispatchFeedback) setDispatchFeedback(null);
                    }}
                    onBlur={() => setEmailTouched(true)}
                    aria-invalid={showDispatchEmailError}
                    aria-describedby={showDispatchEmailError ? dispatchEmailErrId : undefined}
                    placeholder="lecteur@domaine.fr"
                    className="stationery-input mt-1"
                  />
                </div>

                <div>
                  <label
                    htmlFor={dispatchNameId}
                    className="block text-sm font-medium text-ink"
                  >
                    Nom <span className="font-normal text-ink-muted">(optionnel)</span>
                  </label>
                  <input
                    id={dispatchNameId}
                    name="name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="send"
                    value={dispatchName}
                    onChange={(e) => setDispatchName(e.target.value)}
                    placeholder="Camille Laurent"
                    className="stationery-input mt-1"
                  />
                </div>
              </div>

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-medium text-ink">
                  Publications choisies
                </legend>
                <div className="flex flex-wrap gap-x-6 gap-y-2.5">
                  {sites.map((s) => (
                    <label
                      key={s.slug}
                      className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm text-ink"
                    >
                      <input
                        type="checkbox"
                        name="sites"
                        value={s.slug}
                        checked={selectedDispatchSlugs.includes(s.slug)}
                        onChange={() => toggleDispatchSlug(s.slug)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded-[2px]"
                      />
                      <span>{s.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="submit"
                  disabled={dispatchBusy}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
                >
                  <span>{dispatchBusy ? 'Envoi…' : 'Confirmer l’inscription'}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Reserved live region for zero-CLS feedback and validation */}
              <div className="min-h-[2.75rem]" aria-live="polite">
                {showDispatchEmailError ? (
                  <p
                    id={dispatchEmailErrId}
                    className="flex items-start gap-2 border-l-2 border-status-error-border bg-status-error-bg px-3 py-2 text-sm text-status-error"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Veuillez saisir une adresse e-mail valide.</span>
                  </p>
                ) : showDispatchSiteError ? (
                  <p className="flex items-start gap-2 border-l-2 border-status-error-border bg-status-error-bg px-3 py-2 text-sm text-status-error">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sélectionnez au moins une publication.</span>
                  </p>
                ) : dispatchFeedback ? (
                  <p
                    role={dispatchFeedback.kind === 'error' ? 'alert' : 'status'}
                    className={`enter-surface flex items-start gap-2 border-l-2 px-3 py-2 text-sm [overflow-wrap:anywhere] ${
                      dispatchFeedback.kind === 'error'
                        ? 'border-status-error-border bg-status-error-bg text-status-error'
                        : 'border-accent bg-accent-soft text-ink'
                    }`}
                  >
                    {dispatchFeedback.kind === 'error' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    )}
                    <span>{dispatchFeedback.message}</span>
                  </p>
                ) : null}
              </div>
            </form>
          </section>

          {/* Subscribers Ledger */}
          <section
            aria-labelledby="subscribers-heading"
            className="mt-12 border-t border-rule pt-10"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2
                id="subscribers-heading"
                className="font-serif text-xl font-semibold text-ink tabular-nums"
              >
                Abonnés ({formatCount(filteredSubscribers.length)})
              </h2>
              <button
                type="button"
                disabled={filteredSubscribers.length === 0}
                onClick={handleExportCsv}
                className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-rule-control bg-transparent px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-subtle disabled:opacity-50"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Exporter CSV</span>
              </button>
            </div>

            <search className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="relative sm:col-span-7">
                <label htmlFor={searchInputId} className="sr-only">
                  Rechercher un abonné
                </label>
                <Search
                  className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  id={searchInputId}
                  type="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Filtrer par e-mail ou nom…"
                  className="stationery-input pl-7"
                />
              </div>

              <div className="sm:col-span-5">
                <label htmlFor={filterSelectId} className="sr-only">
                  Filtrer par publication
                </label>
                <select
                  id={filterSelectId}
                  value={siteFilter}
                  onChange={(e) => {
                    setSiteFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="stationery-input cursor-pointer"
                >
                  <option value="all">Toutes les publications</option>
                  {sites.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name} ({formatCount(s.subscriberCount)})
                    </option>
                  ))}
                </select>
              </div>
            </search>

            {filteredSubscribers.length === 0 ? (
              <p className="mt-6 border-y border-rule py-8 text-center text-sm text-ink-secondary">
                Aucun abonné enregistré pour ce filtre.{' '}
                <Link
                  href={testRedirectHref}
                  className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                >
                  Tester le portail de redirection
                </Link>
              </p>
            ) : (
              <>
                <div className="mt-6">
                  <table className="w-full border-collapse text-left text-sm">
                    <caption className="sr-only">
                      Liste des abonnés filtrée par publication
                    </caption>
                    <thead className="hidden sm:table-header-group">
                      <tr className="border-y border-rule text-sm font-medium text-ink-muted">
                        <th scope="col" className="py-2.5 pr-4 font-medium">
                          Lecteur
                        </th>
                        <th scope="col" className="py-2.5 pr-4 font-medium">
                          Publication
                        </th>
                        <th scope="col" className="py-2.5 pr-4 font-medium">
                          Date
                        </th>
                        <th scope="col" className="py-2.5 text-right font-medium">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule border-b border-rule border-t sm:border-t-0">
                      {paginatedSubscribers.map((sub) => {
                        const confirming = pendingDeleteId === sub.id;
                        return (
                          <tr
                            key={sub.id}
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 py-3.5 sm:table-row sm:py-0 hover:bg-subtle/60"
                          >
                            <td className="col-start-1 row-start-1 min-w-0 sm:max-w-[18rem] sm:py-3.5 sm:pr-4">
                              <p className="font-medium text-ink [overflow-wrap:anywhere]">
                                {sub.email}
                              </p>
                              <p className="mt-0.5 text-sm text-ink-muted [overflow-wrap:anywhere]">
                                {sub.name || 'Sans nom'}
                                {sub.source ? ` · ${sub.source}` : ''}
                              </p>
                            </td>
                            <td className="col-start-1 row-start-2 text-sm text-ink-secondary sm:whitespace-nowrap sm:py-3.5 sm:pr-4">
                              {sub.siteName}
                            </td>
                            <td className="col-start-2 row-start-2 text-right text-sm text-ink-muted tabular-nums sm:whitespace-nowrap sm:py-3.5 sm:pr-4 sm:text-left">
                              {new Date(sub.createdAt).toLocaleDateString('fr-FR')}
                            </td>
                            <td className="col-start-2 row-start-1 justify-self-end sm:whitespace-nowrap sm:py-3.5 sm:text-right">
                              {confirming ? (
                                <div className="inline-flex flex-wrap justify-end items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busyDelete}
                                    onClick={() => handleConfirmDelete(sub)}
                                    className="inline-flex min-h-8 items-center rounded-[2px] bg-[var(--status-error-solid)] px-2.5 py-1 text-sm font-medium text-[var(--on-status-error)] hover:opacity-90 disabled:opacity-50"
                                  >
                                    Confirmer
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyDelete}
                                    onClick={() => setPendingDeleteId(null)}
                                    className="inline-flex min-h-8 items-center rounded-[2px] border border-rule-control bg-transparent px-2.5 py-1 text-sm font-medium text-ink hover:bg-subtle"
                                  >
                                    Annuler
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(sub.id)}
                                  aria-label={`Désinscrire ${sub.email}`}
                                  title={`Désinscrire ${sub.email}`}
                                  className="-mr-1.5 -mt-1 inline-flex min-h-8 min-w-8 items-center justify-center rounded-[2px] text-ink-secondary transition-colors hover:bg-status-error-bg hover:text-status-error sm:m-0 sm:-mr-2"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span className="text-ink-muted tabular-nums">
                      Page {safePage} / {totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="inline-flex min-h-9 items-center gap-1 rounded-[2px] border border-rule-control bg-transparent px-3 py-1 font-medium text-ink hover:bg-subtle disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Précédent</span>
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex min-h-9 items-center gap-1 rounded-[2px] border border-rule-control bg-transparent px-3 py-1 font-medium text-ink hover:bg-subtle disabled:opacity-40"
                      >
                        <span>Suivant</span>
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Integration Dispatch Reference */}
          <section
            aria-labelledby="integration-heading"
            className="mt-12 border-t border-rule pt-10"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <h2
                id="integration-heading"
                className="font-serif text-xl font-semibold text-ink"
              >
                Intégration &amp; redirection
              </h2>
              <Link
                href={testRedirectHref}
                className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline"
              >
                <span>Tester la redirection</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-6">
                <label
                  htmlFor={integrationSiteId}
                  className="block text-sm font-medium text-ink-muted"
                >
                  Publication ciblée
                </label>
                <select
                  id={integrationSiteId}
                  value={activeSite.slug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="stationery-input mt-1 cursor-pointer"
                >
                  {sites.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-sm text-ink-muted [overflow-wrap:anywhere] sm:col-span-6 sm:pb-2.5">
                Origines autorisées : {activeSite.allowedOrigins.slice(0, 2).join(', ')}
                {activeSite.allowedOrigins.length > 2 &&
                  ` (+${activeSite.allowedOrigins.length - 2})`}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Modes d'intégration"
              onKeyDown={handleTabKeyDown}
              className="mt-6 flex flex-wrap gap-x-6 border-b border-rule"
            >
              <button
                ref={redirectTabRef}
                id={redirectTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === 'redirect'}
                aria-controls={snippetPanelId}
                tabIndex={activeTab === 'redirect' ? 0 : -1}
                onClick={() => switchTab('redirect')}
                className={`-mb-px min-h-10 border-b-2 pb-2 text-sm font-medium transition-colors ${
                  activeTab === 'redirect'
                    ? 'border-accent text-accent'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                Redirection
              </button>
              <button
                ref={apiTabRef}
                id={apiTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === 'api'}
                aria-controls={snippetPanelId}
                tabIndex={activeTab === 'api' ? 0 : -1}
                onClick={() => switchTab('api')}
                className={`-mb-px min-h-10 border-b-2 pb-2 text-sm font-medium transition-colors ${
                  activeTab === 'api'
                    ? 'border-accent text-accent'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                API fetch()
              </button>
              <button
                ref={embedTabRef}
                id={embedTabId}
                type="button"
                role="tab"
                aria-selected={activeTab === 'embed'}
                aria-controls={snippetPanelId}
                tabIndex={activeTab === 'embed' ? 0 : -1}
                onClick={() => switchTab('embed')}
                className={`-mb-px min-h-10 border-b-2 pb-2 text-sm font-medium transition-colors ${
                  activeTab === 'embed'
                    ? 'border-accent text-accent'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                HTML / Iframe
              </button>
            </div>

            <div
              id={snippetPanelId}
              role="tabpanel"
              aria-labelledby={
                activeTab === 'redirect'
                  ? redirectTabId
                  : activeTab === 'api'
                    ? apiTabId
                    : embedTabId
              }
              className="mt-4"
            >
              <div className="border-l-2 border-accent bg-subtle">
                <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
                  <span className="text-sm text-ink-muted">
                    {activeTab === 'redirect'
                      ? 'URL de redirection'
                      : activeTab === 'api'
                        ? 'Requête JavaScript'
                        : 'Intégration HTML'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(currentSnippet, activeTab)}
                    className="inline-flex min-h-8 min-w-[5.75rem] items-center justify-center gap-1.5 rounded-[2px] border border-rule-control bg-surface px-2.5 py-1 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-canvas"
                  >
                    {copiedKey === activeTab ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto p-4 font-sans text-sm leading-relaxed text-ink">
                  <code className="font-sans">{currentSnippet}</code>
                </pre>
              </div>
            </div>
          </section>
        </main>

        <footer className="mt-14 border-t border-rule pt-5 text-sm text-ink-muted">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-serif italic">Newsletter Hub</span>
            <span>{storageMode === 'mailchimp' ? 'Mailchimp' : 'Stockage local'}</span>
          </div>
        </footer>
      </div>

      {/* Dev-only break-ui dataset switcher (never rendered in production) */}
      {devDataMode && (
        <div className="fixed bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-[2px] border border-rule-control bg-surface p-1 text-sm">
          <div className="flex items-center gap-1" role="group" aria-label="Jeu de données de test">
            <Link
              href="/"
              className={`whitespace-nowrap rounded-[2px] px-3 py-1 font-medium ${
                devDataMode === 'live'
                  ? 'bg-ink text-canvas'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Données réelles
            </Link>
            <Link
              href="/?data=worst"
              className={`whitespace-nowrap rounded-[2px] px-3 py-1 font-medium ${
                devDataMode === 'worst'
                  ? 'bg-ink text-canvas'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Cas extrêmes
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
