/* LCNDA — 🏺 Jeu royal d'Ur (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; écran des courses
 * app-jeu-plateau4.js ; moteur app-jeu-plateau4-ur-moteur.js). La course de Mésopotamie, règles reconstituées d'après une tablette.
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur si on veut.
 */
(() => {
    'use strict';
    const P4 = () => window.LCNDA_JEUX_PLATEAU4, U = () => window.LCNDA_UR;
    if (!P4() || !window.LCNDA_JEUX_FAMILLE || !window.LCNDA_JEUX_PLATEAU) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `${P4().hist(i18n('Ce jeu a environ 4 500 ans : des plateaux ont été trouvés dans les tombes royales d’Ur, en Irak. Ses règles sont <b>reconstituées</b> d’après une tablette d’argile babylonienne bien plus tardive, déchiffrée dans un grand musée de Londres.'), {fr: 'Jeu_royal_d\'Ur', en: 'Royal_Game_of_Ur', de: 'Königliches_Spiel_von_Ur'})}
        <p>${i18n('Chacun a <b>7 pions</b> qui entrent par sa rangée, traversent la rangée du milieu (partagée) et ressortent par sa rangée : 14 cases. Le premier qui a fait sortir ses 7 pions gagne.')}</p>
        <ul><li>${i18n('<b>Les dés</b> : 4 dés en pyramide ; on compte les pointes marquées en haut (0 à 4) : c’est le nombre de cases. 0 : la main passe.')}</li>
        <li>${i18n('On avance un pion (ou on en fait entrer un nouveau), jamais sur un des siens. Pour sortir, il faut le nombre exact.')}</li>
        <li>${i18n('Arriver sur un pion de l’autre, au milieu, le <b>renvoie au départ</b>.')}</li>
        <li>${i18n('<b>Les rosettes ✿</b> font rejouer. Celle du milieu protège : on ne peut pas y prendre un pion.')}</li>
        <li>${i18n('Sans coup possible, la main passe.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer les dés », puis touche un de tes pions (ou ta réserve pour en faire entrer un) et sa case d’arrivée. Clavier : flèches, Entrée. ↶ (⌘Z) défait, Échap pause.')}</p>`;
    P4().raceRegister({
        key: 'ur', short: 'Jeu royal d’Ur', icon: '🏺', label: '🏺 Jeu royal d’Ur', title: 'Jeu royal d’Ur', eyebrow: 'JEU ROYAL D’UR',
        desc: 'La course de l’ancienne Mésopotamie : 7 pions, 4 dés en pyramide, des rosettes qui font rejouer et des pions renvoyés au départ. Règles reconstituées. À deux ou contre l’ordinateur.',
        rulesHint: 'Les rosettes font rejouer. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La partie de Mésopotamie', fieldsNote: '4 dés en pyramide, 7 pions chacun. Règles reconstituées.',
        sideName: i => (i === 0 ? '⚪ En bas (commence)' : '⚫ En haut'),
        rules: RULES, engine: U, cls: 'jur', endPos: 15,
        throwWhat: 'les dés', rollLabel: '🎲 Lancer les dés',
        howTo: 'Touche un de tes pions (ou ta réserve) puis sa case d’arrivée. Clavier : flèches, Entrée. ⌘Z annule, Échap pause.',
        throwHtml: s => P4().pyramidsSvg(s.dice),
        score: (s, p) => s.pos[p].filter(x => x === 15).length,
        news(r, nameOf) {
            const who = nameOf(r.p);
            if (r.cap) return i18n('{name} renvoie un pion de {other} au départ.', {name: who, other: nameOf(1 - r.p)});
            if (r.off) return i18n('{name} fait sortir un pion.', {name: who});
            if (r.rosette) return i18n('{name} arrive sur une rosette et rejoue.', {name: who});
            return '';
        },
        board(s, x) {
            const {esc} = x, E = U();
            let cells = '';
            for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
                const p = r === 1 ? -1 : r === 2 ? 0 : 1;
                let q;
                if (r === 1) q = c + 5; else q = c <= 3 ? 4 - c : c === 4 ? 0 : c === 5 ? 15 : c === 6 ? 14 : 13;
                const mine = pp => (pp === s.turn ? x : {froms: new Set(), dests: new Set(), sel: null});
                const style = `grid-row:${r + 1};grid-column:${c + 1}`;
                if (q === 0 || q === 15) { // la réserve et la sortie
                    const n = s.pos[p].filter(v => v === q).length, m = mine(p);
                    const cls = ['jur-tray', q === 0 ? 'is-start' : 'is-end', m.froms.has(q) ? 'is-mov' : '', m.sel === q ? 'is-sel' : '', m.dests.has(q) ? 'is-to' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-q="${q}" data-p="${p}" data-r="${r}" data-c="${c}" style="${style}" aria-label="${esc(q === 0 ? i18n('La réserve de {name} : {n} pions', {name: x.nameOf(p), n}) : i18n('Les pions sortis de {name} : {n}', {name: x.nameOf(p), n}))}">
                        <span class="jur-pc is-p${p}" style="--pc:${esc(x.color(p))}"></span><b>${n}</b><small>${esc(q === 0 ? i18n('réserve') : i18n('sortis', {ctx: 'pions'}))}</small>${m.dests.has(q) ? '<span class="jsn-dot"></span>' : ''}</button>`;
                    continue;
                }
                const occ = p >= 0 ? (s.pos[p].includes(q) ? p : -1) : (s.pos[0].includes(q) ? 0 : s.pos[1].includes(q) ? 1 : -1);
                // la rangée du milieu sert aux deux : les marques ne valent que pour celui qui a la main
                const m = p >= 0 ? mine(p) : x;
                const ros = E.ROSETTES.has(q);
                const cls = ['jur-c', ros ? 'is-ros' : '', m.froms.has(q) && (p >= 0 || occ === s.turn) ? 'is-mov' : '', m.sel === q && (p >= 0 || occ === s.turn) ? 'is-sel' : '', m.dests.has(q) ? 'is-to' : '', x.last && (p < 0 || p === x.last.p) && (x.last.from === q || x.last.to === q) ? 'is-last' : ''].filter(Boolean).join(' ');
                const what = [occ >= 0 ? i18n('un pion de {name}', {name: x.nameOf(occ)}) : i18n('case libre'), ros ? i18n('rosette') : ''].filter(Boolean).join(', ');
                cells += `<button type="button" class="${cls}" data-q="${q}" ${p >= 0 ? `data-p="${p}"` : ''} data-r="${r}" data-c="${c}" style="${style}" aria-label="${esc(i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: c + 1, what}))}">${ros ? '<span class="jur-ros" aria-hidden="true">✿</span>' : ''}${occ >= 0 ? `<span class="jur-pc is-p${occ}" style="--pc:${esc(x.color(occ))}"></span>` : ''}${m.dests.has(q) ? '<span class="jsn-dot"></span>' : ''}</button>`;
            }
            return `<div class="jur-board" role="grid" aria-label="${esc(i18n('Le plateau du jeu royal d’Ur'))}">${cells}</div>`;
        },
    });
})();
