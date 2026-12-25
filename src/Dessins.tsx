/** Éléments visuels communs : enseigne verticale, icônes, jauges. */
import type { CSSProperties, ReactNode } from "react";
import type { Chapitre } from "./vocab";

/** Nom court pour l'enseigne : « きょうの ごはん » devient « ごはん ». */
export const nomEnseigne = (c: Chapitre) => c.ja.replace(/ ?etc\.?/, "").replace(/^きょうの /, "");
export const nomChapitre = (c: Chapitre) => c.fr.replace(", etc.", "");
export const nb = (s: string) => ({ "--n": [...s].length }) as CSSProperties;

/** Page en deux volets : la couleur et le titre d'un côté, le contenu de l'autre. */
export function Volets(p: {
  theme: string | number; enseigne: string; titre: ReactNode; aide?: ReactNode;
  retour?: { href: string; nom: string }; actions?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="volets" data-theme={p.theme}>
      <header className="volet-couleur">
        {p.retour && <a className="retour" href={p.retour.href}>{p.retour.nom}</a>}
        <p className="enseigne" lang="ja" aria-hidden style={nb(p.enseigne)}>{p.enseigne}</p>
        <div className="volet-titre">
          <h1>{p.titre}</h1>
          {p.aide && <p>{p.aide}</p>}
          {p.actions}
        </div>
      </header>
      <div className="volet-contenu">{p.children}</div>
    </div>
  );
}

/** Petite enseigne qui se remplit : l'avancement d'une section ou d'une leçon. */
export function Jauge({ part }: { part: number }) {
  return (
    <span className="jauge" role="img" aria-label={part >= 1 ? "Terminé" : part > 0 ? "Commencé" : "Pas commencé"}>
      <i style={{ height: `${Math.min(1, part) * 100}%` }} />
    </span>
  );
}

export function Avancement({ part }: { part: number }) {
  const v = Math.round(Math.min(1, Math.max(0, part)) * 100);
  return <div className="avancement" role="progressbar" aria-label="Avancement" aria-valuenow={v}><i style={{ width: `${v}%` }} /></div>;
}

const ICONES: Record<string, ReactNode> = {
  jour: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>,
  parcours: <path d="M5 3v16M12 3v10M19 3v13" strokeWidth="4" />,
  entrainement: <path d="M4 10a8 8 0 0 1 15-2M20 14a8 8 0 0 1-15 2M19 3v5h-5M5 21v-5h5" />,
  progres: <path d="M5 20v-6M12 20V4M19 20v-10" strokeWidth="4" />,
  son: <><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" /><path d="M16.500 9q2 3 0 6M19.500 6q4 6 0 12" /></>,
  juste: <path d="M4 13l5 5L20 6" strokeWidth="3.500" />,
  faux: <path d="M5 5l14 14M19 5L5 19" strokeWidth="3.500" />,
};
export const Icone = ({ nom }: { nom: string }) => <svg className="icone" viewBox="0 0 24 24" aria-hidden>{ICONES[nom]}</svg>;
