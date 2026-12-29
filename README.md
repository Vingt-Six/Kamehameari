<div align="center">

<img src="public/icones/icone-512.png" width="128" alt="Lanterne rouge marquée 亀有">

# Kamehameari

**Apprendre le vocabulaire japonais du JLPT N5, un peu chaque jour.**

Une app web gratuite, en français, pour téléphone et ordinateur.

[**Ouvrir l'app : kamehameari.com**](https://kamehameari.com)

[![Mise en ligne](https://github.com/Vingt-Six/Kamehameari/actions/workflows/mise-en-ligne.yml/badge.svg)](https://github.com/Vingt-Six/Kamehameari/actions/workflows/mise-en-ligne.yml)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/accueil-nuit.webp">
  <img src="docs/accueil-jour.webp" alt="Accueil sur ordinateur : une rue d'enseignes colorées, une par chapitre">
</picture>

L'accueil est une rue de Tokyo : chaque enseigne est un chapitre, et la plus grande est celle où tu en es. Un seul bouton lance la session du jour, l'app choisit le reste.

## Ce qu'on peut faire

- **Session du jour** : les mots que tu es sur le point d'oublier, 10 nouveaux, puis tes erreurs. Le rythme se règle.
- **Entraînement sans fin** : tes mots déjà vus, tes points faibles ou un chapitre au choix, sans dérégler les révisions prévues.
- **Quiz de kana** : hiragana et katakana, en 4 choix ou au clavier, dans les deux sens.
- **Les petits signes** : 10 mini-leçons sur ー, っ, ～, ゃゅょ et les particules qui trichent.
- **Dates, prix, âges et compteurs** : 130 formes à savoir lire, y compris les irrégulières.
- **Voix japonaises** : une femme et un homme, pour les mots et les phrases.
- **Progrès** : mots appris, points faibles et jours de suite, synchronisés entre téléphone et ordinateur.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/telephone-nuit.webp">
  <img src="docs/telephone-jour.webp" alt="Quatre écrans sur téléphone : accueil, exercice, progrès et quiz de kana">
</picture>

## Comment on retient

Chaque mot monte en difficulté :

| Étape | Exercice |
|---|---|
| Découvrir | le mot, sa traduction et un exemple |
| Reconnaître | du japonais vers le français, 4 choix |
| Retrouver | du français vers le japonais, 4 choix |
| Écrire | au clavier, en romaji ou en kana |
| Utiliser | une phrase à trou |

[FSRS](https://github.com/open-spaced-repetition/ts-fsrs), un algorithme de répétition espacée, estime quand tu vas oublier un mot et le fait revenir au bon moment. Un mot compte comme **appris** quand l'algorithme estime que tu le retiendras au moins trois semaines.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/exercice-nuit.webp">
  <img src="docs/exercice-jour.webp" alt="Exercice sur ordinateur : le mot en géant à gauche, quatre réponses à droite">
</picture>

Sur ordinateur, tout se joue au clavier : `←` `→` pour changer de chapitre, `Entrée` pour commencer, `1` à `4` pour répondre, `Échap` pour quitter.

## Essayer

- **Sans compte** : les kana et les petits signes.
- **Avec un compte** (e-mail ou Google) : ta progression te suit sur tous tes appareils.
- **Avec un code d'invitation** : les 1046 mots, leurs phrases et leurs voix.

Pour l'installer sur ton téléphone, ouvre le site puis choisis **Sur l'écran d'accueil** (Safari) ou **Installer l'application** (Chrome).

## Sous le capot

| Rôle | Outil |
|---|---|
| Interface | React, TypeScript, Vite, CSS sans framework |
| Révisions | `ts-fsrs` |
| Saisie romaji vers kana | `wanakana` |
| Comptes, progression, contenu privé | Supabase |
| Hébergement | GitHub Pages, publié à chaque envoi sur `main` |

### Lancer le projet

Il faut [Node.js](https://nodejs.org) 24.

```bash
git clone https://github.com/Vingt-Six/Kamehameari.git
cd Kamehameari
npm install
npm run dev
```

L'app s'ouvre sur `http://localhost:5273`, avec les kana et les petits signes. Les tests se lancent avec `npm test`.

Pour brancher les comptes sur ton propre projet Supabase, pars de [`installation.sql`](supabase/installation.sql) et du [guide](supabase/GUIDE.md).

### Pourquoi les mots ne sont pas ici

Le vocabulaire et les phrases viennent d'un manuel du commerce, protégé par le droit d'auteur. Ils ne sont **pas dans ce dépôt** : ils restent dans un espace privé, réservé aux comptes invités. La mise en ligne s'arrête toute seule si ce contenu s'y retrouve par erreur.

## Crédits

- Voix : [VOICEVOX](https://voicevox.hiroshiba.jp) (`VOICEVOX:九州そら`, `VOICEVOX:雀松朱司`)
- Polices : LINE Seed JP dans l'app, Yuji Boku pour l'icône (licence SIL OFL 1.1)

Les captures montrent une progression d'exemple.
