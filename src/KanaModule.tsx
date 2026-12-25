import { useEffect, useState } from "react";
import { GROUPES, type Kana } from "./kana";
import { kanaChoisis, type Reglages } from "./regles";
import { ecrireReglages, lireReglages } from "./stockage";
import { ReglagesKana } from "./ReglagesKana";
import { Quiz, type Reponse } from "./Quiz";
import { Bilan } from "./Bilan";

const TEST: Reglages = {
  ecritures: ["hiragana", "katakana"],
  groupes: GROUPES.map((g) => g.id),
  sens: "kana-romaji",
  difficulte: "difficile",
  longueur: 20,
};
type Ecran =
  | { nom: "reglages" }
  | { nom: "quiz"; pool: Kana[]; partie: number }
  | { nom: "bilan"; reponses: Reponse[] };

export function KanaModule(p: { test?: boolean; sonAuto: boolean; onReussi: () => void; onQuitter: () => void }) {
  const [reglages, setReglages] = useState<Reglages>(lireReglages);
  const [ecran, setEcran] = useState<Ecran>(
    p.test ? { nom: "quiz", pool: kanaChoisis(TEST), partie: 0 } : { nom: "reglages" },
  );
  const actifs = p.test ? TEST : reglages;
  useEffect(() => {
    ecrireReglages(reglages);
  }, [reglages]);
  // accolades nécessaires : scrollTo renvoie une promesse dans les navigateurs récents
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [ecran]);

  const jouer = (pool: Kana[]) => setEcran({ nom: "quiz", pool, partie: Date.now() });
  const sortir = () => (p.test ? p.onQuitter() : setEcran({ nom: "reglages" }));

  function finir(reponses: Reponse[]) {
    if (!reponses.length) return sortir();
    const justes = reponses.filter((r) => r.juste).length;
    if (p.test && reponses.length >= 20 && justes >= reponses.length * 0.9) p.onReussi();
    setEcran({ nom: "bilan", reponses });
  }

  if (ecran.nom === "quiz")
    return (
      <Quiz key={ecran.partie} pool={ecran.pool} reglages={actifs} sonAuto={p.sonAuto} onFin={finir} />
    );
  if (ecran.nom === "bilan")
    return (
      <Bilan
        test={p.test}
        reponses={ecran.reponses}
        onRejouer={() => jouer(kanaChoisis(actifs))}
        onRates={jouer}
        onAccueil={sortir}
      />
    );
  return <ReglagesKana reglages={reglages} onChange={setReglages} onJouer={() => jouer(kanaChoisis(reglages))} />;
}
