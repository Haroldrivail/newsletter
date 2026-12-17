import type { SiteConfig } from './sites';
import { isOriginAllowed } from './sites';

export type CallbackStatus = 'subscribed' | 'already_subscribed' | 'cancelled' | 'error';

export interface ReturnUrlValidation {
  valid: boolean;
  safeUrl: string | null;
  origin: string | null;
  reason?: string;
}

export function validateReturnUrl(
  rawUrl: string | null | undefined,
  site: SiteConfig,
  hubOrigin?: string,
): ReturnUrlValidation {
  if (!rawUrl || !rawUrl.trim()) {
    return { valid: false, safeUrl: null, origin: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      valid: false,
      safeUrl: null,
      origin: null,
      reason: 'Format d’URL de retour invalide.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      safeUrl: null,
      origin: null,
      reason: 'Protocole non autorisé pour la redirection de retour.',
    };
  }

  const allowed =
    site.allowedOrigins.includes(parsed.origin) ||
    (Boolean(hubOrigin) && parsed.origin === hubOrigin);

  if (!allowed && !isOriginAllowed(parsed.origin, site, hubOrigin)) {
    return {
      valid: false,
      safeUrl: null,
      origin: parsed.origin,
      reason: `L’origine ${parsed.origin} n’est pas autorisée pour le site « ${site.name} ».`,
    };
  }

  // En production, isOriginAllowed suit strictement allowedOrigins/hubOrigin;
  // en dev aussi, si une URL externe non-locale (ex. evil.example) est fournie, elle est bloquée.
  if (!site.allowedOrigins.includes(parsed.origin) && parsed.origin !== hubOrigin) {
    if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return {
        valid: false,
        safeUrl: null,
        origin: parsed.origin,
        reason: `L’origine ${parsed.origin} n’est pas dans la liste blanche de « ${site.name} ».`,
      };
    }
  }

  return {
    valid: true,
    safeUrl: parsed.toString(),
    origin: parsed.origin,
  };
}

export function buildCallbackUrl(
  safeUrl: string,
  payload: {
    status: CallbackStatus;
    site: string;
    message?: string;
  },
): string {
  const url = new URL(safeUrl);
  url.searchParams.set('newsletter_status', payload.status);
  url.searchParams.set('newsletter_site', payload.site);
  if (payload.message) {
    url.searchParams.set('newsletter_message', payload.message);
  }
  return url.toString();
}
