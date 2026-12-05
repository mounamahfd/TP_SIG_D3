// Partie 1 : Ma carte des opportunités.
// Thèse, choix de l'indicateur et de la classification : voir rapport.md.
// Ouvrez cette page avec un serveur local (python -m http.server 8000 à la racine du TP),
// puis http://localhost:8000/starter/partie1.html. Gardez la console ouverte (F12).
import {
  fr, fmt1, fmtEntier, fmtPct, joindre, ajouterMesures, jointureSpatiale,
  SEUILS_OCCUPATION, BLEUS, libellesClasses, texteSur, SOURCE_RGPH, SOURCE_LIMITES, AUTEUR
} from "./commun.js";

let lignes, geoBrut, points, correspondance;
try {
  [lignes, geoBrut, points, correspondance] = await Promise.all([
    d3.csv("../data/dataset.csv", d3.autoType),
    d3.json("../data/geographic_data.geojson"),
    d3.json("../data/etablissements_enseignement_osm.geojson"),
    d3.csv("table_correspondance.csv")
  ]);
} catch (err) {
  const boite = document.getElementById("erreur");
  boite.style.display = "block";
  document.getElementById("etat").style.display = "none";
  boite.textContent = "Données introuvables : ouvrez la page avec un serveur local, depuis la racine du TP. Détail : " + err.message;
  throw err;
}
console.log("Le kit fonctionne :", lignes.length, "lignes,", geoBrut.features.length, "polygones,", points.features.length, "points.");
document.getElementById("etat").remove(); // la carte est prête : le message du kit n'a plus lieu d'être

// ---------------------------------------------------------------------------
// Sens des anneaux : le fichier suit la RFC 7946 (antihoraire), d3-geo attend l'inverse.
// ---------------------------------------------------------------------------
const geo = rembobinerPourD3(geoBrut);
const aireMax = d3.max(geo.features, f => d3.geoArea(f));
console.log(`Contrôle des anneaux : plus grande aire = ${aireMax.toFixed(4)} sr (attendu bien moins que 0,1 ; Terre = 12,57)`);
if (aireMax > 0.1) throw new Error("Anneaux mal orientés : la carte serait un rectangle plein.");

// ---------------------------------------------------------------------------
// Tâche 1.2 : jointure attributaire (diagnostic, correspondance, jointure à gauche, contrôles)
// ---------------------------------------------------------------------------
const {wilayas, national} = joindre(lignes, geo, correspondance);

// ---------------------------------------------------------------------------
// Tâche 1.3 : jointure spatiale établissements OSM → wilayas
// ---------------------------------------------------------------------------
const {compte, hors} = jointureSpatiale(geo, points);
const sommeComptes = d3.sum(compte.values(), c => c.total);
console.group("Tâche 1.3 : jointure spatiale (656 points)");
console.table([...compte].map(([nom, c]) => ({wilaya: nom, etablissements: c.total, universites: c.universites})));
console.log(`Somme des comptes ${sommeComptes} + hors wilaya ${hors.length} = ${sommeComptes + hors.length} (attendu 656)`);
console.log("Exemples de points hors wilaya [lon, lat] :", hors.slice(0, 6).map(p => p.geometry.coordinates));
// Essai SANS rembobinage : chaque polygone y est « tout le globe sauf la wilaya ».
const essai = jointureSpatiale(geoBrut, points);
console.log("Sans rembobinerPourD3 :", [...essai.compte].map(([n, c]) => `${n} ${c.total}`).join(" ; "), `; hors : ${essai.hors.length}`);
console.groupEnd();

// ---------------------------------------------------------------------------
// Tâche 1.4 : absolu, part, taux, densité
// Indicateur retenu : taux_occupation_14_64 (occupés ÷ population de 14-64 ans).
// Il répond à « quelle chance a une personne en âge de travailler d'avoir un emploi ici ? » :
// il ne dépend ni de la taille de la wilaya (contrairement aux effectifs), ni de la propension
// à se déclarer chercheur d'emploi (contrairement au taux de chômage, calculé sur les seuls actifs).
// ---------------------------------------------------------------------------
ajouterMesures(wilayas, national);
console.group("Tâche 1.4 : quatre mesures pour deux wilayas");
for (const nom of ["Hodh Chargui", "Nouakchott Nord"]) {
  const w = wilayas.find(d => d.nom === nom);
  console.log(`${nom} : chômeurs ${fmtEntier(w.chomeurs)} (effectif) ; part des emplois du pays ${fmt1(w.part_emplois)} % ; ` +
    `${fmt1(w.emplois_pour_1000)} emplois pour 1 000 personnes de 14-64 ans ; densité ${fmt1(w.densite)} hab./km² ; ` +
    `chômage recalculé ${fmt1(w.taux_chomage_recalcule)} % (fichier : ${fmt1(w.taux_chomage_14_64)} %)`);
}
const ecartMax = d3.max(wilayas, w => Math.abs(w.taux_chomage_recalcule - w.taux_chomage_14_64));
console.log(`Écart maximal entre chômage recalculé et fichier, 15 wilayas : ${ecartMax.toFixed(3)} point`);
console.groupEnd();

// ---------------------------------------------------------------------------
// Tâche 1.5 : trois classifications du même indicateur, 5 classes, même palette
// ---------------------------------------------------------------------------
const valeur = w => w.taux_occupation_14_64;
const valeurs = wilayas.map(valeur);
const k = 5;
const echelles = {
  // Seuils ronds annoncés : 30, 35, 40, 50 %. Ils donnent exactement les classes de Jenks (vérifié ci-dessous).
  seuils: {nom: "seuils ronds (mêmes classes que Jenks)", echelle: d3.scaleThreshold().domain(SEUILS_OCCUPATION).range(BLEUS)},
  // Quantiles : 3 wilayas par classe quelles que soient les valeurs.
  quantiles: {nom: "quantiles (3 wilayas par classe)", echelle: d3.scaleQuantile().domain(valeurs).range(BLEUS)},
  // Intervalles égaux : [min, max] coupé en 5 tranches de même largeur.
  egaux: {nom: "intervalles égaux", echelle: d3.scaleQuantize().domain(d3.extent(valeurs)).range(BLEUS)}
};
const seuilsDe = m => m === "seuils" ? SEUILS_OCCUPATION
  : m === "quantiles" ? echelles.quantiles.echelle.quantiles() : echelles.egaux.echelle.thresholds();
const jenks = d3.scaleThreshold().domain(seuilsJenks(valeurs, k)).range(BLEUS);
const differences = wilayas.filter(w => jenks(valeur(w)) !== echelles.seuils.echelle(valeur(w))).length;
console.group("Tâche 1.5 : seuils de chaque méthode");
console.log("Jenks (lib/jenks.js) :", jenks.domain(), "; bornes", bornesJenks(valeurs, k));
for (const m of Object.keys(echelles)) {
  const e = echelles[m].echelle;
  const effectifs = BLEUS.map(c => wilayas.filter(w => e(valeur(w)) === c).length);
  console.log(`${echelles[m].nom} : seuils ${seuilsDe(m).map(s => s.toFixed(2)).join(" | ")} ; wilayas par classe ${effectifs.join("-")}`);
}
console.log(`Wilayas dont la classe diffère entre seuils ronds et Jenks : ${differences}`);
console.groupEnd();

// ---------------------------------------------------------------------------
// Tâche 1.6 : la carte publiable
// ---------------------------------------------------------------------------
document.getElementById("titre").textContent =
  "Quatre wilayas du nord et de la côte dépassent 43 % de 14-64 ans en emploi ; les onze autres restent sous 38 %";
document.getElementById("sous-titre").innerHTML =
  `Taux d'occupation&nbsp;: personnes de 14 à 64 ans ayant un emploi ÷ population de 14 à 64 ans, en %, par wilaya. ` +
  `Recensement de 2023 (réponses déclarées). Moyenne nationale&nbsp;: ${fmt1(national.taux_occupation_14_64)}&nbsp;%.`;
document.getElementById("source").innerHTML =
  `Source&nbsp;: ${SOURCE_RGPH}&nbsp;; ${SOURCE_LIMITES}. Projection Equal Earth (aires égales). ` +
  `Pas d'échelle ni de flèche du nord&nbsp;: carte d'un seul pays, nord en haut, et une échelle serait fausse hors du centre sur cette projection. ` +
  `Réalisation&nbsp;: ${AUTEUR}.`;

const L = 900, H = 620;
const svg = d3.select("#carte").append("svg").attr("viewBox", [0, 0, L, H])
  .attr("role", "img").attr("aria-labelledby", "titre");
const projection = d3.geoEqualEarth().fitExtent([[10, 10], [590, 610]], geo);
const chemin = d3.geoPath(projection);

const gCarte = svg.append("g");
const gEtiq = svg.append("g");

// Carton de Nouakchott : seconde projection cadrée sur les 3 wilayas de la capitale.
const nkc = {type: "FeatureCollection", features: geo.features.filter(f => f.properties.adm1_name.startsWith("Nouakchott"))};
const cadre = {x: 640, y: 330, l: 240, h: 260};
const projCarton = d3.geoEqualEarth().fitExtent([[cadre.x + 20, cadre.y + 34], [cadre.x + cadre.l - 20, cadre.y + cadre.h - 14]], nkc);
const cheminCarton = d3.geoPath(projCarton);
svg.append("rect").attr("x", cadre.x).attr("y", cadre.y).attr("width", cadre.l).attr("height", cadre.h)
  .attr("fill", "none").attr("stroke", "#9aa0ab");
svg.append("text").attr("x", cadre.x + 10).attr("y", cadre.y + 20).attr("font-size", 13).attr("fill", "#4a5263")
  .text("Carton : Nouakchott (3 wilayas)");
const gCarton = svg.append("g");
const gEtiqCarton = svg.append("g");
// Rectangle de repère sur la carte principale, relié au carton.
const [[bx0, by0], [bx1, by1]] = chemin.bounds(nkc);
svg.append("rect").attr("x", bx0 - 4).attr("y", by0 - 4).attr("width", bx1 - bx0 + 8).attr("height", by1 - by0 + 8)
  .attr("fill", "none").attr("stroke", "#4a5263").attr("stroke-width", 1);

// Décalages d'étiquettes (en pixels) pour les wilayas étroites.
// Dakhlet Nouadhibou est une bande étroite : étiquette dans l'océan, reliée par un trait.
const decalage = {"Dakhlet Nouadhibou": [-74, -40], "Trarza": [-6, 6], "Gorgol": [4, 2], "Guidimagha": [16, -2],
  "Brakna": [0, -4], "Assaba": [-8, -6], "Hodh El Gharbi": [14, 16]};
const dehors = new Set(["Dakhlet Nouadhibou"]); // étiquettes posées hors du polygone : texte foncé, trait de rappel

const legende = d3.select("#legende");

function dessiner(methode) {
  const {echelle, nom} = echelles[methode];
  d3.selectAll(".bascule button").attr("aria-pressed", function () { return this.dataset.methode === methode; });

  // Carte principale (toutes les wilayas, Nouakchott comprise, même si elle y est minuscule).
  gCarte.selectAll("path").data(wilayas, w => w.pcode).join("path")
    .attr("class", "wilaya").attr("d", w => chemin(w.feature))
    .attr("fill", w => echelle(valeur(w)))
    .append("title").text(w => `${w.nom} : ${fmtPct(valeur(w))}`);

  // Étiquettes directes : nom et valeur (hors Nouakchott, étiquetée dans le carton).
  const horsNkc = wilayas.filter(w => !w.nom.startsWith("Nouakchott"));
  gEtiq.selectAll("text").data(horsNkc, w => w.pcode).join("text")
    .attr("class", "etiquette").attr("text-anchor", "middle")
    .attr("transform", w => {
      const [x, y] = chemin.centroid(w.feature), [dx, dy] = decalage[w.nom] ?? [0, 0];
      return `translate(${x + dx},${y + dy})`;
    })
    .attr("fill", w => dehors.has(w.nom) ? "#1d2433" : texteSur(BLEUS, echelle(valeur(w))))
    .attr("stroke", w => !dehors.has(w.nom) && texteSur(BLEUS, echelle(valeur(w))) === "#fff" ? "rgba(0,0,0,.25)" : "rgba(255,255,255,.85)")
    .attr("stroke-width", 3)
    .html(w => dehors.has(w.nom)
      ? `<tspan x="0">Dakhlet</tspan><tspan x="0" dy="1.15em">Nouadhibou</tspan><tspan x="0" dy="1.15em" class="val">${fmt1(valeur(w))} %</tspan>`
      : `<tspan x="0">${w.nom}</tspan><tspan x="0" dy="1.15em" class="val">${fmt1(valeur(w))} %</tspan>`);

  gEtiq.selectAll("line").data(horsNkc.filter(w => dehors.has(w.nom)), w => w.pcode).join("line")
    .attr("stroke", "#4a5263").attr("stroke-width", 0.8)
    .each(function (w) {
      const [x, y] = chemin.centroid(w.feature), [dx, dy] = decalage[w.nom];
      d3.select(this).attr("x1", x + dx + 30).attr("y1", y + dy + 10).attr("x2", x - 2).attr("y2", y - 4);
    });

  gCarton.selectAll("path").data(wilayas.filter(w => w.nom.startsWith("Nouakchott")), w => w.pcode).join("path")
    .attr("class", "wilaya").attr("d", w => cheminCarton(w.feature)).attr("fill", w => echelle(valeur(w)));
  gEtiqCarton.selectAll("text").data(wilayas.filter(w => w.nom.startsWith("Nouakchott")), w => w.pcode).join("text")
    .attr("class", "etiquette").attr("text-anchor", "middle")
    .attr("transform", w => { const [x, y] = cheminCarton.centroid(w.feature); return `translate(${x},${y})`; })
    .attr("fill", w => texteSur(BLEUS, echelle(valeur(w))))
    .attr("stroke", w => texteSur(BLEUS, echelle(valeur(w))) === "#fff" ? "rgba(0,0,0,.25)" : "rgba(255,255,255,.85)")
    .attr("stroke-width", 3)
    .html(w => `<tspan x="0">${w.nom.replace("Nouakchott ", "")}</tspan><tspan x="0" dy="1.15em" class="val">${fmt1(valeur(w))} %</tspan>`);

  // Légende : bornes, unité, méthode, effectif de chaque classe. (Aucune donnée absente pour cet indicateur.)
  const seuils = seuilsDe(methode);
  const libelles = libellesClasses(seuils.map(s => Math.round(s * 10) / 10));
  const effectifs = BLEUS.map(c => wilayas.filter(w => echelle(valeur(w)) === c).length);
  const gL = svg.selectAll("g.legende").data([null]).join("g").attr("class", "legende").attr("transform", "translate(640,24)");
  gL.selectAll("text.t").data([`Part des 14-64 ans en emploi`, `Classes : ${nom.replace(" (mêmes classes que Jenks)", " = Jenks")}`]).join("text").attr("class", "t")
    .attr("y", (d, i) => i * 18).attr("font-size", (d, i) => i ? 12.5 : 14).attr("font-weight", (d, i) => i ? 400 : 700)
    .attr("fill", (d, i) => i ? "#4a5263" : "#1d2433").text(d => d);
  const rangee = gL.selectAll("g.classe").data(BLEUS.map((c, i) => ({c, lib: libelles[i], n: effectifs[i]})).reverse())
    .join("g").attr("class", "classe").attr("transform", (d, i) => `translate(0,${34 + i * 26})`);
  rangee.selectAll("rect").data(d => [d]).join("rect").attr("width", 26).attr("height", 18).attr("fill", d => d.c).attr("stroke", "#9aa0ab");
  rangee.selectAll("text").data(d => [d]).join("text").attr("x", 34).attr("y", 13.5).attr("font-size", 13)
    .text(d => `${d.lib}  (${d.n} wilaya${d.n > 1 ? "s" : ""})`);
  gL.selectAll("text.nat").data([null]).join("text").attr("class", "nat").attr("y", 34 + 5 * 26 + 14).attr("font-size", 12.5).attr("fill", "#4a5263")
    .text(`Moyenne nationale : ${fmt1(national.taux_occupation_14_64)} %`);
  legende.text(""); // la légende est dans le SVG, pour qu'elle figure sur la capture
}

const depart = new URLSearchParams(location.search).get("methode") ?? "seuils";
dessiner(depart in echelles ? depart : "seuils");
d3.selectAll(".bascule button").on("click", function () { dessiner(this.dataset.methode); });

// ---------------------------------------------------------------------------
// Tableaux de travail, dans la page (repliés) : jointure spatiale, mesures, seuils.
// ---------------------------------------------------------------------------
const details = d3.select("#controles");
function tableau(titre, colonnes, rangs) {
  details.append("h3").style("font-size", "15px").text(titre);
  const t = details.append("table");
  t.append("tr").selectAll("th").data(colonnes).join("th").text(d => d);
  t.selectAll("tr.r").data(rangs).join("tr").attr("class", "r").selectAll("td").data(d => d).join("td").text(d => d);
}
tableau(`Jointure spatiale : ${sommeComptes} points dans une wilaya + ${hors.length} hors wilaya = ${sommeComptes + hors.length}`,
  ["Wilaya", "Établissements OSM", "dont universités"],
  [...compte].sort((a, b) => b[1].total - a[1].total).map(([n, c]) => [n, c.total, c.universites]));
tableau("Mesures (tâche 1.4)", ["Wilaya", "Chômeurs", "Part des emplois (%)", "Emplois / 1 000 (14-64)", "Densité (hab./km²)", "Taux d'occupation (%)"],
  wilayas.slice().sort((a, b) => valeur(b) - valeur(a)).map(w =>
    [w.nom, fmtEntier(w.chomeurs), fmt1(w.part_emplois), fmt1(w.emplois_pour_1000), fr.format(",.1f")(w.densite), fmt1(valeur(w))]));
tableau("Seuils des classifications (tâche 1.5)", ["Méthode", "Seuils", "Wilayas par classe"],
  Object.keys(echelles).map(m => [echelles[m].nom, seuilsDe(m).map(s => fmt1(s)).join(" | "),
    BLEUS.map(c => wilayas.filter(w => echelles[m].echelle(valeur(w)) === c).length).join("-")]));

// Pour les captures automatiques : signaler que la carte est dessinée.
document.body.dataset.pret = "oui";
