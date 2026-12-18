/**
 * 📦 Colis — les autres sortes de choses qu'on peut mettre dans un colis (le registre ext.colis.register, app-colis.js).
 * Les recueils, albums, textes, paniers, enquêtes, photos, vidéos, sons, documents et fiches sont rangés par le serveur (lib/colis.php).
 * Ici :
 *   🧩 Tableaux : le format des tableaux (« lcnda-board », celui de .lcnda-tableau.json) ; leurs photos voyagent avec ; les cases qui
 *      renvoient à une fiche, une enquête ou un dossier de CETTE base ne partent pas (elles n'auraient pas de sens chez l'autre).
 *   🧾 Classeurs du tableur : le classeur tel qu'enregistré (save_workbook à l'arrivée).
 *   📎 Fichier d'un outil : un fichier déjà exporté par un outil de l'app (.lcnda-texte, .lcnda-tableur, .lcnda-carre, .lcnda-rapport…)
 *      voyage tel quel ; à l'arrivée, on l'enregistre et on l'ouvre avec le ⤒ Importer de son outil (indiqué). Jamais un .lcnda-coffre,
 *      ni un fichier qui contient un mot de passe, une clé ou un jeton.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const get = (a, q = {}) => A().api(a, q);
    const post = (a, body = {}) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const MAX = 5 * 1048576;

    function install() {
        const C = ext.colis; if (!C?.register) return false;

        /* 🧩 Tableaux */
        const BOARD_KEEP = new Set(['shape', 'text', 'note', 'draw', 'line', 'media', 'webimage', 'weblink', 'table', 'frame', 'card', 'checklist', 'columns', 'tag']);
        C.register({type: 'board', icon: '🧩', label: 'Tableaux', words: 'tableau board mur notes',
            list: async () => ((await get('boards', {owner_type: 'all'})).boards || []).map(b => ({id: b.id, title: b.title, sub: T('{n} éléments', {n: b.item_count || 0})})),
            at: t => { const el = t.closest('[data-board-id], [data-open-board]'); return el ? Number(el.dataset.boardId || el.dataset.openBoard) || null : null; },
            async exportItem(id) {
                const b = await get('board', {id}); // un tableau d'enquête confidentielle ou protégée est refusé par le serveur
                const items = (b.data?.items || []).filter(it => it && BOARD_KEEP.has(it.type) && !it.hidden).map(it => { const o = {...it}; delete o.person_id; delete o.ref_id; delete o.link_kind; return o; });
                const media = [...new Set(items.flatMap(it => [it.media_id, it.media_id2]).map(Number).filter(Boolean))];
                const {items: _i, ...rest} = b.data || {};
                return {title: b.title, icon: b.icon || '🧩', media, data: {format: 'lcnda-board', version: 3, title: b.title, icon: b.icon, color: b.color, data: {...rest, items}}};
            },
            async importItem(d, ctx) {
                if (d?.format !== 'lcnda-board' || !Array.isArray(d.data?.items)) throw new Error(T('Ce n’est pas un tableau.'));
                const map = ctx.map || {};
                const items = d.data.items.filter(it => it && typeof it === 'object' && BOARD_KEEP.has(it.type)).map(it => {
                    const o = {...it};
                    for (const k of ['media_id', 'media_id2']) if (o[k]) { const n = Number(map[`m${Number(o[k])}`] || 0); if (n) o[k] = n; else delete o[k]; }
                    return o;
                }).filter(o => o.type !== 'media' || o.media_id);
                const r = await post('save_board', {title: String(d.title || ctx.title || '').slice(0, 160), icon: d.icon || '🧩', color: d.color, data: {...d.data, items}, part: T('📦 reçu de {who}', {who: ctx.from || T('l’envoyeur')}).slice(0, 120)});
                const id = Number(r.id || 0);
                return {ref: id, undo: id ? () => post('delete_board', {id}) : null};
            },
            removeItem: id => (Number(id) ? post('delete_board', {id: Number(id)}) : null)});

        /* 🧾 Classeurs (tableur) */
        C.register({type: 'workbook', icon: '🧾', label: 'Classeurs du tableur', words: 'tableur classeur feuille calcul',
            list: async () => ((await get('workbooks', {kind: 'book'})).items || []).map(w => ({id: w.id, title: w.name, sub: ''})),
            async exportItem(id) { // les cellules reliées à une fiche, un lieu, une source de CETTE base gardent leur texte, sans le lien
                const w = await get('workbook', {id}), wb = JSON.parse(JSON.stringify(w.data || {}));
                (wb.sheets || []).forEach(sh => Object.values(sh?.cells || {}).forEach(c => { if (c && typeof c === 'object') delete c.ref; }));
                return {title: w.name, icon: '🧾', data: {format: 'lcnda-tableur', name: w.name, workbook: wb}}; },
            async importItem(d, ctx) {
                if (d?.format !== 'lcnda-tableur' || !d.workbook || typeof d.workbook !== 'object') throw new Error(T('Ce n’est pas un classeur.'));
                const r = await post('save_workbook', {name: String(d.name || ctx.title || '').slice(0, 200), kind: 'book', data: d.workbook});
                const id = Number(r.id || 0);
                return {ref: id, undo: id ? () => post('delete_workbook', {id}) : null};
            },
            removeItem: id => (Number(id) ? post('delete_workbook', {id: Number(id)}) : null)});

        /* 📎 Fichier d'un outil (formats existants, ouverts à l'arrivée par le ⤒ Importer de l'outil) */
        const TOOL = [ // [fin du nom, champ, valeur, où l'ouvrir]
            ['.lcnda-texte', 'format', 'lcnda-texte', 'Traitement de texte → ⤒ Importer'],
            ['.lcnda-tableau.json', 'format', 'lcnda-board', 'Tableaux → ⤒ Importer un tableau'],
            ['.lcnda-tableur', 'format', 'lcnda-tableur', 'Tableur → ⤒ Importer'],
            ['.lcnda-modele', 'format', 'lcnda-modele-enquete', 'Enquêtes → Modèles → ⤒ Importer un modèle…'],
            ['.lcnda-carre', 'type', 'lcnda-carre', 'Mes carrés → ⤒ Importer'],
            ['.lcnda-glyphes', '', '', 'Glyphes → ⤒ Importer'],
            ['.lcnda-rapport', 'type', 'lcnda-rapport', 'Rapports → ⤒ Ouvrir un fichier .lcnda-rapport'],
            ['.lcnda-projet.json', 'type', 'lcnda-atelier-projet', 'Atelier → ⤒ Importer un projet'],
            ['.lcnda-widget.json', 'format', 'lcnda-widget', 'Widgets → Importer un widget reçu'],
            ['.lcnda-liste.json', '', '', 'Mes listes → ⤒ Importer'],
        ];
        const SECRET = /pass(word|wd)?|mot.?de.?passe|secret|token|jeton|api.?key|cl[eé].?api|cookie|session|credential/i;
        const hasSecret = (v, depth = 0) => { if (depth > 40 || !v || typeof v !== 'object') return false; for (const [k, x] of Object.entries(v)) { if (SECRET.test(k) && x !== '' && x != null && x !== false) return true; if (hasSecret(x, depth + 1)) return true; } return false; };
        const MEM = new Map();
        const toolOf = name => TOOL.find(t => String(name).toLowerCase().endsWith(t[0]));
        const pickFiles = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = TOOL.map(t => t[0]).join(','); i.dataset.kDirect = '1'; i.hidden = true; document.body.appendChild(i); i.addEventListener('change', () => { res([...i.files]); i.remove(); }, {once: true}); i.addEventListener('cancel', () => { res([]); i.remove(); }, {once: true}); i.click(); });
        async function checkTool(name, text) {
            const t = toolOf(name);
            if (!t || /\.lcnda-coffre$/i.test(name)) throw new Error(T('« {n} » : ce fichier ne peut pas aller dans un colis.', {n: name}));
            if (text.length > MAX) throw new Error(T('« {n} » est trop lourd pour un colis (5 Mo de données au plus).', {n: name}));
            let j; try { j = JSON.parse(text, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v)); } catch (_) { throw new Error(T('« {n} » n’est pas un fichier lisible de l’app.', {n: name})); }
            if (t[1] && j?.[t[1]] !== t[2]) throw new Error(T('« {n} » n’est pas un fichier lisible de l’app.', {n: name}));
            if (hasSecret(j)) throw new Error(T('« {n} » contient un mot de passe ou une clé : il ne part pas.', {n: name}));
            return t;
        }
        C.register({type: 'outil', icon: '📎', label: 'Fichier d’un outil (.lcnda-texte, .lcnda-carre, .lcnda-rapport…)', words: 'fichier outil export texte tableur carre glyphes rapport projet widget liste modele tableau',
            async choose() {
                const out = [];
                for (const f of await pickFiles()) {
                    try { const text = await f.text(); await checkTool(f.name, text); const id = `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`; MEM.set(id, {name: f.name.slice(0, 120), text}); out.push({id, title: f.name}); }
                    catch (e) { A().toast?.(e.message, 'error'); }
                }
                return out;
            },
            async exportItem(id) { const m = MEM.get(String(id)); if (!m) return null; await checkTool(m.name, m.text); return {title: m.name, icon: '📎', data: {name: m.name, text: m.text}}; },
            async importItem(d) {
                const name = String(d?.name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120), text = String(d?.text || '');
                const t = await checkTool(name, text);
                return {ref: name, file: {name, text, hint: t[3]}};
            }});
        return true;
    }
    if (!install()) document.addEventListener('DOMContentLoaded', install, {once: true});
})();
