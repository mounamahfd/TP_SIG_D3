// Bonus A (bivariée, Dorling), B (vues liées, brossage, petits multiples), D (qualité des données).
// Même jointure que les parties 1 et 2 (commun.js). Aucun chiffre n'est recopié à la main : tout est calculé ici.
import {
  fmt1, fmtEntier, fmtPct, fmtNb, fr, joindre, ajouterMesures, jointureSpatiale,
  BLEUS, couleurOccupation, libellesClasses, SEUILS_OCCUPATION, SOURCE_RGPH, SOURCE_LIMITES, AUTEUR
} from "./commun.js";

let lignes, geoBrut, points, correspondance, eds, corrEds;
try {
  [lignes, geoBrut, points, correspondance, eds, corrEds] = await Promise.all([
    d3.csv("../data/dataset.csv", d3.autoType),
    d3.json("../data/geographic_data.geojson"),
    d3.json("../data/etablissements_enseignement_osm.geojson"),
    d3.csv("table_correspondance.csv"),
    d3.csv("../data/eds_2019_2021_regions.csv", d3.autoType),
    d3.csv("correspondance_eds.csv")
  ]);
} catch (err) {
  const boite = document.getElementById("erreur");
  boite.style.display = "block";
  document.getElementById("etat").style.display = "none";
  boite.textContent = "Données introuvables : ouvrez la page avec un serveur local, depuis la racine du TP. Détail : " + err.message;
  throw err;
}
document.getElementById("etat").remove();

const geo = rembobinerPourD3(geoBrut);
const {wilayas, national} = joindre(lignes, geo, correspondance, false);
ajouterMesures(wilayas, national);
const W = nom => wilayas.find(w => w.nom === nom);
const estNkc = w => w.nom.startsWith("Nouakchott");

// ---------------------------------------------------------------------------
// Outils communs : infobulle, carte avec carton de Nouakchott
// ---------------------------------------------------------------------------
const bulle = d3.select("#infobulle");
const montrer = (e, html) => {
  bulle.html(html).style("opacity", 1);
  const l = bulle.node().offsetWidth, xMax = window.scrollX + document.documentElement.clientWidth - l - 8;
  bulle.style("left", `${Math.min(e.pageX + 14, xMax)}px`).style("top", `${e.pageY + 14}px`);
};
const cacher = () => bulle.style("opacity", 0);

// Dessine les 15 wilayas dans [x0,y0,x1,y1] et, à gauche en haut, un carton de Nouakchott.
function carte(svg, [x0, y0, x1, y1], remplir, {carton = true, classe = "wilaya"} = {}) {
  const proj = d3.geoEqualEarth().fitExtent([[x0 + (carton ? 110 : 0), y0], [x1, y1]], geo);
  const chemin = d3.geoPath(proj);
  const g = svg.append("g");
  g.selectAll("path").data(wilayas, w => w.pcode).join("path").attr("class", classe).attr("d", w => chemin(w.feature)).attr("fill", remplir);
  if (carton) {
    const nkc = {type: "FeatureCollection", features: geo.features.filter(f => f.properties.adm1_name.startsWith("Nouakchott"))};
    const pc = d3.geoEqualEarth().fitExtent([[x0 + 24, y0 + 22], [x0 + 86, y0 + 160]], nkc);
    const cc = d3.geoPath(pc);
    svg.append("rect").attr("x", x0).attr("y", y0).attr("width", 104).attr("height", 168).attr("fill", "none").attr("stroke", "#9aa0ab");
    svg.append("text").attr("x", x0 + 6).attr("y", y0 + 14).attr("font-size", 11).attr("fill", "#4a5263").text("Nouakchott");
    g.selectAll("path.carton").data(wilayas.filter(estNkc), w => w.pcode).join("path").attr("class", `${classe} carton`)
      .attr("d", w => cc(w.feature)).attr("fill", remplir);
    const [[a, b], [c, d]] = chemin.bounds(nkc);
    svg.append("rect").attr("x", a - 3).attr("y", b - 3).attr("width", c - a + 6).attr("height", d - b + 6).attr("fill", "none").attr("stroke", "#4a5263");
  }
  return {g, chemin, proj};
}

// ===========================================================================
// A2. Carte bivariée 3 × 3 : taux de chômage × taux d'activité
// ===========================================================================
const S_CHOM = [20, 30], S_ACT = [46, 55]; // seuils annoncés (ronds, proches des terciles)
const cls = (v, s) => (v < s[0] ? 0 : v < s[1] ? 1 : 2);
// Palette bivariée classique (J. Stevens) : ligne = activité (bas → haut), colonne = chômage (bas → haut)
const PAL = [["#e8e8e8", "#e4acac", "#c85a5a"], ["#b0d5df", "#ad9ea5", "#985356"], ["#64acbe", "#627f8c", "#574249"]];
const biv = w => PAL[cls(w.taux_activite_14_64, S_ACT)][cls(w.taux_chomage_14_64, S_CHOM)];
d3.select("#a2-sous").text(`Couleur = combinaison de deux classes : taux de chômage (chômeurs ÷ actifs) et taux d'activité (actifs ÷ 14-64 ans), en %, 2023. ` +
  `Seuils annoncés : chômage < 20 %, 20 à 30 %, ≥ 30 % ; activité < 46 %, 46 à 55 %, ≥ 55 %.`);
{
  const svg = d3.select("#a2").append("svg").attr("viewBox", [0, 0, 900, 560]);
  const {g, chemin} = carte(svg, [0, 4, 600, 556], biv);
  g.selectAll("path").on("pointermove", (e, w) => montrer(e, `<b>${w.nom}</b><br>Chômage : ${fmtPct(w.taux_chomage_14_64)}<br>Activité : ${fmtPct(w.taux_activite_14_64)}<br>Population de 14-64 ans : ${fmtNb(w.pop_14_64)}`))
    .on("pointerleave", cacher);
  // étiquettes des wilayas aux combinaisons remarquables
  for (const [nom, dx, dy] of [["Adrar", 0, 0], ["Inchiri", 0, 0], ["Tiris Zemmour", 0, 0], ["Hodh Chargui", 0, 0], ["Brakna", 0, 0]]) {
    const [x, y] = chemin.centroid(W(nom).feature);
    svg.append("text").attr("x", x + dx).attr("y", y + dy).attr("text-anchor", "middle").attr("font-size", 12)
      .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3).text(nom);
  }
  // légende carrée
  const L = svg.append("g").attr("transform", "translate(690,150)");
  const c = 44;
  for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) {
    L.append("rect").attr("x", k * c).attr("y", (2 - a) * c).attr("width", c).attr("height", c).attr("fill", PAL[a][k]).attr("stroke", "#fff");
    const n = wilayas.filter(w => cls(w.taux_activite_14_64, S_ACT) === a && cls(w.taux_chomage_14_64, S_CHOM) === k).length;
    L.append("text").attr("x", k * c + c / 2).attr("y", (2 - a) * c + c / 2 + 4).attr("text-anchor", "middle").attr("font-size", 11)
      .attr("fill", a + k >= 3 ? "#fff" : "#1d2433").text(n || "");
  }
  L.append("text").attr("x", 0).attr("y", 3 * c + 18).attr("font-size", 12).text("Chômage → (20 | 30 %)");
  L.append("text").attr("transform", `translate(-10,${3 * c}) rotate(-90)`).attr("font-size", 12).text("Activité → (46 | 55 %)");
  L.append("text").attr("x", 0).attr("y", -14).attr("font-size", 12).attr("fill", "#4a5263").text("Chiffre = nombre de wilayas");
  // une wilaya sur une combinaison inattendue
  const adrar = W("Adrar"), inchiri = W("Inchiri");
  d3.select("#a2-texte").html(`<b>Combinaison inattendue : Adrar</b> est la seule wilaya dans la case « chômage élevé, activité basse » ` +
    `(en bas à droite de la légende, rouge) : ${fmt1(adrar.taux_chomage_14_64)} % de chômage avec seulement ` +
    `${fmt1(adrar.taux_activite_14_64)} % d'actifs. On s'attendrait à ce qu'un chômage élevé aille avec beaucoup d'actifs, comme à Nouakchott. ` +
    `À l'opposé, Inchiri (bleu, en haut à gauche) combine ${fmt1(inchiri.taux_activite_14_64)} % d'activité et ${fmt1(inchiri.taux_chomage_14_64)} % de chômage. ` +
    `La légende carrée permet de lire les deux classes à la fois : la ligne donne l'activité, la colonne le chômage.`);
}

// ===========================================================================
// A3. Cartogramme de Dorling : aire ∝ population de 14-64 ans, couleur = taux d'occupation
// ===========================================================================
{
  const svg = d3.select("#a3").append("svg").attr("viewBox", [0, 0, 560, 560]);
  const proj = d3.geoEqualEarth().fitExtent([[40, 40], [520, 520]], geo);
  const chemin = d3.geoPath(proj);
  svg.append("g").selectAll("path").data(geo.features).join("path").attr("d", chemin).attr("fill", "#f4f5f7").attr("stroke", "#dfe1e6");
  const r = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.pop_14_64)]).range([0, 62]);
  const noeuds = wilayas.map(w => { const [x, y] = chemin.centroid(w.feature); return {w, x, y, x0: x, y0: y, r: r(w.pop_14_64)}; });
  d3.forceSimulation(noeuds)
    .force("x", d3.forceX(d => d.x0).strength(0.35))
    .force("y", d3.forceY(d => d.y0).strength(0.35))
    .force("collide", d3.forceCollide(d => d.r + 1.5).iterations(4))
    .stop().tick(400);
  const g = svg.append("g").selectAll("g").data(noeuds).join("g").attr("transform", d => `translate(${d.x},${d.y})`);
  g.append("circle").attr("r", d => d.r).attr("fill", d => couleurOccupation(d.w.taux_occupation_14_64)).attr("stroke", "#fff")
    .on("pointermove", (e, d) => montrer(e, `<b>${d.w.nom}</b><br>Population de 14-64 ans : ${fmtNb(d.w.pop_14_64)}<br>Taux d'occupation : ${fmtPct(d.w.taux_occupation_14_64)}`))
    .on("pointerleave", cacher);
  const fonce = d => BLEUS.indexOf(couleurOccupation(d.w.taux_occupation_14_64)) >= 3;
  // grands cercles : étiquette dedans ; petits cercles : étiquette à droite, sur fond blanc
  const dedans = d => d.r > 24;
  g.append("text").attr("text-anchor", d => (dedans(d) ? "middle" : "start")).attr("font-size", d => (d.r > 30 ? 11 : 10)).attr("pointer-events", "none")
    .attr("fill", d => (dedans(d) && fonce(d) ? "#fff" : "#1d2433"))
    .attr("paint-order", "stroke").attr("stroke", d => (dedans(d) ? "none" : "#fff")).attr("stroke-width", 3)
    .attr("y", d => (dedans(d) ? 0 : -2))
    .call(t => t.append("tspan").attr("x", d => (dedans(d) ? 0 : d.r + 3)).text(d => d.w.nom.replace("Nouakchott ", "NKC ").replace("Dakhlet Nouadhibou", "Nouadhibou")))
    .call(t => t.append("tspan").attr("x", d => (dedans(d) ? 0 : d.r + 3)).attr("dy", "1.15em").text(d => fmt1(d.w.taux_occupation_14_64) + " %"));
  // légende de taille
  const lg = svg.append("g").attr("transform", "translate(500,548)");
  for (const v of [100000, 300000]) {
    lg.append("circle").attr("cy", -r(v)).attr("r", r(v)).attr("fill", "none").attr("stroke", "#4a5263");
    lg.append("text").attr("x", r(300000) + 6).attr("y", -2 * r(v) + 4).attr("font-size", 10.5).attr("fill", "#4a5263").text(fmtEntier(v));
  }
  lg.append("text").attr("y", 16).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", "#4a5263").text("14-64 ans");
  const tz = W("Tiris Zemmour"), nkcN = W("Nouakchott Nord");
  d3.select("#a3-texte").html(
    `<p><b>Ce que la carte en aplats montre et que le Dorling cache :</b> la forme et la position réelle des wilayas. ` +
    `Sur l'aplat, on situe tout de suite le nord minier ; ici, les cercles sont déplacés et les frontières disparaissent.</p>` +
    `<p><b>Ce que le Dorling montre et que l'aplat cache :</b> le poids de la population. Sur l'aplat, Tiris Zemmour ` +
    `(${fmtEntier(tz.pop_14_64)} personnes de 14-64 ans) couvre une surface immense, alors que Nouakchott Nord ` +
    `(${fmtEntier(nkcN.pop_14_64)}) est un point. Ici, les trois cercles de Nouakchott sont parmi les plus gros, et ` +
    `deux d'entre eux sont dans les classes claires : beaucoup de personnes vivent là où l'emploi est le moins fréquent.</p>` +
    `<p><b>Ce que les deux partagent :</b> la couleur dit le taux, pas le nombre. Le Dorling corrige la surface (CM 3), ` +
    `mais une wilaya reste une moyenne (MAUP).</p>`);
}

// ===========================================================================
// B. Nuage (université × emploi) + carte + petits multiples F/H, liés par le survol et le brossage
// ===========================================================================
const etatB = {survol: null, choix: null}; // choix = Set de P-codes (brossage) ou null
function majB() {
  const garde = w => etatB.choix == null || etatB.choix.has(w.pcode);
  d3.selectAll(".lieB").classed("estompe", w => !garde(w)).classed("survol", w => etatB.survol === w.pcode);
  const sel = etatB.choix ? wilayas.filter(w => etatB.choix.has(w.pcode)) : [];
  d3.select("#b-texte").html(!etatB.choix
    ? "Aucune sélection : tracez un rectangle dans le nuage, ou utilisez le bouton « Exemple »."
    : sel.length === 0 ? "Le rectangle ne contient aucune wilaya."
      : `<b>${sel.length} wilaya${sel.length > 1 ? "s" : ""} sélectionnée${sel.length > 1 ? "s" : ""} :</b> ${sel.map(w => w.nom).join(", ")}. ` +
      `Elles réunissent ${fmt1(100 * d3.sum(sel, w => w.pop_14_64) / national.pop_14_64)} % des 14-64 ans du pays. ` +
      (sel.every(w => ["Nouakchott Nord", "Nouakchott Ouest", "Nouakchott Sud", "Inchiri", "Tiris Zemmour", "Dakhlet Nouadhibou"].includes(w.nom))
        ? "Géographiquement, elles sont toutes dans l'ouest et le nord du pays, sur la côte atlantique ou dans le nord minier : aucune wilaya de la vallée du fleuve ni de l'est."
        : "Regardez sur la carte où elles se trouvent."));
}
const brancherB = sel => sel.classed("lieB", true)
  .on("pointerenter", (e, w) => { etatB.survol = w.pcode; majB(); })
  .on("pointermove", (e, w) => montrer(e, `<b>${w.nom}</b><br>Niveau université : ${fmtPct(100 * w.part_universite_10_plus)}<br>Taux d'occupation : ${fmtPct(w.taux_occupation_14_64)}<br>Population de 14-64 ans : ${fmtNb(w.pop_14_64)}`))
  .on("pointerleave", () => { etatB.survol = null; majB(); cacher(); });

// B1-B2 : nuage avec brossage
const LN = 560, HN = 420, m = {h: 18, d: 16, b: 46, g: 52};
const svgN = d3.select("#b-nuage").append("svg").attr("viewBox", [0, 0, LN, HN]);
const xB = d3.scaleLog().domain([0.25, 16]).range([m.g, LN - m.d]);
const yB = d3.scaleLinear().domain([25, 60]).range([HN - m.b, m.h]);
const rB = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.pop_14_64)]).range([0, 22]);
svgN.append("g").attr("transform", `translate(0,${HN - m.b})`).call(d3.axisBottom(xB).tickValues([0.5, 1, 2, 5, 10]).tickFormat(d => fr.format(",.1~f")(d) + " %"));
svgN.append("g").attr("transform", `translate(${m.g},0)`).call(d3.axisLeft(yB).ticks(7).tickFormat(d => d + " %"));
svgN.append("text").attr("x", LN - m.d).attr("y", HN - 10).attr("text-anchor", "end").attr("font-size", 12).text("Niveau université, 10 ans et plus (échelle log.) →");
svgN.append("text").attr("x", 4).attr("y", 10).attr("font-size", 12).text("↑ Taux d'occupation (occupés ÷ 14-64 ans)");
const brosse = d3.brush().extent([[m.g, m.h], [LN - m.d, HN - m.b]]).on("brush end", ({selection}) => {
  if (!selection) { etatB.choix = null; majB(); return; }
  const [[a, b], [c, d]] = selection;
  etatB.choix = new Set(wilayas.filter(w => {
    const x = xB(100 * w.part_universite_10_plus), y = yB(w.taux_occupation_14_64);
    return x >= a && x <= c && y >= b && y <= d;
  }).map(w => w.pcode));
  majB();
});
const gBrosse = svgN.append("g").attr("class", "brush").call(brosse);
svgN.append("g").selectAll("circle").data(wilayas.slice().sort((a, b) => b.pop_14_64 - a.pop_14_64), w => w.pcode).join("circle")
  .attr("class", "wilaya").attr("cx", w => xB(100 * w.part_universite_10_plus)).attr("cy", w => yB(w.taux_occupation_14_64))
  .attr("r", w => rB(w.pop_14_64)).attr("fill", w => couleurOccupation(w.taux_occupation_14_64)).call(brancherB);
svgN.append("g").selectAll("text").data(wilayas.filter(w => ["Nouakchott Ouest", "Inchiri", "Hodh Chargui", "Adrar", "Tiris Zemmour"].includes(w.nom))).join("text")
  .attr("x", w => xB(100 * w.part_universite_10_plus) + (w.nom === "Hodh Chargui" ? -rB(w.pop_14_64) : 0)).attr("y", w => yB(w.taux_occupation_14_64) - rB(w.pop_14_64) - 4)
  .attr("text-anchor", w => (w.nom === "Hodh Chargui" ? "start" : w.nom === "Nouakchott Ouest" ? "end" : "middle")).attr("font-size", 10.5).attr("pointer-events", "none").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
  .text(w => (w.nom === "Hodh Chargui" ? "Hodh Chargui, Guidimagha" : w.nom));
d3.select("#b-exemple").on("click", () => gBrosse.call(brosse.move, [[xB(3), yB(60)], [xB(16), yB(25)]]));
d3.select("#b-effacer").on("click", () => gBrosse.call(brosse.move, null));

// Carte liée
{
  const svg = d3.select("#b-carte").append("svg").attr("viewBox", [0, 0, 560, 420]);
  const {g} = carte(svg, [0, 4, 556, 416], w => couleurOccupation(w.taux_occupation_14_64));
  brancherB(g.selectAll("path"));
}

// B3 : petits multiples femmes / hommes, mêmes échelles, même sélection
{
  const panneaux = [
    {col: "taux_activite_14_64_femmes", titre: "Activité · femmes", nat: national.taux_activite_14_64_femmes, x: "act", coul: "#8e5ea2"},
    {col: "taux_activite_14_64_hommes", titre: "Activité · hommes", nat: national.taux_activite_14_64_hommes, x: "act", coul: "#2a7f7a"},
    {col: "taux_chomage_14_64_femmes", titre: "Chômage · femmes", nat: national.taux_chomage_14_64_femmes, x: "cho", coul: "#8e5ea2"},
    {col: "taux_chomage_14_64_hommes", titre: "Chômage · hommes", nat: national.taux_chomage_14_64_hommes, x: "cho", coul: "#2a7f7a"}
  ];
  const ordre = wilayas.slice().sort((a, b) => b.taux_activite_14_64 - a.taux_activite_14_64);
  const L = 900, gauche = 128, larg = (L - gauche - 3 * 18) / 4, H = 40 + ordre.length * 22;
  const y = d3.scaleBand().domain(ordre.map(w => w.pcode)).range([36, H - 4]).padding(0.2);
  const xs = {act: d3.scaleLinear().domain([0, 90]).range([0, larg - 30]), cho: d3.scaleLinear().domain([0, 60]).range([0, larg - 30])};
  const svg = d3.select("#b3").append("svg").attr("viewBox", [0, 0, L, H]);
  svg.append("g").selectAll("text").data(ordre).join("text").attr("x", gauche - 6).attr("y", w => y(w.pcode) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "end").attr("font-size", 11.5).attr("class", "lieB").text(w => w.nom).call(brancherB);
  panneaux.forEach((p, i) => {
    const x = xs[p.x], g = svg.append("g").attr("transform", `translate(${gauche + i * (larg + 18)},0)`);
    g.append("text").attr("y", 12).attr("font-size", 12.5).attr("font-weight", 700).attr("fill", p.coul).text(p.titre);
    g.append("g").attr("transform", "translate(0,32)").attr("font-size", 9.5).call(d3.axisTop(x).ticks(4).tickFormat(d => d + " %")).call(a => a.select(".domain").remove());
    g.selectAll("rect").data(ordre, w => w.pcode).join("rect").attr("class", "lieB").attr("y", w => y(w.pcode)).attr("height", y.bandwidth())
      .attr("width", w => x(w[p.col])).attr("fill", p.coul).attr("fill-opacity", .85).call(brancherB);
    g.selectAll("text.v").data(ordre, w => w.pcode).join("text").attr("class", "v lieB").attr("x", w => x(w[p.col]) + 3)
      .attr("y", w => y(w.pcode) + y.bandwidth() / 2 + 3.5).attr("font-size", 9.5).text(w => fmt1(w[p.col]));
    g.append("line").attr("x1", x(p.nat)).attr("x2", x(p.nat)).attr("y1", 34).attr("y2", H - 4).attr("stroke", "#1d2433").attr("stroke-dasharray", "3 3");
  });
  d3.select("#b3-sous").text(`Taux d'activité (actifs ÷ 14-64 ans) et taux de chômage (chômeurs ÷ actifs), en %, 2023. Les panneaux d'un même indicateur ont la même échelle. Wilayas triées par taux d'activité d'ensemble. Trait pointillé : valeur nationale.`);
  const ecartAct = national.taux_activite_14_64_hommes - national.taux_activite_14_64_femmes;
  const maxCho = wilayas.slice().sort((a, b) => (b.taux_chomage_14_64_femmes - b.taux_chomage_14_64_hommes) - (a.taux_chomage_14_64_femmes - a.taux_chomage_14_64_hommes))[0];
  const inverse = wilayas.filter(w => w.taux_chomage_14_64_femmes < w.taux_chomage_14_64_hommes);
  d3.select("#b3-texte").html(`<b>Écart femmes-hommes, sans explication causale.</b> Au niveau national, le taux d'activité des hommes ` +
    `(${fmt1(national.taux_activite_14_64_hommes)} %) dépasse celui des femmes (${fmt1(national.taux_activite_14_64_femmes)} %) de ${fmt1(ecartAct)} points. ` +
    `Le chômage des femmes est plus élevé (${fmt1(national.taux_chomage_14_64_femmes)} % contre ${fmt1(national.taux_chomage_14_64_hommes)} %). ` +
    `L'écart de chômage le plus grand est en ${maxCho.nom} : ${fmt1(maxCho.taux_chomage_14_64_femmes)} % pour les femmes contre ${fmt1(maxCho.taux_chomage_14_64_hommes)} % pour les hommes. ` +
    `Dans ${inverse.length} wilayas (${inverse.map(w => w.nom).join(", ")}), le chômage des femmes est au contraire plus bas que celui des hommes.`);
}
majB();

// ===========================================================================
// D1. Points OSM hors de toute wilaya
// ===========================================================================
{
  const {hors} = jointureSpatiale(geo, points);
  const dedans = points.features.filter(p => !hors.includes(p));
  const sud = hors.filter(p => p.geometry.coordinates[1] < 17.5), nord = hors.filter(p => p.geometry.coordinates[1] >= 17.5);
  const tout = {type: "FeatureCollection", features: [...geo.features, ...hors]};
  function panneau(id, cadre, titre) {
    const svg = d3.select(id).append("svg").attr("viewBox", [0, 0, 540, 460]);
    const proj = d3.geoEqualEarth().fitExtent([[10, 30], [530, 450]], cadre);
    const chemin = d3.geoPath(proj).pointRadius(3);
    svg.append("defs").append("clipPath").attr("id", id.slice(1) + "-clip").append("rect").attr("width", 540).attr("height", 460);
    const g = svg.append("g").attr("clip-path", `url(${id}-clip)`);
    g.selectAll("path.w").data(geo.features).join("path").attr("class", "w").attr("d", chemin).attr("fill", "#eef0f4").attr("stroke", "#9aa0ab");
    g.selectAll("circle.in").data(dedans).join("circle").attr("class", "in").attr("r", 1.6).attr("fill", "#7a8190")
      .attr("cx", p => proj(p.geometry.coordinates)[0]).attr("cy", p => proj(p.geometry.coordinates)[1]);
    g.selectAll("circle.hors").data(hors).join("circle").attr("class", "hors").attr("r", 3.4).attr("fill", "#c0392b").attr("stroke", "#fff").attr("stroke-width", .6)
      .attr("cx", p => proj(p.geometry.coordinates)[0]).attr("cy", p => proj(p.geometry.coordinates)[1])
      .on("pointermove", (e, p) => montrer(e, `<b>${p.properties.nom ?? "(sans nom)"}</b><br>${p.properties.osm_id}<br>lon ${fr.format(".3f")(p.geometry.coordinates[0])}, lat ${fr.format(".3f")(p.geometry.coordinates[1])}`))
      .on("pointerleave", cacher);
    svg.append("text").attr("x", 10).attr("y", 18).attr("font-size", 13).attr("font-weight", 700).text(titre);
    return {svg, proj};
  }
  const p1 = panneau("#d1", tout, `Les ${hors.length} points hors wilaya (rouge) et les ${dedans.length} autres (gris)`);
  const [lx, ly] = p1.proj([-14.5, 15.6]);
  p1.svg.append("text").attr("x", lx).attr("y", ly + 52).attr("font-size", 12).attr("text-anchor", "middle").text(`${sud.length} points au sud du fleuve Sénégal`);
  const [nx, ny] = p1.proj([-17.05, 20.9]);
  p1.svg.append("text").attr("x", nx + 10).attr("y", ny - 10).attr("font-size", 12).text(`${nord.length} à Nouadhibou`);
  const zoneSud = {type: "Feature", geometry: {type: "Polygon", coordinates: [[[-16.7, 14.6], [-16.7, 17.0], [-11.3, 17.0], [-11.3, 14.6], [-16.7, 14.6]]]}}; // sens horaire, comme l'attend d3-geo
  const pz = panneau("#d1-zoom", zoneSud, "Zoom : la vallée du fleuve Sénégal");
  for (const [txt, lon, lat] of [["MAURITANIE", -13.6, 16.75], ["SÉNÉGAL (hors carte des wilayas)", -15.2, 15.0]]) {
    const [x, y] = pz.proj([lon, lat]);
    pz.svg.append("text").attr("x", x).attr("y", y).attr("text-anchor", "middle").attr("font-size", 12).attr("letter-spacing", 1.5).attr("fill", "#4a5263").text(txt);
  }
  const exemples = sud.map(p => p.properties.nom).filter(Boolean).slice(0, 4);
  d3.select("#d1-texte").html(`<b>D'où viennent ces points ?</b> L'export HOT d'OpenStreetMap est découpé par un <i>rectangle</i> autour de la Mauritanie, pas par sa frontière. ` +
    `${sud.length} points sont donc sur la rive sud du fleuve Sénégal, en territoire sénégalais (exemples : ${exemples.map(n => `« ${n} »`).join(", ")}). ` +
    `Les ${nord.length} derniers sont à Nouadhibou, juste au-delà du trait de côte simplifié des limites (tolérance d'environ 1 km). ` +
    `Ils ne doivent pas être « corrigés » en silence : on les exclut des comptes par wilaya et on le dit (589 + ${hors.length} = 656).`);
}

// ===========================================================================
// D3. EDS : internet chez les femmes de 15-49 ans, avec la région fusionnée
// ===========================================================================
{
  const versGeo = d3.group(corrEds, d => d.nom_source); // une région d'enquête → une ou plusieurs wilayas (1:n)
  const parWilaya = new Map();
  for (const r of eds) {
    const cibles = versGeo.has(r.region_eds) ? versGeo.get(r.region_eds).map(d => d.nom_geo) : [r.region_eds];
    for (const c of cibles) parWilaya.set(c, {...r, fusion: cibles.length > 1, cibles});
  }
  const sans = wilayas.filter(w => !parWilaya.has(w.nom)).map(w => w.nom);
  console.log(`D3 : ${eds.length} régions d'enquête → ${parWilaya.size} wilayas couvertes ; sans valeur : ${sans.length}`, sans);
  const S = [20, 35, 50, 65], VIOLETS = ["#f2f0f7", "#cbc9e2", "#9e9ac8", "#756bb1", "#54278f"];
  const coul = d3.scaleThreshold().domain(S).range(VIOLETS);
  const v = w => parWilaya.get(w.nom)?.internet_12_mois_femmes_15_49;
  const svg = d3.select("#d3").append("svg").attr("viewBox", [0, 0, 560, 540]);
  svg.append("defs").append("pattern").attr("id", "fusion").attr("patternUnits", "userSpaceOnUse").attr("width", 7).attr("height", 7)
    .attr("patternTransform", "rotate(45)").append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 7).attr("stroke", "#fff").attr("stroke-width", 2.2);
  const {g, chemin} = carte(svg, [0, 4, 556, 470], w => coul(v(w)));
  // région fusionnée : pas de frontière interne (trait de la couleur du fond), hachures blanches et contour pointillé
  const fusion = wilayas.filter(w => parWilaya.get(w.nom)?.fusion);
  g.selectAll("path").filter(w => parWilaya.get(w.nom)?.fusion).attr("stroke", w => coul(v(w)));
  svg.append("g").selectAll("path").data(fusion).join("path").attr("d", w => chemin(w.feature)).attr("fill", "url(#fusion)").attr("pointer-events", "none");
  const rf = parWilaya.get(fusion[0].nom);
  const [fx, fy] = chemin.centroid(W("Tiris Zemmour").feature);
  const ex = 4, ey = 236; // étiquette posée hors de la carte, texte foncé, reliée par un trait
  svg.append("line").attr("x1", ex + 140).attr("y1", ey - 4).attr("x2", fx).attr("y2", fy).attr("stroke", "#1d2433").attr("stroke-width", .8);
  svg.append("circle").attr("cx", fx).attr("cy", fy).attr("r", 2.5).attr("fill", "#1d2433");
  svg.append("text").attr("x", ex).attr("y", ey).attr("font-size", 11.5).attr("fill", "#1d2433")
    .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
    .call(t => t.append("tspan").attr("x", ex).attr("font-weight", 700).text("Région d'enquête fusionnée"))
    .call(t => t.append("tspan").attr("x", ex).attr("dy", "1.2em").text("Tiris Zemmour + Inchiri"))
    .call(t => t.append("tspan").attr("x", ex).attr("dy", "1.2em").text(`${fmt1(rf.internet_12_mois_femmes_15_49)} %, une seule valeur`))
    .call(t => t.append("tspan").attr("x", ex).attr("dy", "1.2em").text(`(${rf.effectif_non_pondere_femmes} femmes interrogées)`));
  g.selectAll("path").on("pointermove", (e, w) => {
    const r = parWilaya.get(w.nom);
    montrer(e, `<b>${w.nom}</b><br>Région d'enquête : ${r.region_eds}${r.fusion ? " (fusionnée)" : ""}<br>Internet (femmes 15-49 ans) : ${fmtPct(r.internet_12_mois_femmes_15_49)}<br>Femmes interrogées : ${fmtEntier(r.effectif_non_pondere_femmes)}` +
      (r.fusion ? "<br><i>Valeur de la région entière, pas mesurée séparément pour cette wilaya.</i>" : ""));
  }).on("pointerleave", cacher);
  const libs = libellesClasses(S);
  const lg = svg.append("g").attr("transform", "translate(10,480)");
  VIOLETS.forEach((c, i) => {
    const lx = (i % 3) * 150, ly = Math.floor(i / 3) * 17;
    lg.append("rect").attr("x", lx).attr("y", ly).attr("width", 18).attr("height", 12).attr("fill", c).attr("stroke", "#9aa0ab");
    lg.append("text").attr("x", lx + 22).attr("y", ly + 10).attr("font-size", 10.5).text(libs[i]);
  });
  lg.append("rect").attr("y", 36).attr("width", 18).attr("height", 12).attr("fill", "#756bb1");
  lg.append("rect").attr("y", 36).attr("width", 18).attr("height", 12).attr("fill", "url(#fusion)");
  lg.append("text").attr("x", 22).attr("y", 46).attr("font-size", 10.5).text("Hachures = région d'enquête fusionnée : une seule valeur pour deux wilayas");
  // tableau : région, valeur, effectif d'enquête
  const rangs = eds.slice().sort((a, b) => b.internet_12_mois_femmes_15_49 - a.internet_12_mois_femmes_15_49);
  const t = d3.select("#d3-tableau").append("table").attr("class", "chiffres");
  t.append("tr").html("<th>Région d'enquête</th><th class='n'>Internet</th><th class='n'>Femmes interrogées</th>");
  t.selectAll("tr.r").data(rangs).join("tr").attr("class", "r")
    .html(r => `<td>${r.region_eds}</td><td class="n">${fmt1(r.internet_12_mois_femmes_15_49)} %</td><td class="n">${fmtEntier(r.effectif_non_pondere_femmes)}</td>`);
  d3.select("#d3-texte").html(`L'EDS a ${eds.length} régions pour 15 wilayas : « Tiris Zemour et Inchiri » est une seule région d'enquête (relation 1:n, déclarée dans ` +
    `<code>starter/correspondance_eds.csv</code>). Les deux wilayas sont dessinées comme une seule forme (sans frontière interne), hachurée, avec une seule étiquette : ` +
    `la carte ne laisse pas croire que la valeur a été mesurée dans chacune. Le tableau donne l'effectif d'enquête de chaque région : ` +
    `les plus petits (${rangs.slice().sort((a, b) => a.effectif_non_pondere_femmes - b.effectif_non_pondere_femmes).slice(0, 2).map(r => `${r.region_eds}, ${r.effectif_non_pondere_femmes} femmes`).join(" ; ")}) ` +
    `donnent les estimations les moins précises.`);
}

d3.select("#source").html(`Sources : ${SOURCE_RGPH} ; EDS 2019-2021 (API DHS Program, data/eds_2019_2021_regions.csv) ; établissements © contributeurs OpenStreetMap, export HOT 2026 ; ` +
  `${SOURCE_LIMITES}. Projection Equal Earth. Réalisation : ${AUTEUR}.`);
document.body.dataset.pret = "oui";
