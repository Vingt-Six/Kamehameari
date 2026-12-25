import { Volets } from "./Dessins";
import type { Kana } from "./kana";
import type { Reponse } from "./Quiz";

export function Bilan(p: {
  reponses: Reponse[];
  onRejouer: () => void;
  onRates: (k: Kana[]) => void;
  onAccueil: () => void;
  test?: boolean;
}) {
  const justes = p.reponses.filter((r) => r.juste).length;
  const rates = new Map<string, { kana: Kana; n: number }>();
  for (const { kana, juste } of p.reponses)
    if (!juste) rates.set(kana.car, { kana, n: (rates.get(kana.car)?.n ?? 0) + 1 });
  const liste = [...rates.values()].sort((a, b) => b.n - a.n);

  return (
    <Volets theme="kana" enseigne="おつかれ" titre={`${justes} ${justes > 1 ? "justes" : "juste"} sur ${p.reponses.length}`}>
      {p.test && (
        <p>
          {justes >= p.reponses.length * 0.9 && p.reponses.length >= 20
            ? "Test réussi : les kana sont validés, tu peux passer aux mots."
            : "Il faut 90 % de bonnes réponses sur les 20 questions. Entraîne-toi sur les kana ratés, puis repasse le test."}
        </p>
      )}
      {liste.length ? (
        <section>
          <h2>À revoir</h2>
          <ul className="rates">
            {liste.map(({ kana, n }) => (
              <li key={kana.car} data-groupe={kana.groupe}>
                <span className="rate-kana" lang="ja">{kana.car}</span>
                <b>{kana.romaji}</b>
                {n > 1 && <small>raté {n} fois</small>}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p>Aucune erreur. Ajoute un groupe de kana ou passe en difficile.</p>
      )}
      <div className="actions-bilan">
        {liste.length > 0 && (
          <button className="principal" onClick={() => p.onRates(liste.map((x) => x.kana))}>
            Refaire les ratés
          </button>
        )}
        <button className={liste.length ? "secondaire" : "principal"} onClick={p.onRejouer}>Rejouer</button>
        <button className="discret" onClick={p.onAccueil}>Changer les réglages</button>
      </div>
    </Volets>
  );
}
