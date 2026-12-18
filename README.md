# Portail de prise de rendez-vous — Commune urbaine de Guercif

Application web statique (HTML, CSS et JavaScript natif) permettant aux citoyens de consulter les services municipaux et de réserver un créneau de rendez-vous. **Supabase** assure l’authentification, la base de données PostgreSQL, le contrôle d’accès (RLS) et les fonctions métier côté base.

L’interface est disponible en arabe (langue principale) et en français, avec mémorisation de la langue choisie dans le navigateur. Aucun serveur applicatif Node.js n’est requis en production : Node.js est utilisé uniquement pour les tests automatisés, le linting (ESLint) et l’intégration continue (GitHub Actions).

---

## Fonctionnalités

- **Accueil et services** : présentation du portail et distinction claire entre les services soumis à réservation et ceux accessibles directement.
- **Réservation publique** : choix du service, de la date et du créneau horaire ; vérification de l’identité (nom et CIN) ; génération d’un ticket consultable et imprimable.
- **Gestion des disponibilités** : configuration des jours et horaires ouvrés, ainsi que de la capacité par créneau (5 par défaut, modifiable de 1 à 100).
- **Espace agent** : consultation des rendez-vous du jour rattachés au service de l’agent, recherche, filtrage par statut et validation de présence (`check-in`).
- **Espace administratif** : accès depuis le bouton du hero de la page d’accueil ; statistiques, gestion des services et créneaux, des rôles et des comptes agents, ainsi que traitement des demandes d’activation.
- **Inscription agent** : le formulaire crée un utilisateur Supabase Auth ; le trigger SQL crée son profil `public.staff` en attente. Un super administrateur doit l’activer et l’affecter à un service avant l’accès à l’espace agent.
- **Confirmation e-mail** : si elle est exigée par la configuration Supabase, l’adresse doit être confirmée séparément de l’activation du profil staff.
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
├── .github/
│   └── workflows/
│       └── ci.yml                         # CI sur push et pull request
├── .gitignore
├── appointment-booking/
│   └── appointment-booking/
│       ├── index.html                     # Accueil et accès à la connexion staff/admin
│       ├── services.html                  # Catalogue des services
│       ├── booking.html                   # Formulaire de réservation
│       ├── ticket.html                    # Consultation et impression du ticket
│       ├── staff-login.html               # Connexion agents et administrateurs
│       ├── staff-signup.html              # Demande de création de compte agent
│       ├── staff.html                     # Tableau de bord agent
│       ├── admin.html                     # Tableau de bord super administrateur
│       ├── assets/
│       │   ├── hero.jpg
│       │   └── logo.jpg
│       ├── css/
│       │   └── style.css
│       ├── js/
│       │   ├── admin.js
│       │   ├── auth.js
│       │   ├── booking.js
│       │   ├── i18n.js
│       │   ├── services.js
│       │   ├── staff-signup.js
│       │   ├── staff.js
│       │   ├── supabaseClient.js
│       │   └── ticket.js
│       ├── tests/
│       │   ├── admin.test.js
│       │   ├── auth.test.js
│       │   ├── booking.test.js
│       │   ├── helpers.js
│       │   ├── misc.test.js
│       │   ├── services.test.js
│       │   ├── signup.test.js
│       │   ├── smoke.test.js
│       │   ├── staff.test.js
│       │   └── ticket.test.js
│       ├── schema.sql                     # Schéma initial, fonctions et politiques
│       ├── security-hardening.sql         # Durcissement et planification pg_cron
│       ├── serve.json                     # Option cleanUrls pour l’hébergement statique
│       └── signup-approval.sql            # Trigger et demandes d’activation agent
├── eslint.config.mjs
├── package.json
├── package-lock.json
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

### 2. Configuration Auth et URL

- Dans **Authentication → URL Configuration**, définir la `Site URL` et les URL de redirection autorisées pour le domaine de déploiement. Pour tester localement, autoriser également l’URL locale utilisée.
- Vérifier que le fournisseur **Email** est activé. Si la confirmation d’adresse est activée, l’utilisateur doit ouvrir le message de confirmation avant de pouvoir s’authentifier.
- Pour la production, configurer un fournisseur SMTP adapté et vérifier les limites d’envoi d’e-mails. Les limites par défaut peuvent empêcher l’envoi ou provoquer une réponse `429` si trop de tentatives sont effectuées.

### 3. Comptes agents et administrateurs

Les agents peuvent demander un compte depuis `staff-signup.html`. Après la création de l’utilisateur Auth, le trigger de `signup-approval.sql` ajoute automatiquement une ligne dans `public.staff` avec le rôle `staff`, sans service et inactive. Le super administrateur traite la demande dans l’onglet **Demandes d’activation** : il choisit un service qui exige une réservation et active le compte. La confirmation d’e-mail Auth, si elle est activée, est une étape distincte.

Pour créer manuellement un compte agent :

1. Dans **Authentication → Users**, choisir **Add user** et créer le compte. Si la confirmation d’e-mail est activée, confirmer l’adresse (ou utiliser **Auto Confirm User** si l’option est disponible et appropriée).
2. Si le trigger `on_auth_user_created_staff` est installé, il crée déjà la ligne `public.staff` en attente. Ne pas insérer une deuxième ligne pour le même UUID.
3. Pour activer directement l’agent, récupérer un UUID de service existant puis exécuter :

```sql
SELECT id, name
FROM public.services
WHERE is_active = true
  AND requires_booking = true;

UPDATE public.staff
SET full_name = '<NOM_AGENT>',
    service_id = '<SERVICE_UUID>'::uuid,
    is_active = true
WHERE id = '<AUTH_USER_UUID>'::uuid
  AND role = 'staff';
```

`<SERVICE_UUID>` doit être l’UUID retourné par la requête sur `public.services`, et non l’UUID de l’utilisateur. Si l’utilisateur Auth a été créé avant l’installation du trigger, vérifier d’abord si sa ligne `public.staff` existe ; le trigger ne crée des profils que pour les nouvelles lignes Auth.

Pour créer le premier compte `super_admin`, créer d’abord l’utilisateur dans **Authentication → Users**, puis promouvoir la ligne `public.staff` que le trigger a créée :

```sql
INSERT INTO public.staff (id, full_name, role, service_id, is_active)
VALUES ('<AUTH_USER_UUID>'::uuid, '<NOM_ADMIN>', 'super_admin', NULL, true)
ON CONFLICT (id) DO UPDATE
SET full_name = EXCLUDED.full_name,
    role = 'super_admin',
    service_id = NULL,
    is_active = true;
```

Le compte `super_admin` n’est rattaché à aucun service. Une fois connecté à `admin.html`, il peut gérer les agents, les services et les créneaux.

### 4. Configuration du client front-end

Mettre à jour l’URL du projet et la clé publique `anon` dans `appointment-booking/appointment-booking/js/supabaseClient.js` avant toute mise en ligne.

- La clé `anon` est publique côté navigateur et repose sur les politiques RLS pour restreindre l’accès aux données.
- Ne jamais exposer de clé `service_role`, mot de passe de base de données ou secret serveur dans le code HTML/JS ni dans le dépôt.
- Le pipeline CI ne requiert aucun secret Supabase.

### Dépannage des comptes

- **`429` sur `/auth/v1/signup`** : Supabase limite temporairement les requêtes ou l’envoi d’e-mails. Attendre avant de réessayer, éviter les soumissions répétées et vérifier les journaux Auth, les limites d’e-mail et la configuration SMTP. Vérifier aussi **Authentication → Users** pour savoir si l’utilisateur a déjà été créé.
- **E-mail non confirmé** : faire ouvrir le lien reçu par e-mail (y compris les courriers indésirables) ou renvoyer le message de confirmation depuis les outils Auth. L’activation de `public.staff.is_active` ne confirme pas l’adresse Auth.
- **Compte en attente dans l’application** : vérifier que la ligne existe dans `public.staff`, que `is_active` vaut `true` et que `service_id` correspond à un service existant. L’UUID utilisateur est celui de `auth.users`; l’UUID du service provient de `public.services`.
- **Aucune ligne `public.staff`** : vérifier que `signup-approval.sql` a été exécuté et que l’utilisateur Auth a été créé après l’installation du trigger. Pour les comptes Auth plus anciens, créer ou rattacher le profil staff manuellement.

## Architecture des données et sécurité

### Tables principales

- `services` : services municipaux, horaires, jours ouvrés et modalités d’accès.
- `slots` : créneaux horaires et capacités par service.
- `bookings` : rendez-vous, coordonnées, statuts et informations de ticket.
- `staff` : comptes liés à l’authentification Supabase, rôles, service affecté et statut actif.

### Fonctions RPC

`get_available_slots`, `book_appointment`, `get_ticket`, `get_staff_context`, `get_staff_bookings_today`, `check_in_booking` et `reject_pending_staff_signup`. `is_active_staff`, `is_super_admin`, `staff_service_id` et `update_booking_statuses` sont des fonctions internes utilisées par les politiques, les contrôles d’accès et la tâche `pg_cron`.

### Contrôle d’accès et confidentialité

Les politiques RLS restreignent les agents au périmètre de leur service et réservent l’administration au rôle `super_admin`. Les créations de réservations passent par RPC plutôt que par un accès direct en écriture sur la table.

La consultation d’un ticket exige à la fois son numéro et son secret. Le CIN constitue une donnée personnelle : l’accès au projet Supabase et aux sauvegardes doit être strictement contrôlé.

## Tests, qualité de code et CI

- `npm test` : exécute la suite de tests sous Node.js avec jsdom (logique front-end, validation, rendu, gestion d’erreurs, syntaxe JS et liens/références locaux).
- `npm run lint` : exécute ESLint selon `eslint.config.mjs`.
- `.github/workflows/ci.yml` : lance `npm ci`, `npm run lint` et `npm test` (avec cache npm) à chaque `push` et `pull_request`.

Les tests unitaires/DOM ne sollicitent pas une instance Supabase distante et ne remplacent pas des tests end-to-end navigateur. Aucun déploiement continu (CD) n’est inclus par défaut ; un workflow dédié peut être ajouté selon la plateforme d’hébergement choisie.
