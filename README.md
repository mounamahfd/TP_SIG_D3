# TP : Cartographie, visualisation géospatiale et data storytelling avec D3.js

« Où sont les opportunités ? Emploi, éducation, compétences et inégalités géographiques en Mauritanie. »
M2 Data Engineering & Machine Learning, cours *Data storytelling* (2026–2027). Durée : 3 heures.

L'énoncé complet est **`TP_SIG_D3.pdf`**. Ce fichier explique seulement comment ouvrir et lancer le TP.

## Ce qu'il faut

- Un navigateur récent (Chrome, Edge ou Firefox) et sa console (F12).
- VS Code avec l'extension **Live Server** (comme au TD 3), **ou** Python 3 pour lancer un petit serveur.
- Python 3 pour l'outil d'audit des jointures (`tools/audit_join.py`, bibliothèque standard uniquement).
- Pas besoin d'internet : D3.js 7.9.0 est fourni dans `lib/`.

## Rendre son travail

1. Créez votre dépôt GitHub à partir de celui-ci (bouton *Use this template* s'il est proposé), ou créez un dépôt vide et envoyez-y tout le dossier.
2. Travaillez dans `starter/`, rédigez `rapport.md`, rangez vos captures dans `captures/`.
3. Avant la fin de la séance, collez **en commentaire** de la remise le **lien de votre dépôt GitHub** (code et captures). Dans les 48 heures, remettez le **PDF** `rapport_NOM.pdf` (rapport et captures). Détail : section 10 de l'énoncé.
4. Bonus E : déployez avec GitHub Pages (*Settings, Pages*).

## Lancer le TP

Les pages lisent des fichiers dans `data/`. Ouvertes par un double-clic (adresse `file://`), le navigateur bloque ces lectures : **il faut un serveur local, lancé à la racine du dossier `TP_SIG_D3`**.

Avec Python :

```
cd TP_SIG_D3
python -m http.server 8000        # Windows : py -m http.server 8000
```

Puis, dans le navigateur :

| Page | Adresse |
|---|---|
| Votre carte (partie 1) | http://localhost:8000/starter/partie1.html |
| Votre récit (partie 2) | http://localhost:8000/starter/partie2.html |
| Bonus A, B, D | http://localhost:8000/starter/bonus.html |
| Bonus C (récit guidé) | http://localhost:8000/starter/recit_guide.html |

Avec Live Server : ouvrez le **dossier** `TP_SIG_D3` dans VS Code, cliquez sur *Go Live* et remplacez `8000` par le port affiché (souvent `5500`).

Audit des jointures, dans un terminal à la racine :

```
python tools/audit_join.py
python tools/audit_join.py --table-de-correspondance starter/table_correspondance.csv
```

## Structure

```
TP_SIG_D3/
├── TP_SIG_D3.pdf                  énoncé
├── starter/                       votre point de départ : partie1.* et partie2.*
├── data/
│   ├── DATA_DICTIONARY.md         sources, années, définitions, unités : à lire d'abord
│   ├── dataset.csv                recensement 2023 (RGPH), par wilaya
│   ├── geographic_data.geojson    limites des 15 wilayas (WGS 84, RFC 7946)
│   ├── eds_2019_2021_regions.csv  enquête EDS 2019-2021, par région d'enquête
│   ├── bac_2025_2026_wilaya.csv   résultats du bac, par wilaya et par année
│   ├── etablissements_enseignement_osm.geojson   établissements OpenStreetMap
│   ├── bonus/                     fichier du bonus D
│   ├── interim/                   agrégat intermédiaire du bac
│   └── raw/                       fichiers bruts téléchargés (sources)
├── lib/                           d3.v7.9.0.min.js, jenks.js, geo_utils.js
├── tools/                         audit_join.py (audit des jointures)
├── scripts/aggregate_bac.py       agrégation du bac (fichiers individuels non distribués)
└── resources/useful_links.md      liens vérifiés
```

## Sources des données

Détails, URL, licences et définitions : `data/DATA_DICTIONARY.md`.

- **Recensement 2023** : ANSADE, RGPH 2023, « Indicateurs démographiques et socioéconomiques niveau Wilayas ».
- **Limites** : COD-AB Mauritanie v03, ANSADE / OCHA, via HDX (CC BY-IGO).
- **EDS 2019-2021** : Enquête démographique et de santé, indicateurs régionaux lus avec l'API du DHS Program.
- **Bac 2025-2026** : dépôt public `binorassocies/rimdata` (GPL-3.0), agrégé par wilaya.
- **Établissements d'enseignement** : © contributeurs OpenStreetMap (ODbL), export HOT via HDX.
- **Bonus D** : population 2022 projetée, HDX COD-PS (CC BY-IGO).
- **Chiffres nationaux de comparaison** (`data/raw/`) : ANSADE (enquête emploi T3 2026), ILOSTAT, Banque mondiale.

Toutes les valeurs sont réelles. Aucune donnée n'est synthétique ou estimée par l'équipe pédagogique.

## Journal IA (usage de l'IA dans ce TP)
Je l'ai utilisé comme un outil pour accelerer le travail : ecrire du code D3, proposer des formulations, repérer des erreurs. J'ai relu et compris chaque partie. J'ai verifie chaque chiffre contre les fichiers et contre `tools/audit_join.py`, et j'ai corrige ou rejeté plusieurs propositions (voir le tableau).

| Tâche | Outil | Demande (résumée) | Ce que j'ai gardé | Comment je l'ai vérifié | Modifié ou rejeté, et pourquoi |
|---|---|---|---|---|---|
| 0 à 2.5 (ensemble) | Claude Code | « Fais le TP » à partir de l'énoncé et des fichiers | Le code des deux pages, `commun.js`, la table de correspondance, ce rapport | Pages ouvertes avec le serveur local, sans erreur dans la console ; audit relancé avec la table (15 / 15, 0 sans donnée) ; comptes OSM identiques à l'audit (589 + 67) ; chômage recalculé égal au fichier (écart ≤ 0,005) | Voir les lignes suivantes |
| 1.6 | Claude Code | Titre de la carte | Le titre actuel | Valeurs relues dans `dataset.csv` | **Rejeté :** une première version disait « les onze autres restent entre 29 et 38 % », alors qu'Adrar est à 28,6 %. Remplacé par « sous 38 % » |
| 1.5 | Claude Code | Choix de la classification | Seuils ronds = Jenks | La console compte 0 wilaya qui change de classe entre Jenks et les seuils ronds | **Rejeté :** les quantiles, qui séparent Guidimagha et Hodh Chargui (0,08 point d'écart) |
| 1.6 | Claude Code | Étiquettes de la carte | Étiquettes directes, avec un trait de rappel pour Nouadhibou | Captures relues | **Modifié :** l'étiquette de Nouadhibou débordait sur Inchiri, et un trait pointillé reliant le carton traversait la carte (supprimé) |
| 2.5 | Claude Code | Annotations du nuage | Annotations « Sud-est » et « Inchiri » | Chiffres relus dans le fichier | **Modifié :** l'annotation du sud-est cachait les points de Brakna, Gorgol et Trarza ; elle a été déplacée |
| Bonus A, B, D | Claude Code | « Fais la partie bonus » | `bonus.html`, `bonus.js`, `correspondance_eds.csv` | Console (14 régions EDS → 15 wilayas, 0 sans valeur ; 589 + 67 = 656 points) ; captures relues | **Modifié :** le rectangle du zoom D1 était tracé dans le mauvais sens et remplissait tout ; l'étiquette blanche de la région fusionnée était illisible ; le nuage B était coupé à droite dans sa colonne |
| Bonus C2-C3 | Claude Code | Récit guidé (scrollytelling) | `recit_guide.html`, `recit_guide.js` | Captures ordinateur (étapes 2 et 4) et téléphone (étape 3) | **Modifié :** sur téléphone, le texte de l'étape active restait caché sous la visualisation collée ; le défilement place maintenant le texte juste en dessous |

**Fonctions clés, en deux lignes chacune :**

- **`joindre`** compare les noms dans les deux sens avec des `Set`, convertit les 4 noms par la table de correspondance et met `Total` à part. Elle fait une jointure à gauche avec `d3.group`, puis s'arrête avec un message si un polygone est sans donnée ou si une clé est en double.
- **`jointureSpatiale`** cherche pour chaque point le polygone qui le contient (`d3.geoContains`) après rembobinage des anneaux. Elle compte les établissements et les universités par wilaya, et garde à part les points hors wilaya au lieu de les perdre.
- **Les échelles :** `scaleThreshold` range une valeur dans la classe i si seuil[i−1] ≤ x < seuil[i], `scaleQuantile` met 3 wilayas par classe, `scaleQuantize` coupe [min, max] en 5 tranches égales. `scaleSqrt` donne des cercles dont l'**aire** est proportionnelle à l'effectif.
- **La projection :** `d3.geoEqualEarth().fitExtent(...)` est une projection à aires égales, cadrée automatiquement sur les polygones. Une seconde projection cadrée sur les trois wilayas de Nouakchott dessine le carton.
- **Les événements :** `changer` est la seule fonction qui modifie l'état ; `mettreAJour` est la seule qui le lit et redessine la carte, les barres et le nuage. Survol et focus montrent l'infobulle ; clic, tap et Entrée sélectionnent.

> **Ce que je retiens :** l'IA fait gagner du temps sur l'écriture du code, mais les choix (indicateur, classification, thèse, recommandation) et les vérifications restent les miens : chaque affirmation du rapport peut être retrouvée dans les fichiers de `data/`.
