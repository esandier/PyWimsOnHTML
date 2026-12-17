window.PyWimsWidgets = (() => {
  const existing = window.PyWimsWidgets || {};
  const { escapeHtml } = PyWimsTemplate;

  // Case donnée d’une solution (given(v), widgets/lib/values.py) : { given: texte, tex: formule }.
  const isGiven = cell => cell !== null && typeof cell === "object";

  // Main de la poignée, ouverte puis refermée (matrix.css montre l’une ou l’autre) : quatre doigts, la
  // paume et le pouce, penchés vers le coin de la matrice.
  const hand = (state, path) => `<g class="pw-hand-${state}"><path class="pw-hand-outline" d="${path}"/><path class="pw-hand-skin" d="${path}"/></g>`;
  const handIcon = `<svg class="pw-hand" viewBox="0 0 128 128" aria-hidden="true"><g transform="rotate(-30 64 64)">${
    hand("open", "M42 70V34M59 70V20M76 70V24M93 70V40M42 66H93V84Q93 108 70 108H66Q54 108 46 97L22 72L42 82Z")}${
    hand("closed", "M42 70V56M59 70V48M76 70V50M93 70V58M42 66H93V84Q93 108 70 108H66Q54 108 46 97L32 82L42 82Z")}</g></svg>`;

  // Construit les champs de saisie communs aux matrices fixes et redimensionnables. Le préfixe
  // distingue les identifiants des questions d’une même feuille (« q2-… »). given : lignes de la
  // solution, dont les cases données s’affichent en formule à la place d’un champ.
  function matrixCells(name, rowCount, columnCount, style, resizable = false, idPrefix = "", given = null) {
    idPrefix = PyWimsTemplate.checkIdPrefix(idPrefix);
    return Array.from({ length: rowCount }, (_, row) =>
      Array.from({ length: columnCount }, (_, column) => {
        const cell = given?.[row]?.[column];
        if (isGiven(cell)) {
          return `<span class="pw-matrix-given" data-matrix-given="${escapeHtml(name)}" data-matrix-row="${row}" data-matrix-column="${column}" data-given-value="${escapeHtml(cell.given)}">\\(${escapeHtml(cell.tex)}\\)</span>`;
        }
        const cellName = `${name} ligne ${row + 1} colonne ${column + 1}`;
        const id = `${idPrefix}form_txt_${name}[${row}][${column}]`;
        const cellClass = resizable
          ? "pw-matrix-cell pw-vmatrix-cell"
          : "pw-input-wrapper pw-matrix-cell";
        return `<span class="${cellClass}"><input class="input pw-input absolute" type="text" ${PyWimsTemplate.rawInputAttributes} id="${id}" data-matrix-name="${name}" data-matrix-row="${row}" data-matrix-column="${column}"${resizable ? ` data-vmatrix-name="${name}"` : ""}${style} aria-label="${escapeHtml(cellName)}"><input class="input pw-input phantom" type="text" disabled aria-hidden="true" tabindex="-1"${style}></span>`;
      })
    );
  }

  // Construit une matrice accessible carrée ou rectangulaire de dimensions fixes.
  function inputMatrix(name, rowCount, columnsOrOptions = rowCount, suppliedOptions = {}) {
    if (!PyWimsTemplate.isName(name)) {
      throw new Error(`Nom invalide pour input_matrix : ${name}`);
    }
    const columnCount = typeof columnsOrOptions === "number"
      ? columnsOrOptions
      : rowCount;
    const options = typeof columnsOrOptions === "number"
      ? suppliedOptions
      : columnsOrOptions;
    if (!Number.isInteger(rowCount) || rowCount < 1 || rowCount > 10 ||
        !Number.isInteger(columnCount) || columnCount < 1 || columnCount > 10) {
      throw new Error(`Dimensions invalides pour input_matrix : ${rowCount} × ${columnCount}`);
    }

    const style = options.inputStyle
      ? ` style="${escapeHtml(options.inputStyle)}"`
      : "";
    const rows = matrixCells(name, rowCount, columnCount, style, false, options.idPrefix, options.given)
      .map(cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join("")}</tr>`)
      .join("");

    return `<span class="pw-matrix-frame" data-rows="${rowCount}"><span class="pw-matrix-delimiter pw-matrix-delimiter-left" aria-hidden="true"></span><table class="pw-matrix" aria-label="Matrice ${rowCount} par ${columnCount}"><tbody>${rows}</tbody></table><span class="pw-matrix-delimiter pw-matrix-delimiter-right" aria-hidden="true"></span></span>`;
  }

  // Affiche une grille redimensionnable tout en préparant le nombre maximal de cases.
  function inputVMatrix(name, maxRows = 10, maxColumns = 10, options = {}) {
    if (!PyWimsTemplate.isName(name)) {
      throw new Error(`Nom invalide pour input_vmatrix : ${name}`);
    }
    if (!Number.isInteger(maxRows) || maxRows < 1 || maxRows > 10 ||
        !Number.isInteger(maxColumns) || maxColumns < 1 || maxColumns > 10) {
      throw new Error(`Dimensions maximales invalides pour input_vmatrix : ${maxRows} × ${maxColumns}`);
    }

    // Comme dans une matrice fixe, une case prend la taille de son champ (2,1em de large par défaut, matrix.css) ;
    // cell_width et cell_height l’imposent explicitement.
    const cellSizes = [
      options.cellWidth ? `--pw-vmatrix-cell-width:${escapeHtml(options.cellWidth)};` : "",
      options.cellHeight ? `--pw-vmatrix-cell-height:${escapeHtml(options.cellHeight)};` : ""
    ].join("");
    const style = options.inputStyle ? ` style="${escapeHtml(options.inputStyle)}"` : "";
    const cells = matrixCells(name, maxRows, maxColumns, style, true, options.idPrefix).flat(2).join("");
    const initialRows = Math.min(2, maxRows);
    const initialColumns = Math.min(2, maxColumns);
    return `<span class="pw-matrix-frame pw-vmatrix-frame"><span class="pw-matrix-delimiter pw-matrix-delimiter-left" aria-hidden="true"></span><span class="pw-vmatrix-viewport" role="group" aria-label="Matrice redimensionnable ${escapeHtml(name)}" data-vmatrix-name="${escapeHtml(name)}" data-max-rows="${maxRows}" data-max-columns="${maxColumns}" data-visible-columns="${initialColumns}" data-visible-rows="${initialRows}" style="${cellSizes}--pw-vmatrix-columns:${maxColumns};--pw-vmatrix-rows:${maxRows}"><span class="pw-vmatrix-grid">${cells}</span></span><button class="pw-vmatrix-resize" type="button" aria-label="Redimensionner la matrice ${escapeHtml(name)}" data-vmatrix-resizer="${escapeHtml(name)}" title="Glisser pour redimensionner, ou cliquer, bouger, cliquer ; au clavier, les flèches">${handIcon}</button><span class="pw-matrix-delimiter pw-matrix-delimiter-right" aria-hidden="true"></span></span>`;
  }

  // Fixe le cadre à un nombre entier de cases, mesurées à chaque fois : leur taille suit la police de la
  // charte, qui peut arriver après l’affichage.
  function resizeVariableMatrix(viewport, rows, columns) {
    const cell = viewport.querySelector(".pw-vmatrix-cell").getBoundingClientRect();
    const gap = cellGap(viewport);
    rows = Math.max(1, Math.min(Number(viewport.dataset.maxRows), rows));
    columns = Math.max(1, Math.min(Number(viewport.dataset.maxColumns), columns));
    viewport.dataset.visibleColumns = String(columns);
    viewport.dataset.visibleRows = String(rows);
    viewport.style.width = `${columns * cell.width + (columns - 1) * gap}px`;
    viewport.style.height = `${rows * cell.height + (rows - 1) * gap}px`;
  }

  const cellGap = viewport =>
    Number.parseFloat(getComputedStyle(viewport.querySelector(".pw-vmatrix-grid")).columnGap) || 0;

  // Rend les matrices redimensionnables case par case, à la souris ou au clavier.
  function enableVariableMatrixResize(root) {
    for (const handle of root.querySelectorAll(".pw-vmatrix-resize")) {
      const viewport = handle.parentElement.querySelector(".pw-vmatrix-viewport");
      const cellElement = viewport.querySelector(".pw-vmatrix-cell");
      const fit = () => resizeVariableMatrix(viewport,
        Number(viewport.dataset.visibleRows), Number(viewport.dataset.visibleColumns));
      fit();
      new ResizeObserver(fit).observe(cellElement);

      // Deux gestes : glisser, ou cliquer pour prendre la main, bouger sans rien tenir, puis cliquer
      // pour la reposer. Le second est pour le pavé tactile, où glisser demande un double appui. Au
      // doigt, rien ne suit un doigt levé : seul le glissement compte.
      handle.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        event.preventDefault();
        handle.setPointerCapture(event.pointerId);
        handle.classList.add("is-dragging");
        const startRows = Number(viewport.dataset.visibleRows);
        const startColumns = Number(viewport.dataset.visibleColumns);
        const cell = cellElement.getBoundingClientRect();
        const gap = cellGap(viewport);
        const listening = new AbortController();
        const release = () => {
          listening.abort();
          handle.classList.remove("is-dragging");
        };
        // Écoute sur le document : après un simple clic, le pointeur n’est plus lié à la poignée.
        const listen = (type, action, capture = false) =>
          document.addEventListener(type, action, { signal: listening.signal, capture });
        let moved = false;
        listen("pointermove", moveEvent => {
          if (moveEvent.pointerId !== event.pointerId) return;
          const x = moveEvent.clientX - event.clientX;
          const y = moveEvent.clientY - event.clientY;
          moved ||= Math.hypot(x, y) > 4; // en dessous, un clic qui a tremblé
          resizeVariableMatrix(
            viewport,
            startRows + Math.round(y / (cell.height + gap)),
            startColumns + Math.round(x / (cell.width + gap))
          );
        });
        listen("pointerup", () => {
          if (moved || event.pointerType !== "mouse") release();
        });
        listen("pointercancel", release);
        listen("keydown", release, true);
        // Le clic qui repose la main, où qu’il soit ; sur la poignée, il ne doit pas la reprendre.
        listen("pointerdown", nextEvent => {
          release();
          if (handle.contains(nextEvent.target)) nextEvent.stopPropagation();
        }, true);
      });

      handle.addEventListener("keydown", event => {
        const columns = Number(viewport.dataset.visibleColumns);
        const rows = Number(viewport.dataset.visibleRows);
        const changes = {
          ArrowRight: [1, 0],
          ArrowLeft: [-1, 0],
          ArrowDown: [0, 1],
          ArrowUp: [0, -1]
        }[event.key];
        if (!changes) {
          return;
        }
        event.preventDefault();
        resizeVariableMatrix(viewport, rows + changes[1], columns + changes[0]);
      });
    }
  }

  // Comportement commun aux matrices fixes et redimensionnables (SPECIFICATION.md, § 2.11) : une case
  // par coefficient, chacune avec sa clé « m[i][j] » dans ok_answer ; « question_check » reçoit la liste
  // des lignes. Une case donnée n’est pas un élément à remplir : elle n’a ni clé, ni couleur, ni
  // solution à écrire, mais sa valeur est à sa place dans la réponse.
  const matrixBehaviour = Object.freeze({
    single: false,
    inputs: (prompt, field) => [...prompt.querySelectorAll(`[data-matrix-name="${CSS.escape(field.name)}"]`)],
    key: (input, field) => `${field.name}[${input.dataset.matrixRow}][${input.dataset.matrixColumn}]`,
    // Lignes de textes, dans l’ordre des cases, cases données comprises.
    read(inputs, field) {
      const rows = [];
      const place = (element, value) => {
        (rows[Number(element.dataset.matrixRow)] ??= [])[Number(element.dataset.matrixColumn)] = value;
      };
      for (const input of inputs) place(input, input.value);
      const frame = inputs[0]?.closest(".pw-matrix-frame");
      for (const given of frame?.querySelectorAll(`[data-matrix-given="${CSS.escape(field.name)}"]`) ?? []) {
        place(given, given.dataset.givenValue);
      }
      return rows;
    },
    verdicts(answer, { name }, draw) {
      const cells = draw.solutions[name];
      const verdicts = {};
      answer.forEach((row, i) => row.forEach((value, j) => {
        const solution = cells[i]?.[j];
        if (isGiven(solution)) return;
        verdicts[`${name}[${i}][${j}]`] = solution === undefined ? false
          : solution === null ? value.trim() !== "" : PyWimsCorrection.sameText(value, solution);
      }));
      return { verdicts, hints: {} };
    },
    sendToPython: (python, { name }, answer) => python.setMatrix(name, answer),
    typedAnswer: ({ name }, draw) =>
      draw.solutions[name].map(row => row.map(cell => cell === null ? "1" : isGiven(cell) ? cell.given : cell)),
    shownTexts: ({ name }, draw) =>
      draw.solutions[name].flat().filter(isGiven).map(cell => `\\(${cell.tex}\\)`),
    solutionOf: (input, { name }, draw) =>
      draw.solutions[name]?.[Number(input.dataset.matrixRow)]?.[Number(input.dataset.matrixColumn)] ?? null
  });

  return Object.freeze({
    ...existing, inputMatrix, inputVMatrix, enableVariableMatrixResize, resizeVariableMatrix, matrixBehaviour
  });
})();
