import { NextResponse } from 'next/server';
import { getAllSites } from '@/lib/sites';
import { getStorageMode, getSubscriberCountsBySite } from '@/lib/subscribers';

export async function GET() {
  const sites = getAllSites();
  const counts = await getSubscriberCountsBySite();

  return NextResponse.json({
    sites: sites.map((site) => ({
      ...site,
      subscriberCount: counts[site.slug] || 0,
    })),
    storageMode: getStorageMode(),
  });
}
