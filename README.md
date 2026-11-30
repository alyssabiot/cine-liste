# Ciné-liste

Chacun sa liste de films à voir et vus, et un filtre « En commun avec… » pour retrouver les films que tu veux voir avec un ou plusieurs amis.

- **Stack** : Next.js 16 (App Router, Server Actions) · Supabase (Auth email / mot de passe, Postgres + RLS) · TMDB pour les films · Vercel pour l'hébergement.
- **Coût** : rien, avec les offres gratuites de Vercel (Hobby), Supabase (Free) et l'API TMDB (usage non commercial).

## Mise en route

### 1. Supabase

1. Crée un projet sur [supabase.com](https://supabase.com).
2. **SQL Editor** → sur un nouveau projet, exécute dans l'ordre les migrations `0001_init.sql`, `0002_usernames_and_instant_friendships.sql`, `0003_drop_display_name.sql` puis `0004_watched_with.sql`.
3. **Authentication → Sign In / Providers → Email** : laisse le fournisseur Email activé et **désactive « Confirm email »**. L'app n'envoie ainsi aucun email.
4. **Project Settings → API** : récupère l'URL du projet et la clé *publishable* (l'ancienne clé `anon` fonctionne aussi).

> **Comptes créés avec l'ancien lien magique** : ils n'ont pas de mot de passe. Définis-en un depuis le SQL Editor :
>
> ```sql
> update auth.users
> set encrypted_password = extensions.crypt('nouveau_mot_de_passe', extensions.gen_salt('bf'))
> where email = 'toi@exemple.com';
> ```

### 2. TMDB

Crée un compte sur [themoviedb.org](https://www.themoviedb.org) → Paramètres → API → demande une clé, puis copie le **jeton d'accès en lecture** (v4, commence par `eyJ…`).

### 3. En local

```bash
cp .env.example .env.local   # puis remplis les 3 valeurs
npm install
npm run dev                  # http://localhost:3000
```

### 4. Vercel

1. Pousse le dossier sur un dépôt GitHub.
2. Sur [vercel.com](https://vercel.com) → **Add New → Project** → importe le dépôt.
3. Ajoute les 4 variables d'environnement de `.env.example` (pour `CRON_SECRET`, une chaîne aléatoire : `openssl rand -hex 32`), puis **Deploy**.

## Utilisation

1. Crée un compte avec ton email et un mot de passe.
2. **Mon compte** (ton avatar en haut à droite) : choisis ton username et partage-le. Ajoute un ami en saisissant son username ; vous voyez alors immédiatement vos listes.
3. Ajoute des films depuis la recherche TMDB. Sur **Ma liste**, le menu « En commun avec… » ne garde que les films que toi et tous les amis cochés voulez voir.
4. Dans **Mon compte**, clique sur un ami pour voir sa liste à voir et ajouter ses films à la tienne.
5. Sur la fiche d'un film : où le voir en streaming en France, qui l'a aussi dans sa liste, « On l'a vu » avec une note sur 5 et les amis avec qui tu l'as vu.

## Modèle de données

| Table | Contenu |
|---|---|
| `profiles` | username unique et couleur d'avatar |
| `friendships` | une ligne par paire d'amis (`user_a < user_b`), créée à l'ajout d'un username |
| `movies` | cache des infos TMDB, partagé |
| `user_movies` | la liste de chacun : statut à voir / vu, note, date, amis avec qui il a été vu, commentaire perso |

Règles RLS : chacun modifie uniquement sa liste ; on lit sa liste et celles de ses amis.

## Bon à savoir

- Un projet Supabase gratuit est mis en pause après 7 jours sans activité. Un cron Vercel quotidien (`vercel.json` → `/api/keepalive`) interroge la base pour l'éviter ; il est visible et déclenchable à la main dans Vercel → **Settings → Cron Jobs**. Si le projet est quand même en pause, il se relance d'un clic depuis le tableau de bord Supabase.
- Les amis voient toute ta liste. Pour garder des films privés, ajouter une colonne `is_private` à `user_movies` et l'exclure dans la règle de lecture des amis.

## Arborescence

```
app/
  page.tsx            Ma liste (à voir) + filtre « En commun avec »
  vus/                Films vus, notes des amis, moyenne
  ajouter/            Recherche TMDB
  film/[id]/          Fiche film
  compte/             Profil, ajout d'amis par username, liste d'amis
  ami/[id]/           Liste à voir d'un ami, ajout de ses films à la mienne
  login/              Connexion / inscription email + mot de passe
  api/keepalive/      Requête quotidienne (Vercel Cron) contre la mise en pause Supabase
  actions.ts          Server Actions (liste, amis, auth)
components/           UI (tickets, avatars, menu de filtre)
lib/                  Clients Supabase, TMDB, helpers
proxy.ts              Rafraîchit la session et protège les pages
supabase/migrations/  Schéma SQL + RLS
```
