"""Vérifie un chapitre et crée sa version à relire (.md).
Usage : python3 outils/verifier.py contenu/chapitre-01.json"""
import json, re, sys
from collections import defaultdict
from pathlib import Path

chemin = Path(sys.argv[1])
c = json.loads(chemin.read_text(encoding="utf-8"))
mots, erreurs = c["mots"], []
KANA = re.compile(r"^[ぁ-ゖァ-ヺー、～]+$")  # ～ = partie variable

debut, fin = c["sections"][0]["de"], c["sections"][-1]["a"]
if [m["numero"] for m in mots] != list(range(debut, fin + 1)):
    erreurs.append("numéros manquants, en double ou dans le désordre")
ids = {m["id"]: m for m in mots}
sections = {s["numero"]: s for s in c["sections"]}

for m in mots:
    def err(t): erreurs.append(f"n° {m['numero']} {m['ja']} : {t}")
    s = sections[m["section"]]
    if not s["de"] <= m["numero"] <= s["a"]: err("mauvaise section")
    if not (m["en"] and m["fr"] and all(m["en"]) and all(m["fr"])): err("traduction manquante")
    for r in m["reponses_kana"]:
        if not KANA.match(r): err(f"réponse pas en kana : {r}")
    for ex in m["exemples"]:
        if sum(len(re.findall(r"\{[^{}]+\}", r["ja"])) for r in ex) != 1: err("il faut un seul trou par exemple")
        for r in ex:
            if not (r["en"] and r["fr"]): err("phrase non traduite")
            if re.search(r"[0-9A-Z一-龯]", r["ja"]):
                # Tout ce qui est en kana doit se retrouver tel quel dans la lecture.
                forme = "".join(re.escape(x) if i % 2 == 0 else "[ぁ-ゖァ-ヺー／]+" for i, x in enumerate(re.split(r"([0-9A-Z一-龯]+)", r["ja"])))
                if not re.fullmatch(forme, r.get("lecture", "")): err(f"lecture manquante ou incohérente : {r['ja']}")
    if m["type"] in ("verbe", "nom-verbe") and not m["verbe"]: err("formes du verbe manquantes")
    for v in m.get("variantes", []):
        if not (v["en"] and v["fr"] and all(KANA.match(r) for r in v["reponses_kana"])): err(f"variante incomplète : {v['ja']}")
    for i in m["ne_pas_opposer"]:
        if i in ids and m["id"] not in ids[i]["ne_pas_opposer"]: err(f"lien non réciproque avec {i}")

for t in c.get("compteurs", []):
    if len(t["lectures"]) != 11 or not all(KANA.match(x) for x in t["lectures"].values()): erreurs.append(f"tableau incomplet : {t['ja']}")

# On compare aussi avec les autres chapitres.
for autre in sorted(chemin.parent.glob("chapitre-*.json")):
    if autre.resolve() != chemin.resolve():
        mots = mots + json.loads(autre.read_text(encoding="utf-8"))["mots"]

tous = {m["id"]: m for m in mots}
for m in ids.values():
    for i in m["ne_pas_opposer"]:
        if i in tous and i not in ids and m["id"] not in tous[i]["ne_pas_opposer"]: erreurs.append(f"n° {m['numero']} : lien non réciproque avec {i}")

# Deux mots de même traduction, ou deux homonymes, seraient deux bonnes réponses dans un QCM.
for langue in ("fr", "en", "reponses_kana"):
    if langue == "reponses_kana": langue = "kana"
    sens = defaultdict(list)
    for m in mots:
        for t in m["reponses_kana" if langue == "kana" else langue]: sens[t.lower()].append(m)
    for t, l in sens.items():
        for a in l:
            for b in l:
                if a["numero"] < b["numero"] and b["id"] not in a["ne_pas_opposer"]:
                    if a["id"] in ids or b["id"] in ids: erreurs.append(f"QCM ambigu ({langue}) « {t} » : n° {a['numero']} et {b['numero']}")

mots = c["mots"]
L = [f"# Chapitre {c['chapitre']} : {c['ja']} ({c['fr']})", "", "Le mot en **gras** dans une phrase est celui à trouver dans les phrases à trou.", ""]
for s in c["sections"]:
    L += [f"## {s['numero']}. {s['ja']} ({s['fr']})", "", "| N° | Japonais | Kanji | Français | Anglais | Exemple |", "|---|---|---|---|---|---|"]
    notes = []
    for m in mots:
        if m["section"] != s["numero"]: continue
        ex = "<br>".join((f"{r['qui']} : " if r["qui"] else "") + re.sub(r"\{(.+?)\}", r"**\1**", r["ja"]) + f" *{r['fr']}*" for e in m["exemples"] for r in e)
        fr = " / ".join(m["fr"]) + (f" ({m['precision_fr']})" if m["precision_fr"] else "")
        ja = m["ja"] + (f" ({'／'.join(m['reponses_kana'])})" if re.search("[A-Z一-龯]", m["ja"]) else "")
        L.append(f"| {m['numero']} | {ja} | {m['kanji'] or ''} | {fr} | {' / '.join(m['en'])} | {ex} |")
        if m.get("variantes"): notes.append(f"- **{m['ja']}** : " + ", ".join(f"{v['ja']} ({'／'.join(v['reponses_kana'])}) {v['fr']}" for v in m["variantes"]))
        if m["note"]: notes.append(f"- **{m['ja']}** : {m['note']['fr']}")
    L += [""] + (["Notes :", ""] + notes + [""] if notes else [])
if c.get("compteurs"):
    L += ["## Tableau des compteurs", "", "| Compteur | Pour compter | " + " | ".join(c["compteurs"][0]["lectures"]) + " |", "|" + "---|" * 13]
    L += [f"| {t['ja']} | {t['fr']} | " + " | ".join(t["lectures"].values()) + " |" for t in c["compteurs"]] + [""]
chemin.with_suffix(".md").write_text("\n".join(L), encoding="utf-8")

print(f"{len(mots)} mots, {sum(len(m['exemples']) for m in mots)} exemples, {len(erreurs)} erreur(s)")
print("\n".join(erreurs))
sys.exit(bool(erreurs))
