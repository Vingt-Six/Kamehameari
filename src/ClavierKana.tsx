import type { PointerEvent } from "react";
import { enKatakana, type Ecriture } from "./kana";
import { modifier } from "./regles";

const RANGEES = [
  "あかさたなはまやらわ",
  "いきしちにひみ　り　",
  "うくすつぬふむゆるを",
  "えけせてねへめ　れ　",
  "おこそとのほもよろん",
];

export function ClavierKana(p: { ecriture: Ecriture; texte: string; onChange: (t: string) => void }) {
  const garderFocus = (e: PointerEvent) => e.preventDefault();
  const touche = (nom: string, contenu: string, action: () => void) => (
    <button key={nom} type="button" aria-label={nom} onPointerDown={garderFocus} onClick={action}>
      {contenu}
    </button>
  );
  return (
    <div className="clavier" lang="ja" role="group" aria-label="Clavier kana">
      <div className="clavier-kana">
        {RANGEES.flatMap((r, i) =>
          [...r].map((c, j) => {
            if (c === "　") return <span key={`${i}-${j}`} />;
            const k = p.ecriture === "katakana" ? enKatakana(c) : c;
            return touche(k, k, () => p.onChange(p.texte + k));
          }),
        )}
      </div>
      <div className="clavier-bas">
        {touche("Dakuten", "゛", () => p.onChange(modifier(p.texte, "゛")))}
        {touche("Handakuten", "゜", () => p.onChange(modifier(p.texte, "゜")))}
        {touche("Petit ya, yu, yo", p.ecriture === "katakana" ? "ャュョ" : "ゃゅょ", () =>
          p.onChange(modifier(p.texte, "petit")),
        )}
        {touche("Effacer", "⌫", () => p.onChange(p.texte.slice(0, -1)))}
      </div>
    </div>
  );
}
