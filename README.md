# Portail de prise de rendez-vous — Commune urbaine de Guercif

Application web statique (HTML, CSS et JavaScript natif) permettant aux citoyens de consulter les services municipaux et de réserver un créneau de rendez-vous. **Supabase** assure l’authentification, la base de données PostgreSQL, le contrôle d’accès (RLS) et les fonctions métier côté base.

L’interface est disponible en arabe (langue principale) et en français, avec mémorisation de la langue choisie dans le navigateur. Aucun serveur applicatif Node.js n’est requis en production : Node.js est utilisé uniquement pour les tests automatisés, le linting (ESLint) et l’intégration continue (GitHub Actions).

---

## Fonctionnalités

- **Accueil et services** : présentation du portail et distinction claire entre les services soumis à réservation et ceux accessibles directement.
- **Réservation publique** : choix du service, de la date et du créneau horaire ; vérification de l’identité (nom et CIN) ; génération d’un ticket consultable et imprimable.
- **Gestion des disponibilités** : configuration des jours et horaires ouvrés, ainsi que de la capacité par créneau (5 par défaut, modifiable de 1 à 100).
- **Espace agent** : consultation des rendez-vous du jour rattachés au service de l’agent, recherche, filtrage par statut et validation de présence (`check-in`).
- **Administration** : indicateurs/statistiques, gestion des services et des créneaux, gestion des comptes agents et des rôles.
- **Inscription agent** : un agent peut créer un compte; il reste inactif jusqu’à son activation et son rattachement à un service par le super administrateur.
- **Internationalisation (AR / FR)** : bascule arabe/français enregistrée localement dans le navigateur.

### Règles métier et cycle de vie des réservations

- Chaque réservation validée génère un **numéro de ticket** et un **secret de consultation** requis pour consulter le ticket.
- La fonction PostgreSQL `book_appointment` exécute la réservation dans une transaction et applique un verrou consultatif (`advisory lock`) afin d’éviter tout dépassement de capacité en cas d’accès concurrents.
- Une réservation confirmée passe automatiquement au statut `late` après 20 minutes de retard.
- Les réservations `confirmed` ou `late` passent à `cancelled` après une heure via une tâche `pg_cron` exécutée chaque minute.
- Les agents n’accèdent qu’aux rendez-vous de leur propre service pour la journée en cours, avec masquage du CIN lorsque les vues le prévoient.

---

## Structure du dépôt

```text
.
├── .github/workflows/ci.yml              # Pipeline CI (push et pull request)
├── appointment-booking/
│   └── appointment-booking/
│       ├── index.html                    # Page d’accueil
│       ├── services.html                 # Catalogue des services municipaux
│       ├── booking.html                  # Formulaire de réservation
│       ├── ticket.html                   # Consultation et impression du ticket
│       ├── staff-login.html              # Connexion agents et administrateurs
│       ├── staff-signup.html             # Demande publique de création de compte agent
│       ├── staff.html                    # Tableau de bord agent
│       ├── admin.html                    # Tableau de bord administrateur
│       ├── css/style.css                 # Feuille de styles principale
│       ├── assets/                       # Ressources visuelles
│       ├── js/
│       │   ├── i18n.js                   # Gestion des traductions AR / FR
│       │   ├── supabaseClient.js         # Initialisation du client Supabase
│       │   ├── services.js               # Logique d’affichage des services
│       │   ├── booking.js                # Logique de réservation et créneaux
│       │   ├── ticket.js                 # Consultation et impression de ticket
│       │   ├── auth.js                   # Authentification et contexte session
│       │   ├── staff.js                  # Gestion des rendez-vous côté agent
│       │   ├── staff-signup.js           # Comportement de la page inscription
│       │   └── admin.js                  # Gestion administrative
│       ├── tests/                        # Suite de tests unitaires et DOM (Node + jsdom)
│       ├── schema.sql                    # Schéma, RPC, RLS et données initiales
│       ├── security-hardening.sql        # Durcissement sécurité et job pg_cron
│       └── signup-approval.sql           # Création des profils agents en attente
├── eslint.config.mjs                     # Configuration ESLint (flat config)
├── package.json                          # Scripts et dépendances de développement/test
├── package-lock.json                     # Verrouillage des versions de dépendances
└── README.md
```

## Prérequis

- Node.js (version 22 LTS ou 24 recommandée) et npm.
- Un projet Supabase (PostgreSQL) avec prise en charge de `pg_cron` pour la mise à jour automatique des statuts.
- Un serveur web statique local pour la prévisualisation (par exemple l’extension Live Server dans VS Code ou `npx serve`).

## Installation et exécution locale

À la racine du dépôt :

```bash
npm ci
npm test
npm run lint
```

Pour lancer le portail en local sans serveur backend :

- **Avec VS Code** : ouvrir `appointment-booking/appointment-booking/index.html` via Live Server.
- **Avec Node / npx** :

```bash
npx serve appointment-booking/appointment-booking -l 8000
```

Ouvrez ensuite <http://localhost:8000>.

> **Note :** le chargement du SDK Supabase et des polices Google Fonts nécessite un accès Internet. Les tests automatisés utilisent des mocks/réponses simulées et s’exécutent hors ligne sans identifiants Supabase.

## Configuration Supabase

### 1. Initialisation de la base de données

**Nouvelle base de données :**

1. Créer un projet sur Supabase.
2. Ouvrir le SQL Editor et exécuter `appointment-booking/appointment-booking/schema.sql` (tables, fonctions RPC, politiques RLS, services initiaux et créneaux de départ).
3. Exécuter ensuite une seule fois `appointment-booking/appointment-booking/security-hardening.sql` afin d’appliquer les renforcements de sécurité et planifier la tâche `pg_cron`.
4. Exécuter `appointment-booking/appointment-booking/signup-approval.sql` pour autoriser les inscriptions en attente et créer le trigger d’approbation.
5. Vérifier que l’extension `pg_cron` est active et que le job `update-booking-statuses` est bien planifié.

**Base de données existante :**

Effectuer une sauvegarde complète et analyser les scripts avant exécution. `security-hardening.sql` est conçu pour préserver les données existantes ; éviter de réexécuter `schema.sql` sans contrôle préalable, car il inclut des insertions initiales.

### 2. Comptes agents et administrateurs

Les agents peuvent demander un compte depuis `staff-signup.html`. Le trigger créé par `signup-approval.sql` ajoute leur profil dans `public.staff` avec le rôle `staff`, sans service et inactif. Ils ne peuvent pas accéder à l’espace agent tant qu’un super administrateur ne les a pas activés et affectés à un service.

Pour créer manuellement un compte agent, créer son utilisateur dans **Supabase → Authentication → Users**, puis insérer une ligne correspondante dans `public.staff`.

Pour créer le premier compte `super_admin` depuis le SQL Editor :

```sql
insert into public.staff (id, full_name, role, service_id, is_active)
values ('<AUTH_USER_UUID>', '<NOM_ADMIN>', 'super_admin', null, true);
```

Une fois connecté à `admin.html`, le `super_admin` peut gérer les autres agents, rôles et services.

### 3. Configuration du client front-end

Mettre à jour l’URL du projet et la clé publique `anon` dans `appointment-booking/appointment-booking/js/supabaseClient.js` avant toute mise en ligne.

- La clé `anon` est publique côté navigateur et repose sur les politiques RLS pour restreindre l’accès aux données.
- Ne jamais exposer de clé `service_role`, mot de passe de base de données ou secret serveur dans le code HTML/JS ni dans le dépôt.
- Le pipeline CI ne requiert aucun secret Supabase.

## Architecture des données et sécurité

### Tables principales

- `services` : services municipaux, horaires, jours ouvrés et modalités d’accès.
- `slots` : créneaux horaires et capacités par service.
- `bookings` : rendez-vous, coordonnées, statuts et informations de ticket.
- `staff` : comptes liés à l’authentification Supabase, rôles, service affecté et statut actif.

### Fonctions RPC

`get_available_slots`, `book_appointment`, `get_ticket`, `get_staff_context`, `get_staff_bookings_today` et `check_in_booking`.

### Contrôle d’accès et confidentialité

Les politiques RLS restreignent les agents au périmètre de leur service et réservent l’administration au rôle `super_admin`. Les créations de réservations passent par RPC plutôt que par un accès direct en écriture sur la table.

La consultation d’un ticket exige à la fois son numéro et son secret. Le CIN constitue une donnée personnelle : l’accès au projet Supabase et aux sauvegardes doit être strictement contrôlé.

## Tests, qualité de code et CI

- `npm test` : exécute la suite de tests sous Node.js avec jsdom (logique front-end, validation, rendu, gestion d’erreurs, syntaxe JS et liens/références locaux).
- `npm run lint` : exécute ESLint selon `eslint.config.mjs`.
- `.github/workflows/ci.yml` : lance `npm ci`, `npm run lint` et `npm test` (avec cache npm) à chaque `push` et `pull_request`.

Les tests unitaires/DOM ne sollicitent pas une instance Supabase distante et ne remplacent pas des tests end-to-end navigateur. Aucun déploiement continu (CD) n’est inclus par défaut ; un workflow dédié peut être ajouté selon la plateforme d’hébergement choisie.
