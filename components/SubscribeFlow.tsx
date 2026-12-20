'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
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
  allowSiteSwitch?: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SubscribeFlow({
  site: initialSite,
  allSites,
  rawReturnUrl,
  initialValidation,
  prefillEmail = '',
  mode = 'redirect',
  allowSiteSwitch = false,
}: SubscribeFlowProps) {
  const emailId = useId();
  const emailErrId = useId();
  const nameId = useId();
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSlug, setActiveSlug] = useState(initialSite.slug);
  const site =
    (allowSiteSwitch ? allSites.find((s) => s.slug === activeSlug) : undefined) ||
    initialSite;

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
      emailInputRef.current?.focus();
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
          ? 'min-h-screen border-t-2 border-accent bg-canvas p-5 text-ink'
          : 'min-h-dvh border-t-4 border-accent bg-canvas text-ink'
      }
    >
      <div className={isEmbed ? 'mx-auto max-w-lg' : 'mx-auto max-w-2xl px-5 sm:px-8'}>
        {!isEmbed && (
          <header className="flex items-center justify-between gap-4 border-b border-rule py-5">
            <Link
              href="/"
              className="inline-flex min-h-9 items-center gap-2 font-serif text-lg font-semibold text-ink transition-colors hover:text-accent"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Newsletter Hub</span>
              <span className="hidden font-normal italic text-ink-muted sm:inline">
                / Dispatch
              </span>
            </Link>
            <ThemeToggle />
          </header>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className={isEmbed ? 'focus:outline-none' : 'py-10 sm:py-14 focus:outline-none'}
        >
          {/* Letterpress publication heading */}
          <div className="border-b border-rule pb-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="font-serif text-base italic text-accent">{site.name}</p>
              <p className="text-sm text-ink-muted">{site.frequency}</p>
            </div>
            <h1 className="mt-2 font-serif text-[clamp(1.625rem,1.3rem+1.4vw,2.25rem)] font-semibold leading-tight text-ink">
              {site.tagline}
            </h1>
            <p className="mt-3 max-w-[60ch] text-base leading-relaxed text-ink-secondary">
              {site.description}
            </p>
          </div>

          {/* Origin verification strip when returnUrl / redirect param is supplied */}
          {rawReturnUrl && (
            <div
              role={initialValidation.valid ? 'status' : 'alert'}
              className={`enter-surface mt-6 flex items-start gap-2.5 border-l-2 py-2.5 pl-3.5 pr-3 text-sm ${
                initialValidation.valid
                  ? 'border-accent bg-accent-soft text-ink'
                  : 'border-status-warn-border bg-status-warn-bg text-ink'
              }`}
            >
              {initialValidation.valid ? (
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
              ) : (
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-status-warn"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1">
                {initialValidation.valid ? (
                  <p className="leading-snug [overflow-wrap:anywhere]">
                    <span className="font-semibold text-ink">Retour vérifié :</span>{' '}
                    <span className="text-ink-secondary">{initialValidation.origin}</span>
                  </p>
                ) : (
                  <>
                    <p className="font-semibold text-status-warn">
                      Redirection de retour bloquée
                    </p>
                    <p className="mt-0.5 text-ink-secondary [overflow-wrap:anywhere]">
                      {initialValidation.reason ||
                        'L’URL de retour fournie n’est pas autorisée pour cette publication.'}{' '}
                      Vous pouvez tout de même confirmer votre inscription.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Confirmation or Envelope Form */}
          {result ? (
            <div
              role="status"
              aria-live="polite"
              className="enter-surface mt-8 border-l-2 border-accent bg-accent-soft px-5 py-6"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    {result.status === 'already_subscribed'
                      ? 'Déjà inscrit'
                      : 'Inscription confirmée'}
                  </h2>
                  <p className="mt-1.5 text-base text-ink-secondary [overflow-wrap:anywhere]">
                    {result.message}
                  </p>

                  {result.redirectUrl && (
                    <div className="mt-5 space-y-3 border-t border-rule pt-4">
                      {countdown !== null && (
                        <div className="space-y-2">
                          <p className="text-sm text-ink-secondary tabular-nums">
                            Retour vers <strong className="font-semibold text-ink">{site.name}</strong>{' '}
                            dans {countdown} s…
                          </p>
                          <div className="h-[2px] w-full overflow-hidden bg-rule">
                            <div className="animate-countdown-bar h-full w-full bg-accent" />
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={result.redirectUrl}
                          className="inline-flex min-h-11 items-center gap-2 rounded-[2px] bg-accent px-5 py-2.5 text-sm font-medium text-on-accent transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-accent-hover active:scale-[0.98]"
                        >
                          <span>Retourner sur {site.name}</span>
                          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </a>
                        {countdown !== null && (
                          <button
                            type="button"
                            onClick={() => setCountdown(null)}
                            className="inline-flex min-h-11 items-center rounded-[2px] border border-rule-control bg-transparent px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-subtle"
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
            <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
              {allowSiteSwitch && allSites.length > 1 && (
                <fieldset className="space-y-2.5">
                  <legend className="text-sm font-medium text-ink">
                    Publication destinataire
                  </legend>
                  <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-1">
                    {allSites.map((s) => (
                      <label
                        key={s.slug}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm text-ink"
                      >
                        <input
                          type="radio"
                          name="publication"
                          value={s.slug}
                          checked={activeSlug === s.slug}
                          onChange={() => setActiveSlug(s.slug)}
                          className="h-4 w-4 cursor-pointer"
                        />
                        <span>{s.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              <div>
                <label htmlFor={emailId} className="block text-sm font-medium text-ink">
                  Adresse e-mail <span className="text-accent" aria-hidden="true">*</span>
                </label>
                <input
                  ref={emailInputRef}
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
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (apiError) setApiError(null);
                  }}
                  onBlur={() => setEmailTouched(true)}
                  aria-invalid={showEmailError}
                  aria-describedby={showEmailError ? emailErrId : undefined}
                  placeholder="vous@domaine.fr"
                  className="stationery-input mt-1"
                />
              </div>

              <div>
                <label htmlFor={nameId} className="block text-sm font-medium text-ink">
                  Prénom ou nom{' '}
                  <span className="font-normal text-ink-muted">(optionnel)</span>
                </label>
                <input
                  id={nameId}
                  name="name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="send"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Camille Laurent"
                  className="stationery-input mt-1"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] bg-accent px-6 py-2.5 text-sm font-medium text-on-accent transition-[transform,background-color] duration-150 ease-[var(--ease-out)] hover:bg-accent-hover active:scale-[0.98] disabled:opacity-50"
                >
                  <span>{loading ? 'Envoi en cours…' : `S’abonner à ${site.name}`}</span>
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
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-[2px] border border-rule-control bg-transparent px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors hover:border-ink hover:bg-subtle hover:text-ink"
                  >
                    <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Annuler et revenir</span>
                  </a>
                )}
              </div>

              {/* Reserved live region for zero-CLS feedback and error messages */}
              <div className="min-h-[2.75rem]" aria-live="polite">
                {showEmailError ? (
                  <p
                    id={emailErrId}
                    className="flex items-start gap-2 border-l-2 border-status-error-border bg-status-error-bg px-3 py-2 text-sm text-status-error"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Veuillez saisir une adresse e-mail valide (ex. nom@domaine.fr).</span>
                  </p>
                ) : apiError ? (
                  <p
                    role="alert"
                    className="flex items-start gap-2 border-l-2 border-status-error-border bg-status-error-bg px-3 py-2 text-sm text-status-error [overflow-wrap:anywhere]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{apiError}</span>
                  </p>
                ) : null}
              </div>
            </form>
          )}

          {!isEmbed && allSites.length > 1 && (
            <nav
              aria-label="Autres publications"
              className="mt-12 border-t border-rule pt-6"
            >
              <p className="font-serif text-sm italic text-ink-muted">Autres lettres</p>
              <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-2">
                {allSites
                  .filter((s) => s.slug !== site.slug)
                  .map((s) => (
                    <li key={s.slug}>
                      <Link
                        href={`/subscribe/${s.slug}${rawReturnUrl ? `?returnUrl=${encodeURIComponent(rawReturnUrl)}` : ''}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-ink underline decoration-rule underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                      >
                        <span>{s.name}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
              </ul>
            </nav>
          )}
        </main>
      </div>
    </div>
  );
}
