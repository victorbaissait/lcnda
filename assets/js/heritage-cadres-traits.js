/* LCNDA — ✏️ Mes traits (🖌 Cadres) : dessiner un trait de cadre à soi, « Vierge » ou « À partir de… » un trait existant.
 * Un trait = une tuile SVG carrée découpée en 9 comme border-image : les 4 coins (« tranche » de côté) et les 4 bandes entre eux, répétées.
 * Ouvert par le bouton « ✏️ Créer mon trait » du groupe « Mes traits » (sélecteur « Style du trait » de heritage-cadres.js).
 * La fenêtre : en haut « Vierge » / « À partir de… » / « ⤒ Importer un fichier… », puis la liste de mes traits (renommer, ⧉ Dupliquer,
 * ⤓ Exporter, 🗑 Supprimer, ✎ Modifier, Utiliser) avec « ↶ Annuler » (pas de confirmation) ; l'éditeur : une grille, les outils
 * Rectangle / Cercle / Ligne / Tracé, Rempli ou contour, l'épaisseur, la symétrie (aucune, « Miroir aux 4 coins », « Tourner sur les
 * 4 côtés »), la taille de la tuile et la tranche, ↶ Annuler, 🗑 Tout effacer, l'aperçu en direct sur un cadre exemple.
 * Les dessins sont en currentColor (la couleur choisie dans le panneau du cadre) ; enregistrés par ext.cadres.traits.write (le SVG
 * repassé par la liste blanche, 8 Ko au plus ; même règle côté serveur : lib/cadres.php, cadre_traits_clean).
 * « 📚 Depuis la bibliothèque de formes » : une forme choisie dans le sélecteur commun (shape-picker.js) devient le motif répété
 * le long des côtés, avec une forme pour les coins (la même, une autre ou aucune) ; taille, espacement, rotation (tourner sur les
 * 4 côtés), rempli ou contour ; le résultat est un trait à moi comme les autres (enregistré, ou repris dans l'éditeur).
 * ✏️ L'éditeur a aussi : Ellipse, Courbe, Polygone (côtés, étoile), Pinceau rond, 🪣 Remplir une forme, ⌫ Gomme ; la couleur du trait et du
 * remplissage (« Couleur du cadre » = currentColor, ou une couleur à soi), l'opacité, le bout des lignes, les pointillés, le tracé lissé ;
 * la grille (pas, aimanter) ; les symétries gauche-droite, haut-bas, 4 coins, 4 côtés, 8 ; retourner / tourner tout le dessin ; ↶ Annuler,
 * ↷ Rétablir ; ⤒ Importer une image SVG (repassée par la même liste blanche : ni script ni lien) ; ⤓ Exporter ; ⧉ Enregistrer une copie ;
 * l'aperçu sur fond clair ou sombre, d'une couleur d'essai, à trois épaisseurs ; le poids (8 Ko au plus) avec sa jauge.
 * API : window.LCNDA_EXT.cadresTraits = {open({color, from, onUse(id), onClose()}), close()}. Essais : tests/test-cadres-traits.js, tests/test-formes-tout.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const C = () => ext.cadres;
    const TR = () => ext.cadres.traits;
    const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(0, 20);
    const TOOLS = [['rect', '▭', 'Rectangle'], ['circle', '◯', 'Cercle'], ['ellipse', '⬭', 'Ellipse'], ['line', '╱', 'Ligne'], ['curve', '◠', SENS('Courbe', 'curve')], ['path', '✎', 'Tracé'],
        ['polygon', '⬠', 'Polygone'], ['dot', '●', 'Pinceau rond'], ['bucket', '🪣', 'Remplir'], ['eraser', '⌫', 'Gomme']];
    /** l'aide de chaque outil (sous la tuile) */
    const TOOL_HELP = {rect: 'Glisse d’un coin à l’autre.', circle: 'Glisse du centre vers le bord.', ellipse: 'Glisse d’un coin à l’autre de la boîte de l’ellipse.', line: 'Glisse d’un bout à l’autre.',
        curve: 'Glisse d’un bout à l’autre : la courbe se bombe à gauche du sens du geste.', path: 'Dessine à main levée.', polygon: 'Glisse du centre vers une pointe.',
        dot: 'Clique ou glisse : des points ronds de la taille de l’épaisseur.', bucket: 'Clique sur une forme pour la remplir de la couleur de remplissage.', eraser: 'Clique ou glisse sur une forme pour l’effacer.'};
    const FILLABLE = ['rect', 'circle', 'ellipse', 'polygon'];
    const SYM = [['', 'Aucune'], ['h', 'Miroir gauche-droite'], ['v', 'Miroir haut-bas'], ['mirror', 'Miroir aux 4 coins'], ['rotate', 'Tourner sur les 4 côtés'], ['rot8', 'Miroir et tourner (8)']];
    const SIZES = [24, 36, 48, 60, 72];
    const GRIDS = [0.5, 1, 2, 3, 4, 6];
    const CAPS = [['round', 'Rond'], ['square', 'Carré'], ['butt', 'Plat']];
    const DASHES = [['', 'Plein'], ['dash', 'Tirets'], ['dot', 'Points']];
    const num = x => String(Math.round(x * 100) / 100);
    const hexOk = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');
    /** les éléments du premier niveau d'un dessin assaini (chacun devient une forme : la gomme et le pot les prennent un par un) */
    function splitTop(src) {
        const out = [], re = /<(\/?)[A-Za-z][^>]*?(\/?)>/g; let depth = 0, start = 0, m;
        while ((m = re.exec(src))) {
            if (depth === 0) start = m.index;
            if (m[1]) depth--; else if (!m[2]) depth++;
            if (depth === 0) out.push(src.slice(start, re.lastIndex));
            if (depth < 0) return src ? [src] : [];
        }
        return depth ? (src ? [src] : []) : out;
    }
    /** a × b (matrices SVG [a b c d e f]) */
    const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
    const MX_RX = /^<g transform="matrix\(([-\d. ]+)\)">([\s\S]*)<\/g>$/;
    /** une forme passée par une transformation (retourner, tourner) : la matrice se compose avec la sienne (pas de groupes empilés) */
    function transformed(shape, m) {
        const x = MX_RX.exec(shape), old = x ? x[1].trim().split(/\s+/).map(Number) : null;
        const ok = old && old.length === 6 && old.every(Number.isFinite), body = ok ? x[2] : shape, r = ok ? mul(m, old) : m;
        if (r.every((v, i) => Math.abs(v - [1, 0, 0, 1, 0, 0][i]) < 1e-6)) return body;
        return `<g transform="matrix(${r.map(num).join(' ')})">${body}</g>`;
    }
    let dlg = null;

    /** le dedans d'un SVG assaini (sans sa balise <svg …> de tête) */
    const inner = svg => String(svg || '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const wrap = (S, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${body}</svg>`;
    /** une forme avec sa symétrie */
    function withSym(shape, sym, S) {
        if (sym === 'h') return `<g>${shape}<g transform="matrix(-1 0 0 1 ${S} 0)">${shape}</g></g>`;
        if (sym === 'v') return `<g>${shape}<g transform="matrix(1 0 0 -1 0 ${S})">${shape}</g></g>`;
        if (sym === 'rot8') { const h = num(S / 2), two = `${shape}<g transform="matrix(-1 0 0 1 ${S} 0)">${shape}</g>`; return `<g>${two}${[90, 180, 270].map(r => `<g transform="rotate(${r} ${h} ${h})">${two}</g>`).join('')}</g>`; }
        if (sym === 'mirror') return `<g>${shape}<g transform="matrix(-1 0 0 1 ${S} 0)">${shape}</g><g transform="matrix(1 0 0 -1 0 ${S})">${shape}</g><g transform="matrix(-1 0 0 -1 ${S} ${S})">${shape}</g></g>`;
        if (sym === 'rotate') { const h = num(S / 2); return `<g>${shape}${[90, 180, 270].map(r => `<g transform="rotate(${r} ${h} ${h})">${shape}</g>`).join('')}</g>`; }
        return shape;
    }
    function download(name, text) {
        try {
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = name;
            document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        } catch (e) { console.error(e); }
    }
    const fileName = nom => `trait-${String(nom || 'trait').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'trait'}.json`;
    /** un fichier importé (un trait exporté, ou un .svg) → un trait validé, avec un nouvel id ; null si refusé */
    function fromFile(text, name) {
        const t = String(text || '').trim();
        if (t.startsWith('{') || t.startsWith('[')) {
            let o = null; try { o = JSON.parse(t); } catch (_) { return null; }
            if (Array.isArray(o)) o = o[0];
            if (!o || typeof o !== 'object') return null;
            return TR().clean({id: uid(), nom: o.nom ?? o.name ?? '', svg: o.svg, tranche: o.tranche});
        }
        if (t.includes('<svg')) return TR().clean({id: uid(), nom: String(name || '').replace(/\.[a-z0-9]+$/i, ''), svg: t});
        return null;
    }

    function open(o = {}) {
        if (dlg) dlg.close();
        const color = o.color || '#080808';
        const el = document.createElement('dialog');
        el.className = 'modal cadre-tr-dlg';
        el.setAttribute('aria-labelledby', 'cadre-tr-title');
        el.setAttribute('data-ui-off', '1');
        document.body.appendChild(el);
        let view = 'home', ed = null, msg = '';
        const hist = []; // ↶ Annuler de la liste (renommer, dupliquer, supprimer, importer)
        const listChange = (next, text) => { hist.push(TR().read()); TR().write(next); msg = text || ''; draw(); };
        const pv = (t, w = 6) => `border:${w}px solid;border-image:${C().traits.css(t, color)}`;
        const fromOptions = () => {
            const D = C().DRAWN, mine = TR().read();
            return `<option value="">${esc(T('— un trait —'))}</option>${C().DRAWN_GROUPS.map(g => `<optgroup label="${esc(T(g.label))}">${D.filter(d => d.group === g.k).map(d => `<option value="${esc(d.k)}"${o.from === d.k ? ' selected' : ''}>${esc(T(d.label))}</option>`).join('')}</optgroup>`).join('')}${mine.length ? `<optgroup label="${esc(T('Mes traits'))}">${mine.map(t => `<option value="perso:${esc(t.id)}"${o.from === 'perso:' + t.id ? ' selected' : ''}>${esc(t.nom)}</option>`).join('')}</optgroup>` : ''}`;
        };
        function home() {
            const list = TR().read();
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Cadre'))}</span><h2 id="cadre-tr-title">✏️ ${esc(T('Mes traits'))}</h2></div><button type="button" class="icon-button" data-tr-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body cadre-tr-home">
                    <p class="muted">${esc(T('Un trait à toi : une tuile carrée dont les 4 coins restent tels quels et les côtés se répètent tout autour du cadre.'))}</p>
                    <div class="cadre-tr-start">
                        <button type="button" class="button small" data-tr-blank>＋ ${esc(T('Vierge', {ctx: 'vide'}))}</button>
                        <label class="cadre-tr-from"><span>${esc(T('À partir de…'))}</span><select data-tr-from aria-label="${esc(T('À partir de…'))}">${fromOptions()}</select></label>
                        <button type="button" class="button small secondary" data-tr-fromgo>${esc(T('Partir de ce trait'))}</button>
                        <button type="button" class="button small secondary" data-tr-import>${esc(T('⤒ Importer un fichier…'))}</button>
                        <button type="button" class="button small secondary" data-tr-lib>📚 ${esc(T('Depuis la bibliothèque de formes'))}</button>
                        <input type="file" accept=".json,.svg,application/json,image/svg+xml" data-tr-file hidden>
                    </div>
                    ${msg ? `<p class="cadre-tr-msg" role="status">${esc(msg)}</p>` : ''}
                    ${list.length ? `<ul class="cadre-tr-list">${list.map(t => `<li data-tr-row="${esc(t.id)}">
                        <i class="cadre-tr-mini" style="${esc(pv(t))}"></i>
                        <input type="text" value="${esc(t.nom)}" maxlength="60" data-tr-name="${esc(t.id)}" aria-label="${esc(T('Nom du trait'))}">
                        <span class="cadre-tr-acts">
                            ${o.onUse ? `<button type="button" class="button small" data-tr-use="${esc(t.id)}">${esc(T('Utiliser'))}</button>` : ''}
                            <button type="button" class="button small secondary" data-tr-edit="${esc(t.id)}">✎ ${esc(T('Modifier'))}</button>
                            <button type="button" class="icon-button small" data-tr-dup="${esc(t.id)}" title="${esc(T('⧉ Dupliquer'))}" aria-label="${esc(T('⧉ Dupliquer'))}">⧉</button>
                            <button type="button" class="icon-button small" data-tr-export="${esc(t.id)}" title="${esc(T('⤓ Exporter en fichier'))}" aria-label="${esc(T('⤓ Exporter en fichier'))}">⤓</button>
                            <button type="button" class="icon-button small" data-tr-del="${esc(t.id)}" title="${esc(T('🗑 Supprimer'))}" aria-label="${esc(T('🗑 Supprimer'))}">🗑</button>
                        </span></li>`).join('')}</ul>` : `<p class="muted cadre-tr-empty">${esc(T('Tu n’as pas encore de trait à toi.'))}</p>`}
                </div>
                <div class="modal-actions"><button type="button" class="button small secondary" data-tr-undo ${hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><span class="spacer"></span><button type="button" class="button small" data-tr-x>${esc(T('Fermer'))}</button></div>`;
        }
        /* ── l'éditeur ── */
        function startEdit(t, from) {
            const S0 = t ? TR().size(t.svg)[0] : 36;
            ed = {id: t?.id || null, nom: t?.nom || (from ? T('{nm} (à moi)', {nm: from}) : T('Mon trait')), S: S0 || 36, tranche: t?.tranche || 12, fond: t ? inner(t.svg) : '', shapes: [],
                tool: 'rect', fill: true, sw: 2, sym: '', hist: [], redo: [], draft: '',
                stroke: '', fillCol: '', op: 100, cap: 'round', dash: '', smooth: true, grid: 1, snap: true, sides: 5, star: false, bg: 'light', pvc: hexOk(color) || '#080808'};
            view = 'edit'; msg = ''; draw();
        }
        /** le dessin de départ (« À partir de… », un trait repris) devient des formes à part (gomme, pot, ↶) */
        const norm = () => { if (ed && ed.fond) { ed.shapes = [...splitTop(ed.fond), ...ed.shapes]; ed.fond = ''; } };
        const edSvg = () => wrap(ed.S, ed.fond + ed.shapes.join(''));
        const edTrait = () => TR().clean({id: ed.id || 'x', nom: ed.nom, svg: edSvg(), tranche: ed.tranche});
        const pvE = (t, w) => `border:${w}px solid;border-image:${C().traits.css(t, ed.pvc)}`;
        const kbText = n => T('{n} Ko sur 8', {n: String(Math.round(n / 102.4) / 10).replace('.', ',')});
        const kbBar = n => { const p = Math.round(n / TR().MAX * 100); return `<span class="cadre-tr-kbbar${p > 100 ? ' is-over' : p > 85 ? ' is-warn' : ''}" aria-hidden="true"><i style="width:${Math.min(100, p)}%"></i></span>`; };
        function grid() {
            const S = ed.S, g = ed.grid, step = g * Math.max(1, Math.ceil(S / g / 72)), out = [];
            for (let i = step; i < S - 1e-9; i += step) { const v = num(i); out.push(`<line x1="${v}" y1="0" x2="${v}" y2="${S}"/><line x1="0" y1="${v}" x2="${S}" y2="${v}"/>`); }
            const a = ed.tranche, b = S - ed.tranche;
            return `<g class="cadre-tr-grid">${out.join('')}</g><g class="cadre-tr-guide"><line x1="${a}" y1="0" x2="${a}" y2="${S}"/><line x1="${b}" y1="0" x2="${b}" y2="${S}"/><line x1="0" y1="${a}" x2="${S}" y2="${a}"/><line x1="0" y1="${b}" x2="${S}" y2="${b}"/></g>`;
        }
        function edit() {
            norm();
            const t = edTrait(), size = new Blob([edSvg()]).size, S = ed.S, tl = ed.tool;
            const opt = (list, cur) => list.map(([k, l]) => `<option value="${k}"${String(cur) === String(k) ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
            const colSel = (k, cur, lab) => `<div class="cadre-tr-f cadre-tr-col"><span>${esc(T(lab))}</span><span class="cadre-tr-colrow"><select data-tr-colmode="${k}" aria-label="${esc(T(lab))}"><option value=""${cur ? '' : ' selected'}>${esc(T('Couleur du cadre'))}</option><option value="pick"${cur ? ' selected' : ''}>${esc(T('Une couleur à moi'))}</option></select><input type="color" value="${esc(cur || ed.pvc)}" data-tr-col="${k}" aria-label="${esc(T(lab))}"${cur ? '' : ' hidden'}></span></div>`;
            const grp = (lab, body) => `<fieldset class="cadre-tr-grp"><legend>${esc(T(lab))}</legend>${body}</fieldset>`;
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Mes traits'))}</span><h2 id="cadre-tr-title">✏️ ${esc(ed.id ? T('Modifier « {nm} »', {nm: ed.nom}) : T('Nouveau trait'))}</h2></div><button type="button" class="icon-button" data-tr-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body cadre-tr-ed">
                    <div class="cadre-tr-canvas">
                        <svg viewBox="0 0 ${S} ${S}" data-tr-canvas class="is-${tl}${ed.bg === 'dark' ? ' is-dark' : ''}" role="img" aria-label="${esc(T('La tuile du trait : dessine dedans'))}" style="color:${esc(ed.pvc)}">${grid()}<g data-tr-art>${ed.shapes.join('')}</g><g data-tr-draft>${ed.draft}</g></svg>
                        <small class="cadre-tr-help" data-tr-help>${esc(T(TOOL_HELP[tl] || ''))}</small>
                        <small class="muted">${esc(T('Les lignes bleues : les coins (gardés tels quels) et les côtés (répétés).'))}</small>
                        <div class="cadre-tr-row cadre-tr-hist"><button type="button" class="button small secondary" data-tr-eundo ${ed.hist.length ? '' : 'disabled'}>${esc(T('↶ Annuler'))}</button><button type="button" class="button small secondary" data-tr-eredo ${ed.redo.length ? '' : 'disabled'}>${esc(T('↷ Rétablir'))}</button><button type="button" class="button small secondary" data-tr-clear ${ed.shapes.length ? '' : 'disabled'}>${esc(T('🗑 Tout effacer'))}</button></div>
                        <div class="cadre-tr-row cadre-tr-tf" role="group" aria-label="${esc(T('Tout le dessin'))}"><span class="cadre-tr-lab">${esc(T('Tout le dessin'))}</span>${[['h', '⇆', 'Retourner gauche-droite'], ['v', '⇅', 'Retourner haut-bas'], ['r', '⟳', 'Tourner d’un quart de tour']].map(([k, ic, l]) => `<button type="button" class="icon-button small" data-tr-flip="${k}" title="${esc(T(l))}" aria-label="${esc(T(l))}" ${ed.shapes.length ? '' : 'disabled'}>${ic}</button>`).join('')}</div>
                    </div>
                    <div class="cadre-tr-side">
                        <label class="cadre-tr-f"><span>${esc(T('Nom du trait'))}</span><input type="text" maxlength="60" value="${esc(ed.nom)}" data-tr-nom></label>
                        ${grp('Outil', `<div class="cadre-tr-tools" role="group" aria-label="${esc(T('Outil'))}">${TOOLS.map(([k, ic, l]) => `<button type="button" class="button small secondary" data-tr-tool="${k}" aria-pressed="${tl === k}" title="${esc(T(l))}"><span aria-hidden="true">${ic}</span> ${esc(T(l))}</button>`).join('')}</div>
                            ${tl === 'polygon' ? `<div class="cadre-tr-row"><label class="cadre-tr-f is-num"><span>${esc(T('Côtés'))}</span><input type="number" min="3" max="12" step="1" value="${ed.sides}" data-tr-sides></label><label><input type="checkbox" data-tr-star ${ed.star ? 'checked' : ''}> ${esc(T('Étoile'))}</label></div>` : ''}`)}
                        ${grp('Couleur et style', `<div class="cadre-tr-row">
                                <label><input type="checkbox" data-tr-fill ${ed.fill ? 'checked' : ''} ${FILLABLE.includes(tl) ? '' : 'disabled'}> ${esc(T('Rempli'))}</label>
                                <label class="cadre-tr-f is-num"><span>${esc(T('Épaisseur'))}</span><input type="number" min="0.5" max="8" step="0.5" value="${ed.sw}" data-tr-sw></label>
                            </div>
                            ${colSel('stroke', ed.stroke, 'Couleur du trait')}${colSel('fill', ed.fillCol, 'Couleur du remplissage')}
                            <label class="cadre-tr-f"><span>${esc(T('Opacité'))} <output data-tr-opo>${ed.op} %</output></span><input type="range" min="10" max="100" step="5" value="${ed.op}" data-tr-op></label>
                            <div class="cadre-tr-row">
                                <label class="cadre-tr-f is-num"><span>${esc(T('Bout des lignes'))}</span><select data-tr-cap>${opt(CAPS, ed.cap)}</select></label>
                                <label class="cadre-tr-f is-num"><span>${esc(T('Pointillés'))}</span><select data-tr-dash>${opt(DASHES, ed.dash)}</select></label>
                            </div>
                            <label class="cadre-tr-chk"><input type="checkbox" data-tr-smooth ${ed.smooth ? 'checked' : ''}> ${esc(T('Tracé lissé'))}</label>`)}
                        ${grp('Grille et symétrie', `<div class="cadre-tr-row">
                                <label class="cadre-tr-f is-num"><span>${esc(T('Pas de la grille'))}</span><select data-tr-grid>${GRIDS.map(v => `<option value="${v}"${v === ed.grid ? ' selected' : ''}>${String(v).replace('.', ',')}</option>`).join('')}</select></label>
                                <label><input type="checkbox" data-tr-snap ${ed.snap ? 'checked' : ''}> ${esc(T('Aimanter à la grille'))}</label>
                            </div>
                            <label class="cadre-tr-f"><span>${esc(T('Symétrie'))}</span><select data-tr-sym>${opt(SYM, ed.sym)}</select></label>`)}
                        ${grp('Tuile', `<div class="cadre-tr-row">
                                <label class="cadre-tr-f is-num"><span>${esc(T('Taille de la tuile'))}</span><select data-tr-size>${[...new Set([...SIZES, S])].sort((a, b) => a - b).map(v => `<option value="${v}"${v === S ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
                                <label class="cadre-tr-f is-num"><span>${esc(T('Coins (tranche)'))}</span><input type="number" min="1" max="${Math.floor(S / 2)}" step="1" value="${ed.tranche}" data-tr-tranche></label>
                            </div>
                            <div class="cadre-tr-row"><button type="button" class="button small secondary" data-tr-svgimport>${esc(T('⤒ Importer une image SVG…'))}</button><button type="button" class="button small secondary" data-tr-eexport ${t ? '' : 'disabled'}>${esc(T('⤓ Exporter en fichier'))}</button><input type="file" accept=".svg,image/svg+xml" data-tr-svgfile hidden></div>`)}
                        ${grp('Aperçu', `<div class="cadre-tr-row">
                                <div class="cadre-tr-seg" role="group" aria-label="${esc(T('Fond de l’aperçu'))}">${[['light', 'Fond clair'], ['dark', 'Fond sombre']].map(([k, l]) => `<button type="button" class="button small secondary" data-tr-bg="${k}" aria-pressed="${ed.bg === k}">${esc(T(l))}</button>`).join('')}</div>
                                <label class="cadre-tr-f"><span>${esc(T('Couleur d’essai'))}</span><input type="color" value="${esc(ed.pvc)}" data-tr-pvc></label>
                            </div>
                            <div class="cadre-tr-pvwrap${ed.bg === 'dark' ? ' is-dark' : ''}"><div class="cadre-tr-pv" data-tr-pv style="${t ? esc(pvE(t, 10)) : ''}">${esc(T('Aperçu'))}</div>
                                <div class="cadre-tr-pvs" data-tr-pvs>${[4, 20].map(w => `<i class="cadre-tr-pv is-mini" data-w="${w}" style="${t ? esc(pvE(t, w)) : ''}" title="${esc(T('{n} px', {n: w}))}"></i>`).join('')}</div></div>
                            <small class="muted cadre-tr-kb"><span data-tr-kb>${esc(kbText(size))}</span>${kbBar(size)}</small>`)}
                    </div>
                </div>
                ${msg ? `<p class="cadre-tr-msg is-err" role="alert">${esc(msg)}</p>` : ''}
                <div class="modal-actions"><button type="button" class="button small secondary" data-tr-back>${esc(T('← Mes traits'))}</button><span class="spacer"></span>${ed.id ? `<button type="button" class="button small secondary" data-tr-savecopy>${esc(T('⧉ Enregistrer une copie'))}</button>` : ''}<button type="button" class="button small secondary" data-tr-save>${esc(T('💾 Enregistrer'))}</button>${o.onUse ? `<button type="button" class="button small" data-tr-saveuse>${esc(T('Enregistrer et utiliser'))}</button>` : ''}</div>`;
        }
        /* ── 📚 depuis la bibliothèque de formes : le motif des côtés et celui des coins ── */
        let lb = null;
        const LB_T = 24; // la tranche : la case d'un coin, l'épaisseur de la bande
        function libView() {
            const opt = (v, cur, l) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`;
            return `<div class="modal-head"><div><span class="eyebrow">${esc(T('Mes traits'))}</span><h2 id="cadre-tr-title">📚 ${esc(T('Depuis la bibliothèque de formes'))}</h2></div><button type="button" class="icon-button" data-tr-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="modal-body sp-make cadre-tr-lib">
                    <div data-trl-picker></div>
                    <div class="sp-make-side">
                        <div class="sp-seg" role="group" aria-label="${esc(T('Choisir la forme'))}"><button type="button" class="button small secondary" data-trl-target="main" aria-pressed="${lb.target === 'main'}">${esc(T('Motif des côtés'))}</button><button type="button" class="button small secondary" data-trl-target="corner" aria-pressed="${lb.target === 'corner'}">${esc(T('Forme des coins'))}</button></div>
                        <p class="sp-make-pick" data-trl-pick></p>
                        <label><span>${esc(T('Coins'))}</span><select data-trl-corner>${opt('same', lb.corner, T('La même forme'))}${opt('other', lb.corner, T('Une autre forme'))}${opt('none', lb.corner, T('Aucune'))}</select></label>
                        <label><span>${esc(T('Taille du motif'))} <output data-trl-o="pct">${lb.pct} %</output></span><input type="range" min="30" max="100" step="5" value="${lb.pct}" data-trl-pct></label>
                        <label><span>${esc(T('Espacement'))} <output data-trl-o="gap">${lb.gap} %</output></span><input type="range" min="0" max="150" step="5" value="${lb.gap}" data-trl-gap></label>
                        <label><span>${esc(T('Rotation'))}</span><select data-trl-rot>${[0, 45, 90, 180, 270].map(v => opt(v, lb.rot, v + '°')).join('')}</select></label>
                        <label class="sp-inline"><input type="checkbox" data-trl-turn ${lb.turn ? 'checked' : ''}> ${esc(T('Tourner sur les 4 côtés'))}</label>
                        <div class="sp-seg" role="group" aria-label="${esc(T('Rempli ou contour'))}"><button type="button" class="button small secondary" data-trl-fill="1" aria-pressed="${lb.fill}">${esc(T('Rempli'))}</button><button type="button" class="button small secondary" data-trl-fill="0" aria-pressed="${!lb.fill}">${esc(T('Contour'))}</button></div>
                        <div class="sp-make-pv cadre-tr-pv" data-trl-pv>${esc(T('Aperçu'))}</div>
                        <small class="muted" data-trl-kb></small>
                        <p class="sp-make-msg" data-trl-msg role="status"></p>
                    </div>
                </div>
                <div class="modal-actions"><button type="button" class="button small secondary" data-tr-back>${esc(T('← Mes traits'))}</button><span class="spacer"></span><button type="button" class="button small secondary" data-trl-edit>✏️ ${esc(T('Continuer dans l’éditeur'))}</button><button type="button" class="button small secondary" data-trl-save>${esc(T('💾 Enregistrer'))}</button>${o.onUse ? `<button type="button" class="button small" data-trl-saveuse>${esc(T('Enregistrer et utiliser'))}</button>` : ''}</div>`;
        }
        /** le trait fait de la forme : {trait, S} ou {err} (trop détaillé pour 8 Ko, rien de choisi) */
        function libBuild() {
            const SP = ext.shapePicker;
            if (!lb.main || !SP) return {err: T('Choisis une forme dans la liste.')};
            const t = LB_T, m = t * lb.pct / 100, L = Math.max(4, Math.round(m + t * lb.gap / 100)), S = 2 * t + L, h = t / 2;
            const sides = [[t + L / 2, h, 0], [S - h, t + L / 2, 90], [t + L / 2, S - h, 180], [h, t + L / 2, 270]];
            const corners = [[h, h, 0], [S - h, h, 90], [S - h, S - h, 180], [h, S - h, 270]];
            const cornSh = lb.corner === 'none' ? null : lb.corner === 'other' ? (lb.cornerSh || lb.main) : lb.main;
            for (const prec of [0.1, 0.2, 0.5, 1]) {
                const one = (sh, [cx, cy, r]) => SP.placed(sh, {size: m, cx, cy, rot: lb.rot + (lb.turn ? r : 0), fill: lb.fill, sw: 1.5, prec});
                const parts = [...sides.map(c => one(lb.main, c)), ...(cornSh ? corners.map(c => one(cornSh, c)) : [])];
                if (parts.some(x => !x)) continue;
                const svg = wrap(S, parts.join(''));
                if (svg.length > TR().MAX) continue;
                const tr = TR().clean({id: 'x', nom: lb.main.n, svg, tranche: t});
                if (tr) return {trait: tr, S};
            }
            return {err: T('Cette forme est trop détaillée pour un trait de cadre (8 Ko au plus). Choisis-en une plus simple, ou mets « Coins : Aucune ».')};
        }
        function libRefresh() {
            if (!lb) return;
            const r = libBuild(), q = s => el.querySelector(s);
            const pick = q('[data-trl-pick]'); if (pick) pick.innerHTML = lb.main ? `${esc(T('Motif :'))} <b data-i18n-off>${esc(lb.main.n)}</b>${lb.corner === 'other' && lb.cornerSh ? `<br>${esc(T('Coins :'))} <b data-i18n-off>${esc(lb.cornerSh.n)}</b>` : ''}` : esc(T('Choisis une forme dans la liste.'));
            const pvEl = q('[data-trl-pv]'); if (pvEl) pvEl.setAttribute('style', r.trait ? pv(r.trait, 14) : '');
            const kb = q('[data-trl-kb]'); if (kb) kb.textContent = r.trait ? T('{n} Ko sur 8', {n: String(Math.round(r.trait.svg.length / 102.4) / 10).replace('.', ',')}) : '';
            const msgEl = q('[data-trl-msg]'); if (msgEl) { msgEl.textContent = lb.main && r.err ? '⚠️ ' + r.err : ''; msgEl.classList.toggle('is-err', !!(lb.main && r.err)); }
            el.querySelectorAll('[data-trl-edit], [data-trl-save], [data-trl-saveuse]').forEach(b => { b.disabled = !r.trait; });
            el.querySelectorAll('[data-trl-target]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.trlTarget === lb.target)));
            el.querySelectorAll('[data-trl-fill]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.trlFill === '1') === lb.fill)));
            return r;
        }
        function openLib() {
            lb = {main: null, cornerSh: null, corner: 'same', target: 'main', pct: 80, gap: 25, rot: 0, turn: true, fill: true, picker: null};
            view = 'lib'; msg = ''; el.innerHTML = libView();
            const host = el.querySelector('[data-trl-picker]');
            if (ext.shapePicker) lb.picker = ext.shapePicker.mount(host, {onPick: sh => { if (lb.target === 'corner') { lb.cornerSh = sh; lb.corner = 'other'; const sel = el.querySelector('[data-trl-corner]'); if (sel) sel.value = 'other'; } else lb.main = sh; libRefresh(); }});
            else host.innerHTML = `<p class="muted">${esc(T('La bibliothèque de formes n’est pas disponible.'))}</p>`;
            libRefresh();
            setTimeout(() => lb?.picker?.focus(), 0);
        }
        const libClose = () => { lb?.picker?.destroy(); lb = null; };
        function libSave(use, toEditor) {
            const r = libBuild(); if (!r.trait) { libRefresh(); return; }
            if (toEditor) { const nm = lb.main.n; libClose(); startEdit(null, nm); ed.S = r.S; ed.fond = inner(r.trait.svg); ed.tranche = r.trait.tranche; draw(); return; }
            const list = TR().read(); if (list.length >= 40) { const m0 = el.querySelector('[data-trl-msg]'); if (m0) { m0.textContent = '⚠️ ' + T('40 traits au plus : supprime-en un d’abord.'); m0.classList.add('is-err'); } return; }
            const id = uid(), t = TR().clean({...r.trait, id, nom: lb.main.n});
            hist.push(list); TR().write([...list, t]);
            libClose();
            if (use && o.onUse) { try { o.onUse(id); } catch (e) { console.error(e); } el.close(); return; }
            view = 'home'; msg = T('Trait « {nm} » enregistré.', {nm: t.nom}); draw();
        }
        function draw() {
            const focus = document.activeElement && el.contains(document.activeElement) ? [...el.querySelectorAll('button, input, select')].indexOf(document.activeElement) : -1;
            el.innerHTML = view === 'edit' ? edit() : home();
            if (focus >= 0) { const f = el.querySelectorAll('button, input, select')[focus]; try { f?.focus({preventScroll: true}); } catch (_) {} }
        }
        /** l'aperçu et le poids, sans tout redessiner (pendant un tracé, en tapant le nom) */
        function refresh() {
            const art = el.querySelector('[data-tr-art]'); if (art) art.innerHTML = ed.fond + ed.shapes.join('');
            const dr = el.querySelector('[data-tr-draft]'); if (dr) dr.innerHTML = ed.draft;
            const t = edTrait(), p = el.querySelector('[data-tr-pv]'); if (p) p.setAttribute('style', t ? pvE(t, 10) : '');
            el.querySelectorAll('[data-tr-pvs] [data-w]').forEach(x => x.setAttribute('style', t ? pvE(t, Number(x.dataset.w)) : ''));
            const n = new Blob([edSvg()]).size, kb = el.querySelector('[data-tr-kb]'); if (kb) { kb.textContent = kbText(n); kb.nextElementSibling?.remove(); kb.insertAdjacentHTML('afterend', kbBar(n)); }
        }
        const push = () => { ed.hist.push({fond: ed.fond, shapes: [...ed.shapes]}); ed.redo = []; if (ed.hist.length > 200) ed.hist.shift(); };
        function save(use, copy = false) {
            const id = copy || !ed.id ? uid() : ed.id, nom = copy ? T('{nm} (copie)', {nm: ed.nom}) : ed.nom;
            const t = TR().clean({id, nom, svg: edSvg(), tranche: ed.tranche});
            if (!t) { msg = new Blob([edSvg()]).size > TR().MAX ? T('Le dessin est trop grand (8 Ko au plus) : retire quelques formes.') : T('Ce dessin ne peut pas être gardé.'); draw(); return; }
            const list = TR().read(), i = list.findIndex(x => x.id === id);
            if (i < 0 && list.length >= 40) { msg = T('40 traits au plus : supprime-en un d’abord.'); draw(); return; }
            hist.push(list.map(x => ({...x})));
            if (i >= 0) list[i] = t; else if (copy) list.splice(list.findIndex(x => x.id === ed.id) + 1 || list.length, 0, t); else list.push(t);
            TR().write(list);
            if (use && o.onUse) { try { o.onUse(id); } catch (e) { console.error(e); } el.close(); return; }
            view = 'home'; ed = null; msg = copy ? T('Copie « {nm} » enregistrée.', {nm: t.nom}) : T('Trait « {nm} » enregistré.', {nm: t.nom}); draw();
        }
        /** ⤒ une image SVG simple posée dans la tuile (même liste blanche que les traits : ni script, ni lien, ni style) : '' ou le message d'erreur */
        function importSvg(text) {
            const clean = TR().cleanSvg(String(text || ''));
            if (!clean) return T('Cette image SVG n’a pas pu être lue (ou son dessin a été refusé).');
            const head = /^<svg ([^>]*?)\/?>/.exec(clean)?.[1] || '', vb = (/viewBox="([^"]+)"/.exec(head)?.[1] || '').split(/[\s,]+/).map(Number), body = inner(clean);
            if (vb.length !== 4 || !vb.every(Number.isFinite) || !(vb[2] > 0 && vb[3] > 0) || !body.trim() || body.startsWith('<svg')) return T('Cette image SVG est vide.');
            const rest = head.replace(/\s*(?:xmlns|width|height|viewBox)="[^"]*"/g, '').trim(), k = ed.S / Math.max(vb[2], vb[3]), r4 = x => String(Math.round(x * 10000) / 10000);
            const m = [k, 0, 0, k, (ed.S - vb[2] * k) / 2 - vb[0] * k, (ed.S - vb[3] * k) / 2 - vb[1] * k];
            push(); ed.shapes.push(`<g transform="matrix(${m.map(r4).join(' ')})"${rest ? ' ' + rest : ''}>${body}</g>`);
            return '';
        }
        /* ── le dessin à la souris (ou au doigt) ── */
        let drag = null;
        const pt = (e, step) => {
            const sv = el.querySelector('[data-tr-canvas]'), r = sv.getBoundingClientRect(), S = ed.S;
            const x = (e.clientX - r.left) / r.width * S, y = (e.clientY - r.top) / r.height * S, q = v => Math.max(0, Math.min(S, Math.round(v / step) * step));
            return [q(x), q(y)];
        };
        const colOf = v => v || 'currentColor';
        const extra = () => (ed.op < 100 ? ` opacity="${num(ed.op / 100)}"` : '');
        const dashA = () => (ed.dash === 'dash' ? ` stroke-dasharray="${num(ed.sw * 3)} ${num(ed.sw * 2)}"` : ed.dash === 'dot' ? ` stroke-dasharray="0 ${num(ed.sw * 2)}"` : '');
        const lineA = () => ` stroke="${colOf(ed.stroke)}" stroke-width="${num(ed.sw)}"`;
        const capA = () => ` stroke-linecap="${ed.dash === 'dot' ? 'round' : ed.cap}"`;
        const paint = () => (ed.fill && FILLABLE.includes(ed.tool) ? `fill="${colOf(ed.fillCol)}"` : `fill="none"${lineA()}${dashA()}${ed.dash === 'dot' ? ' stroke-linecap="round"' : ''}`) + extra();
        /** un tracé à main levée lissé : les points trop proches retirés, des courbes par les milieux */
        function smoothD(pts) {
            const p = [pts[0]]; pts.slice(1).forEach((q, i, a) => { const l = p[p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 1 || i === a.length - 1) p.push(q); });
            const P = q => `${num(q[0])} ${num(q[1])}`;
            if (p.length < 3) return `M${P(p[0])}L${P(p[p.length - 1])}`;
            let d = `M${P(p[0])}`;
            for (let i = 1; i < p.length - 1; i++) d += `Q${P(p[i])} ${P([(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2])}`;
            return d + `L${P(p[p.length - 1])}`;
        }
        function shapeOf(a, b, pts) {
            const tl = ed.tool;
            if (tl === 'rect') { const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]); return w && h ? `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" ${paint()}/>` : ''; }
            if (tl === 'circle') { const r = Math.hypot(a[0] - b[0], a[1] - b[1]); return r ? `<circle cx="${num(a[0])}" cy="${num(a[1])}" r="${num(r)}" ${paint()}/>` : ''; }
            if (tl === 'ellipse') { const rx = Math.abs(a[0] - b[0]) / 2, ry = Math.abs(a[1] - b[1]) / 2; return rx && ry ? `<ellipse cx="${num((a[0] + b[0]) / 2)}" cy="${num((a[1] + b[1]) / 2)}" rx="${num(rx)}" ry="${num(ry)}" ${paint()}/>` : ''; }
            if (tl === 'line') return a[0] === b[0] && a[1] === b[1] ? '' : `<line x1="${num(a[0])}" y1="${num(a[1])}" x2="${num(b[0])}" y2="${num(b[1])}"${lineA()}${capA()}${dashA()}${extra()}/>`;
            if (tl === 'curve') {
                if (a[0] === b[0] && a[1] === b[1]) return '';
                const c = [(a[0] + b[0]) / 2 + (b[1] - a[1]) / 2, (a[1] + b[1]) / 2 - (b[0] - a[0]) / 2];
                return `<path d="M${num(a[0])} ${num(a[1])}Q${num(c[0])} ${num(c[1])} ${num(b[0])} ${num(b[1])}" fill="none"${lineA()}${capA()}${dashA()}${extra()}/>`;
            }
            if (tl === 'polygon') {
                const R = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!R) return '';
                const n = ed.star ? ed.sides * 2 : ed.sides, a0 = Math.atan2(b[1] - a[1], b[0] - a[0]);
                const ps = Array.from({length: n}, (_, i) => { const an = a0 + i * 2 * Math.PI / n, rr = ed.star && i % 2 ? R * 0.45 : R; return `${num(a[0] + rr * Math.cos(an))},${num(a[1] + rr * Math.sin(an))}`; });
                return `<polygon points="${ps.join(' ')}" ${paint()}${ed.fill ? '' : ' stroke-linejoin="round"'}/>`;
            }
            if (tl === 'dot') {
                const r = num(Math.max(0.25, ed.sw / 2)), c = q => `cx="${num(q[0])}" cy="${num(q[1])}" r="${r}"`;
                return pts.length === 1 ? `<circle ${c(pts[0])} fill="${colOf(ed.stroke)}"${extra()}/>` : `<g fill="${colOf(ed.stroke)}"${extra()}>${pts.map(q => `<circle ${c(q)}/>`).join('')}</g>`;
            }
            if (pts.length < 2) return '';
            if (ed.smooth && pts.length > 2) return `<path d="${smoothD(pts)}" fill="none"${lineA()}${capA()} stroke-linejoin="round"${dashA()}${extra()}/>`;
            return `<polyline points="${pts.map(p => p.map(num).join(',')).join(' ')}" fill="none"${lineA()}${capA()} stroke-linejoin="round"${dashA()}${extra()}/>`;
        }
        /** la forme sous le pointeur (son rang dans le dessin), -1 sinon */
        function shapeAt(e) {
            const art = el.querySelector('[data-tr-art]'); let n = document.elementFromPoint(e.clientX, e.clientY);
            while (n && n.parentNode !== art) { if (n === el) return -1; n = n.parentNode; }
            return n ? [...art.children].indexOf(n) : -1;
        }
        /** 🪣 une forme remplie de la couleur de remplissage */
        const recolor = sh => { const f = `fill="${colOf(ed.fillCol)}"`; return /\sfill="/.test(sh) ? sh.replace(/(\s)fill="[^"]*"/g, `$1${f}`) : sh.replace(/^<([A-Za-z]+)/, `<$1 ${f}`); };
        function eraseAt(e) {
            const i = shapeAt(e); if (i < 0) return;
            if (!drag.pushed) { push(); drag.pushed = true; }
            ed.shapes.splice(i, 1); refresh();
        }
        el.addEventListener('pointerdown', e => {
            if (view !== 'edit' || !e.target.closest?.('[data-tr-canvas]') || e.button > 0) return;
            e.preventDefault(); norm();
            if (ed.tool === 'bucket') { const i = shapeAt(e); if (i >= 0) { const nx = recolor(ed.shapes[i]); if (nx !== ed.shapes[i]) { push(); ed.shapes[i] = nx; draw(); } } return; }
            if (ed.tool === 'eraser') { drag = {erase: true, id: e.pointerId, pushed: false}; eraseAt(e); return; }
            const fine = ed.tool === 'path' || ed.tool === 'dot', step = ed.snap ? (fine ? ed.grid / 2 : ed.grid) : 0.1, a = pt(e, step);
            drag = {a, b: a, pts: [a], step, id: e.pointerId};
            if (ed.tool === 'dot') { ed.draft = withSym(shapeOf(a, a, drag.pts), ed.sym, ed.S); refresh(); }
            try { e.target.closest('[data-tr-canvas]').setPointerCapture(e.pointerId); } catch (_) {}
        });
        el.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            if (drag.erase) { eraseAt(e); return; }
            const b = pt(e, drag.step); drag.b = b;
            const last = drag.pts[drag.pts.length - 1], dist = Math.hypot(last[0] - b[0], last[1] - b[1]);
            if (ed.tool === 'path' && dist > 0 && drag.pts.length < 200) drag.pts.push(b);
            if (ed.tool === 'dot' && dist >= Math.max(0.5, ed.sw * 0.8) && drag.pts.length < 150) drag.pts.push(b);
            ed.draft = withSym(shapeOf(drag.a, b, drag.pts), ed.sym, ed.S); refresh();
        });
        const end = e => {
            if (!drag || e.pointerId !== drag.id) return;
            if (drag.erase) { drag = null; draw(); return; }
            const sh = shapeOf(drag.a, drag.b, drag.pts); drag = null; ed.draft = '';
            if (sh) { push(); ed.shapes.push(withSym(sh, ed.sym, ed.S)); draw(); } else refresh();
        };
        el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
        /* ── les boutons ── */
        el.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
            const d = b.dataset;
            if ('trX' in d) { el.close(); return; }
            if ('trBlank' in d) { startEdit(null); return; }
            if ('trFromgo' in d) {
                const k = el.querySelector('[data-tr-from]')?.value; if (!k) { msg = T('Choisis d’abord un trait dans la liste.'); draw(); return; }
                const svg = TR().tile(k), base = TR().isPerso(k) ? TR().get(k) : null, lab = base ? base.nom : T((C().DRAWN.find(x => x.k === k) || {}).label || '');
                if (!svg) return;
                startEdit(null, lab); ed.S = TR().size(svg)[0]; ed.fond = inner(svg); ed.tranche = base ? base.tranche : 12; draw(); return;
            }
            if ('trImport' in d) { el.querySelector('[data-tr-file]')?.click(); return; }
            if ('trLib' in d) { openLib(); return; }
            if (d.trlTarget && lb) { lb.target = d.trlTarget; lb.picker?.setCurrent((lb.target === 'corner' ? lb.cornerSh : lb.main)?.k || ''); libRefresh(); return; }
            if (d.trlFill && lb) { lb.fill = d.trlFill === '1'; libRefresh(); return; }
            if ('trlEdit' in d) { libSave(false, true); return; }
            if ('trlSave' in d) { libSave(false); return; }
            if ('trlSaveuse' in d) { libSave(true); return; }
            if ('trUndo' in d) { if (!hist.length) return; TR().write(hist.pop()); msg = T('Annulé.'); draw(); return; }
            if (d.trUse) { try { o.onUse?.(d.trUse); } catch (err) { console.error(err); } el.close(); return; }
            if (d.trEdit) { const t = TR().get(d.trEdit); if (t) startEdit(t); return; }
            if (d.trDup) { const list = TR().read(), t = list.find(x => x.id === d.trDup); if (!t) return; const c = {...t, id: uid(), nom: T('{nm} (copie)', {nm: t.nom})}; list.splice(list.indexOf(t) + 1, 0, c); listChange(list, T('Trait « {nm} » dupliqué.', {nm: t.nom})); return; }
            if (d.trDel) { const list = TR().read(), t = list.find(x => x.id === d.trDel); if (!t) return; listChange(list.filter(x => x !== t), T('Trait « {nm} » supprimé. « ↶ Annuler » le remet.', {nm: t.nom})); return; }
            if (d.trExport) { const t = TR().get(d.trExport); if (t) download(fileName(t.nom), JSON.stringify({format: 'lcnda-cadre-trait', v: 1, nom: t.nom, svg: t.svg, tranche: t.tranche}, null, 1)); return; }
            if (d.trTool) { if (TOOLS.some(x => x[0] === d.trTool)) ed.tool = d.trTool; draw(); return; }
            if ('trEundo' in d) { const h = ed.hist.pop(); if (h) { ed.redo.push({fond: ed.fond, shapes: [...ed.shapes]}); ed.fond = h.fond; ed.shapes = h.shapes; } draw(); return; }
            if ('trEredo' in d) { const h = ed.redo.pop(); if (h) { ed.hist.push({fond: ed.fond, shapes: [...ed.shapes]}); ed.fond = h.fond; ed.shapes = h.shapes; } draw(); return; }
            if ('trClear' in d) { norm(); push(); ed.fond = ''; ed.shapes = []; draw(); return; }
            if (d.trFlip && ed) {
                norm(); if (!ed.shapes.length) return;
                const S = ed.S, m = d.trFlip === 'h' ? [-1, 0, 0, 1, S, 0] : d.trFlip === 'v' ? [1, 0, 0, -1, 0, S] : [0, 1, -1, 0, S, 0];
                push(); ed.shapes = ed.shapes.map(x => transformed(x, m)); draw(); return;
            }
            if (d.trBg && ed) { ed.bg = d.trBg === 'dark' ? 'dark' : 'light'; draw(); return; }
            if ('trSvgimport' in d) { el.querySelector('[data-tr-svgfile]')?.click(); return; }
            if ('trEexport' in d && ed) { const t = edTrait(); if (t) download(fileName(t.nom), JSON.stringify({format: 'lcnda-cadre-trait', v: 1, nom: t.nom, svg: t.svg, tranche: t.tranche}, null, 1)); return; }
            if ('trSavecopy' in d) { save(false, true); return; }
            if ('trBack' in d) { libClose(); view = 'home'; ed = null; msg = ''; draw(); return; }
            if ('trSave' in d) { save(false); return; }
            if ('trSaveuse' in d) { save(true); }
        });
        const libInput = x => {
            const d = x.dataset || {};
            if ('trlPct' in d) lb.pct = Math.max(30, Math.min(100, Number(x.value) || 80));
            else if ('trlGap' in d) lb.gap = Math.max(0, Math.min(150, Number(x.value) || 0));
            else if ('trlRot' in d) lb.rot = [0, 45, 90, 180, 270].includes(Number(x.value)) ? Number(x.value) : 0;
            else if ('trlTurn' in d) lb.turn = x.checked;
            else if ('trlCorner' in d) { lb.corner = ['same', 'other', 'none'].includes(x.value) ? x.value : 'same'; if (lb.corner === 'other' && !lb.cornerSh) { lb.target = 'corner'; lb.picker?.setCurrent(''); } }
            else return;
            const out = el.querySelector(`[data-trl-o="${'trlPct' in d ? 'pct' : 'gap'}"]`); if (out && ('trlPct' in d || 'trlGap' in d)) out.textContent = `${x.value} %`;
            libRefresh();
        };
        el.addEventListener('change', async e => {
            const x = e.target, d = x.dataset || {};
            if (view === 'lib') { if (lb) libInput(x); return; }
            if (d.trName) { const list = TR().read(), t = list.find(y => y.id === d.trName), v = x.value.trim(); if (!t || !v || v === t.nom) return; const before = t.nom; t.nom = v; listChange(list, T('Trait « {a} » renommé « {b} ».', {a: before, b: TR().clean(t)?.nom || v})); return; }
            if ('trFile' in d) {
                const f = x.files?.[0]; if (!f) return;
                if (f.size > TR().MAX * 4) { msg = T('Ce fichier est trop gros pour un trait.'); draw(); return; }
                const t = fromFile(await f.text(), f.name);
                if (!t) { msg = T('Ce fichier n’est pas un trait (ou son dessin a été refusé).'); draw(); return; }
                const list = TR().read(); if (list.length >= 40) { msg = T('40 traits au plus : supprime-en un d’abord.'); draw(); return; }
                listChange([...list, t], T('Trait « {nm} » importé.', {nm: t.nom})); return;
            }
            if (!ed) return;
            if ('trSvgfile' in d) {
                const f = x.files?.[0]; x.value = ''; if (!f) return;
                msg = f.size > TR().MAX * 4 ? T('Ce fichier est trop gros pour un trait.') : importSvg(await f.text()); draw(); return;
            }
            if ('trFill' in d) { ed.fill = x.checked; return; }
            if (d.trColmode) { const k = d.trColmode === 'fill' ? 'fillCol' : 'stroke'; ed[k] = x.value === 'pick' ? hexOk(el.querySelector(`[data-tr-col="${d.trColmode}"]`)?.value) || ed.pvc : ''; draw(); return; }
            if (d.trCol) { const v = hexOk(x.value); if (v) ed[d.trCol === 'fill' ? 'fillCol' : 'stroke'] = v; return; }
            if ('trOp' in d) { const v = Math.round(Number(x.value) / 5) * 5; ed.op = Number.isFinite(v) ? Math.max(10, Math.min(100, v)) : 100; return; }
            if ('trCap' in d) { ed.cap = CAPS.some(c => c[0] === x.value) ? x.value : 'round'; return; }
            if ('trDash' in d) { ed.dash = DASHES.some(c => c[0] === x.value) ? x.value : ''; return; }
            if ('trSmooth' in d) { ed.smooth = x.checked; return; }
            if ('trGrid' in d) { const v = Number(x.value); if (GRIDS.includes(v)) ed.grid = v; draw(); return; }
            if ('trSnap' in d) { ed.snap = x.checked; return; }
            if ('trSides' in d) { const v = Math.round(Number(x.value)); ed.sides = Number.isFinite(v) ? Math.max(3, Math.min(12, v)) : 5; x.value = ed.sides; return; }
            if ('trStar' in d) { ed.star = x.checked; return; }
            if ('trPvc' in d) { const v = hexOk(x.value); if (v) { ed.pvc = v; const cv = el.querySelector('[data-tr-canvas]'); if (cv) cv.style.color = v; refresh(); } return; }
            if ('trSw' in d) { const v = Math.round(Number(x.value) * 2) / 2; ed.sw = Number.isFinite(v) ? Math.max(0.5, Math.min(8, v)) : 2; x.value = ed.sw; return; }
            if ('trSym' in d) { ed.sym = x.value; return; }
            if ('trSize' in d) { const v = Number(x.value); if (SIZES.includes(v) || v === ed.S) { ed.S = v; ed.tranche = Math.min(ed.tranche, Math.floor(v / 2)); draw(); } return; }
            if ('trTranche' in d) { const v = Math.round(Number(x.value)); ed.tranche = Number.isFinite(v) ? Math.max(1, Math.min(Math.floor(ed.S / 2), v)) : 12; draw(); }
        });
        el.addEventListener('input', e => {
            if (view === 'lib' && lb && e.target.matches('input[type=range]')) { libInput(e.target); return; }
            if (ed && e.target.matches('[data-tr-nom]')) { ed.nom = e.target.value; refresh(); }
            if (ed && e.target.matches('[data-tr-op]')) { const out = el.querySelector('[data-tr-opo]'); if (out) out.textContent = `${e.target.value} %`; }
        });
        // ↶ / ↷ au clavier, même quand le bouton cliqué (désactivé ensuite) a perdu le focus : écouté sur le document tant que la fenêtre est ouverte
        const onKey = e => {
            if (!el.open || !(e.metaKey || e.ctrlKey) || e.altKey) return;
            const tg = e.target; if (tg !== document.body && tg !== document.documentElement && !el.contains(tg)) return;
            if (tg.matches?.('input[type=text], input[type=number], textarea')) return;
            const k = e.key.toLowerCase(); let btn = null;
            if (!e.shiftKey && k === 'z') btn = el.querySelector(view === 'edit' ? '[data-tr-eundo]' : '[data-tr-undo]');
            else if (view === 'edit' && ((e.shiftKey && k === 'z') || k === 'y')) btn = el.querySelector('[data-tr-eredo]');
            else return;
            e.preventDefault(); e.stopPropagation(); if (btn && !btn.disabled) btn.click();
        };
        document.addEventListener('keydown', onKey, true);
        el.addEventListener('close', () => { document.removeEventListener('keydown', onKey, true); libClose(); el.remove(); if (dlg === el) dlg = null; try { o.onClose?.(); } catch (e) { console.error(e); } });
        dlg = el;
        draw();
        el.showModal();
        return {el, close: () => el.close()};
    }
    ext.cadresTraits = {open, close: () => dlg?.close(), fromFile};
})();
