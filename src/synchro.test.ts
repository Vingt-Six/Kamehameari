import { describe, expect, it } from "vitest";
import { commencer, compterReponse, PROGRES_VIDE, reviser, type Progres } from "./apprentissage";
import { empreinte, fusionner, fusionnerProgres, synchroniser, type Connu, type Distant, type Dossier } from "./synchro";

const j = (n: number) => new Date(2026, 11, n, 10);
const dossier = (progres: Progres): Dossier => ({ progres, kana: {} });
/** Une base en mémoire, qui renvoie du JSON aux clés réordonnées comme Postgres. */
function base() {
  let ligne: { dossier: string; version: number } | null = null;
  const appels = { lire: 0, ecrire: 0 };
  const distant: Distant = {
    version: async () => ligne?.version ?? null,
    lire: async () => (appels.lire++, ligne && { dossier: JSON.parse(ligne.dossier), version: ligne.version }),
    ecrire: async (d, v) => {
      if ((ligne?.version ?? null) !== v) return null;
      appels.ecrire++;
      ligne = { dossier: empreinte(d), version: (v ?? 0) + 1 };
      return ligne.version;
    },
  };
  return { distant, appels, contenu: () => JSON.parse(ligne!.dossier) as Dossier };
}

describe("fusion", () => {
  const depart = commencer(PROGRES_VIDE, "a", 0, j(1));
  it("garde les mots des deux appareils", () => {
    const f = fusionnerProgres(commencer(depart, "b", 0, j(2)), commencer(depart, "c", 0, j(2)));
    expect(Object.keys(f.mots).sort()).toEqual(["a", "b", "c"]);
  });
  it("garde la révision la plus récente, dans les deux sens", () => {
    const vieux = reviser(depart, "a", true, j(3)), recent = reviser(depart, "a", false, j(4));
    for (const f of [fusionnerProgres(vieux, recent), fusionnerProgres(recent, vieux)]) expect(empreinte(f.mots.a)).toBe(empreinte(recent.mots.a));
  });
  it("compare aussi des dates relues en texte", () => {
    const recent = reviser(depart, "a", true, j(4));
    expect(empreinte(fusionnerProgres(depart, JSON.parse(JSON.stringify(recent))).mots.a)).toBe(empreinte(recent.mots.a));
  });
  it("prend les réglages du dernier appareil utilisé", () => {
    const a = { ...depart, parJour: 5, modifie: "2026-12-02" }, b = { ...depart, parJour: 20, modifie: "2026-12-01" };
    expect(fusionnerProgres(a, b).parJour).toBe(5);
    expect(fusionnerProgres(b, a).parJour).toBe(5);
  });
  it("un appareil neuf n'efface rien, et refusionner ne change rien", () => {
    const plein = compterReponse({ ...depart, kanaOk: true, signes: ["vague"], modifie: "2026-12-02" }, j(1));
    const f = fusionner(dossier(PROGRES_VIDE), dossier(plein));
    expect(empreinte(f.progres)).toBe(empreinte(plein));
    expect(empreinte(fusionner(f, dossier(plein)))).toBe(empreinte(f));
  });
});

describe("synchronisation", () => {
  it("deux appareils finissent avec la même chose", async () => {
    const { distant, contenu } = base();
    const tel = await synchroniser(dossier(commencer(PROGRES_VIDE, "a", 0, j(1))), distant, null);
    const pc = await synchroniser(dossier(commencer(PROGRES_VIDE, "b", 0, j(1))), distant, null);
    const tel2 = await synchroniser(tel.dossier, distant, tel.connu);
    expect(empreinte(tel2.dossier)).toBe(empreinte(pc.dossier));
    expect(Object.keys(contenu().progres.mots).sort()).toEqual(["a", "b"]);
  });
  it("ne télécharge et n'écrit rien quand rien n'a changé", async () => {
    const { distant, appels } = base();
    const r = await synchroniser(dossier(commencer(PROGRES_VIDE, "a", 0, j(1))), distant, null);
    const avant = { ...appels };
    await synchroniser(r.dossier, distant, r.connu);
    expect(appels).toEqual(avant);
  });
  it("réessaie si un autre appareil écrit au même moment", async () => {
    const { distant, contenu } = base();
    let intrus = true;
    const bouscule: Distant = {
      ...distant,
      ecrire: async (d, v) => {
        if (intrus) {
          intrus = false;
          await synchroniser(dossier(commencer(PROGRES_VIDE, "autre", 0, j(1))), distant, null as Connu | null);
        }
        return distant.ecrire(d, v);
      },
    };
    await synchroniser(dossier(commencer(PROGRES_VIDE, "moi", 0, j(1))), bouscule, null);
    expect(Object.keys(contenu().progres.mots).sort()).toEqual(["autre", "moi"]);
  });
});
