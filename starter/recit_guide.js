// Bonus C : récit guidé (boutons précédent / suivant) et défilement (IntersectionObserver).
// Chaque étape fixe l'état de la visualisation (indicateur, mesure, wilayas mises en avant) et son texte.
// La dernière étape rend la main : les boutons d'exploration et l'infobulle deviennent actifs.
import {
  fmt1, fmtEntier, fmtPct, fmtNb, fr, joindre, ajouterMesures,
  couleurOccupation, couleurChomage, SOURCE_RGPH, SOURCE_LIMITES, AUTEUR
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
document.getElementById("etat").remove();
const geo = rembobinerPourD3(geoBrut);
const {wilayas, national} = joindre(lignes, geo, correspondance, false);
ajouterMesures(wilayas, national);
const W = n => wilayas.find(w => w.nom === n);
const noms = l => new Set(l.map(n => W(n).pcode));
const SE = ["Hodh Chargui", "Hodh El Gharbi", "Assaba", "Guidimagha"];
const NORD = ["Inchiri", "Tiris Zemmour", "Nouakchott Ouest", "Dakhlet Nouadhibou"];
const NKC = ["Nouakchott Nord", "Nouakchott Ouest", "Nouakchott Sud"];
const partNkc = f => 100 * d3.sum(NKC.map(W), f) / d3.sum(wilayas, f);
const se = SE.map(W), nord = NORD.map(W);
const plage = (l, f) => `${fmt1(d3.min(l, f))} à ${fmt1(d3.max(l, f))} %`;

// ---------------------------------------------------------------------------
// Les étapes : état de la vue + texte (chiffres calculés, pas recopiés)
// ---------------------------------------------------------------------------
const ETAPES = [
  {indicateur: "chomage", mesure: "taux", avant: noms(SE), titre: "1. Le sud-est déclare le moins de chômeurs",
    texte: `En 2023, le taux de chômage des 14-64 ans va de ${plage(se, w => w.taux_chomage_14_64)} dans les deux Hodh, l'Assaba et le Guidimagha, ` +
      `contre ${fmt1(national.taux_chomage_14_64)} % pour le pays. À première vue, c'est là que les opportunités seraient les meilleures.`},
  {indicateur: "emploi", mesure: "taux", avant: noms(SE), titre: "2. Mais l'emploi n'y est pas plus fréquent",
    texte: `La part des 14-64 ans qui ont un emploi y est de ${plage(se, w => w.taux_occupation_14_64)}, à peine plus que la valeur nationale ` +
      `(${fmt1(national.taux_occupation_14_64)} %). Le chômage est bas surtout parce que moins de personnes se déclarent actives ` +
      `(${fmt1(W("Hodh Chargui").taux_activite_14_64)} % d'actifs en Hodh Chargui, contre ${fmt1(national.taux_activite_14_64)} %).`},
  {indicateur: "emploi", mesure: "taux", avant: noms(NORD), titre: "3. Les chances d'emploi sont au nord et sur la côte",
    texte: `Quatre wilayas dépassent 43 % : ${nord.map(w => `${w.nom} ${fmt1(w.taux_occupation_14_64)} %`).join(", ")}. ` +
      `Les onze autres restent sous 38 %.`},
  {indicateur: "emploi", mesure: "effectifs", avant: noms(NKC), titre: "4. En nombre, les emplois sont à Nouakchott",
    texte: `Les trois wilayas de Nouakchott comptent ${fmt1(partNkc(w => w.occupes_14_64))} % des personnes en emploi du pays. ` +
      `Inchiri, la wilaya où l'emploi est le plus fréquent, n'en compte que ${fmtEntier(W("Inchiri").occupes_14_64)}.`},
  {indicateur: "chomage", mesure: "effectifs", avant: noms(NKC), titre: "5. … et près de la moitié des chômeurs",
    texte: `Nouakchott réunit aussi ${fmt1(partNkc(w => w.chomeurs))} % des chômeurs déclarés (${fmtEntier(d3.sum(NKC.map(W), w => w.chomeurs))} personnes). ` +
      `Un taux élevé sur beaucoup de monde : c'est là qu'un effort toucherait le plus de personnes.`},
  {indicateur: "emploi", mesure: "taux", avant: null, libre: true, titre: "6. À vous d'explorer",
    texte: `Les boutons au-dessus de la carte sont maintenant actifs : changez d'indicateur et de mesure, survolez une wilaya pour lire sa valeur et sa population. ` +
      `Rappel : ce sont des réponses déclarées au recensement, agrégées par wilaya.`}
];

const etat = {etape: 0, indicateur: "chomage", mesure: "taux", avant: null, libre: false};
function changer(modif) { Object.assign(etat, modif); mettreAJour(); }

// ---------------------------------------------------------------------------
// Vue : carte (aplats ou cercles) + barres triées, liées par la clé P-code
// ---------------------------------------------------------------------------
const svgC = d3.select("#svg-carte"), svgB = d3.select("#svg-barres");
const proj = d3.geoEqualEarth().fitExtent([[100, 6], [556, 466]], geo);
const chemin = d3.geoPath(proj);
const nkcFC = {type: "FeatureCollection", features: geo.features.filter(f => f.properties.adm1_name.startsWith("Nouakchott"))};
const pc = d3.geoEqualEarth().fitExtent([[18, 26], [78, 160]], nkcFC), cc = d3.geoPath(pc);
svgC.append("rect").attr("x", 2).attr("y", 6).attr("width", 92).attr("height", 162).attr("fill", "none").attr("stroke", "#9aa0ab");
svgC.append("text").attr("x", 8).attr("y", 20).attr("font-size", 11).attr("fill", "#4a5263").text("Nouakchott");
const gPays = svgC.append("g"), gCarton = svgC.append("g"), gCercles = svgC.append("g");
const bulle = d3.select("#infobulle");

function config() {
  const emploi = etat.indicateur === "emploi", taux = etat.mesure === "taux";
  const couleur = w => (emploi ? couleurOccupation(w.taux_occupation_14_64) : couleurChomage(w.taux_chomage_14_64));
  const valeur = emploi ? (taux ? w => w.taux_occupation_14_64 : w => w.occupes_14_64) : (taux ? w => w.taux_chomage_14_64 : w => w.chomeurs);
  const titre = emploi
    ? (taux ? "Part des 14-64 ans qui ont un emploi (%)" : "Nombre de personnes de 14-64 ans en emploi")
    : (taux ? "Taux de chômage des 14-64 ans (%)" : "Nombre de chômeurs de 14-64 ans");
  const sous = taux ? `Recensement 2023. Valeur nationale : ${fmt1(emploi ? national.taux_occupation_14_64 : national.taux_chomage_14_64)} %.`
    : "Recensement 2023. Aire des cercles proportionnelle à l'effectif ; couleur = taux.";
  return {couleur, valeur, titre, sous, taux, fmt: taux ? fmtPct : fmtNb, national: taux ? (emploi ? national.taux_occupation_14_64 : national.taux_chomage_14_64) : null};
}

function brancher(sel) {
  sel.on("pointermove", (e, w) => {
    if (!etat.libre) return; // pendant le récit guidé, pas de survol : le texte porte le message
    const c = config();
    bulle.html(`<b>${w.nom}</b><br>${c.titre} : ${c.fmt(c.valeur(w))}<br>Population de 14-64 ans : ${fmtNb(w.pop_14_64)}`).style("opacity", 1)
      .style("left", `${Math.min(e.pageX + 12, window.scrollX + document.documentElement.clientWidth - 220)}px`).style("top", `${e.pageY + 12}px`);
  }).on("pointerleave", () => bulle.style("opacity", 0));
}

function mettreAJour() {
  const c = config(), d = 650;
  const estompe = w => etat.avant != null && !etat.avant.has(w.pcode);
  d3.select("#titre-vue").text(c.titre);
  d3.select("#sous-vue").text(c.sous);
  d3.select("#commandes").classed("visible", etat.libre);
  d3.selectAll("#commandes button").attr("aria-pressed", function () { return etat[this.dataset.cle] === this.dataset.val; });

  const fond = w => (c.taux ? c.couleur(w) : "#eef0f4");
  gPays.selectAll("path").data(wilayas, w => w.pcode).join(e => e.append("path").attr("class", "wilaya").attr("d", w => chemin(w.feature)).call(brancher))
    .classed("estompe", w => c.taux && estompe(w)).transition().duration(d).attr("fill", fond);
  gCarton.selectAll("path").data(wilayas.filter(w => w.nom.startsWith("Nouakchott")), w => w.pcode)
    .join(e => e.append("path").attr("class", "wilaya").attr("d", w => cc(w.feature)).call(brancher))
    .classed("estompe", w => c.taux && estompe(w)).transition().duration(d).attr("fill", fond);
  const r = d3.scaleSqrt().domain([0, d3.max(wilayas, c.valeur)]).range([0, 34]);
  gCercles.selectAll("circle").data(c.taux ? [] : wilayas.slice().sort((a, b) => c.valeur(b) - c.valeur(a)), w => w.pcode).join(
    e => e.append("circle").attr("cx", w => chemin.centroid(w.feature)[0]).attr("cy", w => chemin.centroid(w.feature)[1]).attr("r", 0)
      .attr("stroke", "#fff").call(brancher),
    u => u, x => x.transition().duration(300).attr("r", 0).remove()
  ).classed("estompe", estompe).transition().duration(d).attr("r", w => r(c.valeur(w))).attr("fill", c.couleur);

  // Barres triées ; la clé P-code garde la même barre pour la même wilaya d'une étape à l'autre
  const tri = wilayas.slice().sort((a, b) => c.valeur(b) - c.valeur(a));
  const y = d3.scaleBand().domain(tri.map(w => w.pcode)).range([24, 396]).padding(0.16);
  const x = d3.scaleLinear().domain([0, d3.max(wilayas, c.valeur)]).nice().range([128, 500]);
  const g = svgB.selectAll("g.barre").data(wilayas, w => w.pcode).join(e => {
    const g = e.append("g").attr("class", "barre").attr("transform", w => `translate(0,${y(w.pcode)})`).call(brancher);
    g.append("text").attr("class", "nom").attr("x", 122).attr("text-anchor", "end").attr("font-size", 12);
    g.append("rect").attr("x", 128).attr("width", 0);
    g.append("text").attr("class", "val").attr("font-size", 11.5);
    return g;
  });
  g.classed("estompe", estompe).transition().duration(d).attr("transform", w => `translate(0,${y(w.pcode)})`);
  g.select("text.nom").attr("y", y.bandwidth() / 2 + 4).text(w => w.nom);
  g.select("rect").attr("height", y.bandwidth()).transition().duration(d).attr("width", w => x(c.valeur(w)) - 128).attr("fill", c.couleur);
  g.select("text.val").attr("y", y.bandwidth() / 2 + 4).transition().duration(d).attr("x", w => x(c.valeur(w)) + 4).text(w => c.fmt(c.valeur(w)));
  svgB.selectAll("line.nat").data(c.national != null ? [c.national] : []).join("line").attr("class", "nat")
    .attr("stroke", "#1d2433").attr("stroke-dasharray", "3 3").attr("y1", 22).attr("y2", 398)
    .transition().duration(d).attr("x1", x).attr("x2", x);
  svgB.selectAll("text.nat").data(c.national != null ? [c.national] : []).join("text").attr("class", "nat")
    .attr("font-size", 11).attr("text-anchor", "middle").attr("y", 14).transition().duration(d).attr("x", x).text(v => `national ${fmt1(v)} %`);
  d3.select("#compteur").text(`${etat.etape + 1} / ${ETAPES.length}`);
}

// ---------------------------------------------------------------------------
// Étapes dans la page, défilement (IntersectionObserver) et boutons
// ---------------------------------------------------------------------------
const blocs = d3.select("#etapes").selectAll("section").data(ETAPES).join("section").attr("class", "etape").attr("id", (e, i) => `etape-${i + 1}`)
  .html(e => `<div class="carte-texte"><h2>${e.titre}</h2><p>${e.texte}</p></div>`);
function activer(i) {
  const e = ETAPES[i];
  blocs.classed("active", (x, j) => j === i);
  changer({etape: i, indicateur: e.indicateur, mesure: e.mesure, avant: e.avant, libre: !!e.libre});
}
// Une étape devient active quand elle traverse une bande de l'écran : le centre sur ordinateur,
// le bas sur téléphone (le haut y est occupé par la visualisation collée).
const mobile = window.matchMedia("(max-width: 820px)").matches;
const observateur = new IntersectionObserver(entrees => {
  for (const en of entrees) if (en.isIntersecting) activer(ETAPES.indexOf(d3.select(en.target).datum()));
}, {rootMargin: mobile ? "-57% 0px -30% 0px" : "-45% 0px -45% 0px"});
// Sur téléphone, on place le haut du texte de l'étape juste sous la visualisation collée (58 % de l'écran).
function montrer(n, doux) {
  const el = document.getElementById(`etape-${n}`);
  if (!mobile) { el.scrollIntoView({behavior: doux ? "smooth" : "auto", block: "center"}); return; }
  const carte = el.querySelector(".carte-texte") || el;
  const y = window.scrollY + carte.getBoundingClientRect().top - window.innerHeight * 0.58;
  window.scrollTo({top: y, behavior: doux ? "smooth" : "auto"});
}
blocs.each(function () { observateur.observe(this); });
const aller = i => montrer(Math.max(0, Math.min(ETAPES.length - 1, i)) + 1, true);
d3.select("#prec").on("click", () => aller(etat.etape - 1));
d3.select("#suiv").on("click", () => aller(etat.etape + 1));
d3.selectAll("#commandes button").on("click", function () { if (etat.libre) changer({[this.dataset.cle]: this.dataset.val}); });

d3.select("#source").html(`Source : ${SOURCE_RGPH} ; ${SOURCE_LIMITES}. Projection Equal Earth. Réalisation : ${AUTEUR}.`);
const depart = Math.max(0, Math.min(ETAPES.length - 1, (+new URLSearchParams(location.search).get("etape") || 1) - 1));
activer(depart);
if (depart > 0) montrer(depart + 1, false);
document.body.dataset.pret = "oui";
