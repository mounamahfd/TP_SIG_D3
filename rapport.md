# TP : Où sont les opportunités ?

Matricule : 22074  
Date : 5 décembre 2026  
Dépôt GitHub : <https://github.com/mounamahfd/TP_SIG_D3>  
Site déployé (bonus E) : <https://mounamahfd.github.io/TP_SIG_D3/>

## Captures

![Carte finale : seuils ronds, mêmes classes que Jenks](captures/carte.png)

![Autre classification : quantiles](captures/carte_methode2.png)

![Récit, ordinateur : deux wilayas sélectionnées et une infobulle](captures/recit_ordinateur.png)

![Récit, téléphone (375 px)](captures/recit_telephone.png)

Captures supplémentaires (tâche 2.4) : `captures/recit_effectifs.png` (bascule en effectifs) et `captures/recit_chomage_rural.png` (filtre « milieu rural » : hachures et avertissements).

## Ce que je remarque dans les données

1. **Les unités ne sont pas les mêmes d'une colonne à l'autre** dans `dataset.csv`. Les taux d'activité, d'occupation et de chômage sont en % de 0 à 100 (`taux_chomage_14_64` = 26,43 pour le pays). Les colonnes d'éducation sont des proportions de 0 à 1 (`taux_analphabetisme_15_plus` = 0,3069).
2. **`dataset.csv` compte 16 lignes pour 15 wilayas.** La 16e ligne, `Total`, est la valeur nationale. Quatre noms sont écrits autrement que dans le GeoJSON : `Guidimakha` au lieu de `Guidimagha`, et `Nouakchott-Nord`, `-Ouest`, `-Sud` avec un trait d'union au lieu d'une espace.
3. **Les cellules vides ne sont pas des zéros.** Les trois wilayas de Nouakchott n'ont ni `population_rurale` ni `taux_chomage_14_64_rural`, parce qu'elles sont entièrement urbaines.
4. **Le chômage bas va avec une activité basse.** Le chômage déclaré est le plus bas dans le sud-est (18,9 % en Hodh Chargui), mais le taux d'activité y est aussi plus bas (46 % contre 49,2 % au niveau national).
5. **Chaque fichier a sa date et sa nature :**
   - `dataset.csv` : recensement de 2023 ;
   - `eds_2019_2021_regions.csv` : enquête 2019-2021, 14 régions, c'est le seul fichier d'enquête ;
   - `bac_2025_2026_wilaya.csv` : 2025 et 2026, deux lignes par wilaya ;
   - points OSM : export de 2026 ;
   - limites des wilayas : 2024.

## Thèse initiale

> **En 2023, le taux de chômage des 14-64 ans (`taux_chomage_14_64`) est plus bas dans le sud-est rural (Hodh Chargui, Hodh El Gharbi, Assaba, Guidimagha : moins de 20 %) qu'à Nouakchott Nord et Sud (près de 36 %). C'est donc dans le sud-est que se trouvent les opportunités d'emploi.**

- **Indicateur :** `taux_chomage_14_64` (dataset.csv, 2023).
- **Critère de réfutation :** la thèse est fausse si, sur une carte du **taux d'occupation** (`taux_occupation_14_64`), le sud-est ne dépasse pas d'au moins 5 points Nouakchott Nord et Sud et la moyenne nationale. En effet, moins de chômeurs ne veut dire plus d'opportunités que s'il y a aussi plus de personnes en emploi.

*Pourquoi l'écrire avant de voir la carte :* pour me protéger du biais de confirmation. Si je choisis l'indicateur après avoir vu les cartes, je risque de garder celui qui m'arrange.

## Jointures (prédictions, diagnostic, validation)

**Prédictions, faites avant le code.** Les 15 polygones ont 15 noms ; le tableau a 16 lignes, dont `Total`. En comparant les deux listes de noms à l'œil, 4 noms de wilayas diffèrent (`Guidimakha` et les trois `Nouakchott-…` avec un trait d'union), et `Total` n'a pas de polygone.

- **Prédiction :** une jointure interne de **11 lignes**, et une jointure à gauche de 15 lignes dont **4 vides**.
- **Résultat :** la prédiction est juste, le code et l'audit donnent les mêmes nombres. Le piège le plus facile à manquer est le trait d'union de Nouakchott : à l'œil, « Nouakchott-Nord » et « Nouakchott Nord » se ressemblent beaucoup.

**Diagnostic** (`starter/commun.js`, fonction `joindre`, avec des `Set` dans les deux sens) :

- clés du tableau sans polygone : `Total`, `Guidimakha`, `Nouakchott-Ouest`, `Nouakchott-Nord`, `Nouakchott-Sud` ;
- polygones sans ligne : `Guidimagha`, `Nouakchott Nord`, `Nouakchott Ouest`, `Nouakchott Sud`.

**Correction** (`starter/table_correspondance.csv`, 4 lignes). Les fichiers sources ne sont pas modifiés.

- **Guidimakha → Guidimagha** : orthographe (kh / gh).
- **Nouakchott-Nord, -Ouest, -Sud → Nouakchott Nord, Ouest, Sud** : ponctuation (trait d'union au lieu d'une espace).
- **La ligne `Total` est écartée de la jointure.** Ce n'est pas une wilaya : la dessiner ou l'additionner compterait le pays deux fois. Elle est gardée à part comme **valeur nationale de référence** (traits de référence, moyenne nationale dans la légende).

**Jointure.** Jointure à gauche avec `d3.group` : chaque polygone reçoit sa ligne de données. J'ai utilisé `d3.group` plutôt que `d3.index`, car `d3.index` s'arrête sur un doublon alors que `d3.group` permet de les compter.

**Validation.** La console affiche trois contrôles, et le code **s'arrête avec un message à l'écran** si l'un d'eux échoue :

- 15 objets joints ;
- 0 polygone sans donnée ;
- 0 clé en double.

La jointure interne et la jointure à gauche donnent alors toutes les deux 15 lignes. `python tools/audit_join.py --table-de-correspondance starter/table_correspondance.csv` donne le même résultat : « 4 noms convertis », jointure interne de 15 lignes, jointure à gauche de 15 lignes dont 0 sans donnée. Seule reste la ligne `Total`, attendue.

**Jointure spatiale** (`jointureSpatiale`, `d3.geoContains`, après `rembobinerPourD3`) :

| Wilaya | Établissements OSM | dont universités |
|---|---:|---:|
| Nouakchott Sud | 141 | 4 |
| Nouakchott Ouest | 115 | 14 |
| Nouakchott Nord | 98 | 0 |
| Assaba | 41 | 0 |
| Brakna | 32 | 0 |
| Guidimagha | 30 | 0 |
| Adrar | 24 | 0 |
| Hodh Chargui | 21 | 1 |
| Gorgol | 20 | 0 |
| Tagant | 15 | 0 |
| Hodh El Gharbi | 14 | 0 |
| Trarza | 14 | 1 |
| Dakhlet Nouadhibou | 12 | 0 |
| Tiris Zemmour | 10 | 0 |
| Inchiri | 2 | 0 |
| **Hors de toute wilaya** | **67** | |

- **La somme est conservée :** 589 + 67 = 656. Mes comptes sont identiques à ceux de l'audit, wilaya par wilaya.
- **Contrôle des anneaux :** la plus grande aire vaut 0,0064 stéradian.
- **Sans `rembobinerPourD3` :** Adrar reçoit 632 points, Assaba 24, et aucun point n'est hors wilaya. C'est absurde, car chaque polygone y désigne « tout le globe sauf la wilaya ». Comme `find` s'arrête au premier polygone de la liste (Adrar), presque tout tombe dans Adrar. Les points situés en Adrar tombent dans le polygone suivant (Assaba).

*Interpréter : D3 ne nettoie rien.* Sans le diagnostic, la carte aurait affiché Guidimagha et les trois Nouakchott comme vides ou noirs, sans aucun avertissement. Une moyenne nationale calculée sur les lignes jointes aurait donné un chômage de 22,8 % au lieu de 26,4 %, en oubliant 37 % de la population.

## Indicateur choisi

Les quatre mesures sont calculées dans `ajouterMesures` (commun.js) et affichées dans la console pour deux wilayas :

- **Hodh Chargui :**
  - 28 659 chômeurs ;
  - 12,1 % des emplois du pays ;
  - 372,7 emplois pour 1 000 personnes de 14-64 ans ;
  - 3,4 hab./km² ;
  - chômage recalculé : 18,9 %, égal au fichier.
- **Nouakchott Nord :**
  - 71 672 chômeurs ;
  - 12,7 % des emplois du pays ;
  - 334,1 emplois pour 1 000 personnes de 14-64 ans ;
  - 2 809,9 hab./km² ;
  - chômage recalculé : 35,8 %, égal au fichier.
- **Écart maximal** entre le chômage recalculé et le fichier, sur les 15 wilayas : 0,005 point (arrondis).

Dénominateurs : les chômeurs sont un effectif sans dénominateur ; la part des emplois se divise par les emplois des 15 wilayas ; les emplois pour 1 000 se divisent par la population de 14-64 ans ; la densité se divise par la surface en km².

**Choix : le taux d'occupation (`taux_occupation_14_64`).** Il répond à la question « quelle chance une personne en âge de travailler a-t-elle d'avoir un emploi ici ? ».

- Contrairement aux effectifs, il ne dépend pas de la taille de la wilaya.
- Contrairement au taux de chômage, il ne dépend pas de la décision de se déclarer « en recherche d'emploi ».
- C'est aussi l'indicateur prévu par mon critère de réfutation.

*Interpréter.* Deux phrases vraies sur les mêmes wilayas, qui semblent se contredire :

- « Nouakchott Sud compte 137 683 personnes en emploi, plus que toute autre wilaya » (effectif).
- « En Inchiri, 56,9 % des 14-64 ans ont un emploi, contre 34,7 % à Nouakchott Sud » (taux).

Elles ne se contredisent pas : la première dit où sont les emplois, la seconde où l'on a le plus de chances d'en avoir un. Inchiri ne compte que 20 603 personnes de 14-64 ans.

## Classification

Trois méthodes, 5 classes, même palette séquentielle à une teinte (`d3.schemeBlues[5]`, lisible en niveaux de gris et par les lecteurs daltoniens) :

| Méthode | Seuils | Wilayas par classe |
|---|---|---|
| Jenks (`seuilsJenks`, lib/jenks.js) | 32,1 / 36,88 / 43,86 / 56,86 | 1-6-4-3-1 |
| **Seuils ronds annoncés (retenue)** | **30 / 35 / 40 / 50 %** | **1-6-4-3-1** |
| Quantiles (`scaleQuantile`) | 33,25 / 34,49 / 37,22 / 43,93 | 3-3-3-3-3 |
| Intervalles égaux (`scaleQuantize`) | 34,22 / 39,88 / 45,54 / 51,20 | 6-5-2-1-1 |

**Choix : des seuils ronds (30, 35, 40, 50 %), qui donnent exactement les mêmes classes que Jenks.** La console le vérifie : 0 wilaya change de classe.

- Les ruptures de Jenks suivent les écarts réels des données : Adrar à part en bas, Inchiri à part en haut, et un groupe nord-côte (43,9 à 47,5 %) séparé des autres.
- Les seuils ronds sont plus faciles à lire que « 36,88 ».

**Une wilaya qui change de couleur selon la méthode : Hodh Chargui (37,3 %).** Avec les quantiles, elle passe dans la 4e classe, avec Dakhlet Nouadhibou (43,9 %). Guidimagha (37,2 %) reste dans la 3e : deux wilayas séparées de 0,08 point ont des couleurs différentes. La méthode des quantiles crée donc des différences qui n'existent pas.

**Contrôles :** chaque wilaya a une seule couleur et aucune classe n'est vide. Une valeur égale à un seuil (par exemple exactement 40 %) tombe dans la classe « 40 à moins de 50 % », comme la légende l'annonce, puisque `scaleThreshold` range x dans la classe i quand seuil[i−1] ≤ x < seuil[i].

*Interpréter, le « seuil du ministre ».*

- **Un ministre** choisirait un seul seuil sous la moyenne (par exemple 30 %) : seule Adrar paraîtrait « en retard ».
- **Un journaliste critique** placerait un seuil juste au-dessus de la moyenne (37 %) : la moitié du pays paraîtrait « sous la moyenne ».

C'est pourquoi la légende donne les bornes de chaque classe, la méthode, le nombre de wilayas par classe et la moyenne nationale.

## Choix de mise en page

- **Titre qui affirme un message**, vrai quelle que soit la classification : « Quatre wilayas du nord et de la côte dépassent 43 % de 14-64 ans en emploi ; les onze autres restent sous 38 % ».
- **Sous-titre :** indicateur, définition, population, unité, année et moyenne nationale.
- **Légende :** bornes de chaque classe, unité, méthode et nombre de wilayas par classe.
- **Données absentes :** il n'y en a pas pour cet indicateur, donc pas d'entrée « donnée absente » sur la carte 1. La page 2 utilise des hachures pour le chômage rural de Nouakchott.
- **Projection Equal Earth (aires égales),** nommée dans la source.
- **Nouakchott** est montrée dans un **carton** (seconde projection `fitExtent`), avec un rectangle de repère sur la carte principale.
- **Étiquettes directes** : nom et valeur dans chaque wilaya. Celle de Dakhlet Nouadhibou, une bande étroite, est posée dans l'océan avec un trait de rappel.
- **Les limites restent discrètes** : traits blancs fins.
- **Source** (organisme, fichier, année) et **auteur avec date**.
- **Pas d'échelle ni de flèche du nord :** la carte montre un seul pays, nord en haut. Sur Equal Earth, une barre d'échelle ne serait juste qu'au centre de la carte.

Pour la page 2 :

- **Ordinateur :** la carte et les barres sont côte à côte.
- **Téléphone :** elles s'empilent (une seule colonne en dessous de 820 px).
- **Nuage de points :** il défile horizontalement dans son cadre sur téléphone, pour rester lisible.

## Interprétation (Observation, Comparaison, Interprétation, Hypothèse, Preuve, Limite)

- **Observation.** En 2023, la part des 14-64 ans en emploi est de 56,9 % en Inchiri, 47,5 % en Tiris Zemmour, 44,2 % à Nouakchott Ouest et 43,9 % à Dakhlet Nouadhibou. Partout ailleurs, elle se situe entre 28,6 % (Adrar) et 37,7 % (Assaba).
- **Comparaison.** Inchiri est 20,6 points au-dessus de la valeur nationale (36,2 %), Adrar 7,7 points en dessous. Le sud-est (36,9 à 37,7 %) n'est qu'à 1 ou 1,5 point au-dessus de la valeur nationale.
- **Interprétation.** Cela suggère que les chances d'avoir un emploi sont plus fortes dans les wilayas minières et portuaires du nord et de la côte. Le reste du pays est assez homogène.
- **Hypothèse.** Une explication possible serait la présence d'emplois salariés (mines, pêche, port) qui attirent des actifs, surtout des hommes : Inchiri ne compte que 37 % de femmes. Pour la tester, il faudrait la répartition des emplois par secteur et par wilaya, et les migrations de travail.
- **Preuve.** Source : `dataset.csv`, colonnes `taux_occupation_14_64`, `taux_activite_14_64` et `part_femmes`, ligne `Total` pour la valeur nationale. Recensement de 2023.
- **Limite.** Cette conclusion dépend :
  - de réponses déclarées au recensement ;
  - de moyennes par wilaya, que d'autres découpages (moughataas) pourraient changer : c'est le MAUP ;
  - de très petites populations dans le nord (Inchiri : 20 603 personnes de 14-64 ans) ;
  - de l'absence de toute mesure de la qualité des emplois.

## Interactions justifiées

| Interaction | Question du lecteur | Ce qu'elle révèle | Ce qu'elle peut cacher ou fausser |
|---|---|---|---|
| Survol ou focus clavier sur une wilaya (carte, carton, barre, point) : infobulle et même wilaya surlignée dans les trois vues | « Quelle est la valeur exacte de cette wilaya, et pour combien de personnes ? » | La valeur, l'unité, la population concernée et la valeur nationale ; la position de la wilaya dans le classement et dans le nuage | Rien d'essentiel : les valeurs sont déjà écrites sur les barres. Le survol n'existe pas au toucher, d'où le tap qui sélectionne |
| Clic, tap ou Entrée : sélection de deux wilayas et tableau de comparaison | « Hodh Chargui fait-il vraiment mieux que Nouakchott Nord ? » | Taux et effectifs côte à côte avec la valeur nationale (chômage, occupation, activité, université) | Ne compare que deux wilayas. Le choix des deux peut servir à « prouver » n'importe quoi |
| Bascule Emploi / Chômage | « Le classement change-t-il selon l'indicateur ? » | Le sud-est passe d'un emploi moyen à un chômage parmi les plus bas | Deux palettes (bleu, orange) : il faut lire la légende pour ne pas comparer des couleurs |
| Bascule Taux / Effectifs (cercles `scaleSqrt`, barres avec transition) | « Où sont les emplois et les chômeurs en nombre ? » | Nouakchott : 32,2 % des emplois et 45,5 % des chômeurs ; Inchiri devient minuscule | Les cercles de Nouakchott se recouvrent sur la carte principale |
| Filtre Milieu (Ensemble / Urbain / Rural, chômage) | « Le chômage est-il urbain ou rural ? » | Le chômage urbain est plus haut que le rural dans les 12 wilayas qui ont un milieu rural (Guidimagha : quasi égal) ; les hachures pour Nouakchott (donnée absente) | Des taux ruraux calculés sur moins de 15 000 habitants (avertissement ⚠) |
| Nuage chômage × occupation, lié aux autres vues | « Un chômage bas signifie-t-il plus d'emplois ? » | Le contre-exemple : le sud-est est à gauche mais au niveau moyen | Une relation entre 15 moyennes : rien sur les individus (erreur écologique) |

*Ce qui reste lisible sans aucune interaction* : le titre, les valeurs écrites au bout des barres, les annotations du nuage et la conclusion. Le message ne dépend pas d'un survol.

*Choix éditorial annoncé* : la page s'ouvre sur le taux d'occupation (et non sur le chômage ou les effectifs), avec les barres triées par ordre décroissant. La section 2 dit pourquoi.

*Ce que montre le classement et que la carte cache* : le groupe très serré de 36,9 à 37,7 % (sud-est) et l'écart du nord. La carte, elle, montre la géographie, mais donne à Tiris Zemmour (79 000 habitants) plus de surface qu'à toute la capitale.

**Structure de la page 2** :

1. Question : où une personne de 14 à 64 ans a-t-elle le plus de chances d'avoir un emploi ?
2. Contexte : les définitions et les quatre chiffres nationaux du chômage.
3. Première observation : la carte et les barres du taux d'occupation.
4. Exploration : les effectifs et le milieu.
5. Contre-exemple : le nuage chômage × occupation.
6. Conclusion appuyée sur les données, et limites.

L'état est partagé (`etat`). Une seule fonction le modifie (`changer`, appelée aussi par `basculerSelection`), une seule le lit et redessine (`mettreAJour`). Les barres utilisent `.data(wilayas, w => w.pcode).join(...)` :

- **Entrée :** 15 groupes créés au premier appel.
- **Mise à jour :** position, longueur et couleur, avec transition quand la vue change. Comme la clé est le P-code, c'est la même barre qui glisse.
- **Sortie :** elle ne sert pas ici, mais retirerait une wilaya qui disparaîtrait des données.

## Ma thèse mise à l'épreuve

**Ce que je pensais.** En 2023, le sud-est (chômage déclaré inférieur à 20 %) offrait plus d'opportunités que Nouakchott Nord et Sud (36 %).

**La vue qui l'a testée.** Le nuage taux de chômage × taux d'occupation (page 2, section 5), avec la carte du taux d'occupation. Le test pouvait confirmer la thèse : si le sud-est avait été en haut à gauche, comme Inchiri, la thèse tenait.

**Ce que j'en conclus : thèse abandonnée telle quelle, puis nuancée.**

- **Observation :** le taux d'occupation du sud-est va de 36,9 à 37,7 %, contre 33,4 % (Nouakchott Nord) et 34,7 % (Nouakchott Sud). C'est seulement 3 à 4 points de plus que Nouakchott et 1 point de plus que la valeur nationale, sous mon critère de 5 points.
- **Interprétation :** le chômage bas du sud-est vient surtout d'un taux d'activité plus bas (46,0 % en Hodh Chargui contre 49,2 %), pas de plus d'emplois.
- **Hypothèse, non prouvée ici :** de l'inactivité déclarée (travail familial, agriculture saisonnière non déclarée comme recherche d'emploi).

**Thèse révisée :** en 2023 (`taux_occupation_14_64`), les chances d'emploi sont plus fortes dans quatre wilayas du nord et de la côte (43,9 à 56,9 %). En nombre, Nouakchott concentre 32,2 % des emplois et 45,5 % des chômeurs.

**Ce qui me ferait changer d'avis une deuxième fois :** une enquête emploi aux normes du BIT, par wilaya, qui mesurerait aussi le sous-emploi et l'emploi informel. Cette donnée manque dans le TP.

## Réponses Q1 à Q20

**Q1.** Avec une jointure interne sans correspondance, Guidimagha et les trois Nouakchott **disparaissent sans erreur**.

- Sur la carte, ces polygones restent vides, ou ne sont pas dessinés.
- La moyenne nationale est calculée sur 11 wilayas : le chômage tombe à **22,8 %** au lieu de **26,4 %**, puisqu'on a perdu 37 % de la population.

C'est plus dangereux qu'un message d'erreur, parce que le résultat a l'air valide et que personne ne pense à le vérifier.

**Q2.** La même jointure avec `bac_2025_2026_wilaya.csv` donne **30 lignes pour 15 polygones** (cardinalité n:1, une ligne par année).

- Sur la carte, chaque polygone est dessiné deux fois et la dernière valeur l'emporte en silence.
- Une somme compte les candidats deux fois : 117 680 inscrits au lieu de 53 148 (2025) ou 64 532 (2026).

Pour rendre la clé unique, il faut filtrer une année (`annee === 2026`) ou utiliser la clé composite `wilaya + annee`.

**Q3.** L'EDS a 14 lignes parce que **Tiris Zemmour et Inchiri forment une seule région d'enquête** (« Tiris Zemour et Inchiri »). Deux autres noms diffèrent aussi : « Hodh Echargui » et « Hodh Gharbi ». Je n'ai pas le droit de donner la même valeur aux deux wilayas : ce serait affirmer une valeur que l'enquête n'a pas mesurée pour chacune.

Deux solutions honnêtes :

- **(a) Fusionner les deux polygones** en une seule forme (`d3.merge` des géométries, ou un contour commun), étiquetée « région d'enquête fusionnée ». Coût : la carte n'a plus les mêmes unités que les autres cartes.
- **(b) Hachurer les deux wilayas** avec la mention « valeur commune à Tiris Zemmour et Inchiri : X % (787 femmes interrogées) » dans la légende. Coût : moins de lisibilité, et la valeur n'est pas « dans » chaque wilaya.

**Q4.** Les années de chaque source :

- chômage : recensement de 2023 (dénombrement de décembre 2023 à janvier 2024) ;
- internet : EDS 2019-2021 ;
- bac : 2025 et 2026 ;
- limites des wilayas : 2024.

Le sous-titre doit nommer chaque source avec son année, et dire que les années diffèrent. Une population de 2022 ne peut pas servir de dénominateur à des admis de 2025. Ce n'est ni la même année, ni une mesure (c'est une projection), ni la population exposée (les candidats). Il faut diviser par les inscrits ou les présents de la même session.

**Q5.** `taux_chomage_14_64` est en % (26,43). `taux_analphabetisme_15_plus` est une proportion (0,3069), soit un ordre de grandeur 100 fois plus petit.

- Sur un même axe, l'analphabétisme paraîtrait nul.
- Écrire « % » dans les deux légendes sans multiplier par 100 afficherait « 0,31 % » d'analphabètes au lieu de 30,7 %.

**Q6.** Aucun de ces deux cas n'est un zéro.

- **0 université dans OSM** veut dire « aucune université cartographiée par des bénévoles ».
- **Pas de chômage rural à Nouakchott** veut dire « pas de milieu rural » : c'est une donnée sans objet.

Sur une carte : un motif de **hachures** (et non le gris ou la couleur la plus claire, qui se liraient comme une petite valeur), une entrée « donnée absente » dans la légende, et un texte dans l'infobulle. Dans mon code, `v == null` est testé avant toute couleur, toute longueur de barre et tout format (`fmtPct` écrit « donnée absente »).

**Q7.** Non. **Nouakchott Sud** a le plus de personnes en emploi (`occupes_14_64` = 137 683), mais son `taux_occupation_14_64` (34,7 %) est sous la valeur nationale. C'est **Inchiri** qui offre la plus forte chance d'emploi (56,9 %), avec seulement 11 715 personnes en emploi.

**Q8.** Sur la carte en aplats du nombre de chômeurs, Hodh Chargui (28 659 chômeurs) occupe une immense surface foncée. Nouakchott Nord et Sud (71 672 et 77 419 chômeurs), les deux plus grands effectifs, sont presque invisibles. La couleur mesure un nombre qui dépend surtout de la population, et l'œil lit la surface. Pour un nombre, il faut des **cercles proportionnels** (aire ∝ effectif, `d3.scaleSqrt`). C'est la bascule « Effectifs » de la page 2.

**Q9.** Les quantiles mettent toujours **15 ÷ 5 = 3 wilayas** dans la classe la plus foncée (ici Nouakchott Ouest, Tiris Zemmour et Inchiri), quelles que soient les valeurs.

- Des valeurs très proches peuvent être séparées : Guidimagha (37,19 %) et Hodh Chargui (37,27 %) sont dans deux classes différentes pour 0,08 point.
- Une valeur extrême est noyée dans une classe : Inchiri (56,9 %) partage la couleur de Nouakchott Ouest (44,2 %).

Les intervalles égaux, eux, sont dominés par les extrêmes : classes 6-5-2-1-1, 11 wilayas dans les deux couleurs les plus claires.

**Q10.** Deux classifications de la même colonne donnent deux messages opposés.

- **Quantiles :** Hodh Chargui et Assaba sont colorés comme Dakhlet Nouadhibou, et les 6 wilayas les plus foncées dessinent l'est et le nord face au centre et au sud. Le message est « un pays coupé en deux ».
- **Intervalles égaux :** 11 wilayas sont claires, Inchiri et Tiris Zemmour ressortent seules. Le message est « quelques wilayas se distinguent ».

Le message du **découpage en deux est faux** : 11 wilayas tiennent en 9 points (28,6 à 37,7 %), et la coupure des quantiles passe au milieu d'un groupe homogène.

**Q11.** Pour les wilayas au chômage le plus bas, écart à la valeur nationale :

| Wilaya | Écart chômage (national 26,4 %) | Écart occupation (national 36,2 %) | Taux d'activité |
|---|---:|---:|---:|
| Inchiri | −8,3 points | **+20,6 points** | 69,4 % |
| Hodh Chargui | −7,5 points | +1,1 point | 46,0 % |
| Guidimagha | −7,1 points | +1,0 point | 46,1 % |

En Hodh Chargui et en Guidimagha, le premier écart est bien plus grand parce que **le taux d'activité est plus bas** (46 % contre 49,2 %). Moins de personnes se déclarent actives : il y a peu de chômeurs, mais pas plus d'emplois.

**Inchiri fait exception :** son activité est très forte (69,4 %), sur une population en âge de travailler majoritairement masculine (37 % de femmes), probablement liée aux mines. Ce dernier point est une hypothèse. Un chômage faible n'indique donc pas un marché du travail solide.

**Q12.** En **Trarza**, le chômage est de 28,3 % en ville, 20,5 % en milieu rural et 23,1 % pour l'ensemble. La valeur unique de la wilaya se rapproche du rural, plus peuplé (222 085 ruraux contre 101 818 urbains), et cache un chômage urbain bien plus haut. Pour tout le pays, une valeur unique (26,4 %) cacherait l'écart entre la ville (31,0 %) et la campagne (19,5 %).

**Q13.** Deux taux voisins peuvent porter sur des populations très différentes. Exemple : **Inchiri** a 18,1 % de chômage pour 2 593 chômeurs, **Hodh Chargui** 18,9 % pour 28 659 chômeurs, soit 11 fois plus. Sans la population dans l'infobulle, le lecteur donnerait le même poids aux deux. Mon infobulle affiche toujours la population concernée.

**Q14** (tâche 2.4). La page s'ouvre sur les **taux** (taux d'occupation), barres triées par ordre décroissant, en bleu.

- Ouverte sur les **effectifs**, elle aurait suggéré « les opportunités sont à Nouakchott ».
- Ouverte sur le **chômage**, palette orange et tri décroissant, elle aurait désigné Nouakchott comme la zone « en crise » et le sud-est comme la zone « favorable ».

L'état initial, la palette (orange = alerte) et le tri orientent un lecteur qui ne touche à rien. Je l'annonce donc dans la section 2.

**Q15** (tâche 2.4). En milieu rural, le chômage le plus bas est celui de **Tiris Zemmour : 2,0 %**, calculé sur **10 720 habitants ruraux** (tous âges ; les actifs ruraux sont encore moins nombreux). Je ne le mettrais pas en titre, et la page affiche un avertissement sous 15 000 habitants. Dans l'EDS, les plus petits effectifs d'enquête sont Dakhlet Nouadhibou (643 femmes interrogées) et Nouakchott Ouest (728). Le taux d'internet de 71,6 % à Nouakchott Ouest repose donc sur 728 femmes, avec une marge d'erreur que le fichier ne donne pas.

**Q16.** Les wilayas où la part de niveau université est la plus forte ne sont **pas** celles où le chômage est le plus bas.

- Nouakchott Ouest (13,8 %) et Inchiri (5,5 %) ont un chômage bas (21,7 % et 18,1 %).
- Nouakchott Nord (5,8 %) et Nouakchott Sud (4,6 %) ont les chômages les plus hauts (35,8 % et 36,0 %).

Sur 15 wilayas, l'association est faible et positive : Spearman ρ = +0,42, non significatif. On ne peut pas en conclure que « former plus » réduirait ou augmenterait le chômage : ce serait une erreur écologique (des moyennes de wilayas, pas des personnes) et une affirmation causale. Il faudrait des données individuelles (le chômage par niveau de diplôme, personne par personne, dans une enquête emploi), suivies dans le temps.

**Q17.** Densité de population (`population ÷ area_sqkm`) : 2 810 hab./km² à Nouakchott Nord, 1 836 à Nouakchott Sud, 328 à Nouakchott Ouest, contre 0,31 en Tiris Zemmour et 0,32 en Adrar.

La ville concentre l'enseignement supérieur et les diplômés. Elle a aussi un marché du travail salarié où l'on se déclare « en recherche d'emploi » plutôt qu'inactif. Elle pourrait donc expliquer à la fois un fort niveau d'études et un fort chômage déclaré, sans lien direct entre les deux (facteur de confusion).

Les données ne confirment cette idée qu'en partie. Sur les 15 wilayas, la densité est à peine liée au chômage (ρ = 0,05), à cause de Nouakchott Ouest (dense, chômage bas) et d'Adrar (vide, chômage haut). Mais à l'intérieur des wilayas, le chômage urbain est plus élevé que le rural dans les 12 wilayas qui ont un milieu rural (Guidimagha : quasi égal), et au niveau national 31,0 % contre 19,5 %.

**Q18.** Avant de répondre, je compte les problèmes :

1. **Années différentes :** 2019-2021 et 2023.
2. **Régions fusionnées :** Tiris Zemmour et Inchiri n'ont qu'une valeur EDS, et deux autres noms sont écrits autrement.
3. **Nature différente :** une enquête (estimation, marge inconnue) et un recensement (déclaratif).
4. **Populations différentes :** les femmes de 15-49 ans pour l'internet, tous les 14-64 ans pour l'emploi.

Avec ces réserves, je ne vois pas de relation nette :

- Nouakchott Ouest : 71,6 % d'internet et 44,2 % d'emploi.
- Nouakchott Nord : 58,9 % d'internet mais 33,4 % d'emploi.
- Sud-est : 11 à 23 % d'internet et 37 % d'emploi.

Je ne conclus pas.

**Q19.** Exemple d'interaction qui ne pourrait que confirmer ma thèse : un filtre « masquer les wilayas de moins de 100 000 habitants », qui retirerait Inchiri, Tiris Zemmour et Adrar, donc les cas gênants. Une interaction qui permet vraiment de trouver un contre-exemple :

- montre toutes les unités, sans qu'on choisisse lesquelles après coup ;
- utilise un critère défini avant de voir le résultat ;
- peut produire l'image qui contredit la thèse. C'est le cas de mon nuage : le sud-est aurait pu se trouver en haut.

**Q20.** Mon titre ne peut citer que **26,4 %** : recensement RGPH 2023, 14-64 ans, chômage déclaré. C'est la seule source qui donne des valeurs par wilaya cohérentes avec cette valeur nationale. Le sous-titre doit indiquer : « recensement 2023, 14-64 ans, chômage déclaré (pas la définition stricte du BIT) ». On ne peut pas comparer ma carte aux 14,04 %, 12,1 % ou 10,3 % des autres sources : l'âge, la méthode, la période et la définition diffèrent.

## Recommandation (250 à 350 mots)

**Note à l'organisme public de l'emploi et de la formation : quelles inégalités géographiques traiter en priorité ?**

Le recensement de 2023 montre deux inégalités différentes, qui appellent deux priorités.

**1. Le nombre : Nouakchott.** Les trois wilayas de la capitale réunissent 32,2 % des emplois du pays, mais 45,5 % des chômeurs déclarés (`occupes_14_64`, `actifs_14_64`, page 2, bascule « Effectifs »). À Nouakchott Nord et Sud, le chômage déclaré atteint 36 %, pour près de 150 000 chômeurs. C'est là qu'un effort touche le plus de personnes.

**2. La chance d'emploi : le centre et le sud.** Sur la carte du taux d'occupation (partie 1, `taux_occupation_14_64`), onze wilayas restent sous 38 % de 14-64 ans en emploi ; Adrar (28,6 %), Brakna (32,1 %) et Tagant (32,6 %) sont les plus bas, quand le nord minier et portuaire dépasse 43 %. Le chômage bas du sud-est (19 %) n'est pas un bon signe : il va avec une activité faible (46 %) et un emploi seulement moyen (37 %), comme le montre le nuage de la page 2.

Je recommande un **double ciblage** :
- des services de placement et de formation à Nouakchott Nord et Sud, pour le nombre ;
- un diagnostic de l'inactivité dans le centre et le sud, pour comprendre pourquoi tant de personnes ne se déclarent ni en emploi ni en recherche.

Prioriser un taux élevé sur peu de personnes, ou un taux moyen sur beaucoup, est un choix politique : cette note le rend visible sans le faire à la place de l'organisme.

**Limites.** Ce sont des réponses **déclarées** au recensement : le chômage de 26,4 % n'est pas celui du BIT (14,04 % selon l'enquête ANSADE de 2026). Les moyennes par wilaya cachent les écarts entre ville et campagne, et les petites populations du nord rendent leurs taux fragiles. Une enquête emploi par wilaya, mesurant aussi le sous-emploi et l'informel, pourrait changer cette recommandation.

**À vérifier avant d'agir :** les données de l'enquête emploi trimestrielle par wilaya, et la nature de l'inactivité déclarée, sur le terrain. Rien ici ne permet d'affirmer qu'une formation ferait baisser le chômage.

## Bonus (si faits)

Les bonus A2, A3, B et D sont dans la page `starter/bonus.html` ; le bonus C2-C3 est dans la page `starter/recit_guide.html`. Les deux pages sont liées depuis `index.html`.

**Bonus A, palier 1 (fait dans la page 2).** En mode « Effectifs », la carte passe en cercles proportionnels (`d3.scaleSqrt`), avec une légende de taille exacte : cercles de 50 000 et 150 000, même échelle que la carte.

**Bonus A, palier 2 : carte bivariée chômage × activité.** Trois classes par variable, annoncées avant de regarder la carte : chômage < 20 %, 20 à 30 %, ≥ 30 % ; activité < 46 %, 46 à 55 %, ≥ 55 %. La palette 3 × 3 croise un bleu (activité) et un rouge (chômage). La légende carrée donne le nombre de wilayas par case.
- **Combinaison inattendue : Adrar**, seule wilaya avec un chômage élevé (37,8 %) et une activité basse (46,0 %). On attendait plutôt un chômage élevé là où beaucoup de personnes sont actives, comme à Nouakchott.
- À l'opposé, Inchiri combine 69,4 % d'activité et 18,1 % de chômage.

![Bonus A2 : carte bivariée](captures/bonus_a2.png)

**Bonus A, palier 3 : cartogramme de Dorling.** Un cercle par wilaya, d'aire proportionnelle aux 14-64 ans (`d3.forceSimulation`, `forceCollide`), avec la couleur du taux d'occupation de la partie 1.
- **L'aplat montre** la position et la forme des wilayas.
- **Le Dorling montre** le poids de la population. Tiris Zemmour (52 887 personnes de 14-64 ans) n'est plus immense, et Nouakchott Nord (385 022) n'est plus un point. Deux des trois gros cercles de Nouakchott sont dans les classes claires.
- **Les deux gardent la même limite** : la couleur reste une moyenne par wilaya (MAUP).

![Bonus A3 : Dorling](captures/bonus_a3.png)

**Bonus B, paliers 1 à 3 : vues liées et brossage.** Trois vues partagent un même état (`etatB` : survol et sélection), qu'une seule fonction `majB()` applique partout :
- un nuage niveau université (échelle log.) × taux d'occupation ;
- une carte ;
- des petits multiples femmes / hommes, avec la même échelle pour les deux panneaux d'un même indicateur.

Survoler un point met en évidence la même wilaya dans les trois vues. Tracer un rectangle dans le nuage (`d3.brush`) estompe les autres wilayas.
- **Exemple : université ≥ 3 %.** La sélection donne 5 wilayas (Dakhlet Nouadhibou, Inchiri et les trois Nouakchott), qui réunissent 37,8 % des 14-64 ans. Elles sont toutes à l'ouest ou au nord, sur la côte ou dans le nord minier ; aucune n'est dans la vallée du fleuve.
- **Petits multiples.** Au niveau national, l'activité des hommes (61,6 %) dépasse celle des femmes (38,5 %) de 23,1 points, et le chômage des femmes est plus élevé (28,9 % contre 24,7 %). Le plus grand écart est en Inchiri (47,4 % contre 11,5 %). Dans 4 wilayas (Gorgol, Guidimagha, Hodh Chargui, Hodh El Gharbi), le chômage des femmes est au contraire plus bas.
- Ce sont des constats, sans explication causale.

![Bonus B : nuage, carte et petits multiples liés](captures/bonus_b.png)

**Bonus C, palier 1 (fait dans la page 2).** Deux annotations sur le nuage, chacune avec un chiffre du fichier :
- le sud-est : chômage de 18,9 à 19,7 %, mais emploi de 36,9 à 37,7 % ;
- Inchiri : 56,9 % en emploi, mais 20 603 personnes de 14-64 ans.

Le message se lit sans survol.

**Bonus C, paliers 2 et 3 : récit guidé (scrollytelling).** La visualisation (carte et classement) reste collée à l'écran pendant que six étapes défilent. Un `IntersectionObserver` déclenche chaque étape, qui fixe l'indicateur, la mesure et les wilayas mises en avant :
1. le sud-est déclare le moins de chômeurs ;
2. mais l'emploi n'y est pas plus fréquent ;
3. les chances d'emploi sont au nord et sur la côte ;
4. en nombre, les emplois sont à Nouakchott ;
5. Nouakchott a aussi près de la moitié des chômeurs ;
6. **la dernière étape rend la main** : les boutons et l'infobulle deviennent actifs.

Des boutons Précédent / Suivant permettent d'avancer sans défiler, et `?etape=N` ouvre directement une étape. Sur téléphone, la visualisation occupe le haut de l'écran et le texte de l'étape active s'affiche juste en dessous.

![Bonus C : étape 2](captures/bonus_c_etape2.png)
![Bonus C : étape 4](captures/bonus_c_etape4.png)
![Bonus C : téléphone, étape 3](captures/bonus_c_telephone.png)

**Bonus D, palier 1 : les 67 points hors wilaya, avec une carte.** Une carte générale et un zoom sur la vallée du fleuve Sénégal montrent les 67 points en rouge.
- **65 sont au sud du fleuve Sénégal, donc au Sénégal** : leurs noms (« École élémentaire de Diowguel », « Daara Thierno Issa Diallo de Tiaski ») sont typiques du Sénégal. Ils viennent de l'export HOT, découpé par un rectangle et non par la frontière.
- **2 sont à Nouadhibou**, dont l'École nationale d'enseignement maritime. Ils tombent juste en dehors du trait de côte simplifié (tolérance d'environ 1 km).

On les exclut des comptes par wilaya, et on le dit (589 + 67 = 656).

![Bonus D1 : points hors wilaya](captures/bonus_d1.png)

**Bonus D, palier 2.** Jointure de `population_2022_codps.csv` avec les polygones :

- **Par P-code, la jointure semble parfaite, mais elle est fausse.** Les deux fichiers ne numérotent pas les wilayas de la même façon : MR01 désigne Adrar dans COD-PS et Hodh Chargui dans le GeoJSON (MR07 : Hodh El Chargi contre Adrar, MR13 : Tris-Zemmour contre Nouakchott Ouest). Aucune erreur n'apparaît, et toutes les valeurs sont collées sur la mauvaise wilaya.
- **Par le nom**, seules 8 unités sur 13 se joignent. Il reste `Dakhlet-Nouadhibou`, `Hodh El Chargi`, `Tris-Zemmour`, `Guidimakha`, et une seule unité `Nouakchott` pour trois polygones (cardinalité 1:n).

Comparaison entre la population 2022 (projection) et celle de 2023 (recensement), après correction des noms :

| Unité | 2022 (COD-PS) | 2023 (RGPH) | Écart |
|---|---:|---:|---:|
| Tiris Zemmour | 58 267 | 79 129 | +35,8 % |
| Tagant | 85 961 | 114 759 | +33,5 % |
| Hodh El Gharbi | 340 578 | 403 091 | +18,4 % |
| Adrar | 60 843 | 71 623 | +17,7 % |
| Nouakchott (3 wilayas) | 1 324 662 | 1 446 761 | +9,2 % |
| Trarza | 316 489 | 323 903 | +2,3 % |
| **Total** | **4 372 038** | **4 927 532** | **+12,7 %** |

Un an d'écart ne peut pas expliquer +12,7 % : la projection 2022 sous-estimait la population, et l'écart varie fortement d'une wilaya à l'autre.

**Règle pour éviter le piège :** ne jamais joindre sur un code sans vérifier qu'il vient du **même référentiel et de la même version** (ici COD-AB v03 contre un ancien découpage). Toujours contrôler quelques paires code → nom à la main.

**Bonus D, palier 3 : l'EDS sans inventer de valeur.** L'EDS 2019-2021 compte 14 régions d'enquête pour 15 wilayas : « Tiris Zemour et Inchiri » est une seule région. La relation 1:n est déclarée dans `starter/correspondance_eds.csv`, avec deux autres noms à corriger (Hodh Echargui, Hodh Gharbi).
- Les deux wilayas sont dessinées comme **une seule forme** : sans frontière interne, hachurée, avec une seule étiquette (58,8 %, 787 femmes interrogées).
- L'infobulle précise que la valeur est celle de la région entière.
- Un tableau donne l'effectif d'enquête de chaque région. Dakhlet Nouadhibou (643 femmes) et Nouakchott Ouest (728) ont les estimations les moins précises.

![Bonus D3 : internet chez les femmes, région fusionnée](captures/bonus_d3.png)

**Bonus E : site déployé (fait).** Le dépôt est publié avec GitHub Pages (branche `master`, dossier racine), sans étape de construction : les pages chargent D3 et les données depuis le dépôt, par des chemins relatifs. Toutes les pages ont été ouvertes en ligne et se chargent sans erreur :

- accueil : <https://mounamahfd.github.io/TP_SIG_D3/>
- partie 1 (carte) : <https://mounamahfd.github.io/TP_SIG_D3/starter/partie1.html>
- partie 2 (récit interactif) : <https://mounamahfd.github.io/TP_SIG_D3/starter/partie2.html>
- bonus A, B, D : <https://mounamahfd.github.io/TP_SIG_D3/starter/bonus.html>
- bonus C (récit guidé) : <https://mounamahfd.github.io/TP_SIG_D3/starter/recit_guide.html>
