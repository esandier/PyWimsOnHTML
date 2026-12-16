"""Nettoyage des formules marquées « $& … $ » et « $$& … $$ » (SPECIFICATION.md, § 2.10)."""
# L’auteur écrit la formule comme il la pense, $& {{ a }}x^2 + {{ b }}x + {{ c }}$, et le nettoyage corrige
# ce que les valeurs tirées y abîment : « + -3 », « 1x », « 0x ». Les valeurs insérées sont repérées au
# rendu (mark), et seuls leurs abords sont touchés : un 0 ou un 1 écrit par l’auteur reste. Aucun calcul,
# aucun changement d’ordre. Ne sert qu’à la compilation, comme pywims_draws.py.
# Solutions écartées (décembre 2026) : les filtres coef et term, où il fallait savoir quel terme vient en
# tête et s’il peut être nul ; une fonction combination([a, b], ['u', 'v']), qui ne ressemble pas à la
# formule ; SymPy, qui réordonne les termes ; un analyseur de TeX, sept fois plus long pour le même résultat
# sur les questions existantes ; le nettoyage de toutes les formules, qui changerait un calcul montré exprès.
import numbers
import re
import sys

# Une espace suit « & » : « $x$&nbsp;cm » n’ouvre pas une formule marquée.
MARKED = re.compile(r"(\$\$?)&\s((?:[^$\\]|\\.)*)\1", re.S)
OPENING = re.compile(r"\$&\s")


def nested(left, right, depth=6):
    """Groupe entre left et right, qui peut en contenir d’autres."""
    inside = "[^" + left + right + "]"
    pattern = left + inside + "*" + right
    for _ in range(depth):
        pattern = left + "(?:" + inside + "|" + pattern + ")*" + right
    return pattern


# Valeur insérée : sa nature (voir mark) puis son texte, entre deux caractères réservés.
VALUE = "\ue000%s([^\ue001]*)\ue001"
ZERO, FLIPPED = "\ue002", "\ue003"
CALCULATION = r"\\(?:times|cdot|div)(?![A-Za-z])|/"                     # calcul montré : 0 et 1 y restent
# Commandes qui ne sont pas un facteur : relations, flèches, opérations d’ensembles, texte, unités.
STOP = (r"\\(?:text\w*|mathrm|le|ge|leq|geq|leqslant|geqslant|lt|gt|ne|neq|approx|simeq|sim|equiv|in|notin|subset|subseteq|"
        r"cup|cap|setminus|mid|pm|mp|quad|qquad|to|mapsto|\w*arrow|iff|implies|land|lor|right|end|[lc]?dots)(?![A-Za-z])|"
        + CALCULATION)
GROUP = nested(r"\{", r"\}") + "|" + nested(r"\(", r"\)")
FACTOR = r"(?:\\left" + nested(r"\(", r"\)") + "|(?!" + STOP + r")\\[A-Za-z]+|[A-Za-z]|" + GROUP + ")"
SPACE = r"(?:\s|\\[,;:! ](?!\s*d[a-z]))*"                                # « \,dx » n’est pas un facteur du terme
REST = "(?:" + SPACE + "(?:" + FACTOR + r"|[\^_]\s*(?:\w|" + GROUP + r")))*"     # suite du terme
NOT_COEFFICIENT = r"(?!\s*(?:" + CALCULATION + r"|\\,\\|[\^_!\d\ue000]|\\%|\\text))"
# Tête d’une somme : sans signe, le terme l’est forcément ; avec un signe, seulement après un de ces débuts
# (pas après « | », qui ouvre ou ferme : |x| + 3).
START = r"(^|[=(\[{,;<>]|\\(?:le|ge)(?![A-Za-z]))(\s*)"
HEAD = "(?:(^|[^+\\-\\s])(\\s*)" + ZERO + "|" + START + r"[+-]\s*" + ZERO + r")(?:\s*[+-]\s*" + ZERO + ")*"
END = r"(?=\s*(?:$|[=)\]},;&|<>.]|\\\\|" + STOP + "))"


def clean_formula(text):
    """Formule marquée, sans « $& » : les trois règles, dans l’ordre."""
    # 1. Terme nul : seul, en tête, puis au milieu.
    text = re.sub("((?:" + CALCULATION + r")\s*)?" + VALUE % "Z" + NOT_COEFFICIENT + REST,
                  lambda m: m[0] if m[1] else ZERO, text)

    def before(m):
        return (m[1] or m[3] or "") + (m[2] or m[4] or "")

    text = re.sub(HEAD + END, lambda m: before(m) + "0", text)
    text = re.sub(HEAD + r"\s*(?:\+|(-))\s*", lambda m: before(m) + (m[5] or ""), text)
    text = re.sub(r"\s*[+-]\s*" + ZERO, "", text).replace(ZERO, "0")
    # 2. Signes : + -3 devient - 3, - -3 devient + 3 (mais pas devant un exposant).
    text = re.sub(r"([+-])(\s*)" + VALUE % r"([UNS])-\s*" + r"(?!\s*\^)",
                  lambda m: ("-" if m[1] == "+" else FLIPPED) + m[2] + "\ue000" + m[3] + m[4] + "\ue001", text)
    # 3. Coefficient 1, puis « + » né d’un « - - » en tête.
    text = re.sub("\ue000U(-?)1\ue001" + r"\s*(?=" + FACTOR + ")", r"\1", text)
    return re.sub(START + FLIPPED + r"\s*", r"\1\2", text).replace(FLIPPED, "+")


def is_marked(source):
    """Le modèle contient-il une formule marquée ?"""
    return bool(source and OPENING.search(source))


def mark(value, text):
    """Texte d’une valeur insérée, avec sa nature : Z nulle, U de valeur absolue 1, N autre nombre, S
    expression d’un seul terme, A somme. Un texte de l’auteur reste tel quel."""
    sympy = sys.modules.get("sympy")
    if isinstance(value, (bool, str)):
        return text
    if isinstance(value, numbers.Real) or sympy is not None and isinstance(value, (sympy.Basic, sympy.MatrixBase)):
        # D’après l’écriture : 0{,}00, arrondi demandé par l’auteur, n’est pas effacé.
        kind = ("Z" if text == "0" else "U" if text in ("1", "-1") else "A" if getattr(value, "is_Add", False)
                else "N" if isinstance(value, numbers.Real) or getattr(value, "is_number", False) else "S")
        return "\ue000" + kind + text + "\ue001"
    return text


class FormulaError(ValueError):
    """Erreur de l’auteur dans une formule marquée : le message est affiché tel quel."""


def clean_text(text):
    """Texte rendu dont les formules marquées sont nettoyées, sans les repères des valeurs."""
    text = MARKED.sub(lambda m: m[1] + clean_formula(m[2]) + m[1], text)
    if OPENING.search(text):
        raise FormulaError("une formule ouverte par « $& » n’est pas fermée par « $ » (ou « $$& » par « $$ »).")
    return re.sub("\ue000.|\ue001", "", text)
