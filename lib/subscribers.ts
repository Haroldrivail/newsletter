import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import mailchimp from '@mailchimp/mailchimp_marketing';
import { getAllSites, type SiteConfig } from './sites';

export interface SubscriberRecord {
  id: string;
  siteSlug: string;
  siteName: string;
  email: string;
  name?: string;
  source?: string;
  status: 'subscribed';
  backend: 'mailchimp' | 'local';
  createdAt: string;
}

export type SubscribeResultStatus = 'subscribed' | 'already_subscribed';

export interface SubscribeOutcome {
  status: SubscribeResultStatus;
  subscriber: SubscriberRecord;
  message: string;
  storageMode: 'mailchimp' | 'local';
}

const DATA_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'subscribers.json');

export function isMailchimpConfigured(site?: SiteConfig): boolean {
  const apiKey = process.env.MAILCHIMP_API_KEY?.trim();
  const server = process.env.MAILCHIMP_API_SERVER?.trim();
  const listId = site?.mailchimpListId?.trim() || process.env.MAILCHIMP_LIST_ID?.trim();
  return Boolean(
    apiKey &&
      server &&
      listId &&
      apiKey !== 'votre_api_key' &&
      listId !== 'votre_list_id',
  );
}

export function getStorageMode(): 'mailchimp' | 'local' {
  const anySiteConfigured = getAllSites().some((s) => isMailchimpConfigured(s));
  return anySiteConfigured || isMailchimpConfigured() ? 'mailchimp' : 'local';
}

async function readStore(): Promise<SubscriberRecord[]> {
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SubscriberRecord[]) : [];
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') return [];
    console.warn('Lecture store local impossible:', err);
    return [];
  }
}

async function writeStore(records: SubscriberRecord[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(records, null, 2), 'utf8');
  await fs.rename(tmpPath, STORE_PATH);
}

export async function listSubscribers(siteSlug?: string): Promise<SubscriberRecord[]> {
  const records = await readStore();
  const sorted = [...records].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  if (!siteSlug || siteSlug === 'all') return sorted;
  return sorted.filter((r) => r.siteSlug === siteSlug);
}

export async function getSubscriberCountsBySite(): Promise<Record<string, number>> {
  const records = await readStore();
  const counts: Record<string, number> = {};
  for (const r of records) {
    counts[r.siteSlug] = (counts[r.siteSlug] || 0) + 1;
  }
  return counts;
}

export async function removeSubscriber(id: string): Promise<boolean> {
  const records = await readStore();
  const next = records.filter((r) => r.id !== id);
  if (next.length === records.length) return false;
  await writeStore(next);
  return true;
}

export async function subscribeMember(params: {
  site: SiteConfig;
  email: string;
  name?: string;
  source?: string;
}): Promise<SubscribeOutcome> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.name?.trim() || undefined;
  const cleanSource = params.source?.trim() || 'redirect-portal';
  const useMailchimp = isMailchimpConfigured(params.site);

  let mailchimpStatus: SubscribeResultStatus = 'subscribed';

  if (useMailchimp) {
    const listId =
      params.site.mailchimpListId?.trim() || process.env.MAILCHIMP_LIST_ID!.trim();

    mailchimp.setConfig({
      apiKey: process.env.MAILCHIMP_API_KEY!.trim(),
      server: process.env.MAILCHIMP_API_SERVER!.trim(),
    });

    try {
      await mailchimp.lists.addListMember(listId, {
        email_address: normalizedEmail,
        status: 'subscribed',
        merge_fields: cleanName ? { FNAME: cleanName } : undefined,
        tags: [params.site.mailchimpTag],
      });
    } catch (err: unknown) {
      const mcErr = err as {
        status?: number;
        response?: { body?: { title?: string; detail?: string } };
      };
      const title = mcErr?.response?.body?.title;
      if (title === 'Member Exists' || mcErr?.status === 400) {
        if (title === 'Member Exists') {
          mailchimpStatus = 'already_subscribed';
        } else {
          throw new Error(
            mcErr?.response?.body?.detail || 'Requête refusée par Mailchimp.',
          );
        }
      } else {
        throw new Error('Service Mailchimp temporairement indisponible.');
      }
    }
  }

  const records = await readStore();
  const existing = records.find(
    (r) => r.siteSlug === params.site.slug && r.email === normalizedEmail,
  );

  if (existing) {
    return {
      status: 'already_subscribed',
      subscriber: existing,
      message: `${normalizedEmail} est déjà abonné à ${params.site.name}.`,
      storageMode: useMailchimp ? 'mailchimp' : 'local',
    };
  }

  const record: SubscriberRecord = {
    id: crypto.randomUUID(),
    siteSlug: params.site.slug,
    siteName: params.site.name,
    email: normalizedEmail,
    name: cleanName,
    source: cleanSource,
    status: 'subscribed',
    backend: useMailchimp ? 'mailchimp' : 'local',
    createdAt: new Date().toISOString(),
  };

  records.unshift(record);
  await writeStore(records);

  if (useMailchimp && mailchimpStatus === 'already_subscribed') {
    return {
      status: 'already_subscribed',
      subscriber: record,
      message: `${normalizedEmail} est déjà abonné à ${params.site.name}.`,
      storageMode: 'mailchimp',
    };
  }

  return {
    status: 'subscribed',
    subscriber: record,
    message: `Inscription confirmée à ${params.site.name}.`,
    storageMode: useMailchimp ? 'mailchimp' : 'local',
  };
}
