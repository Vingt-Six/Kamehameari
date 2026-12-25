import { createEmptyCard, fsrs, Rating, type Card } from "ts-fsrs";
import type { NomVoix } from "./voix";
import { melanger, tirerCle, type Stats } from "./regles";
import { traduction, trouDe, type Forme, type Ligne, type Mot, type Vocab } from "./vocab";

export type TypeExo = "decouvrir" | "reconnaitre" | "retrouver" | "ecrire" | "utiliser" | "lire";

export interface EtatMot {
  /** Carte FSRS : prochaine date, stabilité, difficulté. */
  carte: Card;
  /** 3 retrouver, 4 écrire, 5 utiliser */
  etape: 3 | 4 | 5;
  ok: number;
  ko: number;
  debut: string;
}

export interface Progres {
  mots: Record<string, EtatMot>;
  /** Résultats du mode libre : ils n'influencent pas le planning. */
  libre: Stats;
  /** Nombre de réponses par jour. */
  jours: Record<string, number>;
  bonus: { jour: string; n: number };
  parJour: number;
  lectures: boolean;
  kanaOk: boolean;
  voix: NomVoix;
  /** Prononce les mots tout seul pendant les exercices. */
  sonAuto: boolean;
  /** Leçons sur les signes déjà réussies. */
  signes: string[];
  /** Dernière activité (ISO) : départage les réglages de deux appareils. */
  modifie: string;
}
export const PROGRES_VIDE: Progres = {
  mots: {}, libre: {}, jours: {}, bonus: { jour: "", n: 0 }, parJour: 10, lectures: true, kanaOk: false,
  voix: "sora", sonAuto: true, signes: [], modifie: "",
};

const planning = fsrs({ enable_short_term: false, enable_fuzz: true });

/** Jour local, ex. 2026-12-25. */
export function jour(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const demain = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);

// ── État d'un mot ───────────────────────────────────────────────

/** FSRS estime que le mot tiendra au moins trois semaines. */
export const estAppris = (e?: EtatMot) => !!e && e.carte.stability >= 21;

export function commencer(p: Progres, id: string, erreurs: number, d: Date): Progres {
  if (p.mots[id]) return p;
  const carte = planning.next(createEmptyCard(d), d, erreurs ? Rating.Hard : Rating.Good).card;
  const etat: EtatMot = { carte, etape: 4, ok: 1, ko: erreurs, debut: jour(d) };
  return { ...p, mots: { ...p.mots, [id]: etat } };
}

export function reviser(p: Progres, id: string, juste: boolean, d: Date): Progres {
  const e = p.mots[id];
  if (!e) return p;
  const carte = planning.next(e.carte, d, juste ? Rating.Good : Rating.Again).card;
  // après « utiliser », on alterne avec « écrire »
  const etape = juste ? (e.etape === 5 ? 4 : e.etape + 1) : Math.max(3, e.etape - 1);
  const etat = { ...e, carte, etape: etape as EtatMot["etape"], ok: e.ok + +juste, ko: e.ko + +!juste };
  return { ...p, mots: { ...p.mots, [id]: etat } };
}

export function compterReponse(p: Progres, d: Date): Progres {
  const j = jour(d);
  return { ...p, jours: { ...p.jours, [j]: (p.jours[j] ?? 0) + 1 } };
}

export function serie(jours: Progres["jours"], d: Date): number {
  const c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  if (!jours[jour(c)]) c.setDate(c.getDate() - 1); // la série tient jusqu'à ce soir
  let n = 0;
  while (jours[jour(c)]) {
    n++;
    c.setDate(c.getDate() - 1);
  }
  return n;
}

// ── Ce qu'il y a à faire ────────────────────────────────────────

export function aReviser(v: Vocab, p: Progres, d: Date): Mot[] {
  const limite = demain(d).getTime();
  const echeance = (m: Mot) => new Date(p.mots[m.id].carte.due).getTime();
  return v.mots.filter((m) => p.mots[m.id] && echeance(m) < limite).sort((a, b) => echeance(a) - echeance(b));
}

export function nouveaux(v: Vocab, p: Progres, d: Date): Mot[] {
  const j = jour(d);
  const vus = Object.values(p.mots).filter((e) => e.debut === j).length;
  const n = p.parJour + (p.bonus.jour === j ? p.bonus.n : 0) - vus;
  return n > 0 ? v.mots.filter((m) => !p.mots[m.id]).slice(0, n) : [];
}

export function ajouterBonus(p: Progres, d: Date): Progres {
  const j = jour(d);
  const vus = Object.values(p.mots).filter((e) => e.debut === j).length;
  // repart du nombre réellement vu, pour proposer exactement un lot de plus
  return { ...p, bonus: { jour: j, n: Math.max(0, vus - p.parJour) + (p.parJour || 10) } };
}

export function faibles(v: Vocab, p: Progres): Mot[] {
  const score = (m: Mot) => {
    const a = p.mots[m.id], b = p.libre[m.id];
    const ko = (a?.ko ?? 0) + (b?.ko ?? 0), ok = (a?.ok ?? 0) + (b?.ok ?? 0);
    return ko ? ko / (ok + ko + 1) : 0;
  };
  return v.mots.map((m) => [m, score(m)] as const).filter(([, s]) => s >= 0.25)
    .sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

// ── Déroulé d'une session ───────────────────────────────────────

export interface Tache {
  id: string;
  type: TypeExo;
  /** revision : compte pour le planning ; nouveau : premier passage ; rappel : ne compte pas */
  role: "revision" | "nouveau" | "rappel";
}
export interface EtatSession {
  file: Tache[];
  erreurs: Record<string, number>;
  finale: boolean;
}

export const typeRevision = (m: Mot, e: EtatMot): TypeExo =>
  e.etape === 3 ? "retrouver" : e.etape === 5 && m.exemples.length ? "utiliser" : "ecrire";

export function creerSession(revisions: Mot[], neufs: Mot[], p: Progres, hasard = Math.random): EtatSession {
  const rev: Tache[] = melanger(revisions, hasard).map((m) => ({
    id: m.id, type: typeRevision(m, p.mots[m.id]), role: "revision",
  }));
  // les nouveaux mots arrivent par petits groupes : découvrir, reconnaître, retrouver
  const groupes: Tache[][] = [];
  for (let i = 0; i < neufs.length; i += 4) {
    const g = neufs.slice(i, i + 4);
    const t = (type: TypeExo, ms: Mot[]): Tache[] => ms.map((m) => ({ id: m.id, type, role: "nouveau" }));
    groupes.push([...t("decouvrir", g), ...t("reconnaitre", melanger(g, hasard)), ...t("retrouver", melanger(g, hasard))]);
  }
  // les révisions sont réparties autour de ces groupes
  const file: Tache[] = [];
  const pas = Math.ceil(rev.length / (groupes.length + 1));
  for (const g of groupes) file.push(...rev.splice(0, pas), ...g);
  return { file: [...file, ...rev], erreurs: {}, finale: false };
}

export function avancer(s: EtatSession, juste: boolean, hasard = Math.random): EtatSession {
  const [t, ...reste] = s.file;
  let { erreurs, finale } = s;
  if (!juste) {
    erreurs = { ...erreurs, [t.id]: (erreurs[t.id] ?? 0) + 1 };
    // un mot raté revient quelques questions plus tard ; « retrouver » d'un mot nouveau doit rester après
    let i = Math.min(4, reste.length);
    const suite = reste.findIndex((x) => x.id === t.id);
    if (suite >= 0) i = Math.min(i, suite);
    reste.splice(i, 0, { ...t, role: t.role === "revision" ? "rappel" : t.role });
  }
  if (!reste.length && !finale) {
    finale = true;
    reste.push(...melanger(Object.keys(erreurs), hasard).map((id): Tache => ({ id, type: "retrouver", role: "rappel" })));
  }
  return { file: reste, erreurs, finale };
}

/** Enregistre la réponse à la tâche en tête de file. */
export function enregistrer(p: Progres, s: EtatSession, juste: boolean, d: Date): Progres {
  const t = s.file[0];
  if (t.type === "decouvrir") return p;
  let q = compterReponse(p, d);
  if (t.role === "revision") q = reviser(q, t.id, juste, d);
  if (t.role === "nouveau" && t.type === "retrouver" && juste) q = commencer(q, t.id, s.erreurs[t.id] ?? 0, d);
  return q;
}

// ── Exercices ───────────────────────────────────────────────────

export interface Option { cle: string; texte: string; precision?: string | null; juste: boolean }
export interface Exercice {
  type: TypeExo;
  mot: Mot;
  options: Option[];
  exemple?: Ligne[];
  /** Rang de l'exemple dans le mot, pour retrouver son enregistrement. */
  rang?: number;
  /** À l'écrit : autres mots que la question affichée permet aussi (はい et ええ pour « oui »). */
  aussi?: Mot[];
}

/** Mots qui répondent aussi bien à la question, sauf si la précision affichée les distingue. */
export const equivalents = (v: Vocab, mot: Mot) =>
  v.mots.filter((m) => m.id !== mot.id && m.fr.some((f) => mot.fr.includes(f))
    && (!mot.precision_fr || m.precision_fr === mot.precision_fr));

export function creerExercice(v: Vocab, mot: Mot, type: TypeExo, hasard = Math.random): Exercice {
  if (type === "decouvrir") return { type, mot, options: [] };
  if (type === "ecrire") return { type, mot, options: [], aussi: equivalents(v, mot) };
  const rang = Math.floor(hasard() * mot.exemples.length);
  const exemple = type === "utiliser" ? mot.exemples[rang] : undefined;
  if (type === "utiliser" && !exemple) return creerExercice(v, mot, "ecrire", hasard);

  const texte = (m: Mot, ex?: Ligne[]) =>
    type === "reconnaitre" ? traduction(m) : type === "utiliser" ? (ex ? trouDe(ex) : "") : m.ja;
  const options: Option[] = [{
    cle: mot.id, texte: texte(mot, exemple), juste: true,
    precision: type === "reconnaitre" ? mot.precision_fr : null,
  }];
  const retenus = [mot];
  const compatible = (m: Mot) =>
    retenus.every((r) => r.id !== m.id && !r.ne_pas_opposer.includes(m.id) && !m.ne_pas_opposer.includes(r.id)
      && !r.fr.some((f) => m.fr.includes(f)));
  const proches = [
    v.mots.filter((m) => m.type === mot.type && m.chapitre === mot.chapitre),
    v.mots.filter((m) => m.type === mot.type),
    v.mots.filter((m) => m.chapitre === mot.chapitre),
  ];
  for (const groupe of proches)
    for (const m of melanger(groupe, hasard)) {
      if (options.length === 4) break;
      const t = texte(m, m.exemples[0]);
      if (!t || options.some((o) => o.texte === t) || !compatible(m)) continue;
      retenus.push(m);
      options.push({ cle: m.id, texte: t, juste: false, precision: type === "reconnaitre" ? m.precision_fr : null });
    }
  return { type, mot, options: melanger(options, hasard), exemple, rang };
}

/** Dates, prix, âges… : chaque forme devient un petit mot dont on demande la lecture. */
export function formes(v: Vocab): Mot[] {
  return v.mots.flatMap((m) =>
    (m.variantes ?? []).map((f: Forme, i) => ({
      ...m, id: `${m.id}#${i}`, ja: f.ja, kanji: null, reponses_kana: f.reponses_kana, fr: [f.fr], en: [f.en],
      precision_fr: null, exemples: [], note: null, verbe: null, ne_pas_opposer: [], variantes: undefined,
    })),
  );
}

export function exerciceLecture(mot: Mot, toutes: Mot[], hasard = Math.random): Exercice {
  const parent = mot.id.split("#")[0];
  const options: Option[] = [{ cle: mot.id, texte: mot.reponses_kana[0], juste: true }];
  for (const f of melanger(toutes.filter((x) => x.id.startsWith(parent + "#")), hasard)) {
    if (options.length === 4) break;
    if (f.reponses_kana.some((r) => mot.reponses_kana.includes(r)) || options.some((o) => o.texte === f.reponses_kana[0])) continue;
    options.push({ cle: f.id, texte: f.reponses_kana[0], juste: false });
  }
  return { type: "lire", mot, options: melanger(options, hasard) };
}

export function tirerMot(pool: Mot[], partie: Stats, p: Progres, recents: string[], hasard = Math.random): Mot {
  const hist: Stats = {};
  for (const m of pool) {
    const a = p.mots[m.id], b = p.libre[m.id];
    hist[m.id] = { ok: (a?.ok ?? 0) + (b?.ok ?? 0), ko: (a?.ko ?? 0) + (b?.ko ?? 0) };
  }
  const cle = tirerCle(pool.map((m) => m.id), partie, hist, recents, hasard);
  return pool.find((m) => m.id === cle)!;
}
