import { PROGRES_VIDE, type Progres } from "./apprentissage";
import { GROUPES } from "./kana";
import { REGLAGES_DEFAUT, type Reglages, type Stats } from "./regles";
import { fusionner } from "./synchro";

function lire(cle: string): any {
  try {
    return JSON.parse(localStorage.getItem(cle) ?? "null");
  } catch {
    return null;
  }
}
function ecrire(cle: string, valeur: unknown) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch {
    // stockage indisponible (navigation privée) : le quiz marche quand même
  }
}

export function lireReglages(): Reglages {
  const r = { ...REGLAGES_DEFAUT, ...lire("kana.reglages") };
  const ids = GROUPES.map((g) => g.id);
  return Array.isArray(r.groupes) && Array.isArray(r.ecritures) && r.groupes.every((g: any) => ids.includes(g))
    ? r
    : REGLAGES_DEFAUT;
}
export const ecrireReglages = (r: Reglages) => ecrire("kana.reglages", r);

// chaque compte a sa propre copie sur l'appareil ; sans compte, pas de suffixe
let suffixe = "";
const cleStats = () => `kana.stats${suffixe}`;
const cleProgres = () => `vocab.progres${suffixe}`;
const oublier = (cle: string) => {
  try {
    localStorage.removeItem(cle);
  } catch {
    // stockage indisponible
  }
};
export const lireStats = (): Stats => lire(cleStats()) ?? {};
export const ecrireStats = (s: Stats) => ecrire(cleStats(), s);

/** Passe sur la copie d'un compte. Ce qui a été fait sans compte y est versé, une seule fois. */
export function choisirCompte(id: string | null) {
  suffixe = "";
  if (!id) return;
  const sans = { progres: lireProgres(), kana: lireStats() };
  suffixe = `:${id}`;
  const p = sans.progres;
  if (!Object.keys(p.mots).length && !Object.keys(p.jours).length && !p.signes.length && !p.kanaOk && !Object.keys(sans.kana).length) return;
  const f = fusionner({ progres: lireProgres(), kana: lireStats() }, sans);
  ecrireProgres(f.progres);
  ecrireStats(f.kana);
  oublier("vocab.progres");
  oublier("kana.stats");
}
export function oublierCompte(id: string) {
  oublier(`vocab.progres:${id}`);
  oublier(`kana.stats:${id}`);
}

export function lireProgres(): Progres {
  const p = lire(cleProgres());
  return p && typeof p === "object" && p.mots ? { ...PROGRES_VIDE, ...p } : PROGRES_VIDE;
}
export const ecrireProgres = (p: Progres) => ecrire(cleProgres(), p);
