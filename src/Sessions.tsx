import { useMemo, useState } from "react";
import {
  avancer, compterReponse, creerExercice, creerSession, enregistrer, exerciceLecture, tirerMot,
  type EtatSession, type Progres, type TypeExo,
} from "./apprentissage";
import type { Stats } from "./regles";
import { traduction, type Mot, type Vocab } from "./vocab";
import { Seance } from "./Seance";
import { Volets } from "./Dessins";

type Maj = (f: (p: Progres) => Progres) => void;

/** Session planifiée : révisions, nouveaux mots, puis erreurs du jour. */
export function SessionPlanifiee(p: {
  vocab: Vocab; revisions: Mot[]; neufs: Mot[]; progres: Progres; maj: Maj; onFin: () => void;
}) {
  // figé au départ : la liste ne doit pas changer pendant la session
  const [neufs] = useState(p.neufs);
  const [nRev] = useState(p.revisions.length);
  const [s, setS] = useState<EtatSession>(() => creerSession(p.revisions, p.neufs, p.progres));
  const [n, setN] = useState(0);
  const [plein] = useState(s.file.length);
  const [bons, setBons] = useState(0);
  const [reponses, setReponses] = useState(0);
  const tache = s.file[0];
  const exo = useMemo(
    () => tache && creerExercice(p.vocab, p.vocab.parId.get(tache.id)!, tache.type),
    [n],
  );

  if (!tache || !exo) {
    const rates = Object.keys(s.erreurs).map((id) => p.vocab.parId.get(id)!);
    return (
      <Volets
        theme={neufs[0]?.chapitre ?? "libre"} enseigne="おつかれ" titre="Session terminée"
        aide={<>{[nRev && `${nRev} ${nRev > 1 ? "mots révisés" : "mot révisé"}`,
            neufs.length && `${neufs.length} ${neufs.length > 1 ? "nouveaux mots" : "nouveau mot"}`].filter(Boolean).join(", ")}
          . {bons} bonnes réponses sur {reponses}.</>}
        actions={<p className="boutons"><button className="principal" autoFocus onClick={p.onFin}>Terminer</button></p>}
      >
        {rates.length > 0 ? (
          <section>
            <h2>Les plus difficiles aujourd'hui</h2>
            <ListeMots mots={rates} />
          </section>
        ) : <p>Aucune erreur aujourd'hui.</p>}
      </Volets>
    );
  }

  function repondre(juste: boolean) {
    const d = new Date();
    p.maj((q) => enregistrer(q, s, juste, d));
    if (tache.type !== "decouvrir") {
      setReponses(reponses + 1);
      if (juste) setBons(bons + 1);
    }
    setS(avancer(s, juste));
    setN(n + 1);
  }

  return (
    <div data-theme={exo.mot.chapitre}>
      <Seance
        cle={String(n)} exo={exo} progres={p.progres}
        part={1 - s.file.length / Math.max(plein, s.file.length + 1)}
        avancement={s.file.length > 1 ? `Encore ${s.file.length}` : "Dernière question"}
        onReponse={repondre} onQuitter={p.onFin}
      />
    </div>
  );
}

/** Mode libre, sans fin : les mots ratés reviennent plus souvent, le planning ne bouge pas. */
export function SessionLibre(p: {
  vocab: Vocab; pool: Mot[]; type: TypeExo | "melange"; progres: Progres; maj: Maj; onFin: () => void;
}) {
  const [pool] = useState(p.pool);
  const [partie, setPartie] = useState<Stats>({});
  const [recents, setRecents] = useState<string[]>([]);
  const [fini, setFini] = useState(false);
  const exo = useMemo(() => {
    const m = tirerMot(pool, partie, p.progres, recents);
    if (p.type === "lire") return exerciceLecture(m, pool);
    const types: TypeExo[] = ["reconnaitre", "retrouver", "ecrire", "utiliser"];
    return creerExercice(p.vocab, m, p.type === "melange" ? types[Math.floor(Math.random() * 4)] : p.type);
  }, [recents]);

  const total = Object.values(partie).reduce((a, x) => a + x.ok + x.ko, 0);
  const bons = Object.values(partie).reduce((a, x) => a + x.ok, 0);

  if (fini) {
    const rates = pool.filter((m) => partie[m.id]?.ko).sort((a, b) => partie[b.id].ko - partie[a.id].ko);
    return (
      <Volets
        theme="libre" enseigne="おつかれ" titre={`${bons} ${bons > 1 ? "justes" : "juste"} sur ${total}`}
        actions={<p className="boutons"><button className="principal" autoFocus onClick={p.onFin}>Terminer</button></p>}
      >
        {rates.length > 0 ? <section><h2>À revoir</h2><ListeMots mots={rates} /></section> : <p>Aucune erreur.</p>}
      </Volets>
    );
  }

  function repondre(juste: boolean) {
    const id = exo.mot.id;
    const plus = (s: Stats): Stats => {
      const a = s[id] ?? { ok: 0, ko: 0 };
      return { ...s, [id]: { ok: a.ok + +juste, ko: a.ko + +!juste } };
    };
    p.maj((q) => compterReponse({ ...q, libre: plus(q.libre) }, new Date()));
    setPartie(plus(partie));
    setRecents([...recents, id]);
  }

  return (
    <div data-theme={exo.mot.chapitre}>
      <Seance
        cle={String(recents.length)} exo={exo} progres={p.progres}
        avancement={total ? `${bons} sur ${total}` : "Sans fin"}
        onReponse={repondre} onQuitter={() => (total ? setFini(true) : p.onFin())}
      />
    </div>
  );
}

export function ListeMots({ mots }: { mots: Mot[] }) {
  return (
    <ul className="liste-mots">
      {mots.map((m) => <li key={m.id}><b lang="ja">{m.ja}</b><span>{traduction(m)}</span></li>)}
    </ul>
  );
}
