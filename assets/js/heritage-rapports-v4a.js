/* LCNDA — 📊 🧰 ajouts v4a de « Mes rapports » et des « Corrections en lot des fiches » (heritage-rapports.js s'en sert ; serveur : lib/rapports_v4a.php).
 *  46 📈 un graphique dans le rapport (barres, barres couchées, camembert, courbe), en haut ou en bas, dessiné en SVG (aperçu, impression, HTML) ;
 *  47 🖼 les portraits à côté des noms (la photo choisie de la fiche ; les lignes retirées par la vie privée n'en ont pas) ;
 *  48 🎨 la mise en forme conditionnelle (une colonne, une condition, un fond, une couleur de texte, du gras) ;
 *  49 ❓ des critères demandés à chaque ouverture d'un rapport enregistré ;
 *  50 🧰 huit gestes de plus pour les corrections en lot (remplir un champ, attacher une source, géocoder hors ligne, métiers, type d'événement,
 *     expression dans les notes, retirer une étiquette, fiches privées) : aperçu avant → après puis « ↶ Annuler » comme les autres gestes.
 * Réglages perso (couleurs et choix par défaut) : clé « genealogie-rapports-v4a ». Essai : tests/test-outils-v4a.js
 */
(function (root) {
    'use strict';
    const T = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x]));
        return root.LCNDA_I18N ? root.LCNDA_I18N.t(s, w) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : '');
    const num = v => { const m = String(v ?? '').replace(/\s| /g, '').match(/^-?\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(',', '.')) : null; };
    const yearOf = v => { const m = String(v ?? '').match(/(?<!\d)(\d{3,4})(?!\d)/); return m ? Number(m[1]) : null; };
    const DATEISH = ['birth', 'death', 'date', 'baptism', 'burial', 'marriage'];
    const NUMERIC = ['sosa', 'age', 'sources', 'children', 'marriages', 'generation', 'birth_year', 'death_year', 'year', 'id'];

    const CSS = '.rt-doc .rt-ph{display:inline-block;width:22px;height:28px;object-fit:cover;vertical-align:middle;margin-right:5px;border:1px solid #888;background:#eee}'
        + '.rt-doc .rt-ph.is-large{width:44px;height:56px}'
        + '.rt-doc .rt-chart{margin:8px 0 14px;break-inside:avoid}.rt-doc .rt-chart h3{margin:0 0 4px;font-size:13px}.rt-doc .rt-chart svg{display:block;width:100%;height:auto;max-height:340px}';

    /* ═════════════ 📈 le graphique ═════════════ */
    /** les comptes par valeur d'une colonne (les dates par décennie), les plus nombreux d'abord, le reste dans « Autres » */
    function chartData(ch, rows) {
        const col = ch.col || '', counts = new Map();
        const keyOf = row => {
            const v = row.cells?.[col];
            if (DATEISH.includes(col)) { const y = yearOf(v); return y ? String(Math.floor(y / 10) * 10) : ''; }
            return String(v ?? '').trim();
        };
        (rows || []).forEach(r => { const k = keyOf(r); if (k === '' || k === '—') return; counts.set(k, (counts.get(k) || 0) + 1); });
        let list = [...counts.entries()].map(([label, n]) => ({label, n}));
        const max = Math.max(3, Math.min(30, Number(ch.max) || 12));
        if (ch.type === 'line' || DATEISH.includes(col) || NUMERIC.includes(col)) {
            list.sort((a, b) => (num(a.label) ?? 0) - (num(b.label) ?? 0) || a.label.localeCompare(b.label, 'fr', {numeric: true}));
            if (list.length > max * 2) list = list.slice(-max * 2);
            if (DATEISH.includes(col)) list = list.map(x => ({...x, label: `${x.label}–${Number(x.label) + 9}`}));
        } else {
            list.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'fr'));
            if (list.length > max) { const rest = list.slice(max - 1).reduce((t, x) => t + x.n, 0); list = [...list.slice(0, max - 1), {label: T('Autres'), n: rest}]; }
        }
        return list;
    }
    const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
    const shade = (c, k) => { const h = hex(c) || '#2a5db0'; const n = parseInt(h.slice(1), 16); const f = x => Math.round(x + (255 - x) * k); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
    /** le dessin (SVG simple, sans script) ; '' si rien à montrer */
    function chartSvg(ch, rows, name) {
        const d = chartData(ch, rows); if (!d.length) return '';
        const color = hex(ch.color) || '#2a5db0', max = Math.max(...d.map(x => x.n)), title = ch.title || T('{c} : combien', {c: name ? name(ch.col) : ch.col});
        const lab = `aria-label="${esc(title)}"`;
        if (ch.type === 'pie') {
            const W = 560, R = 110, cx = 130, cy = 130, tot = d.reduce((t, x) => t + x.n, 0); let a = -Math.PI / 2;
            const sl = d.map((x, i) => {
                const k = x.n / tot, a2 = a + k * Math.PI * 2, big = k > 0.5 ? 1 : 0, fill = shade(color, (i % 6) * 0.14);
                const p = k >= 0.9999 ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${fill}"/>` : `<path d="M${cx},${cy} L${(cx + R * Math.cos(a)).toFixed(1)},${(cy + R * Math.sin(a)).toFixed(1)} A${R},${R} 0 ${big} 1 ${(cx + R * Math.cos(a2)).toFixed(1)},${(cy + R * Math.sin(a2)).toFixed(1)} Z" fill="${fill}" stroke="#fff" stroke-width="1"/>`;
                a = a2; return p;
            }).join('');
            const leg = d.map((x, i) => `<rect x="280" y="${20 + i * 18}" width="11" height="11" fill="${shade(color, (i % 6) * 0.14)}"/><text x="297" y="${30 + i * 18}" font-size="12">${esc(cut(x.label, 30))} · ${x.n} (${Math.round(x.n * 100 / tot)} %)</text>`).join('');
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Math.max(260, 30 + d.length * 18)}" role="img" ${lab}>${sl}${leg}</svg>`;
        }
        if (ch.type === 'hbar') {
            const W = 600, lw = 170, bh = 18, H = 10 + d.length * (bh + 6);
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" ${lab}>${d.map((x, i) => { const y = 6 + i * (bh + 6), w = Math.max(1, (W - lw - 50) * x.n / max);
                return `<text x="${lw - 6}" y="${y + 13}" font-size="12" text-anchor="end">${esc(cut(x.label, 26))}</text><rect x="${lw}" y="${y}" width="${w.toFixed(1)}" height="${bh}" fill="${color}"/><text x="${(lw + w + 4).toFixed(1)}" y="${y + 13}" font-size="12">${x.n}</text>`; }).join('')}</svg>`;
        }
        const W = 600, H = 240, top = 16, bottom = 60, left = 34, pw = W - left - 10, ph = H - top - bottom, step = pw / d.length;
        const axis = `<line x1="${left}" y1="${top + ph}" x2="${W - 10}" y2="${top + ph}" stroke="#555"/><text x="${left - 4}" y="${top + 8}" font-size="11" text-anchor="end">${max}</text><text x="${left - 4}" y="${top + ph}" font-size="11" text-anchor="end">0</text>`;
        const xl = d.map((x, i) => `<text font-size="11" transform="translate(${(left + step * i + step / 2).toFixed(1)},${top + ph + 12}) rotate(${d.length > 8 ? 40 : 0})" text-anchor="${d.length > 8 ? 'start' : 'middle'}">${esc(cut(x.label, d.length > 8 ? 14 : 18))}</text>`).join('');
        if (ch.type === 'line') {
            const pts = d.map((x, i) => [left + step * i + step / 2, top + ph - ph * x.n / max]);
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" ${lab}>${axis}<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${color}"><title>${esc(d[i].label)} : ${d[i].n}</title></circle>`).join('')}${xl}</svg>`;
        }
        const bw = Math.max(4, step * 0.7);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" ${lab}>${axis}${d.map((x, i) => { const h = Math.max(1, ph * x.n / max), bx = left + step * i + (step - bw) / 2;
            return `<rect x="${bx.toFixed(1)}" y="${(top + ph - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${color}"><title>${esc(x.label)} : ${x.n}</title></rect>${bw > 16 ? `<text x="${(bx + bw / 2).toFixed(1)}" y="${(top + ph - h - 3).toFixed(1)}" font-size="11" text-anchor="middle">${x.n}</text>` : ''}`; }).join('')}${xl}</svg>`;
    }
    function chartHtml(ch, rows, name) {
        const svg = chartSvg(ch, rows, name); if (!svg) return '';
        return `<figure class="rt-chart" data-rt-blk="chart"><h3>${esc(ch.title || T('{c} : combien', {c: name ? name(ch.col) : ch.col}))}</h3>${svg}</figure>`;
    }

    /* ═════════════ 🎨 mise en forme conditionnelle ═════════════ */
    const CF_OPS = {empty: 'est vide', filled: 'est rempli', eq: 'est égal à', contains: 'contient', gt: 'est plus grand que', lt: 'est plus petit que'};
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    function cfMatch(r, v) {
        const s = String(v ?? '').trim(), empty = s === '' || s === '—';
        switch (r.op) {
            case 'empty': return empty;
            case 'filled': return !empty;
            case 'eq': return fold(s) === fold(r.value);
            case 'contains': return fold(r.value) !== '' && fold(s).includes(fold(r.value));
            case 'gt': case 'lt': { const a = num(s) ?? yearOf(s), b = num(r.value); return a !== null && b !== null && (r.op === 'gt' ? a > b : a < b); }
            default: return false;
        }
    }
    /** {colonne: 'background:…;color:…;font-weight:700'} pour une ligne */
    function cfStyles(rules, row) {
        const out = {};
        (rules || []).slice(0, 8).forEach(r => {
            if (!r || !r.col || !cfMatch(r, row.cells?.[r.col])) return;
            const css = [hex(r.bg) ? `background:${hex(r.bg)}` : '', hex(r.fg) ? `color:${hex(r.fg)}` : '', r.bold ? 'font-weight:700' : ''].filter(Boolean).join(';');
            if (css) out[r.col] = out[r.col] ? `${out[r.col]};${css}` : css;
        });
        return out;
    }

    /* ═════════════ 🖼 portraits ═════════════ */
    function portraitHtml(p, size, appUrl) {
        const f = String(p?.photo || ''); if (!/^media\/[A-Za-z0-9._%\-]+$/.test(f)) return '';
        const base = appUrl ? String(appUrl).replace(/[#?].*$/, '').replace(/[^/]*$/, '') : '';
        return `<img class="rt-ph${size === 'large' ? ' is-large' : ''}" src="${esc(base + f)}" alt="" loading="lazy">`;
    }

    /* ═════════════ 🧰 les gestes de plus ═════════════ */
    const FILL = {occupation: 'Métier', reference_number: 'Numéro de référence', prefix: 'Titre (avant le nom)', suffix: 'Suffixe (après le nom)', county: 'Département des lieux', country: 'Pays des lieux'};
    const OPS = [
        {op: 'fill_field', icon: '✍️', name: 'Remplir un champ', desc: 'Le même texte dans un champ (métier, référence, département, pays…), seulement là où il est vide ou partout.', params: {field: 'occupation', value: '', mode: 'empty'}},
        {op: 'source_attach', icon: '📚', name: 'Attacher une source à plusieurs fiches', desc: 'La même source (et sa page) citée sur chaque personne choisie ; déjà citée : rien ne change.', params: {source: 0, page: '', source_title: ''}},
        {op: 'geocode', icon: '🌍', name: 'Géocoder les lieux', desc: 'Les coordonnées des lieux sans coordonnées, d’après ta base puis les villes livrées avec l’app (rien n’est demandé sur Internet).', params: {country: ''}},
        {op: 'occupation_norm', icon: '🧑‍🔧', name: 'Normaliser les métiers', desc: '« laboureurs » → « laboureur » d’après le dictionnaire des métiers anciens ; ou tout en minuscules, ou avec une capitale.', params: {how: 'dict'}},
        {op: 'event_type', icon: '🔀', name: 'Changer le type d’un événement', desc: 'Par exemple « Baptême » → « Naissance » pour les personnes choisies (même genre d’événement seulement).', params: {from: 0, to: 0, from_label: '', to_label: ''}},
        {op: 'notes_regex', icon: '🔣', name: 'Expression dans les notes', desc: 'Chercher et remplacer avec une expression régulière (bornée : 200 caractères, 3 secondes au plus).', params: {find: '', replace: '', icase: true}},
        {op: 'label_remove', icon: '🏷', name: 'Retirer une étiquette', desc: 'Enlève une étiquette des personnes choisies ; l’étiquette elle-même reste.', params: {name: ''}},
        {op: 'mark_private', icon: '🔒', name: 'Marquer comme privé', desc: 'Les fiches choisies deviennent 🔒 privées (jamais exportées ni montrées aux invités) ; ou redeviennent publiques.', params: {value: 1}},
    ];
    const names = {source: {}, type: {}}; // les titres vus à l'écran (pour écrire l'étape en une phrase)
    function stepText(s) {
        const p = s.params || {};
        switch (s.op) {
            case 'fill_field': return T('{f} = « {v} »{w}', {f: T(FILL[p.field] || p.field || ''), v: p.value || '…', w: p.mode === 'all' ? ` (${T('partout')})` : ` (${T('si vide')})`});
            case 'source_attach': return T('source « {s} » attachée', {s: p.source_title || names.source[p.source] || '…'});
            case 'geocode': return T('lieux géocodés (hors ligne)');
            case 'occupation_norm': return p.how === 'lower' ? T('métiers en minuscules') : p.how === 'capital' ? T('métiers avec une capitale') : T('métiers d’après le dictionnaire');
            case 'event_type': return T('« {a} » → « {b} »', {a: p.from_label || names.type[p.from] || '…', b: p.to_label || names.type[p.to] || '…'});
            case 'notes_regex': return T('notes : /{a}/ → « {b} »', {a: p.find || '…', b: p.replace ?? ''});
            case 'label_remove': return T('étiquette « {n} » retirée', {n: p.name || '…'});
            case 'mark_private': return Number(p.value) ? T('fiches marquées 🔒 privées') : T('fiches redevenues publiques');
            default: return '';
        }
    }
    /** une expression trop risquée (retours en arrière sans fin) ? */
    const regexBad = s => /(\((?:[^()\\]|\\.)*[+*}]\s*\)\s*[+*{])|\\[1-9][+*]|\(\?C|\(\*/.test(s) || (() => { try { new RegExp(s, 'u'); return false; } catch (_) { return true; } })();
    /** avant d'ajouter l'étape : [champ fautif, message] ou null */
    function check(cur) {
        const p = cur?.params || {};
        switch (cur?.op) {
            case 'fill_field': return String(p.value || '').trim() ? null : ['value', 'Écris ce qu’il faut mettre dans le champ.'];
            case 'source_attach': return Number(p.source) || String(p.source_title || '').trim() ? null : ['source', 'Choisis la source à attacher.'];
            case 'event_type': if (!Number(p.from) && !p.from_label) return ['from', 'Choisis le type d’événement à changer et le nouveau type.'];
                if (!Number(p.to) && !p.to_label) return ['to', 'Choisis le type d’événement à changer et le nouveau type.'];
                return Number(p.from) === Number(p.to) ? ['to', 'Le nouveau type est le même que l’ancien.'] : null;
            case 'notes_regex': if (!String(p.find || '').trim()) return ['find', 'Écris l’expression à chercher dans les notes.'];
                return regexBad(String(p.find)) ? ['find', 'Cette expression est refusée : elle pourrait tourner sans fin, ou elle est mal écrite.'] : null;
            case 'label_remove': return String(p.name || '').trim() ? null : ['name', 'Écris le nom de l’étiquette à retirer.'];
            default: return null;
        }
    }

    const api = {CSS, chartData, chartSvg, chartHtml, cfMatch, cfStyles, portraitHtml, OPS, FILL, stepText, check, regexBad};
    if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
    root.LCNDA_RAPPORTS_V4A = api;

    /* ═════════════ l'écran ═════════════ */
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const KEY = 'genealogie-rapports-v4a';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(T(l))}</option>`;
    const colOpts = (cols, sel) => Object.entries(cols).map(([k, l]) => opt(k, l, sel)).join('');

    /** l'étape 6 du constructeur : 📈 graphique, 🖼 portraits, 🎨 couleurs, ❓ au lancement */
    function sideHtml(st, cols) {
        const L = st.def.layout, ch = L.chart || {}, cf = L.cformat || [], ask = st.def.ask || [], rules = st.def.rules || [];
        const chart = ch.type ? `<div class="rt-row"><label class="rt-lab">${esc(T('Compter selon'))} <select data-r4="chart.col">${colOpts(cols, ch.col)}</select></label>
                <label class="rt-lab">${esc(T('Où'))} <select data-r4="chart.pos">${opt('top', 'en haut', ch.pos)}${opt('bottom', 'en bas', ch.pos)}</select></label></div>
            <div class="rt-row"><label class="rt-lab">${esc(T('Titre du graphique'))} <input data-r4="chart.title" value="${esc(ch.title || '')}" maxlength="80" placeholder="${esc(T('écrit tout seul si tu le laisses vide'))}"></label></div>
            <div class="rt-row"><label class="rt-lab r4-num">${esc(T('Barres au plus'))} <input type="number" min="3" max="30" data-r4="chart.max" value="${esc(ch.max || 12)}"></label><span class="r4-colorlab">${esc(T('Couleur'))} <span data-r4-color="chart.color"></span></span></div>` : '';
        const cfRows = cf.map((r, i) => `<div class="r4-cf" data-r4-cf="${i}"><select data-r4c="col" aria-label="${esc(T('Colonne'))}">${colOpts(cols, r.col)}</select>
                <select data-r4c="op" aria-label="${esc(T('Condition'))}">${Object.entries(CF_OPS).map(([k, l]) => opt(k, l, r.op)).join('')}</select>
                ${['empty', 'filled'].includes(r.op) ? '' : `<input data-r4c="value" value="${esc(r.value || '')}" maxlength="60" aria-label="${esc(T('Valeur'))}">`}
                <span class="r4-colorlab">${esc(T('fond'))} <span data-r4-color="cf.${i}.bg"></span></span><span class="r4-colorlab">${esc(T('texte'))} <span data-r4-color="cf.${i}.fg"></span></span>
                <label class="checkbox-line"><input type="checkbox" data-r4c="bold"${r.bold ? ' checked' : ''}> ${esc(T('gras'))}</label>
                <button type="button" class="icon-button small danger" data-r4-cfdel title="${esc(T('Retirer cette règle'))}" aria-label="${esc(T('Retirer cette règle'))}">🗑</button></div>`).join('');
        const askRows = rules.length ? rules.map((r, i) => { const a = ask.find(x => x.rule === i);
            return `<div class="r4-ask"><label class="checkbox-line"><input type="checkbox" data-r4-ask="${i}"${a ? ' checked' : ''}> <span data-r4-askname="${esc(r.field)}">${esc(T('Critère {n}', {n: i + 1}))}</span></label>${a ? `<label class="rt-lab">${esc(T('La question'))} <input data-r4-asklabel="${i}" value="${esc(a.label || '')}" maxlength="80" placeholder="${esc(T('Quel nom de famille ?'))}"></label>` : ''}</div>`; }).join('')
            : `<p class="muted r4-hint">${esc(T('Ajoute d’abord des critères à l’étape 1 : tu pourras les faire demander à chaque ouverture.'))}</p>`;
        return `<div class="rt-step r4-step" data-r4-side><h3><i>6</i> ${esc(T('📈 Graphique, portraits et couleurs'))}</h3>
                <label class="rt-lab">${esc(T('📈 Graphique'))} <select data-r4="chart.type">${opt('', 'pas de graphique', ch.type || '')}${opt('bar', 'barres', ch.type)}${opt('hbar', 'barres couchées', ch.type)}${opt('pie', 'camembert', ch.type)}${opt('line', 'courbe', ch.type)}</select></label>
                ${chart}
                <label class="rt-lab">${esc(T('🖼 Portraits à côté des noms'))} <select data-r4="portraits">${opt('', 'non', L.portraits || '')}${opt('small', 'petits', L.portraits)}${opt('large', 'grands', L.portraits)}</select></label>
                <h4 class="r4-h">${esc(T('🎨 Couleurs selon le contenu'))}</h4>${cfRows}
                ${cf.length < 8 ? `<button type="button" class="button small secondary" data-r4-cfadd>${esc(T('＋ règle de couleur'))}</button>` : ''}</div>
            <div class="rt-step r4-step"><h3><i>7</i> ${esc(T('❓ Demander au lancement'))}</h3><p class="muted r4-hint">${esc(T('Les critères cochés sont demandés à chaque ouverture du rapport enregistré.'))}</p>${askRows}</div>`;
    }
    function bindSide(page, st, cols, changed) {
        if (!page) return;
        const L = st.def.layout;
        // les noms des critères : ceux de la liste « ＋ condition »
        page.querySelectorAll('[data-r4-askname]').forEach(el => { const o = page.querySelector(`[data-rt-addrule] option[value="${CSS_ESC(el.dataset.r4Askname)}"]`); if (o) el.textContent = `${el.textContent} · ${o.textContent}`; });
        // les vraies pastilles de couleur (UI.colorField)
        page.querySelectorAll('[data-r4-color]').forEach(slot => {
            const k = slot.dataset.r4Color, [a, i, f] = k.split('.');
            const get = () => (a === 'chart' ? L.chart?.color : L.cformat?.[Number(i)]?.[f]) || '';
            const set = v => { if (a === 'chart') { L.chart.color = v; savePref({chartColor: v}); } else if (L.cformat?.[Number(i)]) { L.cformat[Number(i)][f] = v; if (v) savePref({[f === 'bg' ? 'cfBg' : 'cfFg']: v}); } changed(false); };
            if (UI().colorField) {
                const w = UI().colorField({value: get() || (a === 'chart' ? '#2a5db0' : ''), allowNone: a !== 'chart', compact: true});
                w.input.addEventListener('change', () => set(hex(w.input.value)));
                slot.appendChild(w);
            } else {
                const inp = Object.assign(document.createElement('input'), {type: 'color', value: get() || '#2a5db0'}); inp.addEventListener('change', () => set(hex(inp.value))); slot.appendChild(inp);
            }
        });
        const onField = (e, final) => {
            const t = e.target;
            if (t.dataset.r4) {
                const [a, b] = t.dataset.r4.split('.');
                if (a === 'portraits') { L.portraits = t.value; savePref({portraits: t.value}); return changed(true, true); }
                if (b === 'type') {
                    if (!t.value) { delete L.chart; return changed(true); }
                    const p = pref(), c = Object.keys(cols);
                    L.chart = {type: t.value, col: L.chart?.col || (c.includes(st.def.group?.col) ? st.def.group.col : c.includes('birthplace') ? 'birthplace' : c.includes('type') ? 'type' : c[0] || ''), pos: L.chart?.pos || 'top', color: L.chart?.color || hex(p.chartColor) || '#2a5db0', max: L.chart?.max || 12, title: L.chart?.title || ''};
                    savePref({chartType: t.value}); return changed(true);
                }
                if (!L.chart) return;
                L.chart[b] = b === 'max' ? Math.max(3, Math.min(30, Number(t.value) || 12)) : t.value;
                return changed(final && b === 'col');
            }
            const row = t.closest('[data-r4-cf]');
            if (row && t.dataset.r4c) { const r = L.cformat[Number(row.dataset.r4Cf)]; if (!r) return; r[t.dataset.r4c] = t.type === 'checkbox' ? t.checked : t.value; return changed(final && t.dataset.r4c === 'op'); }
            if (t.dataset.r4Ask !== undefined && final) {
                const i = Number(t.dataset.r4Ask); st.def.ask = (st.def.ask || []).filter(x => x.rule !== i);
                if (t.checked) st.def.ask.push({rule: i, label: ''}); st.def.ask.sort((x, y) => x.rule - y.rule);
                if (!st.def.ask.length) delete st.def.ask; return changed(true);
            }
            if (t.dataset.r4Asklabel !== undefined) { const a = (st.def.ask || []).find(x => x.rule === Number(t.dataset.r4Asklabel)); if (a) a.label = t.value; }
        };
        page.querySelectorAll('.r4-step').forEach(box => {
            box.addEventListener('input', e => { if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'hidden') onField(e, false); });
            box.addEventListener('change', e => { if (e.target.type !== 'hidden') onField(e, true); });
            box.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.hasAttribute('data-r4-cfadd')) { const p = pref(), c = Object.keys(cols); L.cformat = [...(L.cformat || []), {col: c.includes('sources') ? 'sources' : c[0] || '', op: 'empty', value: '', bg: hex(p.cfBg) || '#fde2e2', fg: hex(p.cfFg) || '', bold: false}].slice(0, 8); return changed(true); }
                const row = b.closest('[data-r4-cf]');
                if (row && b.hasAttribute('data-r4-cfdel')) { L.cformat.splice(Number(row.dataset.r4Cf), 1); if (!L.cformat.length) delete L.cformat; changed(true); }
            });
        });
        // (un critère retiré à l'étape 1 : les questions qui pointaient plus loin sont recalées)
        if (st.def.ask) { st.def.ask = st.def.ask.filter(a => a.rule < (st.def.rules || []).length); if (!st.def.ask.length) delete st.def.ask; }
    }
    const CSS_ESC = s => (root.CSS?.escape ? root.CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'));

    /** ❓ à l'ouverture d'un rapport enregistré : les critères cochés, à remplir (les vraies lignes de « Mes listes ») */
    function askLaunch(def, m) {
        const asked = (def.ask || []).filter(a => def.rules?.[a.rule]);
        if (!asked.length || !ext.openDialog) return Promise.resolve();
        const src = def.source === 'events' ? 'events' : 'persons';
        const row = a => { const r = def.rules[a.rule];
            const html = ext.listRuleRowHtml ? ext.listRuleRowHtml(r, a.rule, src, {event_types: m?.event_types || [], labels: m?.labels || []}) : `<div class="h-lr-row" data-lr-i="${a.rule}"><input data-lr="value" value="${esc(typeof r.value === 'string' ? r.value : '')}"></div>`;
            return `<div class="r4-askrow">${a.label ? `<p class="r4-askq"><b>${esc(a.label)}</b></p>` : ''}${html}</div>`; };
        return new Promise(res => {
            let done = false; const finish = () => { if (!done) { done = true; res(); } };
            const dg = ext.openDialog({eyebrow: T('MES RAPPORTS'), title: T('❓ Pour ce rapport'), body: `<div class="r4-askdlg">${asked.map(row).join('')}</div>`, submitLabel: T('Voir le rapport'),
                onSubmit: form => {
                    (form || document).querySelectorAll('.r4-askdlg [data-lr-i]').forEach(rowEl => { const r = def.rules[Number(rowEl.dataset.lrI)]; if (!r) return;
                        rowEl.querySelectorAll('[data-lr]').forEach(el => { const f = el.dataset.lr; r[f] = f === 'not' ? el.checked : f === 'values' ? [...el.selectedOptions].map(o => Number(o.value)) : (f === 'from' || f === 'to') ? (el.value === '' ? null : Number(el.value)) : el.value; }); });
                    finish(); return true;
                }});
            if (!dg) return finish();
            dg.addEventListener?.('close', finish);
            dg.querySelector?.('.r4-askdlg input:not([type=hidden]), .r4-askdlg select')?.focus();
        });
    }

    /** 📐 Améliorer dans l'atelier de mise en page : le titre, le graphique (une image) et les lignes en blocs modifiables */
    function toLayout(def, data, cols, title) {
        const K = ext.layoutKit; if (!K?.openEditor) { A().toast?.(T('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        const R = root.LCNDA_EXT?.rapports, rep = R?.buildReport ? R.buildReport(def, data.rows || []) : {rows: data.rows || [], groups: [], total: (data.rows || []).length};
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = title; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        K.baseStyles({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 10}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
        const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0);
        const name = c => T(cols[c] || c), cs = (def.columns || []).filter(c => c in cols);
        pg.items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 22, html: `<p data-ps="ps-chapter">${esc(title)}</p><p data-ps="ps-subtitle">${esc(T('{n} lignes', {n: rep.total}))}</p>`, name: T('Titre')}));
        let top = b.y + 26;
        const ch = def.layout?.chart, svg = ch?.type ? chartSvg(ch, rep.rows, name) : '';
        if (svg) { const h = Math.min(b.h * 0.42, 90); pg.items.push(K.shapeItem('frame', {x: b.x, y: top, w: b.w, h, src: 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Graphique')})); top += h + 6; }
        const line = r => cs.map(c => { const v = String(r.cells?.[c] ?? '').trim(); return v && v !== '—' ? v : ''; }).filter(Boolean).join(' · ');
        const paras = [];
        const groups = def.group?.col && rep.groups?.length ? rep.groups : [{label: '', rows: rep.rows}];
        groups.forEach(g => { if (g.label) paras.push({ps: 'ps-head', text: g.label, html: esc(g.label)}); g.rows.slice(0, 3000).forEach(r => { const t = line(r); if (t) paras.push({ps: 'ps-list', lead: '•', text: t, html: esc(t)}); }); });
        if (!paras.length) paras.push({ps: 'ps-body', text: T('Aucune ligne ne répond aux critères.'), html: esc(T('Aucune ligne ne répond aux critères.'))});
        pg.flowTop = top; K.flow(doc, paras, {first: pg}); delete pg.flowTop;
        Promise.resolve(K.openEditor({id: 0, name: String(title).slice(0, 160), doc})).catch(e => A().toast?.(e.message, 'error'));
        A().toast?.(T('Le rapport est posé dans un nouveau livre de la Mise en page : retouche-le, puis enregistre.'));
    }

    /** 🧰 les réglages de chaque geste v4a (mêmes champs data-rb-p que les autres gestes) */
    function paramsHtml(cur, {inp, m}) {
        const p = cur.params || {}, sel = (k, label, opts) => `<label class="rt-lab">${esc(T(label))} <select data-rb-p="${k}">${opts}</select></label>`;
        (m?.sources || []).forEach(s => { names.source[s.id] = s.title; }); (m?.event_types || []).forEach(t => { names.type[t.id] = t.label; });
        switch (cur.op) {
            case 'fill_field': return `<div class="rt-row">${sel('field', 'Quel champ', (m?.fill_fields || Object.keys(FILL)).map(k => opt(k, FILL[k] || k, p.field)).join(''))}${inp('value', 'Mettre', 'cultivateur')}</div>
                <div class="rt-row">${sel('mode', 'Où', opt('empty', 'seulement s’il est vide', p.mode) + opt('all', 'partout (remplace ce qui est écrit)', p.mode))}</div>`;
            case 'source_attach': return `<div class="rt-row">${sel('source', 'La source', opt(0, 'choisir…', p.source) + (m?.sources || []).map(s => opt(s.id, s.title, p.source)).join(''))}${inp('page', 'Page ou cote', 'f° 12')}</div>
                ${(m?.sources || []).length ? '' : `<p class="muted r4-hint">${esc(T('Aucune source dans la base : crée-la d’abord dans 📚 Sources.'))}</p>`}`;
            case 'geocode': return `<div class="rt-row">${inp('country', 'Pays à supposer si le lieu n’en a pas', 'France')}</div><p class="muted r4-hint">${esc(T('Hors ligne : les lieux déjà placés de ta base, puis les villes livrées avec l’app. Un lieu introuvable reste sans coordonnées.'))}</p>`;
            case 'occupation_norm': return `<div class="rt-row">${sel('how', 'Comment', opt('dict', 'orthographe du dictionnaire des métiers anciens', p.how) + opt('lower', 'tout en minuscules', p.how) + opt('capital', 'une capitale au début', p.how))}</div>`;
            case 'event_type': { const types = m?.event_types || [], o = v => opt(0, 'choisir…', v) + types.map(t => opt(t.id, t.label, v)).join('');
                return `<div class="rt-row">${sel('from', 'Les événements', o(p.from))}${sel('to', 'deviennent', o(p.to))}</div>`; }
            case 'notes_regex': return `<div class="rt-row"><label class="rt-lab">${esc(T('Chercher (expression)'))} <input data-rb-p="find" value="${esc(p.find || '')}" placeholder="${esc('(\\d{4})-(\\d\\d)')}" maxlength="200" spellcheck="false"></label>
                <label class="rt-lab">${esc(T('Remplacer par'))} <input data-rb-p="replace" value="${esc(p.replace || '')}" placeholder="$2/$1" maxlength="200" spellcheck="false"></label></div>
                <label class="checkbox-line"><input type="checkbox" data-rb-p="icase"${p.icase !== false ? ' checked' : ''}> ${esc(T('sans tenir compte des majuscules'))}</label>
                <p class="muted r4-hint">${esc(T('$1, $2… reprennent les parenthèses. Une expression trop risquée est refusée ; le calcul s’arrête après 3 secondes.'))}</p>`;
            case 'label_remove': return `<div class="rt-row"><label class="rt-lab">${esc(T('L’étiquette'))} <input data-rb-p="name" value="${esc(p.name || '')}" maxlength="80" list="r4-labels"></label><datalist id="r4-labels">${(m?.labels || []).map(l => `<option value="${esc(l.name)}"></option>`).join('')}</datalist></div>`;
            case 'mark_private': return `<div class="rt-row">${sel('value', 'Les fiches choisies', opt(1, 'deviennent 🔒 privées', p.value) + opt(0, 'redeviennent publiques', p.value))}</div>`;
            default: return '';
        }
    }
    ext.rapportsV4a = {sideHtml, bindSide, askLaunch, toLayout, paramsHtml, pref};
})(typeof window !== 'undefined' ? window : globalThis);
