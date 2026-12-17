# Newsletter Hub — Gestion Multi-Sites

Application Next.js 16 servant de **portail centralisé de souscription et de gestion de newsletters** pour plusieurs projets web (ex. `NewsFeeds`, `Armurerie 3D ENSPD`, etc.).

## Architecture

1. **Redirection depuis une application d'origine** :
   Redirigez l'utilisateur vers `/subscribe/<site>?returnUrl=<URL_ORIGINE>`.
2. **Traitement & retour sécurisé** :
   Le portail valide le `site` et l'URL de retour contre la liste blanche `allowedOrigins` (protection anti-Open Redirect), enregistre l'abonné via **Mailchimp** (tag par site) ou le **store local `.data/subscribers.json`** si Mailchimp n'est pas configuré, puis redirige l'utilisateur vers :
   `<returnUrl>?newsletter_status=subscribed|already_subscribed|cancelled&newsletter_site=<site>&newsletter_message=...`
   *(En mode `iframe` / `popup` avec `?mode=embed`, le Hub émet également un `postMessage` typé `{ type: 'newsletter:result', status, site, siteName, message }` vers l'origine autorisée).*
3. **API CORS-ready (`POST /api/subscribe`)** :
   Permet également aux applications autorisées d'inscrire un utilisateur directement par `fetch()`.

## Endpoints

- `/` — Console de gestion (projets enregistrés, snippets d'intégration, table des abonnés, export CSV, test de redirection en 1 clic).
- `/subscribe` et `/subscribe/[site]` — Portail d'inscription hébergé avec validation d'e-mail, gestion de `returnUrl` et retour automatique.
- `POST /api/subscribe` (`+ OPTIONS`) — Inscription multi-sites CORS-ready (`{ email, site, name?, returnUrl?, source? }`).
- `GET /api/sites` — Liste des sites configurés et compteurs d'abonnés.
- `GET / DELETE /api/subscribers` — Liste filtrée et désinscription.

## Installation & Lancement

```bash
npm install
cp .env.example .env.local   # Optionnel : clés Mailchimp & sites personnalisés
npm run dev
```

Sans fichier `.env.local`, le Hub fonctionne immédiatement avec les projets par défaut (`feeds`, `armurerie`, `general`) et le stockage local JSON (`.data/subscribers.json`).
