'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import type { SiteConfig } from '@/lib/sites';
import { buildCallbackUrl, type ReturnUrlValidation } from '@/lib/redirect';
import ThemeToggle from './ThemeToggle';

interface SubscribeFlowProps {
  site: SiteConfig;
  allSites: SiteConfig[];
  rawReturnUrl?: string;
  initialValidation: ReturnUrlValidation;
  prefillEmail?: string;
  mode?: 'redirect' | 'embed';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SubscribeFlow({
  site,
  allSites,
  rawReturnUrl,
  initialValidation,
  prefillEmail = '',
  mode = 'redirect',
}: SubscribeFlowProps) {
  const emailId = useId();
  const emailErrId = useId();
  const nameId = useId();

  const [email, setEmail] = useState(prefillEmail);
  const [name, setName] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    status: 'subscribed' | 'already_subscribed';
    message: string;
    redirectUrl: string | null;
  } | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const showEmailError =
    (emailTouched || submittedAttempt) && !EMAIL_RE.test(email.trim());

  // Gestion du compte à rebours de redirection retour vers l'application d'origine
  useEffect(() => {
    if (countdown === null || !result?.redirectUrl) return;
    if (countdown <= 0) {
      window.location.assign(result.redirectUrl);
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, result]);

  const notifyEmbeddedHost = (payload: {
    status: 'subscribed' | 'already_subscribed' | 'cancelled' | 'error';
    message?: string;
  }) => {
    const targetOrigin = initialValidation.origin || '*';
    const messagePayload = {
      type: 'newsletter:result',
      site: site.slug,
      siteName: site.name,
      ...payload,
    };

    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(messagePayload, targetOrigin);
      }
      if (window.opener) {
        window.opener.postMessage(messagePayload, targetOrigin);
      }
    } catch {
      // Ignorer si le contexte parent est restreint
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    setApiError(null);

    if (!EMAIL_RE.test(email.trim())) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || undefined,
          site: site.slug,
          returnUrl: initialValidation.valid ? initialValidation.safeUrl : undefined,
          source: mode === 'embed' ? 'embed-iframe' : 'redirect-portal',
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setApiError(data.error || 'Impossible de finaliser votre inscription.');
        return;
      }

      setResult({
        status: data.status,
        message: data.message,
        redirectUrl: data.redirectUrl,
      });

      notifyEmbeddedHost({
        status: data.status,
        message: data.message,
      });

      if (data.redirectUrl && mode !== 'embed') {
        setCountdown(3);
      }
    } catch {
      setApiError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  const cancelUrl = initialValidation.safeUrl
    ? buildCallbackUrl(initialValidation.safeUrl, {
        status: 'cancelled',
        site: site.slug,
        message: 'Inscription annulée par l’utilisateur.',
      })
    : null;

  const isEmbed = mode === 'embed';

  return (
    <div
      className={
        isEmbed
          ? 'min-h-screen bg-canvas p-4 text-ink'
          : 'flex min-h-dvh flex-col bg-canvas text-ink'
      }
    >
      {!isEmbed && (
        <header className="border-b border-rule bg-surface">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:text-accent"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Newsletter Hub</span>
            </Link>
            <div className="flex items-center gap-2.5">
              <span className="hidden shrink-0 whitespace-nowrap rounded border border-rule bg-subtle px-2 py-0.5 font-mono text-xs text-ink-secondary sm:inline">
                site:{site.slug}
              </span>
              <ThemeToggle />
            </div>
          </div>
        </header>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={
          isEmbed
            ? 'mx-auto max-w-md focus:outline-none'
            : 'mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6'
        }
      >
        <section className="rounded-lg border border-rule bg-surface p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-rule bg-subtle px-2.5 py-0.5 font-mono text-xs font-medium text-ink">
              <Mail className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              {site.name}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-xs text-ink-muted">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {site.frequency}
            </span>
          </div>

          <h1 className="mt-5 text-2xl font-bold leading-tight text-ink">
            {site.tagline}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {site.description}
          </p>

          {rawReturnUrl && !initialValidation.valid && (
            <div
              role="alert"
              className="enter-surface mt-5 flex items-start gap-2.5 rounded-md border border-amber-500/50 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-ink"
            >
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Redirection de retour bloquée</p>
                <p className="mt-0.5 text-ink-secondary [overflow-wrap:anywhere]">
                  {initialValidation.reason ||
                    'L’URL de retour fournie n’est pas autorisée pour ce site.'}{' '}
                  Vous pouvez tout de même vous inscrire ici.
                </p>
              </div>
            </div>
          )}

          {result ? (
            <div
              role="status"
              aria-live="polite"
              className="enter-surface mt-6 rounded-md border border-emerald-600/35 bg-emerald-500/10 p-5"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-ink">
                    {result.status === 'already_subscribed'
                      ? 'Déjà inscrit'
                      : 'Inscription confirmée'}
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary [overflow-wrap:anywhere]">
                    {result.message}
                  </p>

                  {result.redirectUrl && (
                    <div className="mt-4 space-y-3 border-t border-rule pt-4">
                      {countdown !== null && (
                        <div className="space-y-1.5">
                          <p className="font-mono text-xs text-ink-secondary tabular-nums">
                            Retour vers <strong>{site.name}</strong> dans {countdown} s…
                          </p>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-subtle">
                            <div className="animate-countdown-bar h-full w-full bg-accent" />
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={result.redirectUrl}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-accent-hover active:scale-[0.97]"
                        >
                          <span>Retourner sur {site.name}</span>
                          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </a>
                        {countdown !== null && (
                          <button
                            type="button"
                            onClick={() => setCountdown(null)}
                            className="inline-flex min-h-10 items-center rounded-md border border-rule-control bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-subtle active:scale-[0.97]"
                          >
                            Rester ici
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3">
              <div>
                <label htmlFor={emailId} className="block text-sm font-medium text-ink">
                  Adresse e-mail <span className="text-accent">*</span>
                </label>
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="send"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setEmailTouched(true)}
                  aria-invalid={showEmailError}
                  aria-describedby={showEmailError ? emailErrId : undefined}
                  placeholder="vous@domaine.example"
                  className="mt-1.5 min-h-11 w-full rounded-md border border-rule-control bg-canvas px-3.5 py-2 text-base text-ink placeholder-ink-muted sm:text-sm"
                />
                {/* Espace réservé pour éviter tout layout shift à l'apparition du message d'erreur */}
                <div className="mt-1.5 min-h-[1.25rem]" aria-live="polite">
                  {showEmailError && (
                    <p
                      id={emailErrId}
                      className="text-xs font-medium text-rose-600 dark:text-rose-400"
                    >
                      Veuillez saisir une adresse e-mail valide (ex. nom@domaine.fr).
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor={nameId} className="block text-sm font-medium text-ink">
                  Prénom ou nom <span className="text-xs font-normal text-ink-muted">(optionnel)</span>
                </label>
                <input
                  id={nameId}
                  name="name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="send"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="mt-1.5 min-h-11 w-full rounded-md border border-rule-control bg-canvas px-3.5 py-2 text-base text-ink placeholder-ink-muted sm:text-sm"
                />
              </div>

              {apiError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-rose-500/50 bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{apiError}</span>
                </div>
              )}

              <div className="pt-1 space-y-2.5">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-accent-hover active:scale-[0.97] disabled:opacity-50"
                >
                  <span>{loading ? 'Inscription en cours…' : `S’abonner à ${site.name}`}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                {cancelUrl && (
                  <a
                    href={cancelUrl}
                    onClick={() =>
                      notifyEmbeddedHost({
                        status: 'cancelled',
                        message: 'Inscription annulée par l’utilisateur.',
                      })
                    }
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md border border-rule-control bg-surface px-4 py-2 text-sm font-medium text-ink-secondary transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-subtle hover:text-ink active:scale-[0.97]"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Annuler et revenir sur {site.name}</span>
                  </a>
                )}
              </div>
            </form>
          )}
        </section>

        {!isEmbed && allSites.length > 1 && (
          <nav aria-label="Autres newsletters gérées" className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-ink-muted">
            <span>Autres projets :</span>
            {allSites
              .filter((s) => s.slug !== site.slug)
              .map((s) => (
                <Link
                  key={s.slug}
                  href={`/subscribe/${s.slug}${rawReturnUrl ? `?returnUrl=${encodeURIComponent(rawReturnUrl)}` : ''}`}
                  className="whitespace-nowrap rounded border border-rule bg-surface px-2.5 py-1 font-medium text-ink-secondary hover:border-rule-control hover:text-ink"
                >
                  {s.name}
                </Link>
              ))}
          </nav>
        )}
      </main>
    </div>
  );
}
