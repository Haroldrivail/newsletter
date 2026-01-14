# Newsletter Subscription App

Une application moderne de souscription à une newsletter construite avec Next.js et Mailchimp.

## Fonctionnalités
- Formulaire d'inscription à la newsletter
- Intégration avec l'API Mailchimp
- Interface utilisateur moderne avec Tailwind CSS et DaisyUI
- Notifications toast pour les retours utilisateur
- Design responsive (mobile-first)

## Technologies utilisées

- [Next.js 16](https://nextjs.org/) - Framework React
- [TypeScript](https://www.typescriptlang.org/) - Typage statique
- [Tailwind CSS](https://tailwindcss.com/) - Framework CSS utilitaire
- [DaisyUI](https://daisyui.com/) - Composants UI pour Tailwind
- [Mailchimp Marketing API](https://mailchimp.com/developer/) - Gestion des abonnés
- [React Toastify](https://fkhadra.github.io/react-toastify/) - Notifications

## Installation

1. **Cloner le projet**

   ```bash
   git clone "https://github.com/Haroldrivail/newsletter.git"
   cd newsletter
   ```

2. **Installer les dépendances**

   ```bash
   npm install
   ```

3. **Configurer les variables d'environnement**

   Créer un fichier `.env.local` à la racine du projet :

   ```env
   MAILCHIMP_API_KEY=votre_api_key
   MAILCHIMP_API_SERVER=usX
   MAILCHIMP_LIST_ID=votre_list_id
   ```

4. **Lancer le serveur de développement**

   ```bash
   npm run dev
   ```

5. Ouvrir [http://localhost:3000](http://localhost:3000) dans votre navigateur.

## Structure du projet

```
newsletter/
├── app/
│   ├── api/
│   │   └── subscribe/
│   │       └── route.ts    # API endpoint pour les souscriptions
│   ├── globals.css         # Styles globaux
│   ├── layout.tsx          # Layout principal
│   └── page.tsx            # Page d'accueil
├── public/
│   └── img.jpg             # Image de la newsletter
└── ...
```

## Configuration Mailchimp

1. Créer un compte sur [Mailchimp](https://mailchimp.com/)
2. Générer une clé API dans **Account > Extras > API keys**
3. Récupérer le serveur (Les 4 caractères après le tiret dans la clé API, ex: `us21`) depuis l'URL de votre compte
4. Créer une audience et récupérer son ID

## License

MIT
