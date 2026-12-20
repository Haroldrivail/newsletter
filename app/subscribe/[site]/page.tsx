import { headers } from 'next/headers';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getAllSites, getSiteBySlug } from '@/lib/sites';
import { validateReturnUrl } from '@/lib/redirect';
import SubscribeFlow from '@/components/SubscribeFlow';
import ThemeToggle from '@/components/ThemeToggle';

export const dynamic = 'force-dynamic';

async function getHubOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || 'http';
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_APP_URL || 'http://127.0.0.1:3005';
}

export default async function SubscribeSitePage({
  params,
  searchParams,
}: {
  params: Promise<{ site: string }>;
  searchParams: Promise<{
    returnUrl?: string;
    redirect?: string;
    email?: string;
    mode?: string;
  }>;
}) {
  const { site: siteParam } = await params;
  const query = await searchParams;
  const allSites = getAllSites();
  const site = getSiteBySlug(siteParam);
  const rawReturnUrl = query.returnUrl || query.redirect;

  if (!site) {
    return (
      <div className="min-h-dvh border-t-4 border-accent bg-canvas text-ink">
        <div className="mx-auto max-w-2xl px-5 sm:px-8">
          <header className="flex items-center justify-between gap-4 border-b border-rule py-5">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-2 font-serif text-lg font-semibold text-ink transition-colors hover:text-accent"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Newsletter Hub</span>
            </Link>
            <ThemeToggle />
          </header>

          <main id="main-content" tabIndex={-1} className="py-12 focus:outline-none">
            <h1 className="font-serif text-[clamp(1.75rem,1.4rem+1.2vw,2.25rem)] font-semibold leading-tight text-ink">
              Publication introuvable
            </h1>
            <p className="mt-3 text-base text-ink-secondary [overflow-wrap:anywhere]">
              Aucune lettre d’information n’est enregistrée sous l’identifiant{' '}
              <strong className="font-semibold text-ink">{siteParam}</strong>.
            </p>

            <ul className="mt-8 divide-y divide-rule border-y border-rule">
              {allSites.map((s, idx) => (
                <li key={s.slug} className="flex items-baseline justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-baseline gap-4">
                    <span className="w-7 shrink-0 font-serif text-base italic text-accent tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="font-serif text-lg font-semibold text-ink">{s.name}</p>
                      <p className="text-sm text-ink-secondary">{s.tagline}</p>
                    </div>
                  </div>
                  <Link
                    href={`/subscribe/${s.slug}`}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline"
                  >
                    <span>S’inscrire</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </main>
        </div>
      </div>
    );
  }

  const hubOrigin = await getHubOrigin();
  const validation = validateReturnUrl(rawReturnUrl, site, hubOrigin);

  return (
    <SubscribeFlow
      site={site}
      allSites={allSites}
      rawReturnUrl={rawReturnUrl}
      initialValidation={validation}
      prefillEmail={query.email || ''}
      mode={query.mode === 'embed' ? 'embed' : 'redirect'}
    />
  );
}
