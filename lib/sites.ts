export interface SiteConfig {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  frequency: string;
  badgeLabel: string;
  mailchimpListId?: string;
  mailchimpTag: string;
  allowedOrigins: string[];
  defaultReturnUrl?: string;
}

const DEFAULT_SITES: SiteConfig[] = [
  {
    slug: 'feeds',
    name: 'NewsFeeds',
    tagline: 'Édition hebdomadaire des dépêches',
    description:
      'Recevez chaque semaine la sélection éditoriale des rubriques Technologie, Économie et Sciences de NewsFeeds.',
    frequency: 'Hebdomadaire · Lundi matin',
    badgeLabel: 'Média',
    mailchimpTag: 'site:feeds',
    allowedOrigins: [
      'http://127.0.0.1:5175',
      'http://localhost:5175',
      'http://127.0.0.1:5173',
      'http://localhost:5173',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ],
    defaultReturnUrl: 'http://127.0.0.1:5175/',
  },
  {
    slug: 'armurerie',
    name: 'Armurerie 3D ENSPD',
    tagline: 'Nouveaux modèles 3D & fiches techniques',
    description:
      'Soyez alerté dès la publication de nouveaux assemblages GLB/GLTF, éclatés mécaniques et mises à jour du catalogue ENSPD.',
    frequency: 'Bimensuelle · Nouvelles fiches',
    badgeLabel: 'Catalogue 3D',
    mailchimpTag: 'site:armurerie',
    allowedOrigins: [
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5174',
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ],
    defaultReturnUrl: 'http://127.0.0.1:5174/',
  },
  {
    slug: 'general',
    name: 'Dispatch Principal',
    tagline: 'Annonces transversales & nouveaux projets',
    description:
      'La lettre générale regroupant les sorties majeures, notes d’ingénierie et nouveaux services web de votre écosystème.',
    frequency: 'Mensuelle · Synthèse',
    badgeLabel: 'Portail',
    mailchimpTag: 'site:general',
    allowedOrigins: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3005',
      'http://127.0.0.1:3005',
    ],
  },
];

function parseCustomSites(): SiteConfig[] {
  const raw = process.env.NEWSLETTER_SITES_JSON?.trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SiteConfig =>
        Boolean(item) &&
        typeof item.slug === 'string' &&
        typeof item.name === 'string' &&
        Array.isArray(item.allowedOrigins),
    );
  } catch (err) {
    console.warn('NEWSLETTER_SITES_JSON invalide, configuration par défaut utilisée:', err);
    return [];
  }
}

export function getAllSites(): SiteConfig[] {
  const custom = parseCustomSites();
  if (custom.length === 0) return DEFAULT_SITES;

  const bySlug = new Map<string, SiteConfig>();
  for (const s of DEFAULT_SITES) bySlug.set(s.slug, s);
  for (const s of custom) bySlug.set(s.slug, s);
  return Array.from(bySlug.values());
}

export function getSiteBySlug(slug: string | null | undefined): SiteConfig | null {
  if (!slug) return null;
  const normalized = slug.trim().toLowerCase();
  return getAllSites().find((s) => s.slug === normalized) ?? null;
}

export function isOriginAllowed(
  origin: string | null | undefined,
  site: SiteConfig | null,
  hubOrigin?: string,
): boolean {
  if (!origin) return false;
  if (hubOrigin && origin === hubOrigin) return true;
  if (site && site.allowedOrigins.includes(origin)) return true;

  // En développement local, autoriser les ports de test localhost / 127.0.0.1
  if (process.env.NODE_ENV !== 'production') {
    try {
      const parsed = new URL(origin);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}
