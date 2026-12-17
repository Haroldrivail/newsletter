'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Globe,
  Info,
  Mail,
  Search,
  Send,
  Trash2,
  Users,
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
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSites[0]?.slug || 'feeds');
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<SnippetTab>('redirect');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [callbackBanner, setCallbackBanner] = useState(initialBanner);

  const searchInputId = useId();
  const filterSelectId = useId();
  const redirectTabId = useId();
  const apiTabId = useId();
  const embedTabId = useId();
  const snippetPanelId = useId();

  const redirectTabRef = useRef<HTMLButtonElement | null>(null);
  const apiTabRef = useRef<HTMLButtonElement | null>(null);
  const embedTabRef = useRef<HTMLButtonElement | null>(null);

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
// data = { ok: true, status: 'subscribed', site: '${activeSite.slug}', redirectUrl }`;

  const embedSnippet = `<!-- Lien direct avec retour automatique -->
<a href="${redirectExampleUrl}">
  S'abonner à ${activeSite.name}
</a>

<!-- Ou en iframe avec réception de la réponse via postMessage -->
<iframe
  src="${hubOrigin}/subscribe/${activeSite.slug}?mode=embed&returnUrl=${encodeURIComponent(activeSite.defaultReturnUrl || returnDemoUrl)}"
  title="Inscription ${activeSite.name}"
  width="100%"
  height="420"
  style="border:0;"
></iframe>
<script>
  window.addEventListener('message', (event) => {
    if (event.origin !== '${hubOrigin}') return;
    if (event.data?.type === 'newsletter:result') {
      console.log('Réponse newsletter :', event.data);
    }
  });
</script>`;

  const currentSnippet =
    activeTab === 'redirect'
      ? redirectExampleUrl
      : activeTab === 'api'
        ? apiSnippet
        : embedSnippet;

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
    <div className="min-h-dvh bg-canvas pb-16 text-ink">
      {/* Top operational header */}
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-ink">Newsletter Hub</h1>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-rule bg-subtle px-2 py-0.5 font-mono text-xs text-ink-secondary">
                  <Database className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                  {storageMode === 'mailchimp' ? 'Mailchimp connecté' : 'Stockage local'}
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                Portail centralisé et redirection de retour multi-applications
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/subscribe/${activeSite.slug}`}
              className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-rule-control bg-canvas px-3.5 py-2 text-sm font-medium text-ink transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-subtle active:scale-[0.97]"
            >
              <Send className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <span>Portail public</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 focus:outline-none"
      >
        {/* Callback banner when returning from /subscribe test */}
        {callbackBanner && (
          <div
            role="status"
            aria-live="polite"
            className={`enter-surface flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 text-sm ${
              callbackBanner.status === 'cancelled'
                ? 'border-amber-500/45 bg-amber-500/10'
                : callbackBanner.status === 'error'
                  ? 'border-rose-500/45 bg-rose-500/10'
                  : 'border-emerald-600/40 bg-emerald-500/10'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              {callbackBanner.status === 'cancelled' ? (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              ) : callbackBanner.status === 'error' ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">
                  Réponse reçue depuis le portail ({callbackBanner.site} ·{' '}
                  <code className="font-mono">{callbackBanner.status}</code>)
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
              className="inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Summary metrics */}
        <section aria-label="Vue d'ensemble" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="min-w-0 rounded-lg border border-rule bg-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Applications connectées</span>
              <Globe className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-ink tabular-nums">
              {formatCount(sites.length)}
            </p>
          </div>

          <div className="min-w-0 rounded-lg border border-rule bg-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Abonnés enregistrés</span>
              <Users className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-ink tabular-nums">
              {formatCount(totalSubscribers)}
            </p>
          </div>

          <div className="min-w-0 rounded-lg border border-rule bg-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
              <span>Site sélectionné</span>
              <Code2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 truncate font-mono text-lg font-bold text-ink">
              {activeSite.name}{' '}
              <span className="text-sm font-normal text-ink-muted">({activeSite.slug})</span>
            </p>
          </div>
        </section>

        {/* Sites & Integration Snippets */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sites list */}
          <section aria-labelledby="sites-heading" className="min-w-0 space-y-3 lg:col-span-5">
            <h2 id="sites-heading" className="text-sm font-semibold uppercase tracking-wide text-ink-secondary">
              Projets enregistrés
            </h2>
            <ul role="list" className="space-y-3">
              {sites.map((site) => {
                const isSelected = site.slug === activeSite.slug;
                return (
                  <li
                    key={site.slug}
                    className={`rounded-lg border bg-surface p-4 transition-colors ${
                      isSelected ? 'border-accent' : 'border-rule hover:border-rule-control'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSlug(site.slug)}
                        aria-current={isSelected ? 'true' : undefined}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-ink">{site.name}</span>
                          <span className="shrink-0 whitespace-nowrap rounded border border-rule bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink-secondary">
                            {site.badgeLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-ink-secondary">{site.tagline}</p>
                      </button>

                      <span className="shrink-0 whitespace-nowrap rounded border border-rule bg-canvas px-2 py-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
                        {formatCount(site.subscriberCount)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs">
                      <span className="font-mono text-ink-muted">
                        tag: <span className="text-ink-secondary">{site.mailchimpTag}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSiteFilter(site.slug);
                            setCurrentPage(1);
                          }}
                          className="inline-flex min-h-8 items-center whitespace-nowrap rounded border border-rule-control bg-canvas px-2.5 py-1 font-medium text-ink-secondary transition hover:bg-subtle hover:text-ink"
                        >
                          Filtrer abonnés
                        </button>
                        <Link
                          href={`/subscribe/${site.slug}?returnUrl=${encodeURIComponent(returnDemoUrl)}`}
                          className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded bg-accent px-2.5 py-1 font-semibold text-on-accent transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-accent-hover active:scale-[0.97]"
                        >
                          <span>Tester la redirection</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Integration panel */}
          <section
            aria-labelledby="integration-heading"
            className="flex min-w-0 flex-col rounded-lg border border-rule bg-surface p-5 lg:col-span-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-4">
              <div className="min-w-0 flex-1">
                <h2 id="integration-heading" className="text-base font-bold text-ink">
                  Intégration pour « {activeSite.name} »
                </h2>
                <p className="mt-1 text-xs text-ink-secondary [overflow-wrap:anywhere]">
                  Origines autorisées :{' '}
                  <span className="font-mono text-ink">{activeSite.allowedOrigins.slice(0, 3).join(', ')}</span>
                  {activeSite.allowedOrigins.length > 3 && ` (+${activeSite.allowedOrigins.length - 3})`}
                </p>
              </div>
              <Link
                href={testRedirectHref}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-rule-control bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-subtle"
              >
                <span>Ouvrir le flux test</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>

            <div
              role="tablist"
              aria-label="Modes d'intégration"
              onKeyDown={handleTabKeyDown}
              className="mt-4 grid grid-cols-3 gap-1.5 rounded-md border border-rule bg-canvas p-1 text-xs sm:text-sm"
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
                className={`min-h-9 rounded px-2.5 py-1.5 font-semibold transition ${
                  activeTab === 'redirect'
                    ? 'bg-accent text-on-accent'
                    : 'text-ink-secondary hover:text-ink'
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
                className={`min-h-9 rounded px-2.5 py-1.5 font-semibold transition ${
                  activeTab === 'api'
                    ? 'bg-accent text-on-accent'
                    : 'text-ink-secondary hover:text-ink'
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
                className={`min-h-9 rounded px-2.5 py-1.5 font-semibold transition ${
                  activeTab === 'embed'
                    ? 'bg-accent text-on-accent'
                    : 'text-ink-secondary hover:text-ink'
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
              className="mt-4 flex min-w-0 flex-1 flex-col"
            >
              <p className="text-xs leading-relaxed text-ink-secondary">
                {activeTab === 'redirect' &&
                  'Redirigez l’utilisateur vers cette URL depuis votre projet ; le Hub valide son inscription puis le renvoie sur returnUrl avec ?newsletter_status=subscribed&newsletter_site=....'}
                {activeTab === 'api' &&
                  'Appelez directement POST /api/subscribe depuis votre application front-end (CORS vérifié selon allowedOrigins).'}
                {activeTab === 'embed' &&
                  'Intégrez un lien direct ou une iframe dédiée ; le Hub émet un postMessage typé vers l’origine d’origine.'}
              </p>

              <div className="mt-3 flex min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-rule bg-canvas">
                <div className="flex items-center justify-between border-b border-rule bg-subtle/60 px-3 py-1.5">
                  <span className="font-mono text-xs text-ink-muted">
                    {activeTab === 'redirect'
                      ? 'URL de redirection'
                      : activeTab === 'api'
                        ? 'JavaScript / fetch()'
                        : 'HTML / iframe'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(currentSnippet, activeTab)}
                    className="inline-flex min-h-8 min-w-[5.75rem] items-center justify-center gap-1.5 rounded border border-rule-control bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-subtle active:scale-[0.97]"
                  >
                    {copiedKey === activeTab ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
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
                <pre className="min-h-[11rem] flex-1 overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink">
                  <code>{currentSnippet}</code>
                </pre>
              </div>
            </div>
          </section>
        </div>

        {/* Subscribers Table */}
        <section
          aria-labelledby="subscribers-heading"
          className="min-w-0 rounded-lg border border-rule bg-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
            <div>
              <h2 id="subscribers-heading" className="text-base font-bold text-ink tabular-nums">
                Abonnés ({formatSubscriberLabel(filteredSubscribers.length)})
              </h2>
              <p className="text-xs text-ink-secondary">
                Suivi consolidé par projet d’origine
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <label htmlFor={searchInputId} className="sr-only">
                  Rechercher un abonné
                </label>
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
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
                  className="min-h-9 w-56 max-w-full rounded-md border border-rule-control bg-canvas py-1.5 pl-8 pr-3 text-sm text-ink placeholder-ink-muted"
                />
              </div>

              <div>
                <label htmlFor={filterSelectId} className="sr-only">
                  Filtrer par site
                </label>
                <select
                  id={filterSelectId}
                  value={siteFilter}
                  onChange={(e) => {
                    setSiteFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-h-9 rounded-md border border-rule-control bg-canvas px-3 py-1.5 text-sm text-ink"
                >
                  <option value="all">Tous les projets</option>
                  {sites.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name} ({formatCount(s.subscriberCount)})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={filteredSubscribers.length === 0}
                onClick={handleExportCsv}
                className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-rule-control bg-canvas px-3 py-1.5 text-sm font-medium text-ink transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-subtle active:scale-[0.97] disabled:opacity-50"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Exporter CSV</span>
              </button>
            </div>
          </div>

          {filteredSubscribers.length === 0 ? (
            <div className="py-10 text-center text-sm text-ink-secondary">
              Aucun abonné enregistré pour ce filtre. Utilisez{' '}
              <Link href={testRedirectHref} className="font-semibold text-accent underline underline-offset-4">
                Tester la redirection
              </Link>{' '}
              pour simuler une inscription complète.
            </div>
          ) : (
            <>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-rule text-xs uppercase tracking-wide text-ink-muted">
                      <th className="py-2.5 pr-4 font-semibold">E-mail</th>
                      <th className="py-2.5 pr-4 font-semibold">Projet</th>
                      <th className="py-2.5 pr-4 font-semibold">Nom</th>
                      <th className="py-2.5 pr-4 font-semibold">Source</th>
                      <th className="py-2.5 pr-4 font-semibold">Date</th>
                      <th className="w-44 whitespace-nowrap py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {paginatedSubscribers.map((sub) => {
                      const confirming = pendingDeleteId === sub.id;
                      return (
                        <tr key={sub.id} className="hover:bg-subtle/50">
                          <td className="max-w-[16rem] py-3 pr-4 font-mono text-xs font-medium text-ink [overflow-wrap:anywhere]">
                            {sub.email}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4">
                            <span className="inline-block whitespace-nowrap rounded border border-rule bg-subtle px-2 py-0.5 text-xs font-medium text-ink">
                              {sub.siteName}
                            </span>
                          </td>
                          <td
                            title={sub.name || undefined}
                            className="max-w-[12rem] truncate py-3 pr-4 text-ink-secondary"
                          >
                            {sub.name || '—'}
                          </td>
                          <td className="max-w-[10rem] truncate py-3 pr-4 font-mono text-xs text-ink-muted">
                            {sub.source || 'portal'}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs text-ink-muted tabular-nums">
                            {new Date(sub.createdAt).toLocaleDateString('fr-FR')}
                          </td>
                          <td className="w-44 whitespace-nowrap py-3 text-right">
                            {confirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyDelete}
                                  onClick={() => handleConfirmDelete(sub)}
                                  className="inline-flex min-h-8 items-center rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                >
                                  Confirmer
                                </button>
                                <button
                                  type="button"
                                  disabled={busyDelete}
                                  onClick={() => setPendingDeleteId(null)}
                                  className="inline-flex min-h-8 items-center rounded border border-rule-control bg-canvas px-2.5 py-1 text-xs font-medium text-ink hover:bg-subtle"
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
                                className="inline-flex min-h-8 min-w-8 items-center justify-center rounded text-ink-secondary hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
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
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-xs">
                  <span className="font-mono text-ink-muted tabular-nums">
                    Page {safePage} / {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="inline-flex min-h-8 items-center gap-1 rounded border border-rule-control bg-canvas px-2.5 py-1 font-medium text-ink hover:bg-subtle disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Précédent</span>
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex min-h-8 items-center gap-1 rounded border border-rule-control bg-canvas px-2.5 py-1 font-medium text-ink hover:bg-subtle disabled:opacity-40"
                    >
                      <span>Suivant</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Dev-only break-ui dataset switcher (never rendered in production) */}
      {devDataMode && (
        <div className="fixed bottom-3 left-1/2 z-40 -translate-x-1/2 rounded-full border border-rule-control bg-surface/95 p-1 text-xs shadow-lg backdrop-blur-sm">
          <div className="flex items-center gap-1" role="group" aria-label="Jeu de données de test">
            <Link
              href="/"
              className={`whitespace-nowrap rounded-full px-3 py-1 font-medium ${
                devDataMode === 'live'
                  ? 'bg-ink text-canvas'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Données réelles
            </Link>
            <Link
              href="/?data=worst"
              className={`whitespace-nowrap rounded-full px-3 py-1 font-medium ${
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
