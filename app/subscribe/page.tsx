import { headers } from 'next/headers';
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

export default async function SubscribeIndexPage({
  searchParams,
}: {
  searchParams: Promise<{
    site?: string;
    returnUrl?: string;
    redirect?: string;
    email?: string;
    mode?: string;
  }>;
}) {
  const query = await searchParams;
  const allSites = getAllSites();
  const site = getSiteBySlug(query.site) || getSiteBySlug('general') || allSites[0];
  const rawReturnUrl = query.returnUrl || query.redirect;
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
      allowSiteSwitch
    />
  );
}
