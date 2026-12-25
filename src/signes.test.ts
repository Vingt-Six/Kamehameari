import { toHiragana, toKatakana } from "wanakana";
import { expect, it } from "vitest";
import { LECONS, signesDans } from "./signes";

it("chaque leçon a des options distinctes et des exemples complets", () => {
  expect(new Set(LECONS.map((l) => l.id)).size).toBe(LECONS.length);
  for (const l of LECONS) {
    expect(l.exemples.length).toBeGreaterThan(1);
    expect(l.questions.length).toBeGreaterThan(2);
    for (const q of l.questions) {
      expect(new Set(q.options).size, l.id).toBe(q.options.length);
      expect(!!q.q || q.options[0] === q.son, l.id).toBe(true);
    }
  }
});
it("les conseils de frappe donnent bien le résultat annoncé", () => {
  for (const [saisie, kana] of [["kitte", "きって"], ["hyaku", "ひゃく"], ["kin'en", "きんえん"], ["toukyou", "とうきょう"]])
    expect(toHiragana(saisie)).toBe(kana);
  for (const [saisie, kana] of [["ko-hi-", "コーヒー"], ["fo", "フォ"], ["che", "チェ"], ["thi", "ティ"]])
    expect(toKatakana(saisie)).toBe(kana);
});
it("repère les signes d'un mot", () => {
  expect(signesDans("コーヒー").map((l) => l.id)).toEqual(["tiret"]);
  expect(signesDans("～さん").map((l) => l.id)).toEqual(["vague"]);
  expect(signesDans("わたし")).toEqual([]);
});
