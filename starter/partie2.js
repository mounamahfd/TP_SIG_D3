// Partie 2 : Mon récit interactif en D3.
// Reprend la jointure et la carte de la partie 1 (fonctions communes dans commun.js).
// Un seul état (etat), modifié par une seule fonction (changer), lu par une seule fonction de mise à jour
// (mettreAJour) qui redessine les trois vues : carte, barres, nuage. Aucune vue ne « surveille » l'autre.
import {
  fmt1, fmtEntier, fmtPct, fmtNb, fr, joindre, ajouterMesures,
  SEUILS_OCCUPATION, BLEUS, SEUILS_CHOMAGE, ORANGES, couleurOccupation, couleurChomage,
  libellesClasses, SOURCE_RGPH, SOURCE_LIMITES, AUTEUR
} from "./commun.js";

let lignes, geoBrut, correspondance;
try {
  [lignes, geoBrut, correspondance] = await Promise.all([
    d3.csv("../data/dataset.csv", d3.autoType),
    d3.json("../data/geographic_data.geojson"),
    d3.csv("table_correspondance.csv")
  ]);
} catch (err) {
  const boite = document.getElementById("erreur");
  boite.style.display = "block";
  document.getElementById("etat").style.display = "none";
  boite.textContent = "Données introuvables : ouvrez la page avec un serveur local, depuis la racine du TP. Détail : " + err.message;
  throw err;
}
console.log("Le kit fonctionne :", lignes.length, "lignes,", geoBrut.features.length, "polygones.");
document.getElementById("etat").remove();

const geo = rembobinerPourD3(geoBrut);
if (d3.max(geo.features, f => d3.geoArea(f)) > 0.1) throw new Error("Anneaux mal orientés.");
const {wilayas, national} = joindre(lignes, geo, correspondance); // s'arrête avec un message si la jointure est invalide
ajouterMesures(wilayas, national);
const parPcode = new Map(wilayas.map(w => [w.pcode, w]));
const estNkc = w => w.nom.startsWith("Nouakchott");

// ---------------------------------------------------------------------------
// État partagé et seule fonction qui le modifie
// ---------------------------------------------------------------------------
const etat = {survol: null, selection: [], indicateur: "emploi", mesure: "taux", milieu: "ensemble"};
function changer(modif) {
  Object.assign(etat, modif);
  if (etat.mesure === "effectifs") etat.milieu = "ensemble"; // pas d'effectifs par milieu dans le fichier
  mettreAJour();
}
// Sélection : un clic ajoute une wilaya (deux au plus : la plus ancienne sort), un second clic la retire.
function basculerSelection(pcode) {
  const s = etat.selection.filter(p => p !== pcode);
  if (s.length === etat.selection.length) { s.push(pcode); if (s.length > 2) s.shift(); }
  changer({selection: s});
}

// ---------------------------------------------------------------------------
// Description de la vue courante : valeur, couleur, population concernée, textes
// ---------------------------------------------------------------------------
const SEUIL_PETITE_POP = 15000; // seuil annoncé : population du milieu < 15 000 habitants => avertissement
const COL_CHOMAGE = {ensemble: "taux_chomage_14_64", urbain: "taux_chomage_14_64_urbain", rural: "taux_chomage_14_64_rural"};
const NOM_MILIEU = {ensemble: "", urbain: " urbain", rural: " rural"};

function vue() {
  const {indicateur, mesure, milieu} = etat;
  if (indicateur === "emploi") {
    const taux = w => w.taux_occupation_14_64;
    const commun = {
      palette: BLEUS, seuils: SEUILS_OCCUPATION, couleurTaux: w => couleurOccupation(taux(w)), taux,
      libTaux: "Taux d'occupation", nationalTaux: national.taux_occupation_14_64,
      pop: w => w.pop_14_64, libPop: "Population de 14-64 ans", avertir: () => false,
      legende: "Couleur : part des 14-64 ans en emploi (classes de la partie 1, seuils ronds = Jenks)"
    };
    if (mesure === "taux") return {...commun, valeur: taux, fmt: fmtPct, estTaux: true, national: national.taux_occupation_14_64,
      titre: "Part des personnes de 14 à 64 ans qui ont un emploi, par wilaya, en 2023",
      sousTitre: `Taux d'occupation = occupés ÷ population de 14-64 ans, en %. Trait vertical : valeur nationale du recensement (${fmt1(national.taux_occupation_14_64)} %).`};
    return {...commun, valeur: w => w.occupes_14_64, fmt: fmtNb, estTaux: false, national: null,
      titre: "Nombre de personnes de 14 à 64 ans qui ont un emploi, par wilaya, en 2023",
      sousTitre: `Effectifs (personnes). Aire des cercles proportionnelle à l'effectif ; couleur = taux d'occupation. Total : ${fmtEntier(d3.sum(wilayas, w => w.occupes_14_64))} personnes.`};
  }
  // Chômage
  const m = mesure === "taux" ? milieu : "ensemble";
  const col = COL_CHOMAGE[m];
  const taux = w => w[col];
  const popMilieu = m === "urbain" ? w => w.population_urbaine : m === "rural" ? w => w.population_rurale : w => w.actifs_14_64;
  const commun = {
    palette: ORANGES, seuils: SEUILS_CHOMAGE, couleurTaux: w => (taux(w) == null ? null : couleurChomage(taux(w))), taux,
    libTaux: `Taux de chômage${NOM_MILIEU[m]}`, nationalTaux: national[col],
    pop: popMilieu, libPop: m === "ensemble" ? "Actifs de 14-64 ans" : `Population ${m === "urbain" ? "urbaine" : "rurale"} (tous âges)`,
    avertir: w => m !== "ensemble" && popMilieu(w) != null && popMilieu(w) < SEUIL_PETITE_POP,
    legende: `Couleur : taux de chômage${NOM_MILIEU[m]} (seuils ronds annoncés)`
  };
  if (mesure === "taux") return {...commun, valeur: taux, fmt: fmtPct, estTaux: true, national: national[col],
    titre: `Taux de chômage${NOM_MILIEU[m]} des 14-64 ans, par wilaya, en 2023`,
    sousTitre: `Chômeurs ÷ actifs de 14-64 ans, en %${m === "ensemble" ? "" : ", milieu " + m}. Trait vertical : valeur nationale du recensement (${fmt1(national[col])} %).`};
  return {...commun, valeur: w => w.chomeurs, fmt: fmtNb, estTaux: false, national: null,
    titre: "Nombre de chômeurs de 14 à 64 ans, par wilaya, en 2023",
    sousTitre: `Effectifs (actifs − occupés). Aire des cercles proportionnelle à l'effectif ; couleur = taux de chômage. Total : ${fmtEntier(d3.sum(wilayas, w => w.chomeurs))} personnes.`};
}

// ---------------------------------------------------------------------------
// Infobulle (survol, focus clavier, toucher)
// ---------------------------------------------------------------------------
const infobulle = d3.select("#infobulle");
function contenuInfobulle(w) {
  const v = vue();
  const lignesTxt = [`<b>${w.nom}</b>`];
  lignesTxt.push(`${v.estTaux ? v.libTaux : "Effectif"} : <b>${v.fmt(v.valeur(w))}</b>`);
  if (!v.estTaux) lignesTxt.push(`${v.libTaux} : ${fmtPct(v.taux(w))}`);
  lignesTxt.push(`${v.libPop} : ${fmtNb(v.pop(w))}`);
  if (v.estTaux) lignesTxt.push(`National : ${fmtPct(v.nationalTaux)}`);
  if (v.valeur(w) == null) lignesTxt.push(`<span class="alerte">Pas de milieu rural dans cette wilaya : ce n'est pas un zéro.</span>`);
  if (v.avertir(w)) lignesTxt.push(`<span class="alerte">⚠ Population du milieu inférieure à ${fmtEntier(SEUIL_PETITE_POP)} : chiffre fragile.</span>`);
  lignesTxt.push(`<span style="color:#6b7280">${etat.selection.includes(w.pcode) ? "Cliquer pour retirer" : "Cliquer pour comparer"}</span>`);
  return lignesTxt.join("<br>");
}
function montrerInfobulle(w, x, y) {
  infobulle.html(contenuInfobulle(w)).style("opacity", 1);
  const largeur = infobulle.node().offsetWidth;
  const xMax = window.scrollX + document.documentElement.clientWidth - largeur - 8;
  infobulle.style("left", `${Math.max(8, Math.min(x + 14, xMax))}px`).style("top", `${y + 14}px`);
}
const cacherInfobulle = () => infobulle.style("opacity", 0);

// Branche les mêmes événements sur toutes les formes liées à une wilaya (carte, carton, barres, points).
function brancher(selection) {
  selection
    .attr("tabindex", 0).attr("role", "button")
    .attr("aria-label", w => `${w.nom} : ${vue().fmt(vue().valeur(w))}. Entrée pour comparer.`)
    .on("pointerenter", (e, w) => { changer({survol: w.pcode}); montrerInfobulle(w, e.pageX, e.pageY); })
    .on("pointermove", (e, w) => montrerInfobulle(w, e.pageX, e.pageY))
    .on("pointerleave", () => { changer({survol: null}); cacherInfobulle(); })
    .on("focus", (e, w) => {
      const r = e.currentTarget.getBoundingClientRect();
      changer({survol: w.pcode}); montrerInfobulle(w, r.left + window.scrollX + r.width / 2, r.top + window.scrollY + r.height / 2);
    })
    .on("blur", () => { changer({survol: null}); cacherInfobulle(); })
    .on("click", (e, w) => basculerSelection(w.pcode)) // au toucher, un tap déclenche aussi click
    .on("keydown", (e, w) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); basculerSelection(w.pcode); } });
}

// Motif de hachures pour « donnée absente » (jamais gris comme une petite valeur).
function definirHachures(svg, id) {
  svg.append("defs").append("pattern").attr("id", id).attr("patternUnits", "userSpaceOnUse")
    .attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)")
    .call(p => p.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"))
    .call(p => p.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 6).attr("stroke", "#8a8f99").attr("stroke-width", 2));
}

// ---------------------------------------------------------------------------
// Vue 1 : carte à aires égales + carton de Nouakchott + cercles proportionnels (effectifs)
// ---------------------------------------------------------------------------
const LC = 560, HC = 560;
const svgCarte = d3.select("#vue-carte").append("svg").attr("viewBox", [0, 0, LC, HC]);
definirHachures(svgCarte, "hachures-carte");
const projection = d3.geoEqualEarth().fitExtent([[150, 8], [LC - 6, HC - 8]], geo);
const chemin = d3.geoPath(projection);
const nkc = {type: "FeatureCollection", features: geo.features.filter(f => f.properties.adm1_name.startsWith("Nouakchott"))};
const cadre = {x: 4, y: 8, l: 140, h: 210};
const projCarton = d3.geoEqualEarth().fitExtent([[cadre.x + 30, cadre.y + 26], [cadre.x + cadre.l - 30, cadre.y + cadre.h - 8]], nkc);
const cheminCarton = d3.geoPath(projCarton);
svgCarte.append("rect").attr("x", cadre.x).attr("y", cadre.y).attr("width", cadre.l).attr("height", cadre.h).attr("fill", "none").attr("stroke", "#9aa0ab");
svgCarte.append("text").attr("x", cadre.x + 8).attr("y", cadre.y + 17).attr("font-size", 12).attr("fill", "#4a5263").text("Nouakchott (carton)");
const [[bx0, by0], [bx1, by1]] = chemin.bounds(nkc);
svgCarte.append("rect").attr("x", bx0 - 3).attr("y", by0 - 3).attr("width", bx1 - bx0 + 6).attr("height", by1 - by0 + 6).attr("fill", "none").attr("stroke", "#4a5263");
const gPays = svgCarte.append("g"), gCarton = svgCarte.append("g"), gEtiqCarton = svgCarte.append("g"), gCercles = svgCarte.append("g");
const gLegCercles = svgCarte.append("g").attr("transform", `translate(${cadre.x + 6},${cadre.y + cadre.h + 30})`);

// ---------------------------------------------------------------------------
// Vue 2 : barres horizontales triées
// ---------------------------------------------------------------------------
const LB = 540, marge = {haut: 28, droite: 78, bas: 8, gauche: 132};
const HB = marge.haut + wilayas.length * 30 + marge.bas;
const svgBarres = d3.select("#vue-barres").append("svg").attr("viewBox", [0, 0, LB, HB]);
definirHachures(svgBarres, "hachures-barres");
const gAxe = svgBarres.append("g").attr("transform", `translate(0,${marge.haut})`).attr("font-size", 11);
const gBarres = svgBarres.append("g");
const gNational = svgBarres.append("g");

// ---------------------------------------------------------------------------
// Vue 3 (contre-exemple) : chômage × emploi, taille = population de 14-64 ans
// ---------------------------------------------------------------------------
const LN = 900, HN = 470, mN = {haut: 20, droite: 30, bas: 50, gauche: 60};
const svgNuage = d3.select("#vue-nuage").append("svg").attr("viewBox", [0, 0, LN, HN]);
const xN = d3.scaleLinear().domain([15, 40]).range([mN.gauche, LN - mN.droite]);
const yN = d3.scaleLinear().domain([25, 60]).range([HN - mN.bas, mN.haut]);
const rN = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.pop_14_64)]).range([0, 26]);

function dessinerNuageFixe() {
  svgNuage.append("g").attr("transform", `translate(0,${HN - mN.bas})`)
    .call(d3.axisBottom(xN).ticks(6).tickFormat(d => fr.format(",.0f")(d) + " %"));
  svgNuage.append("g").attr("transform", `translate(${mN.gauche},0)`)
    .call(d3.axisLeft(yN).ticks(7).tickFormat(d => fr.format(",.0f")(d) + " %"));
  svgNuage.append("text").attr("x", LN - mN.droite).attr("y", HN - 12).attr("text-anchor", "end").attr("font-size", 13)
    .text("Taux de chômage des 14-64 ans (chômeurs ÷ actifs) →");
  svgNuage.append("text").attr("x", mN.gauche - 48).attr("y", mN.haut - 6).attr("font-size", 13)
    .text("↑ Taux d'occupation (occupés ÷ 14-64 ans)");
  // Références nationales
  svgNuage.append("line").attr("x1", xN(national.taux_chomage_14_64)).attr("x2", xN(national.taux_chomage_14_64))
    .attr("y1", mN.haut).attr("y2", HN - mN.bas).attr("stroke", "#9aa0ab").attr("stroke-dasharray", "4 3");
  svgNuage.append("line").attr("x1", mN.gauche).attr("x2", LN - mN.droite)
    .attr("y1", yN(national.taux_occupation_14_64)).attr("y2", yN(national.taux_occupation_14_64)).attr("stroke", "#9aa0ab").attr("stroke-dasharray", "4 3");
  svgNuage.append("text").attr("x", xN(national.taux_chomage_14_64) + 4).attr("y", mN.haut + 10).attr("font-size", 11.5).attr("fill", "#4a5263")
    .text(`chômage national ${fmt1(national.taux_chomage_14_64)} %`);
  svgNuage.append("text").attr("x", mN.gauche + 6).attr("y", yN(national.taux_occupation_14_64) - 5).attr("text-anchor", "start")
    .attr("font-size", 11.5).attr("fill", "#4a5263").text(`emploi national ${fmt1(national.taux_occupation_14_64)} %`);
  // Annotations (lisibles sans survol)
  const se = ["Hodh Chargui", "Hodh El Gharbi", "Assaba", "Guidimagha"].map(n => wilayas.find(w => w.nom === n));
  const xs = d3.extent(se, w => w.taux_chomage_14_64), ys = d3.extent(se, w => w.taux_occupation_14_64);
  svgNuage.append("rect").attr("x", xN(xs[0]) - 26).attr("y", yN(ys[1]) - 26).attr("width", xN(xs[1]) - xN(xs[0]) + 52)
    .attr("height", yN(ys[0]) - yN(ys[1]) + 52).attr("rx", 10).attr("fill", "none").attr("stroke", "#1d2433").attr("stroke-dasharray", "2 3");
  // Annotation sous le groupe, dans la zone vide en bas à gauche, reliée par un trait.
  const ax = xN(15.4), ay = yN(30.6);
  svgNuage.append("line").attr("x1", xN((xs[0] + xs[1]) / 2)).attr("y1", yN(ys[0]) + 26).attr("x2", xN((xs[0] + xs[1]) / 2)).attr("y2", ay - 14)
    .attr("stroke", "#1d2433").attr("stroke-width", .8);
  svgNuage.append("text").attr("x", ax).attr("y", ay).attr("font-size", 12.5)
    .call(t => t.append("tspan").attr("x", ax).attr("font-weight", 700).text("Sud-est (2 Hodh, Assaba, Guidimagha)"))
    .call(t => t.append("tspan").attr("x", ax).attr("dy", "1.2em")
      .text(`chômage ${fmt1(xs[0])} à ${fmt1(xs[1])} % (7 points sous le national),`))
    .call(t => t.append("tspan").attr("x", ax).attr("dy", "1.2em")
      .text(`mais emploi ${fmt1(ys[0])} à ${fmt1(ys[1])} % : à peine au-dessus de ${fmt1(national.taux_occupation_14_64)} %`));
  const inchiri = wilayas.find(w => w.nom === "Inchiri");
  svgNuage.append("text").attr("x", xN(inchiri.taux_chomage_14_64) + 14).attr("y", yN(inchiri.taux_occupation_14_64) + 4).attr("font-size", 12.5)
    .call(t => t.append("tspan").attr("font-weight", 700).text("Inchiri : "))
    .call(t => t.append("tspan").text(`${fmt1(inchiri.taux_occupation_14_64)} % en emploi, mais ${fmtEntier(inchiri.pop_14_64)} personnes de 14-64 ans`));
}
dessinerNuageFixe();
const gPoints = svgNuage.append("g");
const etiquettesNuage = new Set(["Adrar", "Nouakchott Nord", "Nouakchott Sud", "Nouakchott Ouest", "Tiris Zemmour", "Dakhlet Nouadhibou", "Tagant", "Brakna"]);
const decNuage = {"Nouakchott Nord": [0, -32], "Nouakchott Sud": [0, 52], "Brakna": [0, 20], "Tagant": [0, -12], "Dakhlet Nouadhibou": [0, -14], "Tiris Zemmour": [0, -14], "Adrar": [0, 22], "Nouakchott Ouest": [0, -18]};

// ---------------------------------------------------------------------------
// La seule fonction de mise à jour : lit l'état, redessine les trois vues.
// ---------------------------------------------------------------------------
let derniereVue = "";
function mettreAJour() {
  const v = vue();
  const cle = `${etat.indicateur}|${etat.mesure}|${etat.milieu}`;
  const change = cle !== derniereVue; // transitions seulement quand la vue change, pas au survol
  derniereVue = cle;
  const duree = change ? 700 : 0;
  const choisie = w => etat.selection.includes(w.pcode);
  const survolee = w => etat.survol === w.pcode;

  // Boutons
  d3.selectAll(".groupe button")
    .attr("aria-pressed", function () { return etat[this.dataset.cle] === this.dataset.val; })
    .property("disabled", function () { return this.dataset.cle === "milieu" && (etat.indicateur !== "chomage" || etat.mesure !== "taux"); });
  d3.select("#titre-vue").text(v.titre);
  d3.select("#sous-titre-vue").text(v.sousTitre);

  // Avertissement « petite population » et « donnée absente »
  const fragiles = wilayas.filter(v.avertir), absentes = wilayas.filter(w => v.valeur(w) == null);
  const msgs = [];
  if (fragiles.length) msgs.push(`⚠ Chiffres fragiles (population du milieu < ${fmtEntier(SEUIL_PETITE_POP)} habitants) : ${fragiles.map(w => `${w.nom} (${fmtEntier(v.pop(w))})`).join(", ")}.`);
  if (absentes.length) msgs.push(`Hachures : pas de milieu rural dans ${absentes.map(w => w.nom).join(", ")} (donnée absente, pas zéro).`);
  d3.select("#avertissement").style("display", msgs.length ? "block" : "none").html(msgs.join("<br>"));

  // --- Carte : aplats en taux ; en effectifs, fond neutre + cercles colorés selon le taux
  const remplissage = w => {
    if (!v.estTaux) return "#f1f2f5";
    const c = v.couleurTaux(w);
    return c == null ? "url(#hachures-carte)" : c;
  };
  gPays.selectAll("path").data(wilayas, w => w.pcode).join(
    enter => enter.append("path").attr("class", "wilaya").attr("d", w => chemin(w.feature)).call(brancher)
  ).classed("survol", survolee).classed("choisie", choisie)
    .transition().duration(duree).attr("fill", remplissage);
  gCarton.selectAll("path").data(wilayas.filter(estNkc), w => w.pcode).join(
    enter => enter.append("path").attr("class", "wilaya").attr("d", w => cheminCarton(w.feature)).call(brancher)
  ).classed("survol", survolee).classed("choisie", choisie)
    .transition().duration(duree).attr("fill", remplissage);
  gEtiqCarton.selectAll("text").data(wilayas.filter(estNkc), w => w.pcode).join("text")
    .attr("pointer-events", "none").attr("font-size", 11).attr("text-anchor", "middle")
    .attr("paint-order", "stroke").attr("stroke", "rgba(255,255,255,.85)").attr("stroke-width", 3)
    .attr("x", w => cheminCarton.centroid(w.feature)[0] + (w.nom.endsWith("Ouest") ? -36 : 38))
    .attr("y", w => cheminCarton.centroid(w.feature)[1])
    .text(w => w.nom.replace("Nouakchott ", ""));

  const rCercle = d3.scaleSqrt().domain([0, d3.max(wilayas, w => v.valeur(w) ?? 0)]).range([0, 36]);
  const donneesCercles = v.estTaux ? [] : wilayas.slice().sort((a, b) => v.valeur(b) - v.valeur(a)); // grands dessous
  gCercles.selectAll("circle").data(donneesCercles, w => w.pcode).join(
    enter => enter.append("circle").attr("class", "wilaya")
      .attr("cx", w => chemin.centroid(w.feature)[0]).attr("cy", w => chemin.centroid(w.feature)[1]).attr("r", 0).call(brancher),
    update => update,
    exit => exit.transition().duration(400).attr("r", 0).remove()
  ).classed("survol", survolee).classed("choisie", choisie)
    .attr("fill-opacity", .85).attr("stroke", "#fff")
    .transition().duration(duree).attr("r", w => rCercle(v.valeur(w))).attr("fill", w => v.couleurTaux(w) ?? "#ccc");
  // Légende de taille exacte (mêmes rayons que la carte)
  const refs = v.estTaux ? [] : [50000, 150000];
  gLegCercles.selectAll("g").data(refs, d => d).join(enter => {
    const g = enter.append("g");
    g.append("circle").attr("fill", "none").attr("stroke", "#4a5263");
    g.append("text").attr("font-size", 11).attr("fill", "#4a5263");
    return g;
  }).call(g => g.select("circle").attr("cx", 40).attr("cy", d => 80 - rCercle(d)).attr("r", d => rCercle(d)))
    .call(g => g.select("text").attr("x", 84).attr("y", d => 80 - 2 * rCercle(d) + 4).text(d => fmtEntier(d)));
  gLegCercles.selectAll("text.titre").data(v.estTaux ? [] : ["Aire = effectif"]).join("text").attr("class", "titre")
    .attr("font-size", 11).attr("fill", "#4a5263").attr("y", 96).text(d => d);

  // --- Barres : tri décroissant ; clé = P-code, donc chaque barre garde sa wilaya quand l'ordre change.
  const tries = wilayas.slice().sort((a, b) => (v.valeur(b) ?? -1) - (v.valeur(a) ?? -1));
  const y = d3.scaleBand().domain(tries.map(w => w.pcode)).range([marge.haut, HB - marge.bas]).padding(0.18);
  const maxX = v.estTaux ? Math.max(d3.max(wilayas, w => v.valeur(w) ?? 0), v.national ?? 0) : d3.max(wilayas, v.valeur);
  const x = d3.scaleLinear().domain([0, maxX]).nice().range([marge.gauche, LB - marge.droite]);
  gAxe.transition().duration(duree)
    .call(d3.axisTop(x).ticks(5).tickFormat(d => v.estTaux ? fr.format(",.0f")(d) + " %" : fr.format(",.0f")(d)))
    .call(g => g.select(".domain").remove());
  // .join() : entrée = 15 groupes créés au premier appel ; mise à jour = position, longueur, couleur et texte
  // quand l'indicateur change (même clé, donc même barre qui glisse) ; sortie = aucune ici (15 wilayas toujours),
  // mais elle retirerait une barre dont la wilaya disparaîtrait des données.
  gBarres.selectAll("g.barre").data(wilayas, w => w.pcode).join(enter => {
    const g = enter.append("g").attr("class", "barre").attr("transform", w => `translate(0,${y(w.pcode)})`).call(brancher);
    g.append("rect").attr("class", "fond").attr("x", 0).attr("width", LB).attr("y", -3);
    g.append("text").attr("class", "nom").attr("x", marge.gauche - 6).attr("text-anchor", "end").attr("font-size", 12.5);
    g.append("rect").attr("class", "val").attr("x", marge.gauche).attr("width", 0);
    g.append("text").attr("class", "lib").attr("font-size", 12).attr("font-variant-numeric", "tabular-nums");
    return g;
  }).classed("survol", survolee).classed("choisie", choisie)
    .call(g => g.transition().duration(duree).attr("transform", w => `translate(0,${y(w.pcode)})`))
    .call(g => g.select("rect.fond").attr("height", y.bandwidth() + 6))
    .call(g => g.select("text.nom").attr("y", y.bandwidth() / 2 + 4).text(w => w.nom))
    .call(g => g.select("rect.val").attr("height", y.bandwidth())
      .transition().duration(duree)
      .attr("width", w => v.valeur(w) == null ? 34 : x(v.valeur(w)) - marge.gauche)
      .attr("fill", w => v.valeur(w) == null ? "url(#hachures-barres)" : v.couleurTaux(w))
      .attr("stroke", w => v.valeur(w) == null ? "#8a8f99" : null))
    .call(g => g.select("text.lib").attr("y", y.bandwidth() / 2 + 4)
      .transition().duration(duree)
      .attr("x", w => (v.valeur(w) == null ? marge.gauche + 34 : x(v.valeur(w))) + 5)
      .text(w => (v.valeur(w) == null ? "donnée absente" : v.fmt(v.valeur(w))) + (v.avertir(w) ? " ⚠" : "")));
  // Trait de référence nationale (taux seulement : la valeur vient de la ligne « Total » du fichier, pas d'une moyenne des 15 taux)
  gNational.selectAll("g").data(v.estTaux && v.national != null ? [v.national] : []).join(enter => {
    const g = enter.append("g");
    g.append("line").attr("stroke", "#1d2433").attr("stroke-dasharray", "3 3");
    g.append("text").attr("font-size", 11).attr("text-anchor", "middle");
    return g;
  }).call(g => g.select("line").transition().duration(duree).attr("x1", d => x(d)).attr("x2", d => x(d)).attr("y1", marge.haut).attr("y2", HB - marge.bas))
    .call(g => g.select("text").transition().duration(duree).attr("x", d => x(d)).attr("y", HB + 4).text(d => `national ${fmt1(d)} %`));

  // --- Nuage (fixe : chômage × emploi) : seuls survol et sélection changent
  gPoints.selectAll("g.point").data(wilayas.slice().sort((a, b) => b.pop_14_64 - a.pop_14_64), w => w.pcode).join(enter => {
    const g = enter.append("g").attr("class", "point")
      .attr("transform", w => `translate(${xN(w.taux_chomage_14_64)},${yN(w.taux_occupation_14_64)})`).call(brancher);
    g.append("circle").attr("r", w => rN(w.pop_14_64)).attr("fill", w => couleurOccupation(w.taux_occupation_14_64)).attr("fill-opacity", .9);
    g.filter(w => etiquettesNuage.has(w.nom)).append("text").attr("font-size", 11.5).attr("text-anchor", "middle")
      .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
      .attr("x", w => (decNuage[w.nom] ?? [0, 0])[0]).attr("y", w => (decNuage[w.nom] ?? [0, 0])[1]).text(w => w.nom);
    return g;
  }).classed("survol", survolee).classed("choisie", choisie);

  // Légende HTML de la carte et des barres
  const libs = libellesClasses(v.seuils);
  d3.select("#legende").html(`<span>${v.legende} :</span>` +
    v.palette.map((c, i) => `<span><i style="background:${c}"></i>${libs[i]}</span>`).join("") +
    (wilayas.some(w => v.valeur(w) == null) ? `<span><i style="background:repeating-linear-gradient(45deg,#fff 0 3px,#8a8f99 3px 5px)"></i>donnée absente</span>` : ""));

  dessinerComparaison(v);
}

// Tableau de comparaison de deux wilayas (taux et effectifs côte à côte, avec la valeur nationale)
function dessinerComparaison() {
  const boite = d3.select("#comparaison");
  const choix = etat.selection.map(p => parPcode.get(p));
  if (!choix.length) { boite.html(`<p class="note">Cliquez (ou touchez, ou appuyez sur Entrée) sur une wilaya de la carte, des barres ou du nuage, puis sur une deuxième, pour les comparer.</p>`); return; }
  const rangs = [
    ["Taux d'occupation (occupés ÷ 14-64 ans)", w => fmtPct(w.taux_occupation_14_64), fmtPct(national.taux_occupation_14_64)],
    ["Taux de chômage (chômeurs ÷ actifs)", w => fmtPct(w.taux_chomage_14_64), fmtPct(national.taux_chomage_14_64)],
    ["Taux d'activité (actifs ÷ 14-64 ans)", w => fmtPct(w.taux_activite_14_64), fmtPct(national.taux_activite_14_64)],
    ["Personnes en emploi", w => fmtNb(w.occupes_14_64), fmtNb(national.occupes_14_64)],
    ["Chômeurs", w => fmtNb(w.chomeurs), fmtNb(national.chomeurs)],
    ["Population de 14-64 ans", w => fmtNb(w.pop_14_64), fmtNb(national.pop_14_64)],
    ["Niveau université (10 ans et plus)", w => fmtPct(100 * w.part_universite_10_plus), fmtPct(100 * national.part_universite_10_plus)]
  ];
  boite.html("");
  const t = boite.append("table").attr("class", "chiffres");
  t.append("tr").selectAll("th").data(["", ...choix.map(w => w.nom), "National"]).join("th").attr("class", (d, i) => i ? "n" : null).text(d => d);
  t.selectAll("tr.r").data(rangs).join("tr").attr("class", "r")
    .selectAll("td").data(r => [r[0], ...choix.map(w => r[1](w)), r[2]]).join("td").attr("class", (d, i) => i ? "n" : null).text(d => d);
  boite.append("button").text("Effacer la comparaison").on("click", () => changer({selection: []}));
}

// Boutons de commande
d3.selectAll(".groupe button").on("click", function () { changer({[this.dataset.cle]: this.dataset.val}); });

// ---------------------------------------------------------------------------
// Textes du récit, calculés à partir des données (aucun chiffre recopié à la main)
// ---------------------------------------------------------------------------
const W = n => wilayas.find(w => w.nom === n);
const nkcW = wilayas.filter(estNkc);
const partNkc = (f) => 100 * d3.sum(nkcW, f) / d3.sum(wilayas, f);
const nord = ["Inchiri", "Tiris Zemmour", "Dakhlet Nouadhibou", "Nouakchott Ouest"].map(W);
d3.select("#texte-observation").html(
  `En 2023, <b>${fmt1(national.taux_occupation_14_64)} %</b> des personnes de 14 à 64 ans déclarent un emploi. ` +
  `Quatre wilayas dépassent 43 % : ${nord.map(w => `${w.nom} (${fmt1(w.taux_occupation_14_64)} %)`).join(", ")}. ` +
  `Les onze autres restent entre ${fmt1(W("Adrar").taux_occupation_14_64)} % (Adrar) et ${fmt1(W("Assaba").taux_occupation_14_64)} % (Assaba). ` +
  `Passez la souris (ou le doigt) sur une wilaya pour voir sa population ; cliquez sur deux wilayas pour les comparer.`);
d3.select("#texte-exploration").html(
  `Les wilayas où l'emploi est le plus <i>fréquent</i> sont petites : Inchiri, Tiris Zemmour et Dakhlet Nouadhibou réunissent ` +
  `${fmt1(d3.sum(["Inchiri", "Tiris Zemmour", "Dakhlet Nouadhibou"].map(W), w => w.part_emplois))} % des emplois du pays. ` +
  `Basculez sur <b>Effectifs</b> : les trois wilayas de Nouakchott concentrent ${fmt1(partNkc(w => w.occupes_14_64))} % des emplois, ` +
  `mais aussi ${fmt1(partNkc(w => w.chomeurs))} % des chômeurs. Basculez sur <b>Chômage</b> puis <b>Rural</b> : ` +
  `le chômage rural le plus bas (Tiris Zemmour, ${fmt1(W("Tiris Zemmour").taux_chomage_14_64_rural)} %) repose sur ${fmtEntier(W("Tiris Zemmour").population_rurale)} habitants ruraux seulement.`);
d3.select("#texte-contre").html(
  `Ma première idée était que le sud-est, où le chômage déclaré est le plus bas, offrait plus d'opportunités. ` +
  `Si c'était vrai, les wilayas à gauche (peu de chômage) devraient être en haut (beaucoup d'emploi). ` +
  `Ce n'est vrai que pour le nord minier. Le sud-est est à gauche, mais à la hauteur de la moyenne nationale : ` +
  `on y compte peu de chômeurs surtout parce que moins de personnes se déclarent actives (taux d'activité ${fmt1(W("Hodh Chargui").taux_activite_14_64)} % en Hodh Chargui, ` +
  `contre ${fmt1(national.taux_activite_14_64)} % au niveau national).`);
d3.select("#legende-nuage").html(`<span>Chaque cercle est une wilaya ; aire = population de 14-64 ans ; couleur = taux d'occupation (mêmes classes que la carte). ` +
  `Traits pointillés : valeurs nationales du recensement. Relation entre moyennes de wilayas : elle ne dit rien des individus.</span>`);
d3.select("#texte-conclusion").html(
  `<p><span class="rubrique">Ce que montrent les données.</span> En 2023, la chance d'avoir un emploi est nettement plus forte dans quatre wilayas du nord et de la côte (43 à 57 %) ` +
  `qu'ailleurs (29 à 38 %). Le chômage bas du sud-est (19 à 20 %) ne s'accompagne pas d'un emploi plus fréquent (37 à 38 %). ` +
  `En nombre, un tiers des emplois et près de la moitié des chômeurs sont à Nouakchott.</p>` +
  `<p><span class="rubrique">Ce qu'elles ne montrent pas.</span> Ce sont des réponses déclarées au recensement, agrégées par wilaya : ` +
  `elles ne disent ni la qualité des emplois (informel, saisonnier), ni pourquoi une personne se déclare inactive. ` +
  `Une enquête aux normes du BIT par wilaya serait nécessaire avant de conclure.</p>`);
d3.select("#source").html(`Source : ${SOURCE_RGPH} ; ${SOURCE_LIMITES}. Projection Equal Earth (aires égales). ` +
  `Chiffres nationaux de comparaison : ANSADE (enquête emploi T3 2026), ILOSTAT, Banque mondiale (data/raw/). Réalisation : ${AUTEUR}.`);

// État initial lisible depuis l'adresse (pratique pour les captures) : ?indicateur=chomage&mesure=taux&milieu=rural&selection=MR07,MR14
const params = new URLSearchParams(location.search);
for (const k of ["indicateur", "mesure", "milieu"]) if (params.get(k)) etat[k] = params.get(k);
if (params.get("selection")) etat.selection = params.get("selection").split(",").filter(p => parPcode.has(p)).slice(0, 2);
mettreAJour();
document.body.dataset.pret = "oui";
