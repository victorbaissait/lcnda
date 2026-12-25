/* LCNDA — 🧩 La page d'une enquête à la carte (« 08 Enquêtes » → une enquête), à la manière des widgets du tableau de bord
 * et des blocs de la fiche d'une personne :
 *  1. blocs à la carte (Question, Ce que je sais, Documents disponibles, Conclusion, Journal, Recherches sans résultat, Pièces,
 *     📊 Avancement, cadres à toi) : glisser pour ranger (ou ↑ ↓), cacher, plier, largeur 1 · 1/2 · 1/3 · 1/4 · 2/3 · 3/4, « ＋ Ajouter un bloc »,
 *     ↶ Annuler ; gardé pour l'enquête, et « ⭐ Par défaut » pour les nouvelles enquêtes ;
 *  2. cadres à toi : texte (mise en forme simple), liste à cocher, budget (avec le total) — « Hypothèses », « Contacts »… ;
 *  3. les boutons du haut montrés ; 4. l'apparence (couleur, icône, image de couverture prise dans les pièces, compacte / aérée) ;
 *  5-6. Documents disponibles : une adresse devient « ↗ Nom du site » (sans utm_*, fbclid… ; l'adresse complète en bulle),
 *     un état par document (à consulter, consulté, commandé, reçu, rien trouvé), filtres par état, « → piste », « → source » ;
 *  7. Ce que je sais : **gras**, *italique*, listes, liens, @personnes et @lieux de la base ;
 *  8. les cotes d'archives (« 3 E 123 », « GR 1 K 205 »…) : la source de la base qui la porte, sinon « 🔎 Chercher cette cote » ;
 *  9. les états des pistes à soi (nom, couleur, icône) : la vue « Colonnes » les suit ;
 * 10. les champs en plus d'une piste (dépôt, cote, coût, demandée le, réponse attendue le → un rappel, lieu) ;
 * 11. le journal en frise, sur une carte (fonds hors ligne), en tableau ; des filtres gardés ;
 * 12. 📊 Avancement ; 13. mes modèles d'enquête ; 14. le rapport : les blocs imprimés, dans l'ordre choisi.
 * Rangé dans la base avec l'enquête (lib/enquetes_plus.php, colonne perso) ; défaut et modèles : genealogie-enquete-perso,
 * genealogie-enquete-modeles (gardés avec les réglages du site). Rien ne part en ligne : les liens s'ouvrent dans le navigateur.
 * Mode consultation : rien à modifier, la page telle qu'elle a été rangée. Essai : tests/test-enquete-perso.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const post = (op, body = {}) => A().api('enquetes_plus', {}, {method: 'POST', body: {op, ...body}}).then(r => (r && r.result !== undefined ? r.result : r));
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q});
    const postA = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const KEY = 'genealogie-enquete-perso', MKEY = 'genealogie-enquete-modeles', PREFS = 'genealogie-enquetes-prefs';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const clone = o => JSON.parse(JSON.stringify(o ?? null));
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const today = () => new Date().toISOString().slice(0, 10);
    const frDate = s => { if (!s) return ''; const d = new Date(String(s).replace(' ', 'T')); return isNaN(d) ? String(s) : d.toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'short', year: 'numeric'}); };
    const hm = sec => { sec = Math.max(0, Math.round(Number(sec) || 0)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return h ? T('{h} h {m}', {h, m: String(m).padStart(2, '0')}) : m ? T('{m} min', {m}) : T('{s} s', {s: sec}); };
    const hash = s => { let h = 5381; for (const ch of String(s)) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0; return 'd' + h.toString(36); };
    const num = v => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
    const money = n => (Math.round(n * 100) / 100).toLocaleString(document.documentElement.lang || 'fr-FR', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';

    /* ═════════ le catalogue des blocs ═════════ */
    // clé, icône, nom, aide, largeur de départ
    const BUILTIN = [
        ['persons', '👥', 'Personnes liées', 'Les personnes principales et secondaires de l’enquête', '12'],
        ['question', '❓', 'Question', 'Ce que tu cherches', '4'],
        ['known', '💡', 'Ce que je sais', 'Gras, italique, listes, liens et @personnes', '4'],
        ['documents', '📄', 'Documents disponibles', 'Les liens, l’état de chaque document, les cotes', '4'],
        ['conclusion', '✅', 'Conclusion', 'Ce que l’enquête a établi', '12'],
        ['journal', '🧭', 'Journal (pistes)', 'Les pistes : liste, colonnes, frise, carte, tableau', '12'],
        ['negatives', '🚫', 'Recherches sans résultat', 'Les registres parcourus sans rien trouver', '12'],
        ['pieces', '🖼', 'Pièces (médias)', 'Les médias évalués et leurs dossiers', '12'],
        ['progress', '📊', 'Avancement', 'Pistes à explorer, explorées, impasses, documents reçus, temps passé', '12'],
    ];
    const BKEYS = BUILTIN.map(b => b[0]);
    const OFF0 = ['progress']; // pas montré au départ : « ＋ Ajouter un bloc »
    const WIDTHS = [['12', '1'], ['6', '1/2'], ['4', '1/3'], ['3', '1/4'], ['8', '2/3'], ['9', '3/4']]; // comme ailleurs (fiche, sections, livrets)
    const KINDS = {text: ['📝', 'Texte'], list: ['☑️', 'Liste à cocher'], budget: ['💶', 'Budget']};
    const PRESETS = [['Hypothèses', '🧪', 'list'], ['À demander aux archives', '📮', 'list'], ['Contacts', '📇', 'list'], ['Cotes à consulter', '🏷', 'list'], ['Budget', '💶', 'budget'], ['Notes', '📝', 'text']];
    const BUTTONS = [['edit', '✎', 'Modifier'], ['export', '⤓', 'Exporter'], ['print', '🖨', 'Imprimer'], ['more', '⋯', 'Plus d’actions (⋯)'], ['star', '⭐', 'Raccourci (⭐)'], ['chrono', '⏱', 'Chronomètre']];
    const DOC_STATES = [['todo', '⏳', 'À consulter'], ['seen', '👁', 'Consulté'], ['ordered', '📮', 'Commandé'], ['received', '📬', 'Reçu'], ['none', '🚫', 'Rien trouvé']];
    const BASES = [['to_explore', 'À explorer'], ['promising', 'En cours'], ['explored', 'Explorée'], ['closed', 'Impasse']];
    const BASE_STATUSES = {to_explore: ['to_explore_priority', 'to_explore'], promising: ['promising'], explored: ['explored'], closed: ['closed']};
    const DEF_STATUSES = [{key: 'todo', name: 'À explorer', base: 'to_explore'}, {key: 'doing', name: 'En cours', base: 'promising'}, {key: 'done', name: 'Explorée', base: 'explored'}, {key: 'dead', name: 'Impasse', base: 'closed'}];
    const FIELDS = [['depot', '🏛', 'Dépôt'], ['cote', '🏷', 'Cote'], ['cost', '💶', 'Coût'], ['asked', '📤', 'Demandée le'], ['due', '⏰', 'Réponse attendue le'], ['place', '📍', 'Lieu']];
    const FKEYS = FIELDS.map(f => f[0]);
    const VIEWS = [['timeline', '🕰', 'Frise'], ['map', '🗺', 'Carte'], ['table', '▦', 'Tableau']];
    const ICONS = ['🕵️', '🔍', '👪', '🎖', '🚢', '⛪', '🏛', '📜', '🧬', '🗺', '⚓', '🏠', '💍', '⚰️', '👶', '🌾'];
    const COLORS = ['#055dff', '#1aa34a', '#c98f00', '#d0182f', '#7b2ff7', '#0a8a8a', '#e0602a', '#5c6470'];
    const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Zm9.5-13.5 4 4"/></svg>'; // le crayon de l'app (app-harmony.js), posé tout de suite : la page ne bouge plus après coup
    const ITEM_KIND = {lead: 'Piste', link: 'Lien', source: 'Source', document: 'Document', note: 'Note', event: 'Événement'};

    /* ═════════ le réglage : celui de l'enquête, sinon le défaut des nouvelles enquêtes, sinon celui de départ ═════════ */
    const defaults = () => obj(lsGet(KEY, {}));
    function eff(perso) {
        const p = fixPerso(clone(perso)), d = defaults();
        const custom = (Array.isArray(p.custom) ? p.custom : Array.isArray(d.custom) ? d.custom : []).filter(c => c && /^c_[a-z0-9]+$/i.test(String(c.id)));
        const keys = [...BKEYS, ...custom.map(c => c.id)];
        const L0 = obj(p.layout && typeof p.layout === 'object' ? p.layout : d.layout);
        const order0 = Array.isArray(L0.order) ? L0.order.filter(k => keys.includes(k)) : [];
        const order = [...new Set([...order0, ...keys.filter(k => !order0.includes(k))])];
        const hidden = Array.isArray(L0.hidden) ? L0.hidden.filter(k => keys.includes(k)) : OFF0.slice();
        // une clé qui n'était pas encore connue de ce réglage (bloc ajouté à l'app plus tard) : cachée si elle l'est au départ
        keys.filter(k => !order0.includes(k) && OFF0.includes(k) && Array.isArray(L0.order) && !hidden.includes(k)).forEach(k => hidden.push(k));
        const widths = {}; Object.entries(obj(L0.widths)).forEach(([k, w]) => { if (keys.includes(k) && WIDTHS.some(x => x[0] === String(w))) widths[k] = String(w); });
        const folded = Array.isArray(L0.folded) ? L0.folded.filter(k => keys.includes(k)) : [];
        const st0 = Array.isArray(p.statuses) && p.statuses.length ? p.statuses : Array.isArray(d.statuses) && d.statuses.length ? d.statuses : DEF_STATUSES;
        const statuses = st0.filter(s => s && s.key && BASE_STATUSES[s.base]).map(s => ({key: String(s.key).replace(/[^a-z0-9_]/gi, '').slice(0, 40) || uid('s_'), name: String(s.name || '').slice(0, 60) || T('État'), base: s.base, color: /^#[0-9a-f]{3,8}$/i.test(String(s.color || '')) ? s.color : '', icon: String(s.icon || '').slice(0, 8)}));
        return {
            layout: {order, hidden, widths, folded}, custom, statuses: statuses.length ? statuses : clone(DEF_STATUSES),
            fields: Array.isArray(p.fields) ? p.fields.filter(f => FKEYS.includes(f)) : Array.isArray(d.fields) ? d.fields.filter(f => FKEYS.includes(f)) : FKEYS.slice(),
            buttonsOff: Array.isArray(p.buttonsOff) ? p.buttonsOff : Array.isArray(d.buttonsOff) ? d.buttonsOff : [],
            look: obj(p.look && typeof p.look === 'object' ? p.look : d.look),
            docs: obj(p.docs), items: obj(p.items), filters: Array.isArray(p.filters) ? p.filters : [], print: p.print && typeof p.print === 'object' ? p.print : null,
        };
    }
    const widthOf = (e, k) => e.layout.widths[k] || BUILTIN.find(b => b[0] === k)?.[4] || '12';
    const isDefaultStatuses = st => st.length === DEF_STATUSES.length && st.every((s, i) => s.key === DEF_STATUSES[i].key && s.name === DEF_STATUSES[i].name && s.base === DEF_STATUSES[i].base && !s.color && !s.icon);
    const blockLabel = (e, k) => { const b = BUILTIN.find(x => x[0] === k); if (b) return `${b[1]} ${T(b[2])}`; const c = e.custom.find(x => x.id === k); return c ? `${c.icon || KINDS[c.kind]?.[0] || '📝'} ${c.title || T('Cadre')}` : k; };

    /* ═════════ l'enquête affichée ═════════ */
    let cur = {id: 0, perso: {}, places: {}, data: null, ctx: null};
    const editing = new Set(); // les enquêtes en train d'être rangées (✓ Terminé)
    /** PHP rend un objet vide en [] : on remet des objets là où il en faut */
    function fixPerso(p) {
        p = obj(p);
        ['docs', 'items', 'look'].forEach(k => { if (k in p) p[k] = obj(p[k]); });
        if (p.layout && typeof p.layout === 'object') { p.layout = obj(p.layout); p.layout.widths = obj(p.layout.widths); }
        return p;
    }
    function prepare(id, plus) { cur = {id: Number(id), perso: fixPerso(clone(plus?.extras?.perso)), places: obj(plus?.places), data: null, ctx: null, ex: plus?.extras || {}}; }
    const E = () => eff(cur.perso);

    /** enregistrer le réglage de l'enquête (tout), avec « ↶ Annuler » ; redessine la page */
    async function save(mut, msg, {quiet = false, redraw = true} = {}) {
        if (kiosk()) { toast(T('Mode consultation : rien ne peut être modifié.'), 'error'); return false; }
        const id = cur.id, before = clone(cur.perso), next = fixPerso(clone(cur.perso));
        mut(next);
        try { await post('perso_save', {investigation_id: id, perso: next}); } catch (error) { toast(error.message, 'error'); return false; }
        if (cur.id === id) cur.perso = next;
        const again = async p => { await post('perso_save', {investigation_id: id, perso: p}); if (cur.id === id) { cur.perso = clone(p); await cur.ctx?.reload?.(); } };
        if (!quiet) undoToast(msg, {undo: () => again(before), redo: () => again(next)});
        if (redraw) await cur.ctx?.reload?.();
        return true;
    }
    /** une partie du réglage, détachée du défaut : la valeur en cours (eff) recopiée dans l'enquête puis changée */
    const own = (p, key) => { if (p[key] === undefined || p[key] === null) p[key] = clone(eff(p)[key]); return p[key]; };

    /* ═════════ liens propres, texte mis en forme, cotes ═════════ */
    const TRACK = /^(utm_[a-z_]*|fbclid|gclid|gclsrc|dclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|_hsenc|_hsmi|hsa_[a-z]*|mkt_tok|oly_[a-z_]*|vero_[a-z]*|pk_[a-z]*|piwik_[a-z]*|mtm_[a-z]*|ref_src|ref_url|spm|wbraid|gbraid|srsltid|si)$/i;
    function cleanUrl(u) {
        try { const x = new URL(String(u).trim()); if (!/^https?:$/.test(x.protocol)) return String(u); [...x.searchParams.keys()].forEach(k => { if (TRACK.test(k)) x.searchParams.delete(k); }); let s = x.toString(); if (!x.search && s.endsWith('?')) s = s.slice(0, -1); return s; } catch (_) { return String(u); }
    }
    function linkHtml(url, label = '', plain = false) {
        const raw = String(url).trim(), clean = cleanUrl(raw), tip = clean !== raw ? T('Adresse complète : {u}', {u: raw}) : raw;
        if (plain) return `<a href="${esc(clean)}">${esc(label || (UI().siteName?.(clean)) || clean)}</a>`;
        return UI().extLink ? UI().extLink(clean, label, {title: tip, attrs: 'data-enq-link'}) : `<a href="${esc(clean)}" target="_blank" rel="noopener noreferrer" title="${esc(tip)}" data-enq-link>↗ ${esc(label || clean)}</a>`;
    }
    // les cotes d'archives : série (lettres) entre deux nombres, « GR 1 K 205 », « 3 E 123 », « 4 M 56 », « 1234 W 5 », « 2 Fi 34 », « 3 E 145/2 »
    const COTE_RE = /(?<![\p{L}\p{N}/.,-])(?:GR\s?\d{1,3}\s?[A-Z]{1,2}\s?\d{1,6}|\d{1,4}\s?(?:ETP|EDT|Fi|Mi|E|M|J|W|Q|P|R|S|T|U|V|X|Z|L|K|H|G|F|D|C|B|O|Y)\s?\d{1,6})(?:\s?\/\s?\d{1,5})?(?![\p{L}\p{N}])/gu;
    const cotesIn = t => [...new Set((String(t || '').match(COTE_RE) || []).map(c => c.replace(/\s+/g, ' ').trim()))];
    const coteHtml = (c, plain) => (plain ? `<b>${esc(c)}</b>` : `<button type="button" class="enq-cote" data-enq-cote="${esc(c)}" title="${esc(T('Cote d’archives : clique pour la retrouver ou la chercher'))}">🏷 ${esc(c)}</button>`);
    /** le texte mis en forme : **gras**, *italique*, listes (- ou 1.), [texte](adresse), adresses, @[Nom](p:12) / @[Lieu](l:5), cotes */
    function rich(text, {plain = false, cotes = true} = {}) {
        const ph = []; const hold = h => `\u0002${ph.push(h) - 1}\u0003`;
        let s = String(text ?? '');
        s = s.replace(/@\[([^\]\n]{1,120})\]\((p|l):(\d{1,9})\)/g, (m, name, k, id) => hold(plain ? `<b>${k === 'p' ? '@' : '📍'}${esc(name)}</b>` : k === 'p' ? `<button type="button" class="enq-mention is-person table-link" data-open-person="${id}" title="${esc(T('Ouvrir la fiche'))}">@${esc(name)}</button>` : `<button type="button" class="enq-mention is-place" data-enq-place="${id}" title="${esc(T('Un lieu de la base'))}">📍${esc(name)}</button>`));
        s = s.replace(/\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+)\)/g, (m, label, url) => hold(linkHtml(url, label, plain)));
        s = s.replace(/\bhttps?:\/\/[^\s<>"'\u0002\u0003]+[^\s<>"'.,;:!?)\]\u0002\u0003]/g, u => hold(linkHtml(u, '', plain)));
        if (cotes) s = s.replace(COTE_RE, c => hold(coteHtml(c.replace(/\s+/g, ' ').trim(), plain)));
        const inline = t => esc(t).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(«])[*_]([^*_\n]+)[*_](?=$|[\s).,;:!?»])/g, '$1<i>$2</i>');
        const out = []; let list = null;
        const close = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${i}</li>`).join('')}</${list.tag}>`); list = null; } };
        s.split('\n').forEach(line => {
            const ul = line.match(/^\s*[-•*]\s+(.*)$/), ol = line.match(/^\s*\d{1,3}[.)]\s+(.*)$/);
            if (ul || ol) { const tag = ul ? 'ul' : 'ol'; if (!list || list.tag !== tag) { close(); list = {tag, items: []}; } list.items.push(inline((ul || ol)[1])); return; }
            close();
            if (line.trim()) out.push(`<p>${inline(line)}</p>`);
        });
        close();
        return `<div class="enq-rt">${out.join('').replace(/\u0002(\d+)\u0003/g, (m, i) => ph[Number(i)] || '')}</div>`;
    }

    /* ═════════ les documents disponibles ═════════ */
    const docLines = text => String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
    const docUrl = line => (line.match(/\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/) || [])[0] || '';
    const docTitle = line => { const u = docUrl(line); const t = line.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1').replace(u, '').replace(/^[-•*]\s+/, '').replace(/[\s:–—-]+$/, '').trim(); return t || (u ? (UI().siteName?.(cleanUrl(u)) || u) : line); };
    const docState = (e, line) => obj(e.docs[hash(line)]);
    function docsHtml(e, text, ro) {
        const lines = docLines(text);
        if (!lines.length) return `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📄</span><span class="empty-line-text">${esc(T('Aucun document noté : ✎ pour en écrire un par ligne (avec son adresse).'))}</span></p>`;
        const counts = Object.fromEntries(DOC_STATES.map(s => [s[0], 0])); lines.forEach(l => { counts[docState(e, l).s || 'todo']++; });
        const filter = cur.docFilter || '';
        const chips = `<div class="enq-doc-filter segmented" role="group" aria-label="${esc(T('Filtrer les documents par état'))}"><button type="button" data-enq-docf="" class="${filter ? '' : 'is-active'}" aria-pressed="${filter ? 'false' : 'true'}">${esc(T('Tous'))} <small>${lines.length}</small></button>${DOC_STATES.filter(s => counts[s[0]]).map(([k, ic, l]) => `<button type="button" data-enq-docf="${k}" class="${filter === k ? 'is-active' : ''}" aria-pressed="${filter === k}">${ic} ${esc(T(l))} <small>${counts[k]}</small></button>`).join('')}</div>`;
        return `${lines.length > 1 ? chips : ''}<ul class="enq-docs">${lines.map(line => {
            const st = docState(e, line), s = st.s || 'todo', k = hash(line), ds = DOC_STATES.find(x => x[0] === s);
            return `<li class="enq-doc is-${s}" data-enq-doc="${k}" data-state="${s}"${filter && filter !== s ? ' hidden' : ''}><div class="enq-doc-txt">${rich(line)}</div><div class="enq-doc-acts">${ro ? `<span class="enq-doc-st">${ds[1]} ${esc(T(ds[2]))}</span>` : `<select class="enq-doc-sel" data-enq-doc-state="${k}" aria-label="${esc(T('État du document'))}">${DOC_STATES.map(([v, ic, l]) => `<option value="${v}"${v === s ? ' selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select>`}${st.piste ? `<span class="ui-badge is-blue" title="${esc(T('Déjà une piste'))}">🧭 ${esc(T('piste'))}</span>` : ro ? '' : `<button type="button" class="button small secondary" data-enq-doc-piste="${k}" title="${esc(T('En faire une piste du journal'))}">→ ${esc(T('en faire une piste'))}</button>`}${st.source ? `<span class="ui-badge is-green" title="${esc(T('Déjà une source de la base'))}">📚 ${esc(T('source'))}</span>` : ro ? '' : `<button type="button" class="button small secondary" data-enq-doc-source="${k}" title="${esc(T('En faire une source de la base, reliée à la personne'))}">→ ${esc(T('en faire une source'))}</button>`}</div></li>`;
        }).join('')}</ul>`;
    }

    /* ═════════ les états des pistes ═════════ */
    function kanbanCols() {
        if (!cur.id) return null;
        const st = E().statuses;
        if (isDefaultStatuses(st)) return null;
        return st.map(s => [s.key, s.name, BASE_STATUSES[s.base], {color: s.color, icon: s.icon}]);
    }
    function colOfItem(it, e = E()) {
        const own = e.items[String(it.id)]?.st; if (!own) return null;
        const s = e.statuses.find(x => x.key === own);
        return s && BASE_STATUSES[s.base].includes(it.status) ? s.key : null;
    }
    const statusOf = (e, it) => e.statuses.find(s => s.key === colOfItem(it, e)) || e.statuses.find(s => BASE_STATUSES[s.base].includes(it.status)) || e.statuses[e.statuses.length - 1];
    async function setItemCol(id, iid, col) {
        if (Number(id) !== cur.id) return;
        const next = clone(cur.perso); next.items = obj(next.items); next.items[String(iid)] = {...obj(next.items[String(iid)]), st: col};
        await post('perso_save', {investigation_id: id, perso: next}); cur.perso = next;
    }

    /* ═════════ les champs en plus d'une piste ═════════ */
    const fieldsOf = (e, iid) => obj(e.items[String(iid)]);
    const overdue = f => !!(f.due && !f.answered && f.due < today());
    function fieldChips(e, f) {
        const on = e.fields, out = [];
        if (on.includes('depot') && f.depot) out.push(`<span class="enq-fchip">🏛 ${esc(f.depot)}</span>`);
        if (on.includes('cote') && f.cote) out.push(`<span class="enq-fchip">${coteHtml(f.cote)}</span>`);
        if (on.includes('cost') && f.cost) out.push(`<span class="enq-fchip">💶 ${esc(f.cost)}</span>`);
        if (on.includes('asked') && f.asked) out.push(`<span class="enq-fchip">📤 ${esc(T('demandée le {d}', {d: frDate(f.asked)}))}</span>`);
        if (on.includes('due') && f.due) out.push(`<span class="enq-fchip${overdue(f) ? ' is-late' : ''}">${overdue(f) ? '⏰ ' + esc(T('en retard : réponse attendue le {d}', {d: frDate(f.due)})) : f.answered ? '✓ ' + esc(T('réponse reçue')) : '⏰ ' + esc(T('réponse attendue le {d}', {d: frDate(f.due)}))}</span>`);
        if (on.includes('place') && f.place) out.push(`<span class="enq-fchip">📍 ${esc(f.place)}</span>`);
        return out.length ? `<div class="enq-fchips">${out.join('')}</div>` : '';
    }
    function openFieldsDialog(id, item, reload) {
        if (kiosk()) return;
        const e = E(), f = fieldsOf(e, item.id), on = e.fields, P = window.LCNDA_PICKER;
        const dlg = document.createElement('dialog'); dlg.className = 'modal enq-perso-dlg enq-fields-dlg';
        const row = (k, html) => (on.includes(k) ? html : '');
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('PISTE'))}</span><h2>📋 ${esc(item.title)}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="form-grid">${row('depot', `<label>${esc(T('Dépôt'))}<input name="depot" maxlength="200" value="${esc(f.depot || '')}" placeholder="${esc(T('Ex. AD de la Corrèze'))}"></label>`)}
            ${row('cote', `<label>${esc(T('Cote'))}<input name="cote" maxlength="120" value="${esc(f.cote || '')}" placeholder="3 E 123"></label>`)}
            ${row('cost', `<label>${esc(T('Coût'))}<input name="cost" maxlength="40" value="${esc(f.cost || '')}" placeholder="12,50"></label>`)}
            ${row('asked', `<label>${esc(T('Demandée le'))}<input type="date" name="asked" value="${esc(f.asked || '')}"></label>`)}
            ${row('due', `<label>${esc(T('Réponse attendue le'))}<input type="date" name="due" value="${esc(f.due || '')}"></label><label class="checkbox-line"><input type="checkbox" name="answered"${f.answered ? ' checked' : ''}> ${esc(T('Réponse reçue'))}</label>`)}
            ${row('place', `<div class="span-2"><span class="pk-lab">${esc(T('Lieu'))}</span>${P?.pickerField ? P.pickerField({name: 'enq_f_place', kind: 'place', value: f.place_id ? {id: f.place_id, title: f.place || '', kind: 'place'} : null}) : `<input name="place" value="${esc(f.place || '')}">`}</div>`)}</div>
            <p class="muted"><small>${esc(T('Une date « réponse attendue » ajoute un rappel sur la piste : il passe au rouge quand la date est dépassée.'))}</small></p>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button><button type="submit" class="button" data-enq-fields-go>${esc(T('Enregistrer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        let place = {id: f.place_id || 0, name: f.place || ''};
        dlg.addEventListener('picker-change', ev => { const it = ev.detail?.item; place = it && it.id ? {id: Number(it.id), name: it.title || it.name || ''} : {id: 0, name: ''}; });
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) dlg.close(); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault();
            const fm = ev.target, val = n => (fm.elements[n] ? fm.elements[n].value.trim() : (f[n] || ''));
            const fields = {depot: val('depot'), cote: val('cote'), cost: val('cost'), asked: val('asked'), due: val('due'), answered: fm.elements.answered ? fm.elements.answered.checked : !!f.answered,
                place_id: fm.elements.enq_f_place ? place.id : (f.place_id || 0), place: fm.elements.enq_f_place ? place.name : (fm.elements.place ? val('place') : (f.place || '')), st: f.st};
            try {
                const r = await post('item_fields', {investigation_id: id, item_id: item.id, fields, keep_st: 1});
                dlg.close();
                cur.perso.items = obj(cur.perso.items); cur.perso.items[String(item.id)] = r.fields;
                const undo = async () => { await post('item_fields', {investigation_id: id, item_id: item.id, fields: r.before || {}}); await post('item_reminder_restore', {item_id: item.id, reminder: r.before_reminder}); await reload(); };
                const redo = async () => { await post('item_fields', {investigation_id: id, item_id: item.id, fields}); await reload(); };
                undoToast(r.reminder ? T('Champs gardés ; rappel ajouté pour le {d}', {d: frDate(fields.due)}) : T('Champs de la piste gardés'), {undo, redo});
                await reload();
            } catch (error) { toast(error.message, 'error'); }
        });
        dlg.showModal();
    }
    function itemMenu(id, item, reload) {
        if (kiosk() || Number(id) !== cur.id) return [];
        return [{icon: '📋', label: T('Champs de la piste… (dépôt, cote, coût, dates)'), run: () => openFieldsDialog(id, item, reload)}];
    }

    /* ═════════ les vues du journal : frise, carte, tableau ═════════ */
    const prefs = () => obj(lsGet(PREFS, {}));
    const setPref = (k, v) => lsSet(PREFS, {...prefs(), [k]: v});
    const itemDate = (e, it) => fieldsOf(e, it.id).asked || String(it.created_at || '').slice(0, 10);
    const stChip = (e, it) => { const s = statusOf(e, it); return `<span class="enq-stchip"${s?.color ? ` style="--enq-kc:${esc(s.color)}"` : ''}>${s?.icon ? esc(s.icon) + ' ' : ''}${esc(T(s?.name || ''))}</span>`; };
    function filtered(e, items) {
        const f = cur.filter || {}, q = String(f.q || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        return items.filter(it => {
            if (f.st && statusOf(e, it)?.key !== f.st) return false;
            if (q) { const hay = `${it.title} ${it.notes || ''} ${Object.values(fieldsOf(e, it.id)).join(' ')}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); if (!hay.includes(q)) return false; }
            return true;
        });
    }
    function timelineHtml(e, items) {
        const list = filtered(e, items).slice().sort((a, b) => itemDate(e, a).localeCompare(itemDate(e, b)) || a.id - b.id);
        if (!list.length) return `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🕰</span><span class="empty-line-text">${esc(T('Aucune piste à mettre sur la frise.'))}</span></p>`;
        let year = '';
        return `<ol class="enq-frise">${list.map(it => { const d = itemDate(e, it), y = d.slice(0, 4), f = fieldsOf(e, it.id); const head = y !== year ? `<li class="enq-frise-year" aria-hidden="true">${esc(y || '—')}</li>` : ''; year = y;
            return `${head}<li class="enq-frise-i${overdue(f) ? ' is-late' : ''}" data-enq-jitem="${it.id}"><span class="enq-frise-dot"></span><time>${esc(frDate(d))}</time><div><span class="investigation-item-kind-badge">${esc(T(ITEM_KIND[it.kind] || it.kind))}</span> <b>${esc(it.title)}</b> ${stChip(e, it)}${fieldChips(e, f)}</div></li>`; }).join('')}</ol>`;
    }
    const TABLE_COLS = [['title', 'Piste'], ['kind', 'Nature'], ['status', 'État'], ['depot', 'Dépôt'], ['cote', 'Cote'], ['cost', 'Coût'], ['asked', 'Demandée le'], ['due', 'Réponse attendue'], ['created', 'Ajoutée le']];
    function tableHtml(e, items) {
        const list = filtered(e, items), sort = cur.tsort || {k: 'created', dir: 1};
        const val = (it, k) => { const f = fieldsOf(e, it.id); return k === 'title' ? it.title : k === 'kind' ? T(ITEM_KIND[it.kind] || it.kind) : k === 'status' ? T(statusOf(e, it)?.name || '') : k === 'cost' ? num(f.cost) : k === 'created' ? String(it.created_at || '') : String(f[k] || ''); };
        list.sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', {sensitivity: 'base', numeric: true})) * sort.dir || a.id - b.id; });
        const total = list.reduce((s, it) => s + num(fieldsOf(e, it.id).cost), 0);
        return `<div class="data-table-wrap enq-jtable-wrap"><table class="data-table enq-jtable"><thead><tr>${TABLE_COLS.map(([k, l]) => `<th><button type="button" data-enq-tsort="${k}" aria-sort="${sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}">${esc(T(l))}${sort.k === k ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr></thead><tbody>${list.map(it => { const f = fieldsOf(e, it.id); return `<tr data-enq-jitem="${it.id}"${overdue(f) ? ' class="is-late"' : ''}><td><b>${esc(it.title)}</b></td><td>${esc(T(ITEM_KIND[it.kind] || it.kind))}</td><td>${stChip(e, it)}</td><td>${esc(f.depot || '')}</td><td>${f.cote ? coteHtml(f.cote) : ''}</td><td class="num">${esc(f.cost || '')}</td><td>${esc(frDate(f.asked))}</td><td>${f.due ? `${overdue(f) ? '⏰ ' : ''}${esc(frDate(f.due))}` : ''}</td><td>${esc(frDate(it.created_at))}</td></tr>`; }).join('') || `<tr><td colspan="${TABLE_COLS.length}" class="muted">${esc(T('Aucune piste dans ce filtre.'))}</td></tr>`}</tbody>${total ? `<tfoot><tr><td colspan="5">${esc(T('Total des coûts'))}</td><td class="num"><b>${esc(money(total))}</b></td><td colspan="3"></td></tr></tfoot>` : ''}</table></div>`;
    }
    function mapHtml(e, items, width) {
        const pts = filtered(e, items).map(it => ({it, p: cur.places[String(it.id)]})).filter(x => x.p && Number.isFinite(x.p.lat) && Number.isFinite(x.p.lon));
        if (!pts.length) return `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🗺</span><span class="empty-line-text">${esc(T('Aucune piste avec un lieu : choisis un lieu dans « 📋 Champs de la piste », ou relie un événement qui a un lieu.'))}</span></p>`;
        const W = Math.max(260, Math.min(1200, Math.round(width || 700))), H = Math.round(Math.min(420, Math.max(240, W * 0.55)));
        const px = (lat, lon, z) => { const n = 256 * 2 ** z, s = Math.sin(lat * Math.PI / 180); return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
        const lats = pts.map(x => x.p.lat), lons = pts.map(x => x.p.lon);
        let z = 12; for (; z > 1; z--) { const a = px(Math.max(...lats), Math.min(...lons), z), b = px(Math.min(...lats), Math.max(...lons), z); if (b[0] - a[0] < W - 60 && b[1] - a[1] < H - 60) break; }
        const c = px((Math.max(...lats) + Math.min(...lats)) / 2, (Math.max(...lons) + Math.min(...lons)) / 2, z), left = c[0] - W / 2, top = c[1] - H / 2, world = 2 ** z;
        let tiles = '';
        const tile = (zz, x, y) => (A().mapTileUrl ? A().mapTileUrl('offline', zz, x, y) : `api.php?action=offline_tile&z=${zz}&x=${((x % 2 ** zz) + 2 ** zz) % 2 ** zz}&y=${y}`);
        for (let tx = Math.floor(left / 256); tx <= Math.floor((left + W) / 256); tx++) for (let ty = Math.floor(top / 256); ty <= Math.floor((top + H) / 256); ty++) { if (ty < 0 || ty >= world) continue; tiles += `<img class="enq-map-tile" alt="" loading="lazy" src="${esc(tile(z, tx, ty))}" style="left:${Math.round(tx * 256 - left)}px;top:${Math.round(ty * 256 - top)}px">`; }
        const marks = pts.map(({it, p}) => { const [x, y] = px(p.lat, p.lon, z), s = statusOf(e, it); return `<button type="button" class="enq-map-pin" data-enq-jitem="${it.id}" style="left:${Math.round(x - left)}px;top:${Math.round(y - top)}px${s?.color ? `;--enq-kc:${esc(s.color)}` : ''}" title="${esc(`${it.title} · ${p.name}`)}"><span aria-hidden="true">${esc(s?.icon || '📍')}</span><span class="sr-only">${esc(it.title)}</span></button>`; }).join('');
        return `<div class="enq-map" style="height:${H}px" role="img" aria-label="${esc(T('Carte des pistes'))}">${tiles}${marks}</div><ul class="enq-map-legend">${pts.map(({it, p}) => `<li data-enq-jitem="${it.id}">📍 <b>${esc(p.name)}</b> — ${esc(it.title)} ${stChip(e, it)}</li>`).join('')}</ul><small class="muted">${esc(T('Fond de carte hors ligne : rien ne part sur Internet.'))}</small>`;
    }

    /* ═════════ 📊 avancement ═════════ */
    function progressCounts(e, items, docsText) {
        const c = {todo: 0, done: 0, dead: 0, total: items.length};
        items.forEach(it => { const b = statusOf(e, it)?.base; if (b === 'to_explore') c.todo++; else if (b === 'closed') c.dead++; else c.done++; });
        const lines = docLines(docsText); c.docs = lines.length; c.received = lines.filter(l => docState(e, l).s === 'received').length;
        return c;
    }
    function progressHtml(e, items, docsText, elapsed, plain = false) {
        const c = progressCounts(e, items, docsText), pct = n => (c.total ? Math.round(n * 100 / c.total) : 0);
        const bar = c.total ? `<div class="enq-prog-bar" role="img" aria-label="${esc(T('{a} explorées, {b} impasses, {c} à explorer', {a: c.done, b: c.dead, c: c.todo}))}"><span class="is-done" style="width:${pct(c.done)}%"></span><span class="is-dead" style="width:${pct(c.dead)}%"></span><span class="is-todo" style="width:${pct(c.todo)}%"></span></div>` : '';
        return `<div class="enq-prog">${plain ? '' : bar}<ul class="enq-prog-nums"><li data-enq-prog="todo"><b>${c.todo}</b> ${esc(T('à explorer'))}</li><li data-enq-prog="done"><b>${c.done}</b> ${esc(T('explorées'))}</li><li data-enq-prog="dead"><b>${c.dead}</b> ${esc(T('impasses'))}</li><li data-enq-prog="docs"><b>${c.received}</b> / ${c.docs} ${esc(T('documents reçus'))}</li><li data-enq-prog="time"><b>${esc(hm(elapsed))}</b> ${esc(T('de temps passé'))}</li></ul></div>`;
    }

    /* ═════════ les cadres à toi ═════════ */
    function customBody(c, ro) {
        if (c.kind === 'text') return c.text ? rich(c.text) : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📝</span><span class="empty-line-text">${esc(T(ro ? 'Vide.' : 'Vide : ✎ pour écrire.'))}</span></p>`;
        const items = Array.isArray(c.items) ? c.items : [], budget = c.kind === 'budget';
        const total = items.reduce((s, x) => s + num(x.amount), 0);
        return `<ul class="enq-clist${budget ? ' is-budget' : ''}">${items.map((x, i) => `<li class="${x.done ? 'is-done' : ''}" data-enq-ci="${i}">${budget ? '' : `<input type="checkbox" data-enq-ci-done="${i}"${x.done ? ' checked' : ''}${ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}">`}<span class="enq-ci-t">${rich(x.t, {}).replace(/^<div class="enq-rt"><p>|<\/p><\/div>$/g, '')}</span>${budget ? `<span class="enq-ci-amt">${esc(money(num(x.amount)))}</span>` : ''}${ro ? '' : `<button type="button" class="icon-button small" data-enq-ci-del="${i}" aria-label="${esc(T('Retirer'))}" title="${esc(T('Retirer'))}">×</button>`}</li>`).join('')}</ul>${budget ? `<p class="enq-budget-total" data-enq-budget-total>${esc(T('Total'))} : <b>${esc(money(total))}</b></p>` : ''}${ro ? '' : `<form class="enq-ci-add" data-enq-ci-add><input name="t" maxlength="300" placeholder="${esc(T(budget ? 'Une dépense…' : 'Ajouter une ligne…'))}" aria-label="${esc(T('Nouvelle ligne'))}">${budget ? `<input name="amount" inputmode="decimal" maxlength="20" placeholder="${esc(T('Montant'))}" aria-label="${esc(T('Montant'))}">` : ''}<button type="submit" class="button small secondary">＋</button></form>`}`;
    }

    /* ═════════ dessiner : la page rangée en blocs ═════════ */
    const head = (key, icon, title, eyebrow) => `<div class="section-title enq-gen-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h3>${icon ? `<span aria-hidden="true">${esc(icon)}</span> ` : ''}${esc(title)}</h3></div><div class="page-actions"></div></div>`;
    function toolsHtml(e, key, ro) {
        if (ro) return '';
        const folded = e.layout.folded.includes(key), w = widthOf(e, key), custom = !BKEYS.includes(key);
        return `<span class="enq-blk-tools"><span class="enq-edit-only enq-blk-edit"><span class="enq-grip" title="${esc(T('Glisser pour ranger'))}" aria-hidden="true">⠿</span><button type="button" class="icon-button small" data-enq-bup="${key}" title="${esc(T('Plus haut'))}" aria-label="${esc(T('Plus haut'))}">↑</button><button type="button" class="icon-button small" data-enq-bdown="${key}" title="${esc(T('Plus bas'))}" aria-label="${esc(T('Plus bas'))}">↓</button><span class="block-widths enq-widths" role="group" aria-label="${esc(T('Largeur du bloc'))}">${WIDTHS.map(([v, t]) => `<button type="button" data-enq-bw="${key}:${v}" aria-pressed="${w === v}" title="${esc(T('Largeur {w}', {w: t}))}">${t}</button>`).join('')}</span>${custom ? `<button type="button" class="icon-button small" data-enq-cedit="${key}" title="${esc(T('Titre et icône'))}" aria-label="${esc(T('Titre et icône'))}">🏷</button>` : ''}<button type="button" class="icon-button small" data-enq-bhide="${key}" title="${esc(T(custom ? 'Retirer ce cadre' : 'Cacher ce bloc'))}" aria-label="${esc(T(custom ? 'Retirer ce cadre' : 'Cacher ce bloc'))}">×</button></span><button type="button" class="icon-button small enq-fold" data-enq-bfold="${key}" aria-expanded="${!folded}" title="${esc(T(folded ? 'Déplier' : 'Plier'))}" aria-label="${esc(T(folded ? 'Déplier' : 'Plier'))}">${folded ? '▸' : '▾'}</button></span>`;
    }
    function markFold(block, headEl) {
        let node = headEl;
        while (node && node !== block && node.parentElement) { [...node.parentElement.children].forEach(sib => { if (sib !== node && !sib.classList.contains('enq-blk-tools')) sib.classList.add('enq-fold-x'); }); node = node.parentElement; }
    }
    function paint(page, ctx) {
        if (!page || Number(ctx.id) !== cur.id) return;
        cur.ctx = ctx; cur.data = ctx.data;
        const e = E(), ro = kiosk(), inv = ctx.inv, data = ctx.data, id = cur.id;
        page.classList.add('enq-perso');
        page.classList.toggle('enq-editing', editing.has(id) && !ro);
        /* — 3. les boutons du haut — */
        page.dataset.enqOff = e.buttonsOff.filter(k => BUTTONS.some(b => b[0] === k)).join(' ');
        /* — 4. l'apparence — */
        const look = e.look;
        if (/^#[0-9a-f]{3,8}$/i.test(String(look.color || ''))) { page.style.setProperty('--enq-c', look.color); page.classList.add('enq-has-color'); }
        page.classList.toggle('enq-dense', look.density === 'compact'); page.classList.toggle('enq-airy', look.density === 'airy');
        const h2 = page.querySelector(':scope > .page-header h2');
        if (h2 && look.icon && !h2.querySelector('.enq-ico')) h2.insertAdjacentHTML('afterbegin', `<span class="enq-ico" aria-hidden="true">${esc(String(look.icon).slice(0, 8))}</span> `);
        const cover = look.cover ? (data.media || []).find(m => Number(m.id) === Number(look.cover)) : null;
        if (cover) page.querySelector(':scope > .page-header')?.insertAdjacentHTML('afterend', `<figure class="enq-cover" data-enq-cover><img src="media/${encodeURIComponent(cover.filename)}" alt="${esc(cover.title || '')}"></figure>`);
        /* — 🧩 Organiser : dans la barre du chronomètre, et dans le ⋯ — */
        const meta = page.querySelector(':scope > .enq-meta-bar');
        if (meta && !ro) meta.insertAdjacentHTML('afterbegin', `<button type="button" class="button secondary enq-org-btn${editing.has(id) ? ' is-active' : ''}" data-enq-org aria-pressed="${editing.has(id)}" title="${esc(T('Ranger la page : blocs, largeurs, cadres à toi, apparence'))}">${editing.has(id) ? '✓ ' + esc(T('Terminé')) : '🧩 ' + esc(T('Organiser'))}</button>`);
        const menu = page.querySelector('.ui-ph-more .ui-ph-menu');
        if (menu && !ro) menu.insertAdjacentHTML('afterbegin', `<button type="button" data-enq-org>🧩 ${esc(T('Organiser la page'))}</button><button type="button" data-enq-print-blocks>🖨 ${esc(T('Blocs du rapport…'))}</button>`);
        /* — les morceaux de la page — */
        const titles = [...page.querySelectorAll(':scope > .section-title')];
        const jTitle = titles.find(t => t.querySelector('[data-enq-pview]')) || null, pTitle = titles.find(t => t.querySelector('#new-investigation-folder, #add-investigation-media')) || null;
        const piecesEls = []; if (pTitle) { let n = pTitle; while (n) { piecesEls.push(n); n = n.nextElementSibling; } }
        const summary = page.querySelector(':scope > .investigation-summary');
        const parts = {
            persons: [page.querySelector(':scope > .inv-linked-persons')].filter(Boolean),
            conclusion: [page.querySelector(':scope > [data-enq-conclusion]')].filter(Boolean),
            journal: [jTitle, page.querySelector(':scope > [data-enq-kanban]'), page.querySelector(':scope > .investigation-items')].filter(Boolean),
            negatives: [page.querySelector(':scope > [data-enq-negatives]')].filter(Boolean),
            pieces: piecesEls,
        };
        const grid = document.createElement('div'); grid.className = 'enq-grid'; grid.dataset.enqGrid = ''; grid.dataset.dndOff = ''; grid.dataset.ordOff = ''; // les blocs ont leur poignée à eux (heritage-dnd.js ne s'en mêle pas)
        (summary || meta || page.querySelector(':scope > .page-header'))?.after(grid);
        const sum = (key, icon, title, body, acts = '') => `<div class="investigation-summary enq-sum-one"><article class="enq-sum" data-enq-sum="${key}"><div class="section-title enq-gen-head"><div><h3>${esc(icon)} ${esc(title)}</h3></div><div class="page-actions">${acts}</div></div><div class="enq-sum-body">${body}</div></article></div>`;
        const pen = f => (ro ? '' : `<button type="button" class="icon-action icon-edit" data-enq-text="${f}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">${PEN}</button>`);
        const gen = {
            question: () => sum('question', '❓', T('Question'), rich(inv.question || '—'), pen('question')),
            known: () => sum('known', '💡', T('Ce que je sais'), inv.known_facts ? rich(inv.known_facts) : '<p>—</p>', pen('known_facts')),
            documents: () => sum('documents', '📄', T('Documents disponibles'), docsHtml(e, inv.documents, ro), pen('documents')),
            progress: () => head('progress', '📊', T('Avancement'), T('AVANCEMENT')) + progressHtml(e, data.items || [], inv.documents, ctx.ex?.elapsed || 0),
            persons: () => (parts.persons.length ? head('persons', '👥', T('Personnes liées'), T('PERSONNES')) : ''),
        };
        e.layout.order.forEach(key => {
            const custom = e.custom.find(c => c.id === key);
            if (!BKEYS.includes(key) && !custom) return;
            const blk = document.createElement('section');
            blk.className = `enq-blk enq-w-${widthOf(e, key)}${e.layout.folded.includes(key) && !ro ? ' is-folded' : ''}${custom ? ' enq-custom' : ''}`;
            blk.dataset.enqBlk = key;
            if (e.layout.hidden.includes(key)) blk.hidden = true;
            if (custom) blk.innerHTML = head(key, custom.icon || KINDS[custom.kind]?.[0], custom.title || T('Cadre'), T(KINDS[custom.kind]?.[1] || 'Cadre').toUpperCase()) + `<div class="enq-cbody" data-enq-cbody="${esc(key)}">${customBody(custom, ro)}</div>`;
            else if (gen[key]) blk.innerHTML = gen[key]();
            (parts[key] || []).forEach(el => blk.appendChild(el));
            if (!blk.children.length) return;
            const h = blk.querySelector('.section-title');
            if (h) { h.classList.add('enq-blk-head'); if (custom && custom.kind === 'text' && !ro) h.querySelector('.page-actions')?.insertAdjacentHTML('beforeend', `<button type="button" class="icon-action icon-edit" data-enq-ctext="${esc(key)}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">${PEN}</button>`); h.insertAdjacentHTML('beforeend', toolsHtml(e, key, ro)); markFold(blk, h); }
            grid.appendChild(blk);
        });
        summary?.remove();
        if (!ro) grid.insertAdjacentHTML('afterbegin', `<div class="enq-orgbar enq-edit-only" role="toolbar" aria-label="${esc(T('Organiser la page'))}"><button type="button" class="button small" data-enq-add>＋ ${esc(T('Ajouter un bloc'))}</button><button type="button" class="button small secondary" data-enq-buttons>🔘 ${esc(T('Boutons du haut'))}</button><button type="button" class="button small secondary" data-enq-look>🎨 ${esc(T('Apparence'))}</button><button type="button" class="button small secondary" data-enq-statuses>🏷 ${esc(T('États des pistes'))}</button><button type="button" class="button small secondary" data-enq-fieldsel>📋 ${esc(T('Champs des pistes'))}</button><button type="button" class="button small secondary" data-enq-print-blocks>🖨 ${esc(T('Blocs du rapport'))}</button><button type="button" class="button small secondary" data-enq-asdefault title="${esc(T('Les nouvelles enquêtes auront ces blocs, ces cadres, ces états et ces boutons'))}">⭐ ${esc(T('Par défaut pour les nouvelles'))}</button><button type="button" class="button small secondary" data-enq-savemodel>🗂 ${esc(T('Enregistrer comme modèle'))}</button><button type="button" class="button small secondary" data-enq-reset>↺ ${esc(T('Comme au départ'))}</button></div>`);
        /* — le journal : ses vues en plus, son filtre — */
        paintJournal(page, e, data, ro);
        /* — les pistes de la liste : l'état à soi, les champs en plus — */
        page.querySelectorAll('.investigation-item[data-enq-piste]').forEach(el => {
            const it = (data.items || []).find(x => Number(x.id) === Number(el.dataset.enqPiste)); if (!it) return;
            const f = fieldsOf(e, it.id);
            if (!isDefaultStatuses(e.statuses)) { const b = el.querySelector('.investigation-item-status-badge'), s = statusOf(e, it); if (b && s) { b.textContent = `${s.icon ? s.icon + ' ' : ''}${T(s.name)}`; if (s.color) b.style.setProperty('--enq-kc', s.color); b.classList.add('enq-own-status'); } }
            const chips = fieldChips(e, f); if (chips) (el.querySelector('.investigation-item-head') || el.querySelector('.investigation-item-body'))?.insertAdjacentHTML('afterend', chips);
            if (overdue(f)) el.classList.add('enq-late');
            if (!ro) el.querySelector('.investigation-item-actions')?.insertAdjacentHTML('beforeend', `<span style="display:inline-block;width:.75rem"></span><button class="button small secondary" data-enq-fields="${it.id}">📋 ${esc(T('Champs'))}</button>`);
        });
        bind(page, ctx);
        resolveCotes(page);
    }
    function paintJournal(page, e, data, ro) {
        const jb = page.querySelector('[data-enq-blk="journal"]'); if (!jb) return;
        const view = VIEWS.some(v => v[0] === prefs().pistesView) ? prefs().pistesView : '';
        const seg = jb.querySelector('.enq-pistes-view');
        if (seg) {
            seg.insertAdjacentHTML('beforeend', VIEWS.map(([k, ic, l]) => `<button type="button" data-enq-jview="${k}" class="${view === k ? 'is-active' : ''}" aria-pressed="${view === k}">${ic} ${esc(T(l))}</button>`).join(''));
            if (view) seg.querySelectorAll('[data-enq-pview]').forEach(b => { b.classList.remove('is-active'); b.setAttribute('aria-pressed', 'false'); });
        }
        const f = cur.filter || {};
        const bar = `<div class="enq-jfilter" role="search"><input type="search" data-enq-jq value="${esc(f.q || '')}" placeholder="${esc(T('Filtrer les pistes…'))}" aria-label="${esc(T('Filtrer les pistes'))}"><select data-enq-jst aria-label="${esc(T('État'))}"><option value="">${esc(T('Tous les états'))}</option>${e.statuses.map(s => `<option value="${esc(s.key)}"${f.st === s.key ? ' selected' : ''}>${esc(s.icon ? s.icon + ' ' : '')}${esc(T(s.name))}</option>`).join('')}</select><button type="button" class="button small secondary" data-enq-filters title="${esc(T('Mes filtres gardés'))}">🔖 ${esc(T('Filtres'))}${e.filters.length ? ` <small>${e.filters.length}</small>` : ''}</button></div>`;
        const headEl = jb.querySelector('.enq-blk-head');
        headEl?.insertAdjacentHTML('afterend', bar);
        const box = document.createElement('div'); box.className = 'enq-jview'; box.dataset.enqJview = view;
        jb.appendChild(box);
        if (view) { jb.querySelectorAll(':scope > .investigation-items, :scope > [data-enq-kanban]').forEach(x => { x.hidden = true; }); jb.querySelector('.enq-list-tools')?.setAttribute('hidden', ''); }
        if (headEl) { [...jb.children].forEach(c => { if (c !== headEl && !c.classList.contains('enq-blk-tools')) c.classList.add('enq-fold-x'); }); }
        renderJView(jb, e, data);
        applyListFilter(jb, e, data);
    }
    function renderJView(jb, e, data) {
        const box = jb.querySelector('.enq-jview'); if (!box) return;
        const v = box.dataset.enqJview, items = data.items || [];
        box.innerHTML = v === 'timeline' ? timelineHtml(e, items) : v === 'table' ? tableHtml(e, items) : v === 'map' ? mapHtml(e, items, jb.clientWidth - 24) : '';
    }
    function applyListFilter(jb, e, data) {
        const f = cur.filter || {};
        const on = it => filtered(e, [it]).length > 0;
        jb.querySelectorAll('.investigation-item[data-enq-piste]').forEach(el => { const it = (data.items || []).find(x => Number(x.id) === Number(el.dataset.enqPiste)); el.classList.toggle('enq-jf-off', Boolean(it && (f.q || f.st) && !on(it))); });
        jb.querySelectorAll('[data-enq-kcard]').forEach(el => { const it = (data.items || []).find(x => Number(x.id) === Number(el.dataset.enqKcard)); el.classList.toggle('enq-jf-off', Boolean(it && (f.q || f.st) && !on(it))); });
    }

    /* ═════════ les cotes : retrouvées dans la base ═════════ */
    const coteCache = new Map();
    async function resolveCotes(root) {
        const els = [...root.querySelectorAll('[data-enq-cote]')]; if (!els.length) return;
        const want = [...new Set(els.map(b => b.dataset.enqCote))].filter(c => !coteCache.has(c));
        if (want.length) { try { const r = await get('cotes', {cotes: want.join('|')}); want.forEach(c => coteCache.set(c, obj(r.found)[c] || null)); } catch (_) { return; } }
        els.forEach(b => { const hit = coteCache.get(b.dataset.enqCote); if (hit) { b.classList.add('is-found'); b.title = T('Dans ta base : la source « {t} »', {t: hit.source.title}) + (hit.service ? ` · ${hit.service.name}` : ''); } });
    }
    function coteMenu(btn) {
        const c = btn.dataset.enqCote, hit = coteCache.get(c), items = [];
        if (hit) items.push({icon: '📚', label: T('Ouvrir la source « {t} »', {t: hit.source.title.slice(0, 60)}), run: () => { const s = A().state; s.listType = 'sources_list'; A().setModule?.('listes'); }});
        if (hit?.service) items.push({icon: '🏛', label: T('Dépôt : {n}', {n: hit.service.name}), run: () => { const s = A().state; s.listType = 'archives'; A().setModule?.('listes'); }});
        items.push({icon: '🔎', label: T('Chercher cette cote sur FranceArchives (dans le navigateur)'), run: () => window.open(`https://francearchives.gouv.fr/fr/search?q=${encodeURIComponent(c)}`, '_blank', 'noopener')});
        items.push({icon: '📋', label: T('Copier la cote'), run: async () => { try { await navigator.clipboard.writeText(c); toast(T('Cote copiée.')); } catch (_) { toast(c); } }});
        if (!kiosk() && cur.id) items.push({icon: '🧭', label: T('En faire une piste'), run: () => addPiste({kind: 'source', title: T('Consulter la cote {c}', {c}), url: '', cote: c})});
        UI().menuAt?.(btn, items, {title: T('Cote {c}', {c}) + (hit ? '' : ` · ${T('pas encore dans ta base')}`)});
    }

    /* ═════════ les actions ═════════ */
    async function addPiste({kind, title, url, cote = '', docKey = ''}) {
        const id = cur.id, reload = cur.ctx?.reload;
        try {
            const r = await postA('add_investigation_item', {investigation_id: id, kind, title: title.slice(0, 300), status: 'to_explore', url: url || ''});
            const iid = Number(r.id);
            if (cote) await post('item_fields', {investigation_id: id, item_id: iid, fields: {cote}});
            if (docKey) { const next = clone(cur.perso); next.docs = obj(next.docs); next.docs[docKey] = {...obj(next.docs[docKey]), piste: iid}; await post('perso_save', {investigation_id: id, perso: next}); cur.perso = next; }
            undoToast(T('Piste « {t} » ajoutée au journal', {t: title.slice(0, 60)}), {undo: async () => { await postA('delete_investigation_item', {id: iid}); if (docKey) { const n2 = clone(cur.perso); if (n2.docs?.[docKey]) delete n2.docs[docKey].piste; await post('perso_save', {investigation_id: id, perso: n2}); cur.perso = n2; } await reload?.(); }});
            await reload?.();
        } catch (error) { toast(error.message, 'error'); }
    }
    async function docToSource(key) {
        const inv = cur.ctx?.inv, line = docLines(inv?.documents).find(l => hash(l) === key); if (!line) return;
        const id = cur.id, url = cleanUrl(docUrl(line)), cote = cotesIn(line)[0] || '';
        try {
            const r = await post('doc_to_source', {investigation_id: id, title: docTitle(line), url, cote, link_note: T('D’après l’enquête « {t} »', {t: inv.title})});
            const next = clone(cur.perso); next.docs = obj(next.docs); next.docs[key] = {...obj(next.docs[key]), source: Number(r.id)}; await post('perso_save', {investigation_id: id, perso: next}); cur.perso = next;
            undoToast(T('Source « {t} » ajoutée à la base', {t: docTitle(line).slice(0, 60)}), {undo: async () => { await post('undo_source', {source_id: r.id}); const n2 = clone(cur.perso); if (n2.docs?.[key]) delete n2.docs[key].source; await post('perso_save', {investigation_id: id, perso: n2}); cur.perso = n2; await cur.ctx?.reload?.(); }});
            await cur.ctx?.reload?.();
        } catch (error) { toast(error.message, 'error'); }
    }
    /** ✎ écrire sur la page : la question, ce que je sais (mise en forme et @mentions), les documents, un cadre texte */
    function openEditor(host, {value, rich: withRich, save: onSave, label}) {
        if (kiosk() || !host || host.querySelector('.enq-editor')) return;
        const old = host.innerHTML;
        host.innerHTML = `<div class="enq-editor">${withRich ? `<div class="enq-rt-tools" role="toolbar" aria-label="${esc(T('Mise en forme'))}"><button type="button" data-rt="b" title="${esc(T('Gras'))}" aria-label="${esc(T('Gras'))}"><b>G</b></button><button type="button" data-rt="i" title="${esc(T('Italique'))}" aria-label="${esc(T('Italique'))}"><i>I</i></button><button type="button" data-rt="ul" title="${esc(T('Liste'))}" aria-label="${esc(T('Liste'))}">•</button><button type="button" data-rt="ol" title="${esc(T('Liste numérotée'))}" aria-label="${esc(T('Liste numérotée'))}">1.</button><button type="button" data-rt="a" title="${esc(T('Lien'))}" aria-label="${esc(T('Lien'))}">🔗</button><button type="button" data-rt="at" title="${esc(T('Mentionner une personne ou un lieu de la base'))}" aria-label="${esc(T('Mentionner une personne ou un lieu de la base'))}">@</button></div>` : ''}<textarea rows="${Math.min(14, Math.max(4, String(value || '').split('\n').length + 1))}" aria-label="${esc(label)}">${esc(value || '')}</textarea><div class="enq-mention-list" hidden role="listbox"></div><small class="muted">${esc(T(withRich ? '**gras**, *italique*, « - » pour une liste, @ pour une personne ou un lieu de la base' : 'Un document par ligne, avec son adresse'))}</small><div class="enq-editor-acts"><button type="button" class="button small secondary" data-ed-x>${esc(T('Annuler'))}</button><button type="button" class="button small" data-ed-ok>${esc(T('Enregistrer'))}</button></div></div>`;
        const ta = host.querySelector('textarea'), list = host.querySelector('.enq-mention-list');
        ta.focus();
        const wrap = (a, b, ph) => { const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en) || ph; ta.setRangeText(a + sel + b, s, en, 'end'); if (!ta.value.slice(s, en - 0)) { ta.selectionStart = s + a.length; ta.selectionEnd = s + a.length + sel.length; } ta.focus(); };
        const linePrefix = p => { const s = ta.selectionStart, ls = ta.value.lastIndexOf('\n', s - 1) + 1; ta.setRangeText(p, ls, ls, 'end'); ta.focus(); };
        host.querySelector('.enq-rt-tools')?.addEventListener('click', ev => {
            const b = ev.target.closest('[data-rt]'); if (!b) return;
            const k = b.dataset.rt;
            if (k === 'b') wrap('**', '**', T('texte'));
            else if (k === 'i') wrap('*', '*', T('texte'));
            else if (k === 'ul') linePrefix('- ');
            else if (k === 'ol') linePrefix('1. ');
            else if (k === 'a') { const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en) || T('texte'); ta.setRangeText(`[${sel}](https://)`, s, en, 'end'); ta.selectionStart = ta.selectionEnd = s + sel.length + 11; ta.focus(); }
            else if (k === 'at') { ta.setRangeText('@', ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); }
        });
        let t = 0, seq = 0;
        const mention = async () => {
            const before = ta.value.slice(0, ta.selectionStart), m = before.match(/(^|\s)@([^\s@[\]()]{2,40})$/u);
            if (!m) { list.hidden = true; return; }
            const q = m[2], my = ++seq;
            let r; try { r = await A().api('picker_search', {kind: 'person,place', q, limit: 8}); } catch (_) { return; }
            if (my !== seq) return;
            const found = (r.groups || []).flatMap(g => (g.items || []).map(x => ({...x, kind: x.kind || g.kind}))).filter(x => Number(x.id) > 0 && (x.kind === 'person' || x.kind === 'place')).slice(0, 8);
            if (!found.length) { list.hidden = true; return; }
            list.innerHTML = found.map((x, i) => `<button type="button" role="option" data-enq-mention="${i}">${x.kind === 'place' ? '📍' : '👤'} ${esc(x.title || x.name || '')}${x.meta ? ` <small class="muted">${esc(x.meta)}</small>` : ''}</button>`).join('');
            list.hidden = false;
            list.onclick = ev => {
                const b = ev.target.closest('[data-enq-mention]'); if (!b) return;
                const x = found[Number(b.dataset.enqMention)], name = String(x.title || x.name || '').replace(/[[\]\n]/g, ' ').trim();
                const s = ta.selectionStart - q.length - 1;
                ta.setRangeText(`@[${name}](${x.kind === 'place' ? 'l' : 'p'}:${Number(x.id)}) `, s, ta.selectionStart, 'end');
                list.hidden = true; ta.focus();
            };
        };
        if (withRich) ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(mention, 180); });
        ta.addEventListener('keydown', ev => { if (ev.key === 'Escape') { if (!list.hidden) { list.hidden = true; ev.stopPropagation(); } } if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) host.querySelector('[data-ed-ok]').click(); });
        host.querySelector('[data-ed-x]').addEventListener('click', () => { host.innerHTML = old; });
        host.querySelector('[data-ed-ok]').addEventListener('click', async ev => { ev.currentTarget.disabled = true; try { await onSave(ta.value.replace(/\s+$/, '')); } catch (error) { ev.currentTarget.disabled = false; toast(error.message, 'error'); } });
    }
    async function saveText(field, value) {
        const id = cur.id, reload = cur.ctx?.reload;
        const r = await post('set_text', {investigation_id: id, field, value});
        const names = {question: T('Question'), known_facts: T('Ce que je sais'), documents: T('Documents disponibles')};
        undoToast(T('« {b} » enregistré', {b: names[field]}), {undo: async () => { await post('set_text', {investigation_id: id, field, value: r.before}); await reload?.(); }, redo: async () => { await post('set_text', {investigation_id: id, field, value}); await reload?.(); }});
        await reload?.();
    }
    const custOf = (p, key) => own(p, 'custom').find(c => c.id === key);

    /* ═════════ les fenêtres ═════════ */
    function dialog(cls, eyebrow, title, body, {okLabel = T('Enregistrer'), withDefault = false} = {}) {
        const dlg = document.createElement('dialog'); dlg.className = `modal enq-perso-dlg ${cls}`;
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div><div class="enq-dlg-body">${body}</div>${withDefault ? `<label class="checkbox-line enq-dlg-def"><input type="checkbox" name="as_default"> ${esc(T('Aussi pour les nouvelles enquêtes (par défaut)'))}</label>` : ''}<div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button>${okLabel ? `<button type="submit" class="button" data-ok>${esc(okLabel)}</button>` : ''}</div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) dlg.close(); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal();
        return dlg;
    }
    /** garder aussi une partie comme défaut des nouvelles enquêtes (↶ avec le reste) */
    const alsoDefault = (dlg, key, value) => { if (!dlg.querySelector('[name=as_default]')?.checked) return; const d = defaults(); d[key] = clone(value); lsSet(KEY, d); };
    function openLibrary() {
        const e = E();
        const hiddenB = BUILTIN.filter(b => e.layout.hidden.includes(b[0]));
        const hiddenC = e.custom.filter(c => e.layout.hidden.includes(c.id));
        const card = (attrs, icon, name, hint) => `<button type="button" class="enq-lib-card" ${attrs}><span class="enq-lib-ico" aria-hidden="true">${esc(icon)}</span><b>${esc(name)}</b><small class="muted">${esc(hint)}</small></button>`;
        const dlg = dialog('enq-lib', T('BIBLIOTHÈQUE DES BLOCS'), `＋ ${T('Ajouter un bloc')}`, `${hiddenB.length || hiddenC.length ? `<h3>${esc(T('Blocs cachés'))}</h3><div class="enq-lib-grid">${hiddenB.map(b => card(`data-enq-lib-show="${b[0]}"`, b[1], T(b[2]), T(b[3]))).join('')}${hiddenC.map(c => card(`data-enq-lib-show="${c.id}"`, c.icon || '📝', c.title, T(KINDS[c.kind]?.[1] || ''))).join('')}</div>` : ''}
            <h3>${esc(T('Tes propres cadres'))}</h3><div class="enq-lib-grid">${PRESETS.map(([n, ic, k], i) => card(`data-enq-lib-preset="${i}"`, ic, T(n), T(KINDS[k][1]))).join('')}${card('data-enq-lib-blank', '✎', T('Un cadre vide…'), T('Ton titre, ton icône : texte, liste ou budget'))}</div>`, {okLabel: ''});
        dlg.addEventListener('click', async ev => {
            const s = ev.target.closest('[data-enq-lib-show]'), pr = ev.target.closest('[data-enq-lib-preset]'), bl = ev.target.closest('[data-enq-lib-blank]');
            if (s) { dlg.close(); const k = s.dataset.enqLibShow; await save(p => { const L = own(p, 'layout'); L.hidden = L.hidden.filter(x => x !== k); }, T('Bloc « {b} » ajouté', {b: blockLabel(e, k)})); }
            else if (pr) { dlg.close(); const [n, ic, k] = PRESETS[Number(pr.dataset.enqLibPreset)]; await addCustom({title: T(n), icon: ic, kind: k}); }
            else if (bl) { dlg.close(); openCustomDialog(null); }
        });
    }
    async function addCustom({title, icon, kind}) {
        const c = {id: uid('c_'), title: String(title).slice(0, 80), icon: String(icon || '').slice(0, 8), kind: KINDS[kind] ? kind : 'text', text: '', items: []};
        await save(p => { own(p, 'custom').push(c); const L = own(p, 'layout'); L.order = [...L.order.filter(k => k !== c.id), c.id]; L.hidden = L.hidden.filter(k => k !== c.id); }, T('Cadre « {t} » ajouté', {t: c.title}));
    }
    function openCustomDialog(key) {
        const c = key ? E().custom.find(x => x.id === key) : null;
        const dlg = dialog('enq-cust-dlg', T('CADRE À TOI'), c ? T('Titre et icône du cadre') : T('Un cadre à toi'), `<div class="form-grid"><label class="span-2">${esc(T('Titre'))}<input name="title" maxlength="80" required value="${esc(c?.title || '')}" placeholder="${esc(T('Ex. Hypothèses'))}"></label><label>${esc(T('Icône'))}<input name="icon" maxlength="8" value="${esc(c?.icon || '📝')}"></label>${c ? '' : `<label>${esc(T('Sorte'))}<select name="kind">${Object.entries(KINDS).map(([k, [ic, l]]) => `<option value="${k}">${ic} ${esc(T(l))}</option>`).join('')}</select></label>`}</div>`);
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target, title = f.title.value.trim();
            if (!title) { UI().fail ? UI().fail(f.title, T('Donne un titre au cadre.')) : toast(T('Donne un titre au cadre.'), 'error'); return; }
            dlg.close();
            if (c) await save(p => { const x = custOf(p, key); if (x) { x.title = title.slice(0, 80); x.icon = f.icon.value.trim().slice(0, 8); } }, T('Cadre « {t} » renommé', {t: title}));
            else await addCustom({title, icon: f.icon.value.trim(), kind: f.kind.value});
        });
    }
    function openButtonsDialog() {
        const e = E();
        const dlg = dialog('enq-btn-dlg', T('PAGE DE L’ENQUÊTE'), `🔘 ${T('Boutons du haut')}`, `<p class="muted">${esc(T('Coche les boutons à montrer en haut de la page.'))}</p><div class="enq-check-list">${BUTTONS.map(([k, ic, l]) => `<label class="checkbox-line"><input type="checkbox" name="b" value="${k}"${e.buttonsOff.includes(k) ? '' : ' checked'}> ${ic} ${esc(T(l))}</label>`).join('')}</div>`, {withDefault: true});
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const off = BUTTONS.map(b => b[0]).filter(k => !ev.target.querySelector(`[name=b][value="${k}"]`).checked);
            alsoDefault(dlg, 'buttonsOff', off); dlg.close();
            await save(p => { p.buttonsOff = off; }, T('Boutons du haut changés'));
        });
    }
    function openLookDialog() {
        const e = E(), look = e.look, imgs = (cur.data?.media || []).filter(m => (A().normalizedMediaType ? A().normalizedMediaType(m) : m.media_type) === 'image');
        const dlg = dialog('enq-look-dlg', T('PAGE DE L’ENQUÊTE'), `🎨 ${T('Apparence')}`, `<fieldset class="enq-look-f"><legend>${esc(T('Couleur'))}</legend><div class="enq-swatches">${['', ...COLORS].map(c => `<label class="enq-swatch${c ? '' : ' is-none'}" title="${esc(c || T('Sans couleur'))}"${c ? ` style="--sw:${c}"` : ''}><input type="radio" name="color" value="${c}"${(look.color || '') === c ? ' checked' : ''}><span>${c ? '' : '∅'}</span></label>`).join('')}<label class="enq-swatch is-own" title="${esc(T('Une autre couleur'))}"><input type="radio" name="color" value="own"${look.color && !COLORS.includes(look.color) ? ' checked' : ''}><input type="color" name="own" value="${esc(look.color && !COLORS.includes(look.color) ? look.color : '#055dff')}" aria-label="${esc(T('Une autre couleur'))}"></label></div></fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Icône'))}</legend><div class="enq-icons">${['', ...ICONS].map(ic => `<label class="enq-iconpick"><input type="radio" name="icon" value="${esc(ic)}"${(look.icon || '') === ic ? ' checked' : ''}><span>${ic ? esc(ic) : '∅'}</span></label>`).join('')}</div><label>${esc(T('ou une autre'))} <input name="icon_own" maxlength="8" value="${esc(look.icon && !ICONS.includes(look.icon) ? look.icon : '')}"></label></fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Image de couverture'))}</legend>${imgs.length ? `<div class="enq-covers"><label class="enq-coverpick"><input type="radio" name="cover" value="0"${look.cover ? '' : ' checked'}><span>∅ ${esc(T('Aucune'))}</span></label>${imgs.map(m => `<label class="enq-coverpick"><input type="radio" name="cover" value="${Number(m.id)}"${Number(look.cover) === Number(m.id) ? ' checked' : ''}><img src="media/${encodeURIComponent(m.thumbnail || m.filename)}" alt="${esc(m.title || '')}"></label>`).join('')}</div>` : `<p class="muted">${esc(T('Ajoute une image dans les pièces de l’enquête pour en faire la couverture.'))}</p>`}</fieldset>
            <fieldset class="enq-look-f"><legend>${esc(T('Espacement'))}</legend><div class="enq-check-list is-row">${[['', 'Normal'], ['compact', 'Compacte'], ['airy', 'Aérée']].map(([v, l]) => `<label class="radio-line"><input type="radio" name="density" value="${v}"${(look.density || '') === v ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div></fieldset>`, {withDefault: true});
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target, cv = f.querySelector('[name=color]:checked')?.value || '';
            const next = {color: cv === 'own' ? f.own.value : cv, icon: (f.icon_own.value.trim() || f.querySelector('[name=icon]:checked')?.value || '').slice(0, 8), cover: Number(f.querySelector('[name=cover]:checked')?.value) || 0, density: f.querySelector('[name=density]:checked')?.value || ''};
            alsoDefault(dlg, 'look', {...next, cover: 0}); dlg.close();
            await save(p => { p.look = next; }, T('Apparence changée'));
        });
    }
    function openStatusesDialog() {
        let rows = clone(E().statuses);
        const rowHtml = (s, i) => `<div class="enq-st-row" data-i="${i}"><input name="icon" maxlength="8" value="${esc(s.icon || '')}" placeholder="•" aria-label="${esc(T('Icône'))}" class="enq-st-ic"><input name="name" maxlength="60" value="${esc(s.name)}" aria-label="${esc(T('Nom'))}" required><input type="color" name="color" value="${esc(s.color || '#8a8f99')}" aria-label="${esc(T('Couleur'))}"><label class="checkbox-line enq-st-nocol"><input type="checkbox" name="nocolor"${s.color ? '' : ' checked'}> ${esc(T('sans'))}</label><select name="base" aria-label="${esc(T('Compte comme'))}">${BASES.map(([b, l]) => `<option value="${b}"${s.base === b ? ' selected' : ''}>${esc(T('compte comme « {s} »', {s: T(l)}))}</option>`).join('')}</select><span class="enq-st-acts"><button type="button" class="icon-button small" data-st-up="${i}" aria-label="${esc(T('Plus haut'))}">↑</button><button type="button" class="icon-button small" data-st-down="${i}" aria-label="${esc(T('Plus bas'))}">↓</button><button type="button" class="icon-button small" data-st-del="${i}" aria-label="${esc(T('Retirer'))}">×</button></span></div>`;
        const dlg = dialog('enq-st-dlg', T('PISTES'), `🏷 ${T('États des pistes')}`, `<p class="muted">${esc(T('Chaque état devient une colonne de la vue « Colonnes ». « Compte comme » sert à l’avancement et au rapport.'))}</p><div class="enq-st-list"></div><div class="page-actions"><button type="button" class="button small secondary" data-st-add>＋ ${esc(T('Un état'))}</button><button type="button" class="button small secondary" data-st-reset>↺ ${esc(T('Les états de départ'))}</button></div>`, {withDefault: true});
        const list = dlg.querySelector('.enq-st-list');
        const read = () => [...list.querySelectorAll('.enq-st-row')].map((r, i) => ({key: rows[i].key, icon: r.querySelector('[name=icon]').value.trim(), name: r.querySelector('[name=name]').value.trim(), color: r.querySelector('[name=nocolor]').checked ? '' : r.querySelector('[name=color]').value, base: r.querySelector('[name=base]').value}));
        const draw = () => { list.innerHTML = rows.map(rowHtml).join(''); };
        draw();
        dlg.addEventListener('click', ev => {
            const b = ev.target.closest('button'); if (!b) return;
            if (b.dataset.stAdd !== undefined) { rows = read(); rows.push({key: uid('s_'), name: T('Nouvel état'), base: 'to_explore', color: '', icon: ''}); draw(); }
            else if (b.dataset.stReset !== undefined) { rows = clone(DEF_STATUSES); draw(); }
            else if (b.dataset.stDel !== undefined) { rows = read(); if (rows.length > 1) rows.splice(Number(b.dataset.stDel), 1); draw(); }
            else if (b.dataset.stUp !== undefined || b.dataset.stDown !== undefined) { rows = read(); const i = Number(b.dataset.stUp ?? b.dataset.stDown), j = i + (b.dataset.stUp !== undefined ? -1 : 1); if (j >= 0 && j < rows.length) [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); }
        });
        list.addEventListener('input', ev => { if (ev.target.name === 'color') { const nc = ev.target.closest('.enq-st-row').querySelector('[name=nocolor]'); nc.checked = false; } });
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const st = read().map(s => ({...s, name: s.name || T('État')}));
            alsoDefault(dlg, 'statuses', st); dlg.close();
            await save(p => { p.statuses = st; }, T('États des pistes changés'));
        });
    }
    function openFieldSelDialog() {
        const e = E();
        const dlg = dialog('enq-fsel-dlg', T('PISTES'), `📋 ${T('Champs des pistes')}`, `<p class="muted">${esc(T('Les champs en plus, montrés sur chaque piste et dans le tableau.'))}</p><div class="enq-check-list">${FIELDS.map(([k, ic, l]) => `<label class="checkbox-line"><input type="checkbox" name="f" value="${k}"${e.fields.includes(k) ? ' checked' : ''}> ${ic} ${esc(T(l))}</label>`).join('')}</div>`, {withDefault: true});
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const on = FKEYS.filter(k => ev.target.querySelector(`[name=f][value="${k}"]`).checked);
            alsoDefault(dlg, 'fields', on); dlg.close();
            await save(p => { p.fields = on; }, T('Champs des pistes changés'));
        });
    }
    /* 🖨 les blocs du rapport : lesquels, dans quel ordre */
    const RPT_EXTRA = ['progress'];
    function printChoices(perso, keys) {
        const e = eff(perso), all = [...keys, ...RPT_EXTRA, ...e.custom.map(c => c.id)];
        const pageOrder = e.layout.order.filter(k => all.includes(k)).concat(all.filter(k => !e.layout.order.includes(k)));
        const pr = e.print, order0 = pr && Array.isArray(pr.order) ? pr.order.filter(k => all.includes(k)) : pageOrder;
        const order = [...order0, ...pageOrder.filter(k => !order0.includes(k))];
        const off = pr && Array.isArray(pr.off) ? pr.off : order.filter(k => e.layout.hidden.includes(k) || k === 'persons');
        return order.filter(k => k !== 'persons').map(k => ({key: k, label: blockLabel(e, k), checked: !off.includes(k)}));
    }
    const printBlocks = (perso, keys) => printChoices(perso, keys).filter(x => x.checked).map(x => x.key);
    function openPrintBlocksDialog() {
        let rows = printChoices(cur.perso, ['question', 'known', 'documents', 'journal', 'negatives', 'pieces', 'conclusion']);
        const dlg = dialog('enq-pr-dlg', T('RAPPORT'), `🖨 ${T('Blocs du rapport')}`, `<p class="muted">${esc(T('Les blocs imprimés ou exportés, dans cet ordre.'))}</p><ol class="enq-pr-list" data-dnd-off data-ord-off></ol>`);
        const list = dlg.querySelector('.enq-pr-list');
        const read = () => [...list.querySelectorAll('li')].map(li => ({key: li.dataset.k, label: rows.find(r => r.key === li.dataset.k).label, checked: li.querySelector('input').checked}));
        const draw = () => { list.innerHTML = rows.map((r, i) => `<li data-k="${esc(r.key)}"><label class="checkbox-line"><input type="checkbox"${r.checked ? ' checked' : ''}> ${esc(r.label)}</label><span><button type="button" class="icon-button small" data-pr-up="${i}" aria-label="${esc(T('Plus haut'))}">↑</button><button type="button" class="icon-button small" data-pr-down="${i}" aria-label="${esc(T('Plus bas'))}">↓</button></span></li>`).join(''); };
        draw();
        list.addEventListener('click', ev => { const b = ev.target.closest('[data-pr-up],[data-pr-down]'); if (!b) return; rows = read(); const i = Number(b.dataset.prUp ?? b.dataset.prDown), j = i + (b.dataset.prUp !== undefined ? -1 : 1); if (j >= 0 && j < rows.length) [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); });
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); rows = read(); dlg.close();
            await save(p => { p.print = {order: rows.map(r => r.key), off: rows.filter(r => !r.checked).map(r => r.key)}; }, T('Blocs du rapport choisis'));
        });
    }
    /** ⭐ ce rangement pour les nouvelles enquêtes (les cadres sans leur contenu) ; ↶ Annuler */
    function asDefault() {
        const e = E(), d = {layout: e.layout, custom: e.custom.map(c => ({id: c.id, title: c.title, icon: c.icon, kind: c.kind, text: '', items: []})), statuses: e.statuses, fields: e.fields, buttonsOff: e.buttonsOff, look: {...e.look, cover: 0}};
        const act = () => lsSet(KEY, clone(d));
        if (A().undoLocalChange) A().undoLocalChange(T('Les nouvelles enquêtes auront cette page'), [KEY], act, () => cur.ctx?.reload?.());
        else { act(); toast(T('Les nouvelles enquêtes auront cette page')); }
    }
    async function resetLayout() {
        await save(p => { ['layout', 'custom', 'statuses', 'fields', 'buttonsOff', 'look', 'print'].forEach(k => { delete p[k]; }); p.layout = {order: [...BKEYS], hidden: OFF0.slice(), widths: {}, folded: []}; }, T('Page remise comme au départ'));
    }
    /* 🗂 mes modèles */
    const models = () => (Array.isArray(lsGet(MKEY, [])) ? lsGet(MKEY, []) : []).filter(m => m && m.id && m.name);
    function openSaveModelDialog() {
        const e = E(), inv = cur.ctx?.inv || {}, items = cur.data?.items || [];
        const dlg = dialog('enq-model-dlg', T('MODÈLES D’ENQUÊTE'), `🗂 ${T('Enregistrer comme modèle')}`, `<div class="form-grid"><label class="span-2">${esc(T('Nom du modèle'))}<input name="name" maxlength="80" required value="${esc(inv.title || '')}"></label><label>${esc(T('Icône'))}<input name="icon" maxlength="8" value="${esc(e.look.icon || '🧩')}"></label></div><div class="enq-check-list"><label class="checkbox-line"><input type="checkbox" checked disabled> ${esc(T('Les blocs, les cadres à toi, les états et les champs des pistes, les boutons, l’apparence'))}</label><label class="checkbox-line"><input type="checkbox" name="question"${inv.question ? ' checked' : ''}> ${esc(T('La question'))}</label><label class="checkbox-line"><input type="checkbox" name="items"${items.length ? ' checked' : ''}> ${esc(T('Les pistes ({n}), sans leurs notes', {n: items.length}))}</label><label class="checkbox-line"><input type="checkbox" name="content"> ${esc(T('Le contenu des cadres à toi'))}</label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, name = f.name.value.trim();
            if (!name) { toast(T('Donne un nom au modèle.'), 'error'); return; }
            const m = {id: uid('m_'), name: name.slice(0, 80), icon: f.icon.value.trim().slice(0, 8) || '🧩', question: f.question.checked ? String(inv.question || '') : '',
                items: f.items.checked ? items.map(it => [it.kind, it.title, ['to_explore_priority', 'to_explore'].includes(it.status) ? it.status : 'to_explore', it.url || '']) : [],
                perso: {layout: e.layout, custom: e.custom.map(c => (f.content.checked ? clone(c) : {id: c.id, title: c.title, icon: c.icon, kind: c.kind, text: '', items: []})), statuses: e.statuses, fields: e.fields, buttonsOff: e.buttonsOff, look: {...e.look, cover: 0}}};
            dlg.close();
            const act = () => lsSet(MKEY, [...models(), m]);
            if (A().undoLocalChange) A().undoLocalChange(T('Modèle « {n} » enregistré : « 🗂 Depuis un modèle… »', {n: m.name}), [MKEY], act); else { act(); toast(T('Modèle « {n} » enregistré', {n: m.name})); }
        });
    }
    const modelTemplates = () => models().map(m => ({key: 'm:' + m.id, model: m.id, icon: m.icon || '🧩', name: m.name, hint: [T('mon modèle'), m.items?.length ? T('{n} pistes préparées', {n: m.items.length}) : '', T('{n} blocs', {n: eff(m.perso).layout.order.filter(k => !eff(m.perso).layout.hidden.includes(k)).length})].filter(Boolean).join(' · '), title: '', question: m.question || '', known: '', items: Array.isArray(m.items) ? m.items : [], perso: m.perso || {}}));
    async function renameModel(id) {
        const m = models().find(x => x.id === id); if (!m) return;
        const name = A().askText ? await A().askText({title: T('Renommer le modèle'), label: T('Nom du modèle'), value: m.name}) : window.prompt(T('Nom du modèle'), m.name);
        const n = String(name ?? '').trim(); if (!n || n === m.name) return;
        const act = () => lsSet(MKEY, models().map(x => (x.id === id ? {...x, name: n.slice(0, 80)} : x)));
        if (A().undoLocalChange) A().undoLocalChange(T('Modèle renommé'), [MKEY], act); else act();
    }
    function deleteModel(id, after) {
        const m = models().find(x => x.id === id); if (!m) return;
        const act = () => lsSet(MKEY, models().filter(x => x.id !== id));
        if (A().undoLocalChange) A().undoLocalChange(T('Modèle « {n} » supprimé', {n: m.name}), [MKEY], act, () => after?.()); else act();
    }

    /* ═════════ les gestes sur la page ═════════ */
    function bind(page, ctx) {
        const id = cur.id, ro = kiosk(), e = () => E();
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button, [data-enq-org]'); if (!t || !page.contains(t)) return;
            const d = t.dataset;
            if (d.enqCote !== undefined) { ev.preventDefault(); ev.stopPropagation(); return coteMenu(t); }
            if (d.enqPlace) { const s = A().state; s.listType = 'places'; return A().setModule?.('listes'); }
            if (d.enqDocf !== undefined) { cur.docFilter = d.enqDocf; const blk = page.querySelector('[data-enq-sum="documents"] .enq-sum-body'); if (blk) { blk.innerHTML = docsHtml(e(), ctx.inv.documents, ro); resolveCotes(blk); } return; }
            if (d.enqJview) { setPref('pistesView', d.enqJview); return ctx.reload(); }
            if (d.enqTsort) { const s = cur.tsort || {k: 'created', dir: 1}; cur.tsort = {k: d.enqTsort, dir: s.k === d.enqTsort ? -s.dir : 1}; const jb = page.querySelector('[data-enq-blk="journal"]'); renderJView(jb, e(), ctx.data); resolveCotes(jb); return; }
            if (d.enqFilters !== undefined) return filtersMenu(t, page, ctx);
            if (ro) return;
            if (d.enqOrg !== undefined) { t.closest('details')?.removeAttribute('open'); if (editing.has(id)) editing.delete(id); else editing.add(id); return ctx.reload(); }
            if (d.enqAdd !== undefined) return openLibrary();
            if (d.enqButtons !== undefined) return openButtonsDialog();
            if (d.enqLook !== undefined) return openLookDialog();
            if (d.enqStatuses !== undefined) return openStatusesDialog();
            if (d.enqFieldsel !== undefined) return openFieldSelDialog();
            if (d.enqPrintBlocks !== undefined) { t.closest('details')?.removeAttribute('open'); return openPrintBlocksDialog(); }
            if (d.enqAsdefault !== undefined) return asDefault();
            if (d.enqSavemodel !== undefined) return openSaveModelDialog();
            if (d.enqReset !== undefined) return resetLayout();
            if (d.enqBup || d.enqBdown) { const k = d.enqBup || d.enqBdown, up = !!d.enqBup; return save(p => { const L = own(p, 'layout'), vis = L.order.filter(x => !L.hidden.includes(x)); const i = vis.indexOf(k), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= vis.length) return; const other = vis[j], a = L.order.indexOf(k), b = L.order.indexOf(other); [L.order[a], L.order[b]] = [L.order[b], L.order[a]]; }, T('Bloc « {b} » déplacé', {b: blockLabel(e(), k)})); }
            if (d.enqBw) { const [k, w] = d.enqBw.split(':'); return save(p => { own(p, 'layout').widths[k] = w; }, T('Largeur de « {b} » : {w}', {b: blockLabel(e(), k), w: WIDTHS.find(x => x[0] === w)?.[1] || w})); }
            if (d.enqBhide) { const k = d.enqBhide; return save(p => { const L = own(p, 'layout'); if (!L.hidden.includes(k)) L.hidden.push(k); }, T('Bloc « {b} » caché : « ＋ Ajouter un bloc » pour le remettre', {b: blockLabel(e(), k)})); }
            if (d.enqBfold) { const k = d.enqBfold; return save(p => { const L = own(p, 'layout'); L.folded = L.folded.includes(k) ? L.folded.filter(x => x !== k) : [...L.folded, k]; }, '', {quiet: true}); }
            if (d.enqCedit) return openCustomDialog(d.enqCedit);
            if (d.enqText) { const f = d.enqText, host = t.closest('.enq-sum')?.querySelector('.enq-sum-body'); return openEditor(host, {value: ctx.inv[f] || '', rich: f === 'known_facts', label: f, save: v => saveText(f, v)}); }
            if (d.enqCtext) { const k = d.enqCtext, c = e().custom.find(x => x.id === k), host = page.querySelector(`[data-enq-cbody="${CSS.escape(k)}"]`); return openEditor(host, {value: c?.text || '', rich: true, label: c?.title || '', save: v => save(p => { const x = custOf(p, k); if (x) x.text = v.slice(0, 60000); }, T('Cadre « {t} » enregistré', {t: c?.title || ''}))}); }
            if (d.enqCiDel !== undefined) { const k = t.closest('[data-enq-cbody]').dataset.enqCbody, i = Number(d.enqCiDel); return save(p => { const x = custOf(p, k); if (x && Array.isArray(x.items)) x.items.splice(i, 1); }, T('Ligne retirée')); }
            if (d.enqDocPiste) { const line = docLines(ctx.inv.documents).find(l => hash(l) === d.enqDocPiste); if (!line) return; const u = cleanUrl(docUrl(line)); return addPiste({kind: u ? 'link' : 'document', title: docTitle(line), url: u, cote: cotesIn(line)[0] || '', docKey: d.enqDocPiste}); }
            if (d.enqDocSource) return docToSource(d.enqDocSource);
            if (d.enqFields) { const it = (ctx.data.items || []).find(x => Number(x.id) === Number(d.enqFields)); if (it) openFieldsDialog(id, it, ctx.reload); return; }
        });
        page.addEventListener('change', async ev => {
            const t = ev.target;
            if (t.matches('[data-enq-doc-state]') && !ro) { const k = t.dataset.enqDocState, v = t.value; const li = t.closest('[data-enq-doc]'); if (li) { li.className = `enq-doc is-${v}`; li.dataset.state = v; } return save(p => { p.docs = obj(p.docs); p.docs[k] = {...obj(p.docs[k]), s: v}; }, T('Document : {s}', {s: T(DOC_STATES.find(x => x[0] === v)?.[2] || v)}), {redraw: false}).then(() => repaintProgress(page, ctx)); }
            if (t.matches('[data-enq-ci-done]') && !ro) { const k = t.closest('[data-enq-cbody]').dataset.enqCbody, i = Number(t.dataset.enqCiDone), on = t.checked; t.closest('li')?.classList.toggle('is-done', on); return save(p => { const x = custOf(p, k); if (x?.items?.[i]) x.items[i].done = on; }, '', {quiet: true, redraw: false}); }
            if (t.matches('[data-enq-jst]')) { cur.filter = {...(cur.filter || {}), st: t.value}; const jb = page.querySelector('[data-enq-blk="journal"]'); renderJView(jb, e(), ctx.data); applyListFilter(jb, e(), ctx.data); resolveCotes(jb); }
        });
        page.addEventListener('input', ev => {
            const t = ev.target; if (!t.matches('[data-enq-jq]')) return;
            clearTimeout(t._t); t._t = setTimeout(() => { cur.filter = {...(cur.filter || {}), q: t.value.trim()}; const jb = page.querySelector('[data-enq-blk="journal"]'); renderJView(jb, e(), ctx.data); applyListFilter(jb, e(), ctx.data); }, 150);
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-enq-ci-add]'); if (!f || ro) return; ev.preventDefault();
            const k = f.closest('[data-enq-cbody]').dataset.enqCbody, txt = f.t.value.trim(), amount = f.amount ? f.amount.value.trim() : '';
            if (!txt) return;
            save(p => { const x = custOf(p, k); if (!x) return; x.items = Array.isArray(x.items) ? x.items : []; x.items.push(amount ? {t: txt.slice(0, 300), amount: amount.slice(0, 20)} : {t: txt.slice(0, 300)}); }, T('Ligne ajoutée'));
        });
        if (ro) return;
        /* glisser un bloc (en rangeant) */
        const grid = page.querySelector('[data-enq-grid]'); if (!grid) return;
        let dragged = null;
        grid.addEventListener('pointerdown', ev => { const g = ev.target.closest('.enq-grip'); const b = g?.closest('.enq-blk'); if (b && page.classList.contains('enq-editing')) b.draggable = true; });
        grid.addEventListener('pointerup', () => { if (!dragged) grid.querySelectorAll('.enq-blk[draggable="true"]').forEach(b => { b.draggable = false; }); });
        grid.addEventListener('dragstart', ev => { const b = ev.target.closest?.('.enq-blk[draggable="true"]'); if (!b) return; dragged = b; b.classList.add('is-dragging'); ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/enq-blk', b.dataset.enqBlk); } catch (_) {} });
        grid.addEventListener('dragover', ev => { if (!dragged) return; ev.preventDefault(); const over = ev.target.closest('.enq-blk'); if (!over || over === dragged) return; const r = over.getBoundingClientRect(); const after = (ev.clientY - r.top) > r.height / 2 || (ev.clientX - r.left) > r.width * 0.66; over[after ? 'after' : 'before'](dragged); });
        grid.addEventListener('dragend', () => {
            if (!dragged) return; dragged.classList.remove('is-dragging'); dragged.draggable = false; const k = dragged.dataset.enqBlk; dragged = null;
            const seen = [...grid.querySelectorAll(':scope > .enq-blk')].map(b => b.dataset.enqBlk);
            save(p => { const L = own(p, 'layout'); L.order = [...seen, ...L.order.filter(x => !seen.includes(x))]; }, T('Bloc « {b} » déplacé', {b: blockLabel(e(), k)}));
        });
    }
    function repaintProgress(page, ctx) {
        const box = page.querySelector('[data-enq-blk="progress"] .enq-prog'); if (!box) return;
        box.outerHTML = progressHtml(E(), ctx.data.items || [], ctx.inv.documents, ctx.ex?.elapsed || 0);
        const docs = page.querySelector('[data-enq-sum="documents"] .enq-sum-body'); if (docs && docs.querySelector('.enq-doc-filter')) { docs.innerHTML = docsHtml(E(), ctx.inv.documents, kiosk()); resolveCotes(docs); }
    }
    function filtersMenu(btn, page, ctx) {
        const e = E(), f = cur.filter || {}, items = e.filters.map((x, i) => ({icon: '🔖', label: x.name, run: () => { cur.filter = {q: x.q || '', st: x.st || ''}; ctx.reload(); }}));
        if (!kiosk()) {
            if (f.q || f.st) items.push('-', {icon: '💾', label: T('Garder ce filtre…'), run: async () => { const name = A().askText ? await A().askText({title: T('Garder ce filtre'), label: T('Nom du filtre'), value: f.q || T(e.statuses.find(s => s.key === f.st)?.name || '')}) : window.prompt(T('Nom du filtre'), f.q || ''); const n = String(name ?? '').trim(); if (!n) return; save(p => { p.filters = Array.isArray(p.filters) ? p.filters : []; p.filters.push({name: n.slice(0, 60), q: f.q || '', st: f.st || ''}); }, T('Filtre « {n} » gardé', {n})); }});
            if (e.filters.length) items.push('-', ...e.filters.map((x, i) => ({icon: '🗑', label: T('Retirer « {n} »', {n: x.name}), danger: true, run: () => save(p => { p.filters.splice(i, 1); }, T('Filtre « {n} » retiré', {n: x.name}))})));
        }
        if (f.q || f.st) items.push('-', {icon: '✕', label: T('Tout montrer'), run: () => { cur.filter = {}; ctx.reload(); }});
        if (!items.length) items.push({icon: 'ℹ️', label: T('Choisis un état ou écris un mot, puis « Garder ce filtre… »'), run: () => {}});
        UI().menuAt?.(btn, items, {title: T('Mes filtres')});
    }

    /* ═════════ le rapport (app-enquetes.js reportHtml) ═════════ */
    const reportText = t => rich(t, {plain: true});
    function reportDocs(text, perso) {
        const e = eff(perso);
        return `<ul>${docLines(text).map(l => { const s = DOC_STATES.find(x => x[0] === (docState(e, l).s || 'todo')); return `<li>${rich(l, {plain: true}).replace(/^<div class="enq-rt"><p>|<\/p><\/div>$/g, '')} <small>(${esc(T(s[2]))})</small></li>`; }).join('')}</ul>`;
    }
    const statusWord = (perso, it) => { const e = eff(perso); if (isDefaultStatuses(e.statuses)) return ''; const s = statusOf(e, it); return s ? T(s.name) : ''; };
    function reportBlock(perso, key, {d, ex}) {
        const e = eff(perso);
        if (key === 'progress') return `<h2>${esc(T('Avancement'))}</h2>${progressHtml(e, d.items || [], d.investigation?.documents, ex?.elapsed || 0, true)}`;
        const c = e.custom.find(x => x.id === key); if (!c) return '';
        if (c.kind === 'text') return c.text ? `<h2>${esc(c.icon || '')} ${esc(c.title)}</h2>${reportText(c.text)}` : '';
        const items = Array.isArray(c.items) ? c.items : []; if (!items.length) return '';
        const total = items.reduce((s, x) => s + num(x.amount), 0);
        return `<h2>${esc(c.icon || '')} ${esc(c.title)}</h2><ul>${items.map(x => `<li>${c.kind === 'budget' ? '' : x.done ? '☑ ' : '☐ '}${esc(x.t)}${c.kind === 'budget' ? ` — ${esc(money(num(x.amount)))}` : ''}</li>`).join('')}</ul>${c.kind === 'budget' ? `<p><b>${esc(T('Total'))} : ${esc(money(total))}</b></p>` : ''}`;
    }
    const reportCss = '.enq-rt p{margin:3pt 0}.enq-rt ul,.enq-rt ol{margin:3pt 0 3pt 16pt;padding:0}.enq-prog-nums{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:6pt 14pt}';

    ext.enqPerso = {prepare, paint, kanbanCols, colOfItem: it => colOfItem(it), setItemCol, itemMenu, rich, cleanUrl, cotesIn, printChoices, printBlocks, reportText, reportDocs, reportBlock, reportCss, statusWord,
        modelTemplates, renameModel, deleteModel, models, eff, defaults, KEY, MKEY};
})();
