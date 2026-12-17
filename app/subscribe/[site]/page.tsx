import { headers } from 'next/headers';
import Link from 'next/link';
import { getAllSites, getSiteBySlug } from '@/lib/sites';
import { validateReturnUrl } from '@/lib/redirect';
import SubscribeFlow from '@/components/SubscribeFlow';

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
  searchParams: Promise<{ returnUrl?: string; email?: string; mode?: string }>;
}) {
  const { site: siteParam } = await params;
  const query = await searchParams;
  const allSites = getAllSites();
  const site = getSiteBySlug(siteParam);

  if (!site) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-12"
      >
        <div className="rounded-lg border border-rule bg-surface p-6 text-center">
          <h1 className="text-xl font-bold text-ink">Projet introuvable</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Aucune newsletter n’est enregistrée sous l’identifiant{' '}
            <code className="font-mono">{siteParam}</code>.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {allSites.map((s) => (
              <Link
                key={s.slug}
                href={`/subscribe/${s.slug}`}
                className="inline-flex min-h-10 items-center rounded-md border border-rule-control bg-canvas px-3.5 py-2 text-sm font-medium text-ink hover:bg-subtle"
              >
                {s.name}
              </Link>
            ))}
          </div>
        </div>
      </main>
    );
  }

  const hubOrigin = await getHubOrigin();
  const validation = validateReturnUrl(query.returnUrl, site, hubOrigin);

  return (
    <SubscribeFlow
      site={site}
      allSites={allSites}
      rawReturnUrl={query.returnUrl}
      initialValidation={validation}
      prefillEmail={query.email || ''}
      mode={query.mode === 'embed' ? 'embed' : 'redirect'}
    />
  );
}
