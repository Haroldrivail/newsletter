import { NextResponse } from 'next/server';
import { getSiteBySlug, isOriginAllowed, type SiteConfig } from '@/lib/sites';
import { buildCallbackUrl, validateReturnUrl } from '@/lib/redirect';
import { subscribeMember } from '@/lib/subscribers';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function buildCorsHeaders(request: Request, site: SiteConfig | null): Record<string, string> {
  const origin = request.headers.get('origin');
  const hubOrigin = new URL(request.url).origin;
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };

  if (origin && isOriginAllowed(origin, site, hubOrigin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export async function OPTIONS(request: Request) {
  const siteParam = new URL(request.url).searchParams.get('site');
  const site = getSiteBySlug(siteParam);
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request, site),
  });
}

export async function POST(request: Request) {
  const hubOrigin = new URL(request.url).origin;

  let body: {
    email?: string;
    site?: string;
    name?: string;
    returnUrl?: string;
    source?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Corps JSON invalide.' },
      { status: 400 },
    );
  }

  const siteSlug = (body.site || 'general').trim().toLowerCase();
  const site = getSiteBySlug(siteSlug);
  const corsHeaders = buildCorsHeaders(request, site);

  if (!site) {
    return NextResponse.json(
      {
        ok: false,
        error: `Site inconnu : « ${siteSlug} ». Enregistrez ce projet dans la configuration du Hub.`,
      },
      { status: 400, headers: corsHeaders },
    );
  }

  const email = (body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { ok: false, error: 'Veuillez saisir une adresse e-mail valide.' },
      { status: 400, headers: corsHeaders },
    );
  }

  const returnCheck = validateReturnUrl(body.returnUrl, site, hubOrigin);

  try {
    const outcome = await subscribeMember({
      site,
      email,
      name: body.name,
      source: body.source,
    });

    const redirectUrl = returnCheck.safeUrl
      ? buildCallbackUrl(returnCheck.safeUrl, {
          status: outcome.status,
          site: site.slug,
          message: outcome.message,
        })
      : null;

    return NextResponse.json(
      {
        ok: true,
        status: outcome.status,
        site: site.slug,
        siteName: site.name,
        message: outcome.message,
        subscriber: outcome.subscriber,
        storageMode: outcome.storageMode,
        redirectUrl,
        returnUrlRejected: Boolean(body.returnUrl && !returnCheck.valid),
        returnUrlError: returnCheck.reason || null,
      },
      {
        status: outcome.status === 'subscribed' ? 201 : 200,
        headers: corsHeaders,
      },
    );
  } catch (err) {
    console.error('Erreur lors de l’inscription newsletter :', err);
    return NextResponse.json(
      {
        ok: false,
        error: (err as Error).message || 'Erreur lors de l’inscription.',
      },
      { status: 502, headers: corsHeaders },
    );
  }
}
