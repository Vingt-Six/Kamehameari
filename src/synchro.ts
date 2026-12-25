import { useEffect, useRef, useState } from "react";
import { PROGRES_VIDE, type EtatMot, type Progres } from "./apprentissage";
import type { Stats } from "./regles";
import { ecrireStats, lireStats } from "./stockage";

/** Ce qui est gardé en ligne pour un compte. */
export interface Dossier { progres: Progres; kana: Stats }
export interface Distant {
  version(): Promise<number | null>;
  lire(): Promise<{ dossier: Dossier; version: number } | null>;
  /** Écrit seulement si la version n'a pas bougé. Rend la nouvelle version, ou null si un autre appareil est passé avant. */
  ecrire(d: Dossier, version: number | null): Promise<number | null>;
}

// ── Fusion : aucun appareil n'efface le travail d'un autre ──────

const cles = (a: object, b: object) => [...new Set([...Object.keys(a), ...Object.keys(b)])];

function fusionnerMot(a: EtatMot | undefined, b: EtatMot | undefined): EtatMot {
  if (!a || !b) return (a ?? b)!;
  const date = (e: EtatMot) => new Date(e.carte.last_review ?? 0).getTime();
  // le passage le plus récent l'emporte ; à égalité, celui qui a le plus de réponses
  const recent = date(a) !== date(b) ? (date(a) > date(b) ? a : b) : a.ok + a.ko >= b.ok + b.ko ? a : b;
  return { ...recent, debut: a.debut < b.debut ? a.debut : b.debut };
}
function fusionnerStats(a: Stats, b: Stats): Stats {
  const r: Stats = {};
  for (const k of cles(a, b)) r[k] = { ok: Math.max(a[k]?.ok ?? 0, b[k]?.ok ?? 0), ko: Math.max(a[k]?.ko ?? 0, b[k]?.ko ?? 0) };
  return r;
}
export function fusionnerProgres(x: Progres, y: Progres): Progres {
  const a = { ...PROGRES_VIDE, ...x }, b = { ...PROGRES_VIDE, ...y };
  const recent = a.modifie >= b.modifie ? a : b;
  const mots: Progres["mots"] = {};
  for (const k of cles(a.mots, b.mots)) mots[k] = fusionnerMot(a.mots[k], b.mots[k]);
  const jours: Progres["jours"] = {};
  for (const k of cles(a.jours, b.jours)) jours[k] = Math.max(a.jours[k] ?? 0, b.jours[k] ?? 0);
  return {
    ...recent, // réglages : ceux du dernier appareil utilisé
    mots, jours,
    libre: fusionnerStats(a.libre, b.libre),
    bonus: a.bonus.jour === b.bonus.jour ? (a.bonus.n >= b.bonus.n ? a.bonus : b.bonus) : a.bonus.jour > b.bonus.jour ? a.bonus : b.bonus,
    kanaOk: a.kanaOk || b.kanaOk,
    signes: [...new Set([...a.signes, ...b.signes])].sort(),
  };
}
export const fusionner = (a: Dossier, b: Dossier): Dossier => ({
  progres: fusionnerProgres(a.progres, b.progres),
  kana: fusionnerStats(a.kana ?? {}, b.kana ?? {}),
});

/** Texte identique pour deux contenus identiques, quel que soit l'ordre des clés (Postgres les réordonne). */
export function empreinte(x: unknown): string {
  const trier = (v: any): any =>
    Array.isArray(v) ? v.map(trier)
    : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, trier(v[k])]))
    : v;
  return JSON.stringify(trier(JSON.parse(JSON.stringify(x))));
}

export interface Connu { version: number | null; empreinte: string }

/** Met en commun l'appareil et le compte. `connu` évite de tout retélécharger quand rien n'a bougé en ligne. */
export async function synchroniser(local: Dossier, distant: Distant, connu: Connu | null): Promise<{ dossier: Dossier; connu: Connu }> {
  let dossier = local;
  for (let essai = 0; essai < 5; essai++) {
    let version = connu ? await distant.version() : null;
    let enLigne = connu?.empreinte;
    if (!connu || version !== connu.version) {
      const d = await distant.lire();
      version = d?.version ?? null;
      enLigne = d ? empreinte(d.dossier) : undefined;
      if (d) dossier = fusionner(dossier, d.dossier);
    }
    const e = empreinte(dossier);
    if (version !== null && e === enLigne) return { dossier, connu: { version, empreinte: e } };
    const nouvelle = await distant.ecrire(dossier, version);
    if (nouvelle !== null) return { dossier, connu: { version: nouvelle, empreinte: e } };
    connu = null; // un autre appareil est passé avant : on relit et on refusionne
  }
  throw new Error("Trop d'écritures en même temps");
}

// ── Branchement dans l'app ──────────────────────────────────────

export type EtatSynchro = "local" | "encours" | "ok" | "erreur";
const DELAI = 15_000;

export function useSynchro(distant: Distant | null, progres: Progres, setProgres: (f: (p: Progres) => Progres) => void) {
  const [etat, setEtat] = useState<EtatSynchro>(distant ? "encours" : "local");
  const dernier = useRef(progres);
  dernier.current = progres;
  const connu = useRef<Connu | null>(null);
  const encours = useRef<Promise<boolean> | null>(null);

  function lancer(): Promise<boolean> {
    if (!distant) return Promise.resolve(true);
    return (encours.current ??= (async () => {
      setEtat("encours");
      try {
        const r = await synchroniser({ progres: dernier.current, kana: lireStats() }, distant, connu.current);
        connu.current = r.connu;
        ecrireStats(fusionner({ progres: PROGRES_VIDE, kana: lireStats() }, { ...r.dossier, progres: PROGRES_VIDE }).kana);
        // des réponses ont pu arriver pendant l'échange : on fusionne au lieu de remplacer
        setProgres((p) => {
          const f = fusionnerProgres(p, r.dossier.progres);
          return empreinte(f) === empreinte(p) ? p : f;
        });
        setEtat("ok");
        return true;
      } catch {
        setEtat("erreur");
        return false;
      } finally {
        encours.current = null;
      }
    })());
  }
  const lancerRef = useRef(lancer);
  lancerRef.current = lancer;

  useEffect(() => {
    if (!distant) return;
    const go = () => void lancerRef.current();
    go();
    window.addEventListener("online", go);
    document.addEventListener("visibilitychange", go);
    return () => {
      window.removeEventListener("online", go);
      document.removeEventListener("visibilitychange", go);
    };
  }, []);
  // pendant une session, un envoi au plus toutes les 15 secondes
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!distant || minuteur.current) return;
    minuteur.current = setTimeout(() => {
      minuteur.current = null;
      void lancerRef.current();
    }, DELAI);
  }, [progres]);
  useEffect(() => () => {
    if (minuteur.current) clearTimeout(minuteur.current);
    minuteur.current = null;
  }, []);

  return { etat, lancer };
}
