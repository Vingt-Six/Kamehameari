import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PROGRES_VIDE, aReviser, ajouterBonus, avancer, commencer, creerExercice, creerSession, enregistrer, estAppris,
  exerciceLecture, faibles, formes, nouveaux, reviser, serie, type EtatSession, type Progres,
} from "./apprentissage";
import { assembler, motJuste, normaliser, type Vocab } from "./vocab";

const chemins = Array.from({ length: 10 }, (_, i) => `contenu/chapitre-${String(i + 1).padStart(2, "0")}.json`);
const dispo = chemins.every(existsSync); // le contenu du livre n'est pas dans Git
const v: Vocab = dispo ? assembler(chemins.map((c) => JSON.parse(readFileSync(c, "utf8")))) : (null as any);
const J0 = new Date(2026, 0, 5, 20, 0);
const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 20);
const mot = (n: number) => v.mots[n - 1];

/** Joue la session jusqu'au bout. */
function jouer(s: EtatSession, p: Progres, d: Date, repond: (id: string, type: string, essai: number) => boolean) {
  const essais: Record<string, number> = {};
  const vus: string[] = [];
  while (s.file.length) {
    if (vus.length > 2000) throw new Error("session sans fin");
    const t = s.file[0];
    const k = t.id + t.type;
    essais[k] = (essais[k] ?? 0) + 1;
    const juste = t.type === "decouvrir" || repond(t.id, t.type, essais[k]);
    vus.push(`${t.type}:${t.id}`);
    p = enregistrer(p, s, juste, d);
    s = avancer(s, juste);
  }
  return { p, vus };
}

describe.skipIf(!dispo)("exercices sur les 1046 mots", () => {
  it("a toujours 4 options distinctes, une seule juste, sans synonyme", () => {
    for (const m of v.mots)
      for (const type of ["reconnaitre", "retrouver", "utiliser"] as const) {
        const e = creerExercice(v, m, type);
        if (type === "utiliser" && !m.exemples.length) { expect(e.type).toBe("ecrire"); continue; }
        expect(e.options, `${m.numero} ${type}`).toHaveLength(4);
        expect(new Set(e.options.map((o) => o.texte)).size).toBe(4);
        expect(e.options.filter((o) => o.juste)).toHaveLength(1);
        for (const o of e.options) if (!o.juste) expect(m.ne_pas_opposer).not.toContain(o.cle);
      }
  });
  it("accepte la lecture de chaque mot, en kana comme en kanji", () => {
    for (const m of v.mots) {
      for (const r of m.reponses_kana) expect(motJuste(m, r), `${m.numero} ${r}`).toBe(true);
      expect(motJuste(m, m.ja), `${m.numero} ${m.ja}`).toBe(true);
      expect(motJuste(m, "")).toBe(false);
      expect(motJuste(m, "nn")).toBe(false);
    }
  });
  it("accepte un synonyme à l'écrit, sauf si la précision le distingue", () => {
    const m = (ja: string) => v.mots.find((x) => x.ja === ja)!;
    const aussi = (ja: string) => creerExercice(v, m(ja), "ecrire").aussi!.map((x) => x.ja);
    expect(aussi("はい")).toContain("ええ");
    expect(aussi("父")).not.toContain("お父さん");
  });
  it("accepte le romaji courant", () => {
    const essai = (ja: string, s: string) => motJuste(v.mots.find((m) => m.ja === ja)!, s);
    expect(essai("こんにちは。", "konnichiwa")).toBe(true);
    expect(essai("こんにちは。", "konnichiha")).toBe(true);
    expect(essai("カメラ", "kamera")).toBe(true);
    expect(essai("ノート", "no-to")).toBe(true);
    expect(essai("ノート", "nooto")).toBe(true);
    expect(essai("学校", "gakkou")).toBe(true);
    expect(essai("学校", "gakou")).toBe(false);
    expect(normaliser("コーヒー")).toBe("こおひい");
  });
  it("propose 4 lectures pour chaque date, prix, âge", () => {
    const f = formes(v);
    expect(f.length).toBe(130);
    for (const x of f) expect(exerciceLecture(x, f).options.length, x.id).toBe(4);
  });
});

describe.skipIf(!dispo)("session du jour", () => {
  it("fait découvrir 10 mots, puis plus rien le même jour", () => {
    const n = nouveaux(v, PROGRES_VIDE, J0);
    expect(n.map((m) => m.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const { p, vus } = jouer(creerSession([], n, PROGRES_VIDE), PROGRES_VIDE, J0, () => true);
    expect(vus).toHaveLength(30);
    expect(Object.keys(p.mots)).toHaveLength(10);
    expect(nouveaux(v, p, J0)).toHaveLength(0);
    expect(aReviser(v, p, J0)).toHaveLength(0);
    expect(nouveaux(v, ajouterBonus(p, J0), J0)).toHaveLength(10);
    expect(nouveaux(v, p, plus(J0, 1))[0].numero).toBe(11);
  });
  it("découvre toujours un mot avant de l'interroger", () => {
    const n = nouveaux(v, PROGRES_VIDE, J0);
    const { vus, p } = jouer(creerSession([], n, PROGRES_VIDE), PROGRES_VIDE, J0, (_i, _t, essai) => essai > 2);
    for (const m of n) {
      const pos = ["decouvrir", "reconnaitre", "retrouver"].map((t) => vus.indexOf(`${t}:${m.id}`));
      expect(pos).toEqual([...pos].sort((a, b) => a - b));
      expect(vus.lastIndexOf(`reconnaitre:${m.id}`)).toBeLessThan(vus.indexOf(`retrouver:${m.id}`));
    }
    expect(Object.values(p.mots).every((e) => e.ko === 4)).toBe(true);
  });
  it("ne note une révision qu'une fois, et repasse les erreurs à la fin", () => {
    let p = commencer(commencer(PROGRES_VIDE, mot(1).id, 0, J0), mot(6).id, 0, J0);
    const d = plus(J0, 5);
    const rev = aReviser(v, p, d);
    expect(rev).toHaveLength(2);
    const r = jouer(creerSession(rev, [], p), p, d, (id, _t, essai) => id !== mot(1).id || essai > 3);
    expect(r.p.mots[mot(1).id]).toMatchObject({ ok: 1, ko: 1, etape: 3 });
    expect(r.p.mots[mot(6).id]).toMatchObject({ ok: 2, ko: 0, etape: 5 });
    expect(r.vus.at(-1)).toBe(`retrouver:${mot(1).id}`);
    expect(aReviser(v, r.p, d)).toHaveLength(0);
  });
  it("garde le planning après une sauvegarde", () => {
    const p = JSON.parse(JSON.stringify(commencer(PROGRES_VIDE, mot(1).id, 0, J0)));
    expect(reviser(p, mot(1).id, true, plus(J0, 3)).mots[mot(1).id].carte.scheduled_days).toBeGreaterThan(7);
  });
});

describe.skipIf(!dispo)("progression", () => {
  it("compte un mot appris après plusieurs semaines, et le retire s'il est oublié", () => {
    const id = mot(1).id;
    let p = commencer(PROGRES_VIDE, id, 0, J0);
    const jours: number[] = [];
    while (!estAppris(p.mots[id])) {
      const due = new Date(p.mots[id].carte.due);
      jours.push(Math.round((+due - +J0) / 864e5));
      p = reviser(p, id, true, due);
    }
    expect(jours.at(-1)).toBeGreaterThan(10);
    expect(jours.length).toBeLessThanOrEqual(3);
    const due = new Date(p.mots[id].carte.due);
    expect(estAppris(reviser(p, id, false, due).mots[id])).toBe(false);
  });
  it("repère les points faibles", () => {
    const p = { ...PROGRES_VIDE, libre: { [mot(5).id]: { ok: 0, ko: 3 }, [mot(6).id]: { ok: 9, ko: 1 } } };
    expect(faibles(v, p).map((m) => m.numero)).toEqual([5]);
  });
  it("simule 4 mois : tout le livre est vu, avec une charge raisonnable", () => {
    let p: Progres = PROGRES_VIDE;
    let max = 0;
    for (let j = 0; j < 120; j++) {
      const d = plus(J0, j);
      const rev = aReviser(v, p, d);
      max = Math.max(max, rev.length);
      p = jouer(creerSession(rev, nouveaux(v, p, d), p), p, d, () => Math.random() < 0.88).p;
      if (j === 104) expect(Object.keys(p.mots)).toHaveLength(1046);
    }
    console.log("révisions max par jour :", max, "| appris :", Object.values(p.mots).filter(estAppris).length);
    expect(max).toBeLessThan(120);
  });
});

it("calcule la série de jours", () => {
  expect(serie({ "2026-01-05": 3, "2026-01-04": 1, "2026-01-02": 9 }, J0)).toBe(2);
  expect(serie({ "2026-01-04": 1 }, J0)).toBe(1);
  expect(serie({ "2026-01-03": 1 }, J0)).toBe(0);
});
