# Tes menus

Application web perso de planification de repas pour le foyer : recettes, planning de la semaine, liste de courses et batch cooking.

Tout fonctionne **sans API payante**. Une IA (Google Gemini, utilisable avec sa clé gratuite) peut être activée en option pour mieux lire les recettes et comprendre les demandes libres ; sans elle, l'appli utilise ses règles locales. L'import des recettes repose sur le JSON-LD `schema.org/Recipe`, l'analyse heuristique du HTML ou du texte, et l'OCR local pour les photos. Le planning et le batch cooking sont calculés par des algorithmes en code.

## Comptes et foyers

- Chaque compte appartient à un **foyer**. Les membres d'un foyer partagent les mêmes recettes, plannings et listes de courses ; les foyers sont isolés les uns des autres.
- Au premier lancement, l'inscription est ouverte pour créer **le premier compte** (et son foyer).
- Ensuite, l'inscription se fait uniquement **sur invitation**, depuis *Réglages → Mon foyer* :
  - **Inviter dans mon foyer** : la personne rejoint ton foyer (conjoint·e, colocataire) ;
  - **Inviter un nouveau foyer** : la personne obtient son propre espace, vide et séparé (ami·e, collègue). Elle pourra à son tour inviter les membres de son foyer.
- Les liens sont valables 7 jours et utilisables une seule fois.
- Mots de passe hachés (scrypt). Pas de récupération par e-mail : un mot de passe se change depuis *Réglages → Mon compte*.
- L'export JSON ne contient que les données du foyer de la personne connectée.

## Import de recettes

- **Lien** : la page est téléchargée par le serveur, puis la recette est lue dans les données structurées `schema.org/Recipe` (JSON-LD) présentes sur la plupart des sites. À défaut : microdonnées, puis titres « Ingrédients » / « Préparation » suivis de listes.
- **Photo** (livre, fiche papier, une ou plusieurs pages) : lecture du texte en local avec Tesseract (modèle français inclus, aucune API payante), redressement automatique des photos prises de côté, lignes lues avec peu de confiance signalées. Bien adapté aux recettes imprimées, peu fiable sur l'écriture manuscrite. La photo est conservée (≤ 1600 px) et visible depuis la fiche recette, uniquement par les membres du foyer.
- **Texte collé** (légende Instagram, e-mail…) : découpage par sections, ou à défaut ligne par ligne.
- Toujours suivi d'un **écran de relecture** : les champs incertains (tags proposés, conservation, quantités non reconnues…) sont encadrés en orange.
- Sur Android, une fois l'appli ajoutée à l'écran d'accueil, « Partager → Tes menus » depuis une page de recette lance l'import.
- Sécurité : seules les adresses publiques http(s) sont acceptées (pas d'accès au réseau interne du serveur), 12 s et 4 Mo maximum.

## Planning

- **Génération** (code déterministe, sans IA) : priorité aux recettes qui finissent le stock avant sa date ; le soir on cuisine pour plusieurs repas (réglage « portions par recette ») et le midi suivant mange les restes ; le premier midi est cuisiné pour le foyer. Pas de recette répétée sur la période, celles de la semaine précédente évitées, alternance viande / poisson / végé (d'après les tags), préférence pour les recettes qui partagent des ingrédients. Plusieurs tirages sont comparés et le meilleur est gardé.
- **Deux modes** à la création : *Automatique*, ou *Je remplis moi-même* (planning vide). En remplissant à la main, un dîner couvre automatiquement le midi suivant s'il est libre ; « Compléter les repas vides au hasard » ne remplit que les cases restantes. Depuis une fiche recette, « Ajouter au planning » la place sur un repas.
- **Contraintes** à la création : temps maximum par jour, recettes à inclure, uniquement des plats congelables, tags à éviter.
- **Édition** d'un repas : autre recette au hasard, choix dans la bibliothèque, échange avec un autre repas, restes d'un repas précédent, repas extérieur, portions ; « Tout relancer » pour la semaine entière.
- **Petit-déjeuner** (créneau « Matin », à activer dans *Réglages* ou à la création) : choisi parmi les recettes de type *Petit-déjeuner*, qui ne vont jamais au déjeuner ou au dîner. Un réglage « Un petit-déjeuner préparé couvre N jours » prépare une fournée pour plusieurs matins (ex. egg muffins pour 3 jours), les matins suivants en restes. Restes et échanges ne se mélangent pas entre petit-déjeuner et repas principaux.
- **Repas sans recette et notes** : un repas peut être un simple texte (« raclette », « chez les beaux-parents », case « pas à la maison »), et chaque repas peut porter une note (« 200 g de lieu et de pommes de terre »). Conservés par les échanges et les modèles ; un repas en texte libre n'ajoute rien aux courses.
- **Plusieurs semaines** : un nouveau planning démarre par défaut le lendemain de la fin du planning en cours, et deux plannings ne peuvent pas se chevaucher. « Préparer la suite » et les liens semaine précédente / suivante depuis un planning.
- **Historique** des plannings ; l'onglet Planning ouvre celui en cours.
- Les dates suivent le fuseau `APP_TIMEZONE` (défaut `Europe/Paris`).

## Liste de courses

- Calculée **en direct** depuis le planning (elle suit chaque changement) : ingrédients des repas cuisinés, mis à l'échelle des portions ; les repas « restes » et « extérieur » sont ignorés.
- **Conversions** : g/kg et ml/cl/l additionnés ; cuillères converties en grammes pour les ingrédients courants (sucre, farine, beurre…), en volume pour les liquides ; unités incompatibles affichées côte à côte (« 400 g + 2 boîtes »). Quantités arrondies vers le haut (on n'achète pas 1,5 oignon).
- **Par période** : « Du … au … » (ou « À partir d'aujourd'hui ») pour ne compter que les repas cuisinés ces jours-là, une course à la fois ; chaque période garde ses propres cases cochées et articles ajoutés. Les restes comptent le jour où le plat est cuisiné. La période peut déborder sur les plannings suivants (ex. samedi → mardi pour une course à cheval sur deux semaines) ; une période qui commence dans un planning suivant ouvre la liste de ce planning.
- Regroupée **par rayon**, cases à cocher partagées entre téléphones (rafraîchie au retour dans l'appli), articles ajoutés à la main, « déjà au placard » (cette semaine) ou « toujours au placard » (sel, poivre, eau par défaut), « Tout décocher », **partage / copie en texte**.

## Stock (frigo, congélateur, placards)

- Onglet **Stock** : ce qu'il y a à la maison, partagé par le foyer, avec la date inscrite sur l'emballage (facultative). Saisie rapide : emplacement, nom, quantité en texte libre (« 500 g », « un fond »), date avec raccourcis +3 j / +1 sem. / +1 mois / +6 mois.
- Trié par date et regroupé : **Date dépassée** (au frigo : à jeter ; au placard ou au congélateur, souvent une date de durabilité minimale, à vérifier), **À manger vite** (moins de 3 jours), *Plus tard*, *Sans date*. Filtre par emplacement.
- ✓ quand un article est fini, poubelle (ou « Tout jeter ») pour les dates dépassées ; toucher un article pour le modifier (quantité restante, date, note).
- **Que cuisiner ?** ouvre le vide-frigo pré-rempli avec le stock encore bon ; le vide-frigo propose aussi « + Tout mon stock ».
- **Liste de courses** : un ingrédient présent en stock en quantité suffisante reste affiché, barré, avec « Déjà en stock » ; s'il en manque, seule la différence est à acheter (« 200 g », il en faut 700 g en tout). Unités converties (g/kg, ml/cl/l, cuillères pour beurre, sucre…). Si la quantité en stock ne peut pas être comparée (« un fond », boîtes contre grammes, pas de quantité), la ligne reste à acheter avec un rappel « vérifie s'il en reste assez ». Les articles à la date dépassée ne comptent pas. Correspondance des noms prudente : « yaourts nature » ↔ « yaourt », mais pas « lait de coco » ↔ « lait ».
- **Tirage automatique du planning** : les recettes qui utilisent un article du stock dont la date tombe pendant le planning sont favorisées, et placées avant cette date (d'autant plus tôt qu'elle est proche).

## Batch cooking

- **Session** : 2 plats ou plus, choisis dans un planning (avec leurs portions et leurs jours de consommation) et/ou dans la bibliothèque.
- **Ordonnancement** (code, sans IA) : simulation d'une personne seule en cuisine. Les tâches actives (découper, faire revenir) occupent le cuisinier ; les cuissons longues, le four et les repos tournent en parallèle. Priorité à la chaîne la plus longue (les cuissons longues partent d'abord), four partagé à une seule température (2 plats max, préchauffage commun), 3 feux, découpes « propre avant sale » (légumes avant viande crue). Vérification qu'aucune étape n'est oubliée.
- **Fiche** : mise en place regroupée par ingrédient, ingrédients de la session, déroulé horodaté, durée batch vs séparée, conservation (frigo plafonné prudemment : poisson 2 j, viande 3 j, autres 4 j ; congélation des portions trop lointaines si le plat s'y prête, avec rappel de décongélation la veille ; alerte sinon), réchauffage et ordre de consommation. Imprimable.
- **Mode cuisine** : une étape à la fois en grand, minuteurs multiples qui continuent en arrière-plan (vibration + bip), écran maintenu allumé (Wake Lock), progression conservée.

## Sécurité et robustesse

- Mots de passe hachés (scrypt), cookie de session signé, inscription sur invitation, données isolées par foyer (vérifié par les tests).
- Connexion limitée à 10 essais par compte et 30 par IP sur 15 minutes ; inscriptions limitées par IP.
- Import par lien : adresses publiques uniquement (pas d'accès au réseau interne du serveur).
- Photos servies aux seuls membres du foyer ; les photos d'imports abandonnés sont supprimées après 24 h.
- CI GitHub Actions : types, tests, build et parcours de bout en bout à chaque push.

## IA (optionnelle) et vide-frigo

- **Activation** : variable `GEMINI_API_KEY` (clé Google AI Studio). Chaque foyer peut la couper dans *Réglages*, où **« Tester l'IA »** indique quel modèle répond avec la clé.
- **Modèles** : l'offre gratuite de Google ne couvre que certains modèles (« N/A » dans AI Studio = pas d'accès gratuit), et cela varie selon les projets et dans le temps. L'appli essaie donc plusieurs modèles dans l'ordre (`gemini-flash-latest`, `gemini-flash-lite-latest`, `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.0-flash`, `gemini-2.0-flash-lite`) et retient le premier qui répond. `GEMINI_MODEL` (liste séparée par des virgules) passe en tête de liste.
- **Ce que fait l'IA** : lecture des photos (y compris manuscrites, plusieurs pages), structuration des textes collés et des pages web sans données structurées (les pages avec JSON-LD restent lues sans IA), et **demande libre** au planning (« léger mardi, resto vendredi soir, pas de poisson ») traduite en contraintes pour l'algorithme.
- **Garde-fous** : réponses JSON validées (zod) avec un nouvel essai si invalides, champs incertains signalés à la relecture, contenu traité comme une donnée (pas comme des instructions), et **repli automatique sur les règles locales** si l'IA échoue (quota, panne).
- **Confidentialité** : avec l'IA, le contenu concerné (photo, texte, demande, titres des recettes pour le planning) est envoyé à Google ; sur l'offre gratuite, Google peut l'utiliser pour améliorer ses services.
- **Vide-frigo** (sans IA) : *Recettes → 🧊 Vide-frigo*, saisir ce qu'on a ; les recettes sont classées par pourcentage d'ingrédients disponibles, avec ce qui manque (basiques et « toujours au placard » considérés comme présents).

## Journal alimentaire et Claude (MCP)

- **Journal** (onglet *Journal*) : ce qu'on a réellement mangé, par jour et par créneau (petit-déj, déjeuner, collation, dîner, dessert), en texte libre avec estimation facultative des calories et des macronutriments (protéines, glucides, lipides). Un bouton par repas du planning pré-remplit la recette, 1 portion et l'estimation de l'appli. Totaux du jour comparés aux objectifs (2170 kcal / 140 g de protéines par défaut, objectifs de glucides et lipides facultatifs, tout est modifiable). Journal et objectifs sont **personnels** (par compte), pas partagés avec le foyer.
- **Poids et mensurations** (*Journal → Poids*, écran *Suivi*) : un relevé par jour (poids, tours de taille, hanches, poitrine, bras, cuisse, cou, % de masse grasse de la balance), tous facultatifs ; ressaisir un jour complète le relevé. Moyenne du poids sur 7 jours (lisse les variations d'eau), rythme en kg/semaine (régression sur 28 jours), évolution de chaque mensuration, poids cible facultatif. Courbes du poids et du tour de taille, historique.
- **Serveur MCP** sur `/mcp` (transport Streamable HTTP, sans état) pour que Claude lise le planning et les recettes et tienne le journal. Outils : `get_planned_meals`, `get_recipe` (ingrédients recalculés pour N portions, mêmes arrondis que l'appli), `search_recipes`, `create_recipe` (ajout à la bibliothèque, doublons de titre refusés), `update_recipe` (modification partielle d'une recette : seuls les champs fournis changent, ingrédients et étapes remplacés en bloc), `create_meal_plan` (tirage automatique avec contraintes et/ou repas choisis), `set_planned_meal` (recette, texte libre, repas extérieur, restes, portions, note, vider), `get_shopping_list` (courses d'une période, sur plusieurs plannings si besoin), `log_meal`, `update_meal_log`, `delete_meal_log`, `get_meal_log` (avec totaux par jour), `get_nutrition_targets`, `set_nutrition_targets`, `log_body_measurement`, `get_body_measurements` (relevés + tendances), `delete_body_measurement`, `get_stock`, `add_stock_items`, `update_stock_item`, `remove_stock_items`. Aucun outil ne supprime une recette ni un planning.
- **Ajout dans claude.ai** : Paramètres → Connecteurs → *Ajouter un connecteur personnalisé* → `https://<domaine>/mcp`. Claude ouvre la page de connexion de l'appli puis un écran d'autorisation. Les accès accordés se retirent dans *Réglages → Claude*.
- **Authentification** : OAuth 2.1 intégré (découverte `/.well-known/oauth-protected-resource` et `/.well-known/oauth-authorization-server`, enregistrement dynamique des clients, code + PKCE S256, jetons d'1 h renouvelables 90 jours avec rotation). Seuls des hachages SHA-256 des jetons sont stockés. Sans jeton valide, `/mcp` répond `401`.
- **Jeton statique** (optionnel, pour curl ou des scripts) : `MCP_TOKEN` (≥ 32 caractères aléatoires, ex. `openssl rand -base64 48`) + `MCP_TOKEN_EMAIL` (compte concerné), envoyé en `Authorization: Bearer …`. claude.ai n'en a pas besoin.
- **HTTPS obligatoire** en production (claude.ai appelle le serveur depuis Internet, pas de `localhost`). Derrière un proxy, l'adresse publique est déduite des en-têtes `X-Forwarded-*` ; sinon définir `PUBLIC_URL`.
- **Test local** : `npx @modelcontextprotocol/inspector`, URL `http://localhost:3000/mcp`, transport *Streamable HTTP* (le flux OAuth fonctionne aussi en local).

## Stack

Next.js 16 (App Router) + TypeScript, Drizzle ORM sur SQLite (`better-sqlite3`), Tailwind CSS 4, zod, Vitest.

## Développement

```bash
cp .env.example .env      # optionnel
npm install
npm run dev               # http://localhost:3000
```

Au premier lancement, l'appli propose de créer le premier compte. Les recettes d'exemple se chargent depuis *Réglages*.

Au démarrage, la base `data/app.db` est créée et les migrations (`drizzle/`) sont appliquées automatiquement.

| Commande | Rôle |
|---|---|
| `npm test` | Tests unitaires et d'intégration (Vitest, ~250 tests) |
| `npm run test:e2e` | Parcours complet dans Chromium (Playwright), après `npm run build` |
| `npm run lint` | Vérification TypeScript |
| `npm run db:generate` | Génère une migration après modification de `src/db/schema.ts` |
| `npm run db:seed` | Ajoute les recettes d'exemple aux foyers dont la bibliothèque est vide |

## Déploiement (Docker)

```bash
docker compose up -d --build
```

- La base SQLite et les images uploadées sont dans `./data` (volume monté).
- **Sauvegarde** : copier le dossier `data/`, ou utiliser *Réglages → Exporter toute la base (JSON)* (`/api/export`).
- Les recettes d'exemple peuvent être chargées depuis *Réglages*.

## Déploiement sur Railway

Le dépôt contient un `railway.json` : Railway construit le `Dockerfile` et vérifie `/api/health` (aussi disponible sur `/health`).

1. **New Project → Deploy from GitHub repo** → choisir ce dépôt.
2. **Variables** : aucune n'est obligatoire. `SESSION_SECRET` est optionnelle (sinon un secret est généré dans le volume).
3. **Volume** (indispensable, sinon la base est effacée à chaque déploiement) : clic droit sur le service → *Attach volume*, point de montage `/app/data`. L'appli détecte automatiquement le volume via `RAILWAY_VOLUME_MOUNT_PATH`.
4. **Settings → Networking → Generate Domain** pour obtenir l'URL publique.
5. Ouvrir l'URL et **créer le premier compte tout de suite** : tant qu'aucun compte n'existe, l'inscription est ouverte.

`/health` (et `/api/health`) indique aussi le commit déployé et la liste des outils MCP exposés, pour vérifier qu'une fusion est bien en production.

Le port (`PORT`) est fourni par Railway et le cookie de session passe automatiquement en `Secure` en HTTPS.

## Variables d'environnement

| Variable | Description |
|---|---|
| `SESSION_SECRET` | Secret de signature du cookie (optionnel, généré sinon) |
| `DATA_DIR` | Dossier des données (défaut : volume Railway, sinon `./data`) |
| `IMPORT_ALLOW_PRIVATE` | `1` autorise l'import depuis des adresses locales (tests uniquement, jamais en production) |
| `GEMINI_API_KEY` | Clé Google Gemini (optionnelle) : active l'IA |
| `GEMINI_MODEL` | Modèle(s) Gemini à essayer en premier, séparés par des virgules |
| `APP_TIMEZONE` | Fuseau horaire pour « aujourd'hui » (défaut `Europe/Paris`) |
| `COOKIE_SECURE` | Force `true`/`false` ; par défaut détecté selon HTTPS |
| `PUBLIC_URL` | Adresse publique (ex. `https://menus.example.com`) pour les métadonnées OAuth du serveur MCP ; déduite des en-têtes sinon |
| `MCP_TOKEN` / `MCP_TOKEN_EMAIL` | Jeton statique optionnel pour `/mcp` (≥ 32 caractères) et e-mail du compte pour lequel il agit |

## Avancement

1. ✅ Squelette Next.js + SQLite + schéma + comptes et foyers + Docker / Railway
2. ✅ CRUD recettes manuel + bibliothèque (recherche, filtres, portions)
3. ✅ Import par lien (JSON-LD, puis structure HTML) et par texte collé
4. ✅ Import par photo (OCR local Tesseract) + écran de relecture
5. ✅ Planning (génération + édition + historique)
6. ✅ Liste de courses (agrégation + conversion + rayons)
7. ✅ Batch cooking (fiche + mode cuisine)
8. ✅ Journal alimentaire + serveur MCP pour Claude
9. ⬜ Finitions mobile, tests
