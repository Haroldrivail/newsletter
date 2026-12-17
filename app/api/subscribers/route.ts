import { NextResponse } from 'next/server';
import { getStorageMode, listSubscribers, removeSubscriber } from '@/lib/subscribers';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const site = searchParams.get('site') || 'all';
  const q = (searchParams.get('q') || '').trim().toLowerCase();

  let subscribers = await listSubscribers(site);
  if (q) {
    subscribers = subscribers.filter(
      (s) =>
        s.email.toLowerCase().includes(q) ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        s.siteName.toLowerCase().includes(q),
    );
  }

  return NextResponse.json({
    subscribers,
    total: subscribers.length,
    storageMode: getStorageMode(),
  });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  let id = searchParams.get('id');

  if (!id) {
    try {
      const body = (await request.json()) as { id?: string };
      id = body.id || null;
    } catch {
      id = null;
    }
  }

  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'Identifiant abonné requis.' },
      { status: 400 },
    );
  }

  const removed = await removeSubscriber(id);
  if (!removed) {
    return NextResponse.json(
      { ok: false, error: 'Abonné introuvable.' },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true });
}
