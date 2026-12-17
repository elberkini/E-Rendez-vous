# Portail de prise de rendez-vous — Commune urbaine de Guercif

Application web statique en HTML, CSS et JavaScript pour consulter les services municipaux et réserver des créneaux. Supabase fournit l’authentification, la base PostgreSQL, les règles d’accès et les fonctions métier.

L’interface est principalement en arabe et propose une traduction française. Le site ne contient pas de serveur applicatif Node.js : Node est utilisé pour les tests, ESLint et GitHub Actions.

## Fonctionnalités

- **Accueil et services** : présentation du portail et distinction entre services avec réservation et accès direct.
- **Réservation publique** : sélection du service, de la date et d’un créneau; vérification du nom et du CIN; création d’un ticket consultable et imprimable.
- **Disponibilités** : jours et horaires de travail configurables; capacité par créneau (5 par défaut, de 1 à 100).
- **Espace agent** : consultation des rendez-vous du jour de son service, recherche, filtrage par statut et enregistrement des présences.
- **Administration** : statistiques, gestion des services et des créneaux, gestion des comptes agents et des rôles.
- **Inscription agent** : la page existe, mais l’inscription publique est désactivée; les comptes sont créés par l’administration.
- **Langues** : arabe et français; la préférence est mémorisée dans le navigateur.

### Statuts et règles de réservation

- Une réservation réussie reçoit un numéro de ticket et un secret de consultation.
- La fonction PostgreSQL `book_appointment` réserve le créneau dans une transaction et utilise un verrou consultatif pour éviter les dépassements de capacité en cas de demandes simultanées.
- Une réservation confirmée passe à `late` après 20 minutes de retard.
- Les réservations `confirmed` ou `late` passent à `cancelled` après une heure; les statuts sont mis à jour par une tâche `pg_cron` planifiée chaque minute.
- Les agents ne voient que les rendez-vous de leur service pour la journée courante. Le CIN est masqué dans les vues qui le permettent.

## Structure du dépôt

```text
.
├── .github/workflows/ci.yml       # CI sur push et pull request
├── appointment-booking/
│   └── appointment-booking/
│       ├── index.html             # Accueil
│       ├── services.html          # Liste des services
│       ├── booking.html           # Formulaire de réservation
│       ├── ticket.html            # Consultation et impression du ticket
│       ├── staff-login.html       # Connexion agents et administrateurs
│       ├── staff-signup.html      # Inscription désactivée
│       ├── staff.html             # Espace agent
│       ├── admin.html             # Tableau de bord administrateur
│       ├── css/style.css
│       ├── assets/                # Images du site
│       ├── js/
│       │   ├── i18n.js
│       │   ├── supabaseClient.js
│       │   ├── services.js
│       │   ├── booking.js
│       │   ├── ticket.js
│       │   ├── auth.js
│       │   ├── staff.js
│       │   ├── staff-signup.js
│       │   └── admin.js
│       ├── tests/                 # Tests Node.js et jsdom
│       ├── schema.sql             # Schéma, fonctions, RLS et données initiales
│       └── security-hardening.sql # Migration de sécurité et planification pg_cron
├── eslint.config.mjs
├── package.json
├── package-lock.json
└── README.md
```

## Prérequis

- Node.js compatible avec les dépendances du projet (Node 22 récent ou Node 24).
- npm.
- Un projet Supabase avec PostgreSQL et l’extension `pg_cron` disponible pour les changements automatiques de statut.
- Python 3 uniquement si vous utilisez le serveur HTTP local indiqué ci-dessous.

## Installation et lancement local

À la racine du dépôt :

```sh
npm ci
npm test
npm run lint
```

Pour ouvrir le site localement depuis PowerShell ou un terminal :

```sh
python -m http.server 8000 --directory appointment-booking/appointment-booking
```

Ouvrez ensuite <http://localhost:8000>. Si `python` n’est pas reconnu sous Windows, essayez `py -m http.server 8000 --directory appointment-booking/appointment-booking`.

Le site dépend du CDN Supabase et de Google Fonts; une connexion Internet est nécessaire pour ces ressources. Les tests, eux, utilisent des réponses Supabase simulées et ne nécessitent pas de compte ni de secrets Supabase.

## Configuration Supabase

### Base de données

Pour une nouvelle base :

1. Créez un projet Supabase.
2. Dans **SQL Editor**, exécutez `appointment-booking/appointment-booking/schema.sql` pour créer les tables, les fonctions RPC, les règles RLS, les services initiaux et les premiers créneaux.
3. Exécutez une fois `appointment-booking/appointment-booking/security-hardening.sql` après le schéma. Ce script applique les protections renforcées et programme la mise à jour des statuts avec `pg_cron`.
4. Vérifiez dans Supabase que `pg_cron` est disponible et que le job `update-booking-statuses` a été créé.

Pour une base existante, faites une sauvegarde et examinez le script avant de l’exécuter. `security-hardening.sql` est une migration conçue pour conserver les données existantes; ne relancez pas `schema.sql` sans vérifier les effets, car il contient aussi des insertions de données initiales.

### Comptes agents et administrateurs

L’inscription publique est désactivée. Créez d’abord un utilisateur dans **Supabase → Authentication → Users**, puis associez son UUID à une ligne de `public.staff`.

Pour le premier administrateur, une personne ayant accès au SQL Editor doit créer la première ligne `super_admin`, en remplaçant les valeurs d’exemple :

```sql
insert into public.staff (id, full_name, role, service_id, is_active)
values ('<AUTH_USER_UUID>', '<NOM_ADMIN>', 'super_admin', null, true);
```

Une fois connecté à `admin.html`, le super administrateur peut gérer les autres agents et services.

### Configuration du client

`appointment-booking/appointment-booking/js/supabaseClient.js` contient l’URL du projet et sa clé publique Supabase `anon`. Remplacez-les par les valeurs de votre projet avant de publier le site.

La clé `anon` est utilisée côté navigateur et ne doit pas être considérée comme un secret. L’accès aux données doit rester protégé par les politiques RLS. **Ne placez jamais une clé `service_role`, un mot de passe de base de données ou un autre secret serveur dans les fichiers HTML/JavaScript.** Le workflow CI n’a pas besoin de secrets Supabase.

## Base de données et sécurité

Les principales tables sont :

- `services` : services municipaux, horaires, jours ouvrés et mode d’accès.
- `slots` : heures et capacité par service.
- `bookings` : rendez-vous, informations de contact, statut et données de ticket.
- `staff` : utilisateurs Supabase, rôle, service associé et activation.

Les opérations principales passent par des fonctions RPC : `get_available_slots`, `book_appointment`, `get_ticket`, `get_staff_context`, `get_staff_bookings_today` et `check_in_booking`. Les règles RLS limitent les agents à leur service et réservent la gestion à `super_admin`. Les écritures publiques de réservations se font par RPC plutôt que par accès direct à la table.

Les numéros de ticket ne suffisent pas seuls pour consulter un rendez-vous : le secret du ticket est aussi requis. Le CIN est une donnée personnelle; protégez l’accès au projet Supabase et aux sauvegardes.

## Tests, lint et intégration continue

- `npm test` lance les tests Node.js avec jsdom : fonctions métier côté interface, validation, rendu, erreurs, syntaxe JavaScript et références locales des pages.
- `npm run lint` lance ESLint.
- `.github/workflows/ci.yml` exécute `npm ci`, ESLint et les tests à chaque `push` et `pull_request`, avec cache npm.

Ces tests ne contactent pas Supabase et ne sont pas des tests de bout en bout dans un navigateur. Aucun déploiement automatique n’est configuré : il faudra choisir un hébergeur et ajouter un workflow de déploiement séparément si nécessaire.
