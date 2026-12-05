// Fonctions partagées par partie1.js et partie2.js : formats, jointures, mesures, couleurs.
// Ce fichier ne charge rien : chaque page charge ses données (code fourni) puis appelle ces fonctions.

// ---------------------------------------------------------------------------
// Nombres en français (espace fine insécable pour les milliers, virgule décimale)
// ---------------------------------------------------------------------------
export const fr = d3.formatLocale({decimal: ",", thousands: " ", grouping: [3], currency: ["", " €"]});
export const fmtEntier = fr.format(",.0f");
export const fmt1 = fr.format(",.1f");
// Une valeur absente n'est jamais écrite « 0 » : on le dit en toutes lettres.
export const fmtPct = v => (v == null ? "donnée absente" : fmt1(v) + " %");
export const fmtNb = v => (v == null ? "donnée absente" : fmtEntier(v));

export function afficherErreur(message) {
  const boite = document.getElementById("erreur");
  boite.style.display = "block";
  boite.textContent = message;
}

// ---------------------------------------------------------------------------
// Tâche 1.2 : jointure attributaire (diagnostic, correspondance, jointure à gauche, contrôles)
// ---------------------------------------------------------------------------
export function joindre(lignes, geo, correspondance, bavard = true) {
  const nomsGeo = new Set(geo.features.map(f => f.properties.adm1_name));
  const clesTableau = new Set(lignes.map(d => d.wilaya));

  // 1. Diagnostic AVANT correspondance, dans les deux sens.
  const sansPolygone = [...clesTableau].filter(k => !nomsGeo.has(k));
  const sansLigne = [...nomsGeo].filter(k => !clesTableau.has(k));

  // 2. La ligne « Total » n'est pas une wilaya : on la garde à part, comme valeur nationale de référence
  //    (elle ne doit ni être dessinée, ni entrer dans une somme de wilayas).
  const national = lignes.find(d => d.wilaya === "Total");
  const lignesWilayas = lignes.filter(d => d.wilaya !== "Total");

  // 3. Correspondance des noms (sans modifier les fichiers) puis index par nom géographique.
  //    d3.group et non d3.index : d3.index lèverait une erreur sur un doublon, d3.group permet de les compter.
  const versGeo = new Map(correspondance.map(d => [d.nom_source, d.nom_geo]));
  const nomGeo = d => versGeo.get(d.wilaya) ?? d.wilaya;
  const parNom = d3.group(lignesWilayas, nomGeo);
  const doublons = [...parNom].filter(([, v]) => v.length > 1).map(([k]) => k);
  const lignesOrphelines = lignesWilayas.filter(d => !nomsGeo.has(nomGeo(d))).map(d => d.wilaya);

  // 4. Jointure À GAUCHE : chaque polygone reçoit sa ligne de données, ou rien (ok = false).
  const wilayas = geo.features.map(f => {
    const ligne = parNom.get(f.properties.adm1_name)?.[0] ?? null;
    return {
      pcode: f.properties.adm1_pcode,
      nom: f.properties.adm1_name,
      area_sqkm: f.properties.area_sqkm,
      feature: f,
      ok: ligne !== null,
      ...(ligne ?? {})
    };
  });

  // 5. Contrôles : 15 objets, aucun polygone sans donnée, aucune clé en double, interne = gauche.
  const sansDonnee = wilayas.filter(w => !w.ok).map(w => w.nom);
  const interne = wilayas.filter(w => w.ok).length;
  if (bavard) {
    console.group("Tâche 1.2 : jointure attributaire dataset.csv → polygones");
    console.log("Diagnostic avant correspondance : clés du tableau sans polygone", sansPolygone);
    console.log("Diagnostic avant correspondance : polygones sans ligne", sansLigne);
    console.log(`Correspondance : ${versGeo.size} noms convertis ; ligne écartée (pas une wilaya) : « Total »`);
    console.log(`Contrôle 1 : objets joints = ${wilayas.length} (attendu 15)`);
    console.log(`Contrôle 2 : polygones sans donnée = ${sansDonnee.length}`, sansDonnee);
    console.log(`Contrôle 3 : clés en double = ${doublons.length}`, doublons);
    console.log(`Jointure interne : ${interne} lignes ; jointure à gauche : ${wilayas.length} lignes ; lignes du tableau sans polygone : ${lignesOrphelines.length}`);
    console.groupEnd();
  }
  const problemes = [];
  if (wilayas.length !== 15) problemes.push(`${wilayas.length} objets au lieu de 15`);
  if (sansDonnee.length) problemes.push(`wilayas sans donnée : ${sansDonnee.join(", ")}`);
  if (doublons.length) problemes.push(`clés en double : ${doublons.join(", ")}`);
  if (lignesOrphelines.length) problemes.push(`lignes sans polygone : ${lignesOrphelines.join(", ")}`);
  if (problemes.length) {
    // On s'arrête : une carte avec des trous silencieux serait pire qu'une page en erreur.
    const msg = "Jointure invalide : " + problemes.join(" ; ");
    afficherErreur(msg);
    throw new Error(msg);
  }
  return {wilayas, national};
}

// ---------------------------------------------------------------------------
// Tâche 1.4 : mesures dérivées (dénominateur indiqué pour chacune)
// ---------------------------------------------------------------------------
export function ajouterMesures(wilayas, national) {
  const totalOccupes = d3.sum(wilayas, w => w.occupes_14_64); // somme des 15 wilayas (sans la ligne Total)
  for (const w of wilayas) {
    w.chomeurs = w.actifs_14_64 - w.occupes_14_64;                     // effectif
    w.part_emplois = 100 * w.occupes_14_64 / totalOccupes;             // ÷ emplois du pays
    w.emplois_pour_1000 = 1000 * w.occupes_14_64 / w.pop_14_64;         // ÷ population de 14-64 ans
    w.densite = w.population / w.area_sqkm;                            // ÷ surface (km²)
    w.taux_chomage_recalcule = 100 * w.chomeurs / w.actifs_14_64;      // ÷ actifs
  }
  national.chomeurs = national.actifs_14_64 - national.occupes_14_64;
  return wilayas;
}

// ---------------------------------------------------------------------------
// Tâche 1.3 : jointure spatiale points → wilayas (n:1)
// ---------------------------------------------------------------------------
export function jointureSpatiale(geo, points) {
  const compte = new Map(geo.features.map(f => [f.properties.adm1_name, {total: 0, universites: 0}]));
  const hors = [];
  for (const p of points.features) {
    const f = geo.features.find(f => d3.geoContains(f, p.geometry.coordinates));
    if (!f) { hors.push(p); continue; } // point hors de tout polygone : compté, pas ignoré
    const c = compte.get(f.properties.adm1_name);
    c.total += 1;
    if (p.properties.amenity === "university") c.universites += 1;
  }
  return {compte, hors};
}

// ---------------------------------------------------------------------------
// Couleurs : une échelle par indicateur, partagée par toutes les vues.
// Seuils ronds annoncés, choisis pour retrouver les classes de Jenks (tâche 1.5).
// ---------------------------------------------------------------------------
export const SEUILS_OCCUPATION = [30, 35, 40, 50];
export const BLEUS = ["#eff3ff", "#bdd7e7", "#6baed6", "#3182bd", "#08519c"]; // = d3.schemeBlues[5]
export const SEUILS_CHOMAGE = [20, 25, 30, 35];
export const ORANGES = ["#feedde", "#fdbe85", "#fd8d3c", "#e6550d", "#a63603"]; // = d3.schemeOranges[5]
export const couleurOccupation = d3.scaleThreshold().domain(SEUILS_OCCUPATION).range(BLEUS);
export const couleurChomage = d3.scaleThreshold().domain(SEUILS_CHOMAGE).range(ORANGES);

// Libellés de légende tirés des seuils : « moins de 30 », « 30 à moins de 35 », …, « 50 et plus ».
export function libellesClasses(seuils, unite = " %") {
  const f = fr.format(",.1~f");
  return d3.range(seuils.length + 1).map(i =>
    i === 0 ? `moins de ${f(seuils[0])}${unite}`
      : i === seuils.length ? `${f(seuils[i - 1])}${unite} et plus`
        : `${f(seuils[i - 1])} à moins de ${f(seuils[i])}${unite}`);
}

// Texte lisible sur une couleur : blanc sur les deux classes les plus foncées.
export const texteSur = (palette, couleur) => (palette.indexOf(couleur) >= 3 ? "#fff" : "#1d2433");

export const SOURCE_RGPH = "ANSADE, RGPH 2023, « Indicateurs démographiques et socioéconomiques niveau Wilayas » (data/dataset.csv)";
export const SOURCE_LIMITES = "limites COD-AB v03, ANSADE / OCHA, 2024";
export const AUTEUR = "Matricule 22074, 5 décembre 2026";
