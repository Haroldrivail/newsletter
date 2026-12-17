import { headers } from 'next/headers';
import { getAllSites } from '@/lib/sites';
import {
  getStorageMode,
  getSubscriberCountsBySite,
  listSubscribers,
} from '@/lib/subscribers';
import {
  WORST_CASE_COUNTS,
  WORST_CASE_SUBSCRIBERS,
} from '@/lib/worstCaseFixture';
import HubDashboard from '@/components/HubDashboard';

export const dynamic = 'force-dynamic';

async function getHubOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || 'http';
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_APP_URL || 'http://127.0.0.1:3005';
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    newsletter_status?: string;
    newsletter_site?: string;
    newsletter_message?: string;
    data?: string;
  }>;
}) {
  const query = await searchParams;
  const isDev = process.env.NODE_ENV !== 'production';
  const useWorstCase = isDev && query.data === 'worst';

  const sites = getAllSites();
  const [counts, subscribers] = useWorstCase
    ? [WORST_CASE_COUNTS, WORST_CASE_SUBSCRIBERS]
    : await Promise.all([getSubscriberCountsBySite(), listSubscribers('all')]);
  const hubOrigin = await getHubOrigin();

  const sitesWithCounts = sites.map((s) => ({
    ...s,
    subscriberCount: counts[s.slug] || 0,
  }));

  const callbackBanner = query.newsletter_status
    ? {
        status: query.newsletter_status,
        site: query.newsletter_site || 'general',
        message: query.newsletter_message,
      }
    : null;

  return (
    <HubDashboard
      key={useWorstCase ? 'worst' : 'live'}
      initialSites={sitesWithCounts}
      initialSubscribers={subscribers}
      storageMode={getStorageMode()}
      hubOrigin={hubOrigin}
      callbackBanner={callbackBanner}
      devDataMode={isDev ? (useWorstCase ? 'worst' : 'live') : undefined}
    />
  );
}
