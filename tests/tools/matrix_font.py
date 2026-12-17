# Produit widgets/lib/matrix-font.css : la police des cases d’une matrice, tirée de celle de MathJax
# (Computer Modern), réduite aux caractères du clavier et à quelques signes (12 Ko au lieu de 34). À
# relancer seulement pour changer ces caractères ou la version de MathJax.
# Pourquoi pas le fichier de MathJax, en ligne : son trait d’union, celui que tape l’élève, est bien plus
# court qu’un signe moins ; ici, il en prend le dessin. Et ses mesures verticales, faites pour MathJax,
# ne centrent pas un texte dans un champ.
# Licence de la police : SIL OFL 1.1. Elle interdit de garder le nom MathJax_Main après modification ; la
# mention de droits reste dans le fichier de police.
# Prérequis : pip install fonttools brotli.
# Usage : python tests/tools/matrix_font.py
import base64
import io
import os
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

SOURCE = "https://cdn.jsdelivr.net/npm/mathjax@3.2.2/es5/output/chtml/fonts/woff-v2/MathJax_Main-Regular.woff"
DESTINATION = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "widgets", "lib", "matrix-font.css")
NAME = "PyWims Matrix"
CHARACTERS = [*range(32, 127), *map(ord, "−∗·×÷π√∞")]

font = TTFont(io.BytesIO(urllib.request.urlopen(SOURCE).read()))
for table in font["cmap"].tables:
    if ord("−") in table.cmap:
        table.cmap[ord("-")] = table.cmap[ord("−")]
# Chiffres (hauts de 666) au milieu de la ligne, donc du fond gris. Écartée : la ligne de base de MathJax, à
# 750, avec laquelle ils paraissaient collés en haut de la case.
ASCENT, DESCENT = 833, 167
font["hhea"].ascent, font["hhea"].descent, font["hhea"].lineGap = ASCENT, -DESCENT, 0
metrics = font["OS/2"]
metrics.sTypoAscender, metrics.sTypoDescender, metrics.sTypoLineGap = ASCENT, -DESCENT, 0
metrics.usWinAscent, metrics.usWinDescent = ASCENT, DESCENT
metrics.version = max(metrics.version, 2)
metrics.sxHeight = 442  # hauteur des minuscules, telle que MathJax la compte : voir matrix.css
metrics.sCapHeight = 683
metrics.ulCodePageRange1 = getattr(metrics, "ulCodePageRange1", 1)
metrics.ulCodePageRange2 = getattr(metrics, "ulCodePageRange2", 0)
metrics.usDefaultChar, metrics.usBreakChar, metrics.usMaxContext = 0, 32, 0

options = subset.Options(hinting=False, layout_features=[], name_IDs=[0, 1, 2, 4, 6, 13, 14],
                         drop_tables=["FFTM"])
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=CHARACTERS)
subsetter.subset(font)
for record in font["name"].names:
    if record.nameID in (1, 4):
        record.string = NAME
    elif record.nameID == 6:
        record.string = NAME.replace(" ", "")
font.flavor = "woff2"
output = io.BytesIO()
font.save(output)

with open(DESTINATION, "w", encoding="utf-8", newline="\n") as file:
    file.write(f"""/* Police des cases d’une matrice : Computer Modern, celle des formules de la page. Fichier produit par
   tests/tools/matrix_font.py, à ne pas modifier à la main. Police MathJax_Main modifiée, © 2009-2010
   Design Science, Inc., licence SIL OFL 1.1 (https://openfontlicense.org). */
@font-face {{
  font-family: "{NAME}";
  src: url("data:font/woff2;base64,{base64.b64encode(output.getvalue()).decode()}") format("woff2");
}}
""")
print(f"{os.path.relpath(DESTINATION)} : {os.path.getsize(DESTINATION) // 1024} Ko")
