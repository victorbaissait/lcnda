/* LCNDA — 🔤 La liste commune des polices (une seule, pour toute l'app) et le sélecteur de police commun.
 *  La liste réunit toutes celles qu'avaient les outils (réglages d'apparence, « Choisir une police » de app-ui.js, Keynote,
 *  Mise en page, Livrets, Traitement de texte, Tableaux, Trésors, Horloges, Accessibilité, mode simple…), dédoublonnées et rangées
 *  par familles (Avec empattement, Sans empattement, Écriture, Machine à écrire, Décoratives, Accessibilité), avec les deux
 *  polices EMBARQUÉES (Atkinson Hyperlegible « Très lisible » et OpenDyslexic, assets/fonts/, licence SIL OFL).
 *  En plus : « Mes polices » (celles qu'on a ajoutées dans n'importe quel outil : genealogie-layout-fonts — Keynote et Mise en page
 *  — et les listes de polices des Tableaux), les favorites ★ (genealogie-polices-favorites), les récentes (genealogie-recent-fonts),
 *  les polices de l'ordinateur (queryLocalFonts, sur demande : « 💻 Voir les polices de mon ordinateur ») et « Autre police… » à taper.
 *  Rien n'est téléchargé d'Internet.
 * API : window.LCNDA_FONTS = {
 *   LIST : [[clé, nom, pile CSS, famille]] (la 1re : '' = « celle de l'app / comme au-dessus ») — les 17 clés d'avant restent ;
 *   GROUPS : [[famille, nom]] ;
 *   stack(clé) → pile CSS ('' si inconnue ; « local:Nom » = une police de l'ordinateur ou ajoutée) ;
 *   label(clé) ; clean(nom) ; nameOf(clé) → le nom de la police (« Garamond », « Courier New ») ;
 *   options(valeur, {first?, extra?, format?: 'key' | 'name' | 'stack', extraTop?}) → <option>… rangées en <optgroup>,
 *     chaque nom écrit dans sa police ; une valeur déjà gardée, même inconnue, reste choisie ;
 *   all() → toutes les polices proposées (la liste + mes polices) ; count() → leur nombre ;
 *   mine() / addMine(nom) ; favorites() / toggleFavorite(id) ; recents() ; computer(ask) → Promise<[noms]> ;
 *   open({value, format, first, sample, title, top}) → Promise<{value, name, stack, key, label} | null> : la fenêtre commune ;
 *   enhance(select) : ajoute le bouton « Aa… » (la fenêtre) à côté d'un menu de polices (fait tout seul pour les menus faits par options()) ;
 *   ready(clés | piles) → Promise : les polices embarquées demandées sont chargées (avant de dessiner dans un canevas) ;
 *   embedSvg(svg) → Promise<svg> : si le SVG emploie une police embarquée, elle y est mise (@font-face en data:), pour qu'une image
 *     faite de ce SVG (PNG, export, vidéo) la garde — une image SVG ne voit pas les polices de la page }.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

    /* ═════ Les familles et la liste ═════ */
    const GROUPS = [['serif', 'Avec empattement'], ['sans', 'Sans empattement'], ['script', 'Écriture / manuscrite'], ['mono', 'Machine / chasse fixe'], ['deco', 'Décoratives / anciennes'], ['a11y', 'Accessibilité']];
    const FALLBACK = {serif: 'Georgia,serif', sans: 'Arial,sans-serif', script: 'cursive', mono: '"Courier New",monospace', deco: 'Georgia,serif', a11y: 'Verdana,sans-serif'};
    const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-monospace', 'ui-serif', 'ui-sans-serif', 'ui-rounded']);
    // une ligne : [clé, nom, pile] (les polices d'avant, leurs clés gardées) ou un simple nom (clé faite du nom, pile « "Nom", repli »)
    const CAT = {
        serif: [
            ['georgia', 'Georgia', 'Georgia,"Times New Roman",serif'], ['garamond', 'Garamond', 'Garamond,"EB Garamond",Georgia,serif'], 'EB Garamond',
            ['palatino', 'Palatino', '"Palatino Linotype",Palatino,"Book Antiqua",serif'], 'Book Antiqua', ['times', 'Times New Roman', '"Times New Roman",Times,serif'],
            ['didot', 'Didot', 'Didot,"Bodoni MT","Times New Roman",serif'], 'Baskerville', 'Baskerville Old Face', 'Big Caslon', 'Bodoni 72', 'Bodoni MT', 'Bookman Old Style',
            'Cambria', 'Charter', 'Cochin', 'Constantia', 'DejaVu Serif', 'Hoefler Text', 'Iowan Old Style', 'Liberation Serif', 'Noto Serif', 'Perpetua', 'Rockwell', 'Roboto Slab',
            ['g-serif', 'Avec empattement (générique)', 'serif'],
        ],
        sans: [
            ['system', 'Police système', 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'], 'Inter',
            ['arial', 'Arial', 'Arial,Helvetica,sans-serif'], 'Arial Black', 'Arial Narrow', 'Arial Rounded MT Bold', ['helvetica', 'Helvetica', 'Helvetica,Arial,sans-serif'], 'Helvetica Neue',
            ['verdana', 'Verdana', 'Verdana,Geneva,Arial,sans-serif'], ['trebuchet', 'Trebuchet MS', '"Trebuchet MS",Arial,sans-serif'], ['tahoma', 'Tahoma', 'Tahoma,Verdana,sans-serif'],
            'Avenir', 'Avenir Next', 'Calibri', 'Candara', 'Century Gothic', 'Corbel', 'DejaVu Sans', 'Franklin Gothic Medium', 'Futura', 'Geneva', 'Gill Sans', 'Gill Sans MT',
            'Lato', 'Liberation Sans', 'Lucida Grande', 'Lucida Sans', 'Noto Sans', 'Nunito', 'Open Sans', 'Optima', 'Roboto', 'Segoe UI', 'Seravek', 'Skia', 'Ubuntu',
            ['g-sans', 'Sans empattement (générique)', 'sans-serif'],
        ],
        script: [
            ['script', 'Manuscrite', '"Brush Script MT","Segoe Script","Apple Chancery",cursive'], 'Apple Chancery', 'Bradley Hand', 'Chalkboard', 'Chalkboard SE', 'Chalkduster',
            'Lucida Calligraphy', 'Lucida Handwriting', 'Marker Felt', 'Noteworthy', 'Savoye LET', 'Segoe Print', 'Segoe Script', 'Snell Roundhand', 'URW Chancery L', 'Zapfino',
            ['g-cursive', 'Écriture (générique)', 'cursive'],
        ],
        mono: [
            ['courier', 'Machine à écrire', '"Courier New",Courier,monospace'], 'American Typewriter', 'Andale Mono', 'Consolas', 'DejaVu Sans Mono', 'Liberation Mono', 'Menlo', 'Monaco',
            ['g-mono', 'Chasse fixe (générique)', 'monospace'],
        ],
        deco: ['Academy Engraved LET', 'Copperplate', 'Impact', 'Old English Text MT', 'Papyrus'],
        a11y: [
            ['legible', 'Très lisible', '"Atkinson Hyperlegible",Verdana,Tahoma,"DejaVu Sans",sans-serif'], ['dys', 'OpenDyslexic', 'OpenDyslexic,"Comic Sans MS",Verdana,sans-serif'],
            ['comicsans', 'Comic Sans MS', '"Comic Sans MS","Comic Sans","Comic Neue",sans-serif'], 'Luciole', 'Comic Neue',
        ],
    };
    // une clé faite d'un nom : jamais une des clés que des outils gardaient déjà pour autre chose (serif, mono, rounded, baton…)
    const slug = n => fold(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const LIST = [['', 'Celle de l’app', '', '']];
    const TR = new Set(['', 'system', 'courier', 'script', 'legible', 'g-serif', 'g-sans', 'g-cursive', 'g-mono']); // des noms à traduire (les autres sont des noms de polices)
    for (const [g] of GROUPS) for (const x of CAT[g]) LIST.push(Array.isArray(x) ? [x[0], x[1], x[2], g] : [slug(x), x, `"${x}",${FALLBACK[g]}`, g]);
    const firstFam = st => String(st || '').split(',')[0].replace(/["']/g, '').trim();
    const BYKEY = new Map(LIST.map(x => [x[0], x]));
    const nameOfRow = r => (r[0] === 'legible' ? 'Atkinson Hyperlegible' : firstFam(r[2]));
    /** une police connue par son nom (« Palatino Linotype », « palatino », « Très lisible ») */
    const BYNAME = new Map();
    LIST.slice(1).forEach(r => { [nameOfRow(r), r[1], r[0] === 'palatino' ? 'Palatino' : '', r[0] === 'times' ? 'Times' : '', r[0] === 'courier' ? 'Courier' : '', r[0] === 'comicsans' ? 'Comic Sans' : '', r[0] === 'script' ? 'Brush Script' : '', r[0] === 'system' ? 'system-ui' : ''].filter(Boolean).forEach(n => { if (!BYNAME.has(fold(n))) BYNAME.set(fold(n), r); }); });

    /** les polices embarquées : famille → fichiers (graisse, chemin depuis la racine de l'app) */
    const EMBED = {
        'Atkinson Hyperlegible': [[400, 'assets/fonts/atkinson-hyperlegible/atkinson-hyperlegible-latin-400-normal.woff2'], [700, 'assets/fonts/atkinson-hyperlegible/atkinson-hyperlegible-latin-700-normal.woff2']],
        OpenDyslexic: [[400, 'assets/fonts/opendyslexic/opendyslexic-latin-400-normal.woff2'], [700, 'assets/fonts/opendyslexic/opendyslexic-latin-700-normal.woff2']],
    };
    const clean = f => String(f || '').replace(/["'<>\\;{}\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const localStack = n => { n = clean(n); return n ? (GENERIC.has(n) ? n : `"${n}",system-ui,sans-serif`) : ''; };
    const stack = k => { k = String(k || ''); if (!k) return ''; if (k.startsWith('local:')) return localStack(k.slice(6)); return BYKEY.get(k)?.[2] || ''; };
    const rowLabel = r => (TR.has(r[0]) ? i18n(r[1]) : r[1]);
    const label = k => (k && String(k).startsWith('local:') ? String(k).slice(6) : rowLabel(BYKEY.get(k) || LIST[0]));
    const nameOf = k => { k = String(k || ''); if (k.startsWith('local:')) return clean(k.slice(6)); const r = BYKEY.get(k); return r && r[0] ? nameOfRow(r) : ''; };

    /* ═════ Ce qu'on garde : mes polices, favorites, récentes ═════ */
    const MINE_KEY = 'genealogie-layout-fonts';      // « mes polices » : déjà commun à Keynote et à la Mise en page — gardé tel quel
    const FAV_KEY = 'genealogie-polices-favorites';  // ★ les favorites (clés de la liste, ou « local:Nom »)
    const RECENT_KEY = 'genealogie-recent-fonts';    // les récentes (des noms), comme « Choisir une police » d'avant
    const BOARD_KEY = 'genealogie-board-prefs';      // les listes de polices des Tableaux (lues, jamais changées ici)
    const ls = () => { try { return root.localStorage || null; } catch (_) { return null; } };
    const readArr = k => { try { const v = JSON.parse(ls()?.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    const writeArr = (k, a) => { try { ls()?.setItem(k, JSON.stringify(a)); } catch (_) {} };
    const known = n => BYNAME.get(fold(clean(n))) || null;
    /** mes polices : celles qu'on a ajoutées (Keynote, Mise en page, ici) et celles des listes des Tableaux, hors de la liste */
    function mine() {
        let board = [];
        try { const b = JSON.parse(ls()?.getItem(BOARD_KEY) || 'null'); if (Array.isArray(b?.fontLists)) board = b.fontLists.flatMap(l => (Array.isArray(l?.fonts) ? l.fonts : [])); } catch (_) {}
        const seen = new Set(), out = [];
        for (const f of [...readArr(MINE_KEY), ...board]) { const n = clean(typeof f === 'string' ? f : ''); if (!n || GENERIC.has(n) || known(n) || seen.has(fold(n))) continue; seen.add(fold(n)); out.push(n); }
        return out;
    }
    function addMine(n) {
        n = clean(n); if (!n || known(n) || GENERIC.has(n)) return;
        const l = readArr(MINE_KEY).map(clean).filter(Boolean); if (l.some(x => fold(x) === fold(n))) return;
        writeArr(MINE_KEY, [n, ...l].slice(0, 200));
    }
    const favorites = () => readArr(FAV_KEY).filter(x => typeof x === 'string' && x).slice(0, 100);
    function toggleFavorite(id) { id = String(id || ''); if (!id) return false; const f = favorites(), on = !f.includes(id); writeArr(FAV_KEY, on ? [id, ...f].slice(0, 100) : f.filter(x => x !== id)); return on; }
    const recents = () => readArr(RECENT_KEY).filter(x => typeof x === 'string').map(clean).filter(Boolean).slice(0, 8);
    function remember(n) { n = clean(n); if (!n) return; writeArr(RECENT_KEY, [n, ...recents().filter(x => x !== n)].slice(0, 8)); }

    /* ═════ Une police : sa ligne, sa valeur selon l'outil ═════ */
    // format : 'key' (clés de la liste, « local:Nom »), 'name' (le nom de la police), 'stack' (la pile CSS)
    const idOf = r => (r[0] ? r[0] : 'local:' + r[1]);
    const mineRow = n => ['local:' + n, n, localStack(n), 'mine'];
    function valueOf(r, format) {
        if (!r) return '';
        if (format === 'name') return r[0].startsWith('local:') ? r[1] : nameOfRow(r);
        if (format === 'stack') return r[2];
        return r[0];
    }
    const normStack = s => String(s || '').replace(/["'\s]/g, '').toLowerCase();
    /** la ligne d'une valeur gardée (ou null) */
    function rowOf(v, format = 'key') {
        v = String(v ?? ''); if (!v) return LIST[0];
        if (v.startsWith('local:')) { const n = clean(v.slice(6)); return n ? (known(n) && format !== 'key' ? known(n) : mineRow(n)) : null; }
        if (format === 'key') return BYKEY.get(v) || null;
        if (format === 'stack') { const n = normStack(v); const r = LIST.find(x => x[0] && normStack(x[2]) === n); if (r) return r; }
        const n = format === 'stack' || v.includes(',') ? clean(firstFam(v)) : clean(v);
        return known(n) || (n && !GENERIC.has(n) ? mineRow(n) : null);
    }
    /** toutes les polices proposées : la liste (sans la ligne '') et mes polices */
    const all = () => [...LIST.slice(1), ...mine().map(mineRow)];
    const count = () => all().length;

    /** les <option> d'un menu de polices, en familles (chaque nom écrit dans sa police). Une valeur gardée reste choisie. */
    const SAMPLE = 'Jeanne VALOMBRE — 1850';
    const ACT_OTHER = '__lcf:autre', ACT_PC = '__lcf:ordinateur';
    function options(value, {first = 'Celle de l’app', extra = [], format = 'key', extraTop = false, actions = true} = {}) {
        value = String(value ?? '');
        const fmt = format === 'name' || format === 'stack' ? format : 'key';
        let done = false;
        const opt = (v, l, st, k) => { const sel = !done && v === value; if (sel) done = true; return `<option value="${esc(v)}" data-lcf="${fmt}"${k ? ` data-lcf-k="${esc(k)}"` : ''}${sel ? ' selected' : ''}${st ? ` style="font-family:${esc(st)}"` : ''}>${esc(l)}</option>`; };
        // la valeur gardée, écrite autrement que dans la liste (ex. une ancienne pile CSS) : la ligne de sa police garde cette valeur-là
        const cur = value ? rowOf(value, fmt) : null, curVal = r => (cur && r === cur ? value : valueOf(r, fmt));
        const ex = (Array.isArray(extra) ? extra : []).filter(e => Array.isArray(e) && e[0] != null && !(fmt === 'key' && BYKEY.has(e[0])));
        const exHtml = ex.length ? `<optgroup label="${esc(i18n('Les styles de cet outil'))}">${ex.map(([k, l, st]) => opt(String(k), i18n(String(l ?? k)), st || '', '')).join('')}</optgroup>` : '';
        let h = first === null ? '' : opt('', i18n(first), '', '');
        if (extraTop) h += exHtml;
        for (const [g, gl] of GROUPS) h += `<optgroup label="${esc(i18n(gl))}" data-lcf-g="${g}">${LIST.filter(r => r[3] === g).map(r => opt(curVal(r), rowLabel(r), r[2], r[0])).join('')}</optgroup>`;
        const my = mine().map(mineRow);
        if (cur && cur[3] === 'mine' && !my.some(r => fold(r[1]) === fold(cur[1]))) my.push(cur);
        if (my.length) h += `<optgroup label="${esc(i18n('Mes polices'))}" data-lcf-g="mine">${my.map(r => opt(cur && fold(cur[1]) === fold(r[1]) && cur[3] === 'mine' ? value : valueOf(r, fmt), r[1], r[2], r[0])).join('')}</optgroup>`;
        if (!extraTop) h += exHtml;
        if (value && !done) h += `<optgroup label="${esc(i18n('Déjà choisie'))}">${opt(value, value.startsWith('local:') ? value.slice(6) : firstFam(value) || value, fmt === 'stack' ? value : stack(value), '')}</optgroup>`;
        // à la fin : ouvrir la fenêtre commune (« Autre police… » à taper, ou les polices de l'ordinateur) — jamais gardé comme valeur
        if (actions) h += `<optgroup label="${esc(i18n('Plus de polices'))}" data-lcf-g="act"><option value="${ACT_OTHER}" data-lcf="${fmt}" data-lcf-act="other">${esc(i18n('Autre police…'))}</option><option value="${ACT_PC}" data-lcf="${fmt}" data-lcf-act="pc">${esc(i18n('Polices de mon ordinateur…'))}</option></optgroup>`;
        return h;
    }

    /* ═════ Les polices de l'ordinateur ═════ */
    let compCache = null, compState = typeof root.queryLocalFonts === 'function' ? 'prompt' : 'none';
    /** demandé sur un clic : queryLocalFonts est appelé tout de suite (avant tout « await »), sinon le navigateur refuse */
    async function computer(ask = false) {
        if (compCache) return compCache;
        if (compState === 'none') return [];
        let p = null;
        if (ask) p = (async () => root.queryLocalFonts())();
        else { try { const st = (await root.navigator?.permissions?.query({name: 'local-fonts'}))?.state; if (st === 'denied') compState = 'denied'; if (st !== 'granted') return []; p = root.queryLocalFonts(); } catch (_) { return []; } }
        try {
            const l = await Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('lent')), 10000))]), seen = new Map();
            for (const f of l || []) { const n = clean(String(f?.family || '')); if (n && !seen.has(fold(n))) seen.set(fold(n), n); }
            compCache = [...seen.values()].sort((a, b) => a.localeCompare(b, 'fr')); compState = 'granted'; return compCache;
        } catch (e) { compState = e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'error'; return []; }
    }
    /** la police est-elle sur cet ordinateur ? (test de largeur ; les embarquées et les génériques : oui) */
    const existsCache = new Map();
    function exists(n) {
        n = clean(n); if (!n || GENERIC.has(n) || EMBED[n]) return true;
        if (existsCache.has(n)) return existsCache.get(n);
        let ok = true;
        try {
            const c = exists.c || (exists.c = root.document.createElement('canvas').getContext('2d')), t = 'mmmmmmmmmwwwwwwwlli1ÉgQ';
            ok = ['monospace', 'serif', 'sans-serif'].some(b => { c.font = `72px ${b}`; const w0 = c.measureText(t).width; c.font = `72px "${n}", ${b}`; return c.measureText(t).width !== w0; });
        } catch (_) {}
        existsCache.set(n, ok); return ok;
    }

    /* ═════ La fenêtre commune : chercher, familles, aperçu, favorites, récentes, ordinateur, « Autre police… » ═════ */
    function open({value = '', format = 'key', first = null, sample = '', title = 'Choisir une police', top = [], start = ''} = {}) {
        const doc = root.document; if (!doc?.body) return Promise.resolve(null);
        const fmt = format === 'name' || format === 'stack' ? format : 'key';
        return new Promise(resolve => {
            const dlg = doc.createElement('dialog');
            dlg.className = 'modal small-modal ui-fontpick lcf-dlg';
            dlg.setAttribute('aria-label', i18n(title));
            const famOpts = [['', 'Toutes les polices'], ['fav', '★ Favorites'], ['recent', '🕘 Récentes'], ...GROUPS, ['mine', 'Mes polices'], ['pc', '💻 Polices de l’ordinateur']];
            dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(i18n('POLICE'))}</span><h2>${esc(i18n(title))}</h2></div><button type="button" class="icon-button" data-lcf-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
                <div class="ui-fontpick-body"><div class="lcf-bar"><div class="ui-search lcf-search"><span class="ui-search-ico" aria-hidden="true">🔍</span><input type="search" class="ui-search-input lcf-q" data-lcf-q data-ui-done="1" autocomplete="off" spellcheck="false" placeholder="${esc(i18n('Chercher une police…'))}" aria-label="${esc(i18n('Chercher une police…'))}"></div>
                    <select data-lcf-fam aria-label="${esc(i18n('Famille de polices'))}">${famOpts.map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></div>
                    <div class="ui-fontpick-list lcf-list" role="listbox" tabindex="-1" aria-label="${esc(i18n('Les polices'))}" data-lcf-list></div>
                    <div class="lcf-more"><button type="button" class="button small secondary" data-lcf-pc>💻 ${esc(i18n('Voir les polices de mon ordinateur'))}</button><small class="muted" data-lcf-pcmsg></small></div>
                    <div class="lcf-other"><input type="text" data-lcf-other maxlength="80" autocomplete="off" spellcheck="false" placeholder="${esc(i18n('Autre police… (son nom exact)'))}" aria-label="${esc(i18n('Autre police… (son nom exact)'))}"><button type="button" class="button small secondary" data-lcf-use>${esc(i18n('Utiliser'))}</button></div></div>
                <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-lcf-x>${esc(i18n('Annuler'))}</button><button type="submit" class="button" data-lcf-ok data-ui-ok>${esc(i18n('Choisir'))}</button></div></form>`;
            doc.body.appendChild(dlg);
            const $ = s => dlg.querySelector(s), list = $('[data-lcf-list]'), q = $('[data-lcf-q]'), fam = $('[data-lcf-fam]');
            const firstRow = first === null || first === undefined ? null : ['', String(first), '', ''];
            let chosen = rowOf(value, fmt) || null; if (chosen === LIST[0] && !firstRow) chosen = null;
            let comp = compCache || [], answer = null;
            // l'aperçu : un nom fictif de nos familles (l'ancien « Louise Borie » des appels d'avant est remplacé ici seulement)
            const smp = (/^\s*(Louise Borie\b.*)?$/.test(String(sample || '')) ? SAMPLE : String(sample)).slice(0, 40);
            const rowHtml = (r, tag) => {
                const id = idOf(r), on = chosen && idOf(chosen) === id, fav = favorites().includes(id), name = r[0] ? (r[0].startsWith('local:') ? r[1] : nameOfRow(r)) : '';
                const lab = r === firstRow ? i18n(r[1]) : r[0].startsWith('local:') ? r[1] : rowLabel(r), miss = name && !exists(name);
                return `<div class="ui-font lcf-row${on ? ' on' : ''}" role="option" aria-selected="${!!on}" data-lcf-id="${esc(id)}" data-f="${esc(name)}"><span class="lcf-name" style="${r[2] ? `font-family:${esc(r[2])}` : ''}">${esc(lab)}${smp ? ` <i>· ${esc(smp)}</i>` : ''}</span>`
                    + (miss ? `<small class="lcf-miss" title="${esc(i18n('pas sur cet ordinateur'))}"><b aria-hidden="true">⚠ </b><em class="lcf-miss-t">${esc(i18n('pas sur cet ordinateur'))}</em></small>` : '') + (tag ? `<small>${esc(tag)}</small>` : '')
                    + (r === firstRow ? '' : `<button type="button" class="lcf-star${fav ? ' on' : ''}" data-lcf-star="${esc(id)}" aria-pressed="${fav}" title="${esc(i18n(fav ? 'Retirer des favorites' : 'Mettre en favorite'))}" aria-label="${esc(i18n(fav ? 'Retirer des favorites' : 'Mettre en favorite'))}">${fav ? '★' : '☆'}</button>`) + '</div>';
            };
            const byId = new Map();
            const MAX = 400;
            let showAll = false;
            function draw() {
                const s = fold(q.value).trim(), f = fam.value, m = r => !s || fold(r[1]).includes(s) || fold(r[0].startsWith('local:') ? '' : nameOfRow(r)).includes(s);
                byId.clear(); const seen = new Set(), secs = [];
                const add = (title2, rows, tag) => { const ok = rows.filter(r => r && m(r) && !seen.has(idOf(r))); ok.forEach(r => { seen.add(idOf(r)); byId.set(idOf(r), r); }); if (ok.length) secs.push([title2, ok, tag]); };
                const rowByName = n => { n = clean(String(n || '').split(',')[0]); return n ? known(n) || (GENERIC.has(n) ? null : mineRow(n)) : null; };
                const favRows = favorites().map(id => (id.startsWith('local:') ? rowByName(id.slice(6)) : BYKEY.get(id))).filter(Boolean);
                const recRows = recents().map(rowByName).filter(Boolean), myRows = mine().map(mineRow);
                const topRows = (Array.isArray(top) ? top : []).map(rowByName);
                if (!f) {
                    if (firstRow) add('', [firstRow], '');
                    add(i18n('Conseillées'), topRows, i18n('CONSEILLÉE'));
                    add(i18n('★ Favorites'), favRows, '★');
                    add(i18n('🕘 Récentes'), recRows, i18n('RÉCENTE'));
                    for (const [g, gl] of GROUPS) add(i18n(gl), LIST.filter(r => r[3] === g), '');
                    add(i18n('Mes polices'), myRows, i18n('AJOUTÉE'));
                    add(i18n('💻 Polices de l’ordinateur'), comp.map(n => (known(n) ? null : mineRow(n))).filter(Boolean), i18n('ORDINATEUR'));
                } else if (f === 'fav') add(i18n('★ Favorites'), favRows, '★');
                else if (f === 'recent') add(i18n('🕘 Récentes'), recRows, i18n('RÉCENTE'));
                else if (f === 'mine') add(i18n('Mes polices'), myRows, i18n('AJOUTÉE'));
                else if (f === 'pc') add(i18n('💻 Polices de l’ordinateur'), comp.map(n => known(n) || mineRow(n)), i18n('ORDINATEUR'));
                else add(i18n((GROUPS.find(x => x[0] === f) || [])[1] || ''), LIST.filter(r => r[3] === f), '');
                const typed = clean(q.value);
                if (typed && !GENERIC.has(typed) && ![...byId.values()].some(r => fold(r[1]) === fold(typed) || (r[0] && !r[0].startsWith('local:') && fold(nameOfRow(r)) === fold(typed)))) add(i18n('Autre police'), [known(typed) || mineRow(typed)], i18n('TAPÉE'));
                let n = 0, h = '';
                for (const [t2, rows, tag] of secs) {
                    if (!showAll && n >= MAX) break;
                    const part = showAll ? rows : rows.slice(0, MAX - n); n += part.length;
                    h += (t2 ? `<div class="lcf-gh" role="presentation">${esc(t2)}</div>` : '') + part.map(r => rowHtml(r, tag)).join('');
                }
                const total = secs.reduce((a, x) => a + x[1].length, 0);
                if (!showAll && total > n) h += `<button type="button" class="lcf-all" data-lcf-all>${esc(i18n('… encore {n} : tout montrer', {n: total - n}))}</button>`;
                list.innerHTML = h || `<div class="ui-font-empty">${esc(i18n('Aucune police pour « {q} ».', {q: q.value}))}</div>`;
            }
            const mark = el => { if (!el) return; list.querySelectorAll('.lcf-row.on').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-selected', 'false'); }); el.classList.add('on'); el.setAttribute('aria-selected', 'true'); chosen = byId.get(el.dataset.lcfId) || chosen; el.scrollIntoView?.({block: 'nearest'}); };
            const pcMsg = () => {
                const b = $('[data-lcf-pc]'), m = $('[data-lcf-pcmsg]');
                if (compCache) { b.hidden = true; m.textContent = i18n('✓ {n} polices de l’ordinateur dans la liste.', {n: compCache.length}); }
                else if (compState === 'none') { b.hidden = true; m.textContent = i18n('Ce navigateur ne donne pas la liste des polices de l’ordinateur : tape le nom exact d’une police dans « Autre police… ».'); }
                else if (compState === 'denied') m.textContent = i18n('L’accès aux polices de l’ordinateur est refusé (réglages du site dans le navigateur → Polices). Tu peux taper le nom d’une police.');
                else if (compState === 'error') m.textContent = i18n('La liste des polices n’a pas pu être lue. Réessaie.');
                else m.textContent = i18n('Le navigateur te demandera la permission.');
            };
            list.addEventListener('click', e => {
                const st = e.target.closest('[data-lcf-star]');
                if (st) { e.preventDefault(); e.stopPropagation(); const on = toggleFavorite(st.dataset.lcfStar); st.classList.toggle('on', on); st.textContent = on ? '★' : '☆'; st.setAttribute('aria-pressed', String(on)); st.title = st.ariaLabel = i18n(on ? 'Retirer des favorites' : 'Mettre en favorite'); return; }
                if (e.target.closest('[data-lcf-all]')) { showAll = true; draw(); return; }
                const r = e.target.closest('.lcf-row'); if (r) mark(r);
            });
            list.addEventListener('dblclick', e => { if (e.target.closest('.lcf-row') && !e.target.closest('[data-lcf-star]')) $('form').requestSubmit(); });
            let tm = 0;
            q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 60); });
            fam.addEventListener('change', draw);
            q.addEventListener('keydown', e => {
                const els = [...list.querySelectorAll('.lcf-row')], i = els.findIndex(r => r.classList.contains('on'));
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(els[Math.max(0, Math.min(els.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))] || els[0]); }
                else if (e.key === 'Enter') { e.preventDefault(); if (i < 0 && els[0]) mark(els[0]); $('form').requestSubmit(); }
            });
            $('[data-lcf-pc]').addEventListener('click', e => {
                const b = e.currentTarget; b.disabled = true; b.textContent = i18n('Lecture des polices…');
                computer(true).then(c => { comp = c; b.disabled = false; b.textContent = '💻 ' + i18n('Voir les polices de mon ordinateur'); if (c.length) fam.value = fam.value === 'pc' ? 'pc' : ''; pcMsg(); draw(); });
            });
            const useOther = () => { const n = clean($('[data-lcf-other]').value); if (!n) { $('[data-lcf-other]').focus(); return; } chosen = known(n) || mineRow(n); $('form').requestSubmit(); };
            $('[data-lcf-use]').addEventListener('click', useOther);
            $('[data-lcf-other]').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); useOther(); } });
            dlg.addEventListener('click', e => { if (e.target.closest('[data-lcf-x]')) dlg.close(); });
            $('form').addEventListener('submit', e => {
                e.preventDefault();
                if (chosen) {
                    const r = chosen, custom = r[0].startsWith('local:'), n = r === firstRow ? '' : custom ? r[1] : nameOfRow(r);
                    if (custom) addMine(n); if (n) remember(n);
                    answer = {value: r === firstRow ? '' : valueOf(r, fmt), key: r === firstRow ? '' : r[0], name: n, stack: r[2], label: r === firstRow ? i18n(r[1]) : custom ? r[1] : rowLabel(r)};
                }
                dlg.close();
            });
            dlg.addEventListener('close', () => { dlg.remove(); resolve(answer); });
            if (start === 'pc') { fam.value = 'pc'; if (compState === 'prompt' && !compCache) $('[data-lcf-pc]').click(); }
            else if (start === 'other') setTimeout(() => $('[data-lcf-other]')?.focus(), 0);
            draw(); pcMsg();
            if (compState === 'prompt' && !compCache) computer(false).then(c => { if (c.length && dlg.isConnected) { comp = c; pcMsg(); draw(); } });
            if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
            list.querySelector('.lcf-row.on')?.scrollIntoView?.({block: 'nearest'});
            if (start !== 'other') q.focus();
        });
    }

    /* ═════ Le bouton « Aa… » à côté d'un menu de polices ═════ */
    function enhance(sel) {
        if (!sel || sel.tagName !== 'SELECT' || sel.dataset.lcfDone || sel.multiple || sel.hidden) return; // un menu caché (Apparence : son propre bouton « Aa ») : rien
        const o0 = sel.querySelector('option[data-lcf]'), fmt = sel.dataset.lcfFormat || o0?.dataset.lcf || 'key';
        sel.dataset.lcfDone = '1';
        const b = root.document.createElement('button');
        b.type = 'button'; b.className = 'lcf-btn'; b.textContent = 'Aa…';
        b.title = i18n('Chercher une police (aperçu, favorites, polices de l’ordinateur, autre police)'); b.setAttribute('aria-label', b.title);
        b.disabled = sel.disabled;
        const wrap = root.document.createElement('span'); wrap.className = 'lcf-wrap';
        sel.parentNode.insertBefore(wrap, sel); wrap.append(sel, b);
        b.addEventListener('click', () => pickInto(sel, fmt));
        sel._lcfPrev = sel.value;
        // un menu désactivé plus tard : le bouton aussi
        try { new MutationObserver(() => { b.disabled = sel.disabled; }).observe(sel, {attributes: true, attributeFilter: ['disabled']}); } catch (_) {}
    }
    /** la fenêtre commune pour ce menu : la police choisie y est mise (ajoutée au besoin), puis « input » et « change » partent */
    async function pickInto(sel, fmt, start = '') {
        {
            const firstOpt = [...sel.options].find(o => o.value === '');
            const r = await open({value: sel.value, format: fmt, first: firstOpt ? firstOpt.textContent : null, sample: sel.dataset.lcfSample || '', title: sel.dataset.lcfTitle || 'Choisir une police', start});
            sel.focus?.({preventScroll: true});
            if (!r || !sel.isConnected) return;
            let v = r.value;
            if (![...sel.options].some(o => o.value === v)) {
                let g = sel.querySelector('optgroup[data-lcf-g="mine"]');
                if (!g) { g = root.document.createElement('optgroup'); g.label = i18n('Mes polices'); g.dataset.lcfG = 'mine'; sel.appendChild(g); }
                const o = root.document.createElement('option'); o.value = v; o.textContent = r.label; o.dataset.lcf = fmt; if (r.stack) o.style.fontFamily = r.stack; g.appendChild(o);
            }
            if (sel.value === v) return;
            sel.value = v; sel._lcfPrev = v;
            sel.dispatchEvent(new Event('input', {bubbles: true})); sel.dispatchEvent(new Event('change', {bubbles: true}));
        }
    }
    // « Autre police… » / « Polices de mon ordinateur… » choisies dans un menu : la valeur d'avant revient tout de suite
    // (l'outil ne voit rien : l'événement est arrêté avant lui), et la fenêtre commune s'ouvre
    const isAct = v => v === ACT_OTHER || v === ACT_PC;
    function onAct(e) {
        const sel = e.target; if (!sel || sel.tagName !== 'SELECT') return;
        if (!isAct(sel.value)) { if (e.type === 'change') sel._lcfPrev = sel.value; return; }
        e.stopImmediatePropagation();
        if (e.type !== 'change') return;
        const act = sel.value, fmt = sel.querySelector('option[data-lcf]')?.dataset.lcf || 'key';
        const prev = sel._lcfPrev ?? [...sel.options].find(o => o.defaultSelected && !isAct(o.value))?.value ?? '';
        sel.value = [...sel.options].some(o => o.value === prev) ? prev : '';
        pickInto(sel, fmt, act === ACT_PC ? 'pc' : 'other');
    }
    if (root.addEventListener) { root.addEventListener('input', onAct, true); root.addEventListener('change', onAct, true); root.addEventListener('focusin', e => { const t = e.target; if (t?.tagName === 'SELECT' && !isAct(t.value)) t._lcfPrev = t.value; }, true); }

    // les @font-face des polices embarquées, dans la page (comme access.css, qui n'est chargé que si l'Accessibilité sert)
    if (root.document?.head && !root.document.getElementById('lcnda-fonts-css')) {
        const st = root.document.createElement('style'); st.id = 'lcnda-fonts-css';
        st.textContent = Object.entries(EMBED).flatMap(([fam, files]) => files.map(([w, u]) => `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url("${u}") format("woff2")}`)).join('\n');
        root.document.head.appendChild(st);
    }
    // chaque menu fait par options() reçoit tout seul son bouton « Aa… » (aussi dans les outils qui refont leur panneau)
    // une seule recherche par lot de changements (pas une par nœud ajouté : un dessin de 45 000 formes ne doit pas ralentir)
    if (root.document?.documentElement && typeof MutationObserver === 'function') {
        let t0 = 0;
        const scanAll = () => { t0 = 0; root.document.querySelectorAll('select:not([data-lcf-done])').forEach(s => { if (s.dataset.lcfFormat || s.querySelector('option[data-lcf]')) enhance(s); }); };
        new MutationObserver(ms => { if (t0) return; if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && n.namespaceURI === 'http://www.w3.org/1999/xhtml' && !n.classList.contains('lcf-wrap') && (n.tagName === 'SELECT' || n.firstElementChild)))) t0 = setTimeout(scanAll, 0); })
            .observe(root.document.documentElement, {childList: true, subtree: true});
        if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', scanAll); else scanAll();
    }
    const famsIn = s => Object.keys(EMBED).filter(f => String(s || '').includes(f));
    const loaded = new Map();
    /** les polices embarquées employées par ces clés (ou piles CSS, ou SVG) : chargées avant de dessiner dans un canevas */
    async function ready(list) {
        if (!root.document?.fonts?.load) return;
        const txt = (Array.isArray(list) ? list : [list]).map(k => stack(k) || String(k || '')).join(' ');
        await Promise.all(famsIn(txt).flatMap(f => EMBED[f].map(([w]) => { const key = f + w; if (!loaded.has(key)) loaded.set(key, root.document.fonts.load(`${w} 32px "${f}"`, 'Aa').catch(() => [])); return loaded.get(key); })));
    }
    const dataCache = new Map();
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const b64 = buf => { const b = new Uint8Array(buf); let o = ''; for (let i = 0; i < b.length; i += 3) { const n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); o += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '='); } return o; };
    const dataUrl = u => { if (!dataCache.has(u)) dataCache.set(u, (async () => { try { const r = await fetch(u); if (r.ok === false) return ''; return 'data:font/woff2;base64,' + b64(await r.arrayBuffer()); } catch (_) { return ''; } })()); return dataCache.get(u); };
    /** le SVG avec ses polices embarquées dedans (une image SVG ne voit pas les polices de la page) */
    async function embedSvg(svg) {
        svg = String(svg || ''); const fams = famsIn(svg); if (!fams.length || /data-lcnda-fonts/.test(svg) || typeof fetch !== 'function') return svg;
        const css = (await Promise.all(fams.flatMap(f => EMBED[f].map(async ([w, u]) => { const d = await dataUrl(u); return d.startsWith('data:') ? `@font-face{font-family:"${f}";font-style:normal;font-weight:${w};src:url(${d}) format("woff2")}` : ''; })))).join('');
        return css ? svg.replace(/<svg\b[^>]*>/, m => `${m}<style data-lcnda-fonts="1">${css}</style>`) : svg;
    }
    const api = {LIST, GROUPS, EMBED, ACT_OTHER, ACT_PC, stack, label, clean, nameOf, rowOf, valueOf, options, all, count, mine, addMine, favorites, toggleFavorite, recents, remember, computer, exists, open, enhance, ready, embedSvg,
        KEYS: {MINE_KEY, FAV_KEY, RECENT_KEY}};
    root.LCNDA_FONTS = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
