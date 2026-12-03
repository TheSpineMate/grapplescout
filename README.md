# GrappleScout : comparateur de prix JJB (Gi et No-Gi)

Site comparateur de prix pour kimonos de JJB, rashguards, shorts de grappling, spats et ceintures.
Marché international (site en anglais, prix convertis en USD, EUR, GBP, CAD et AUD).

## Comment ça marche

1. `scripts/fetch-prices.mjs` télécharge chaque jour le catalogue public des boutiques listées dans `data/stores.json` (72 aujourd'hui),
   garde les vrais prix, le stock et les tailles, et regroupe le même modèle vendu
   par plusieurs boutiques. Résultat : `data/catalog.json` et l'historique `data/price-history.json`.
2. `scripts/build.mjs` génère le site statique dans `dist/` :
   - pages catégories avec filtres (taille, couleur, marque, prix, grammage, IBJJF…) ;
   - une fiche par produit avec le tableau des prix par boutique ;
   - seules les fiches vendues par au moins deux boutiques sont proposées à Google (les autres sont en « noindex ») ;
   - des centaines de pages ciblées (« White BJJ Gi in Size A2 », « Women's Long Sleeve Rash Guards »…),
     générées seulement quand au moins 6 vrais produits correspondent ;
   - guides d'achat, page des promos, pages marques, `sitemap.xml`, `robots.txt` et `llms.txt` (pour ChatGPT et les autres IA).

## Commandes

```powershell
npm run update   # récupère les prix du jour puis reconstruit le site
npm run build    # reconstruit le site sans retélécharger les prix
npm run serve    # aperçu local sur http://localhost:4321
```

Aucune dépendance à installer : il faut seulement Node.js 20 ou plus récent.

## Affiliation

Tous les liens « View deal » pointent directement vers la boutique. Quand un programme t'accepte,
colle ton modèle de lien dans `data/affiliates.json` (champ `linkTemplate`), puis lance `npm run build`.
Exemple : `"{url}?ref=TON_CODE"`.

Ordre conseillé pour postuler (`priority` dans le fichier) :

1. **Tatami** (Refersion), **XMartial** (GoAffPro) et **Elite Sports** (UpPromote, 10 %, cookie 60 jours) :
   programmes intégrés à leur boutique, en général validés vite.
2. **Gold BJJ**, **Progress**, **Kingz** (Rakuten / Social Snowball) et **Fuji**.
3. Les autres : Sanabul via Awin, Budovideos via FlexOffers, programmes ambassadeurs.

La plupart des programmes demandent un site en ligne avec du contenu : mets le site en ligne avant de postuler.

## Mise à jour automatique

`.github/workflows/daily-update.yml` relance `npm run update` chaque jour à 5 h UTC et publie le site
sur GitHub Pages. Il suffit de pousser le dossier sur GitHub et d'activer Pages (source : GitHub Actions).

## Ajouter une boutique

Ajoute une ligne dans `data/stores.json`. La boutique doit être sur Shopify, avec `https://domaine/products.json` accessible.
