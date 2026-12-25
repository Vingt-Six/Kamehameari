import { describe, expect, it } from "vitest";
import { KANA } from "./kana";
import { choix, estJuste, kanaChoisis, memeSon, modifier, tirer, type Stats } from "./regles";

const k = (car: string) => KANA.find((x) => x.car === car)!;

describe("table des kana", () => {
  it("contient 104 kana uniques par écriture", () => {
    for (const e of ["hiragana", "katakana"] as const) {
      const n = (g: any) => kanaChoisis({ ecritures: [e], groupes: [g] }).length;
      expect([n("gojuon"), n("dakuon"), n("handakuon"), n("yoon")]).toEqual([46, 20, 5, 33]);
    }
    expect(new Set(KANA.map((x) => x.car)).size).toBe(208);
  });
  it("n'utilise que des lettres simples en romaji", () => {
    for (const x of KANA) for (const a of x.acceptes) expect(a).toMatch(/^[a-z]+$/);
    expect(k("シ").romaji).toBe("shi");
    expect(k("ツ").romaji).toBe("tsu");
  });
});

describe("choix du mode facile", () => {
  it("propose toujours 4 réponses dont une seule juste", () => {
    for (const cible of KANA)
      for (let i = 0; i < 20; i++) {
        const c = choix(cible);
        expect(c).toHaveLength(4);
        expect(c.filter((x) => memeSon(x, cible))).toEqual([cible]);
        expect(new Set(c.map((x) => x.romaji)).size).toBe(4);
        expect(c.every((x) => x.ecriture === cible.ecriture)).toBe(true);
      }
  });
});

describe("réponses tapées", () => {
  it("accepte les différentes façons d'écrire en romaji", () => {
    for (const r of ["shi", "si", " SHI ", "ｓｈｉ"]) expect(estJuste(k("し"), "kana-romaji", r)).toBe(true);
    expect(estJuste(k("し"), "kana-romaji", "chi")).toBe(false);
    expect(estJuste(k("し"), "kana-romaji", "")).toBe(false);
  });
  it("accepte じ et ぢ pour « ji », mais pas la mauvaise écriture", () => {
    expect(estJuste(k("じ"), "romaji-kana", "ぢ")).toBe(true);
    expect(estJuste(k("じ"), "romaji-kana", "ジ")).toBe(false);
    expect(estJuste(k("お"), "romaji-kana", "を")).toBe(false);
  });
});

describe("clavier kana", () => {
  it("permet d'écrire tous les kana", () => {
    const base = new Set(KANA.filter((x) => x.groupe === "gojuon").map((x) => x.car));
    for (const { car } of KANA) {
      let t = "";
      for (const c of car) {
        const touches = [[], ["゛"], ["゜"], ["petit"]] as const;
        const ok = touches.some((ts) =>
          [...base].some((b) => {
            const r = ts.reduce((s: string, m) => modifier(s, m), t + b);
            if (r === t + c) { t = r; return true; }
            return false;
          }),
        );
        expect(ok, car).toBe(true);
      }
    }
  });
  it("annule ou remplace une marque", () => {
    expect(modifier("が", "゛")).toBe("か");
    expect(modifier("ば", "゜")).toBe("ぱ");
    expect(modifier("あ", "゛")).toBe("あ");
    expect(modifier("", "゛")).toBe("");
  });
});

describe("tirage", () => {
  const pool = kanaChoisis({ ecritures: ["hiragana"], groupes: ["gojuon"] });
  it("fait revenir plus souvent un kana raté", () => {
    const n = { rate: 0, normal: 0 };
    const hist: Stats = { ぬ: { ok: 0, ko: 8 }, め: { ok: 8, ko: 0 } };
    for (let i = 0; i < 20000; i++) {
      const c = tirer(pool, {}, hist, []).car;
      if (c === "ぬ") n.rate++;
      if (c === "め") n.normal++;
    }
    expect(n.rate).toBeGreaterThan(n.normal * 2);
  });
  it("ne repose pas un kana vu juste avant", () => {
    for (let i = 0; i < 500; i++) expect(["あ", "い", "う"]).not.toContain(tirer(pool, {}, {}, ["あ", "い", "う"]).car);
    expect(tirer([k("あ")], {}, {}, ["あ"]).car).toBe("あ");
  });
});
