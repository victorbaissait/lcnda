/* LCNDA — 🌐 Mon site web → ✨ « Site avancé », 1re moitié (docs/design/site-web-avance.html, idées 1 à 13 ; serveur :
 * lib/website_avance.php ; script du site publié : assets/js/site-avance-lcnda.js).
 *  1 🧱 grille et colonnes libres (1 à 6 colonnes, largeurs à la souris, espacement, alignement, ce que devient chaque colonne sur téléphone)
 *  2 🧩 blocs avancés : onglets, accordéon, cartes, compte à rebours, avant/après, grande citation, chiffres animés, bandeau d'alerte, haut de page
 *  3 🎨 thèmes tout faits + bouton clair/sombre du visiteur      4 🗂️ modèles de pages (lieu, source, événement, objet, cousinade) + site « Cousinade »
 *  5 🧭 fil d'Ariane et page « Plan du site »                  6 🌳 arbre interactif     7 📅 frise interactive    8 📜 acte image + texte, PDF en pages (pdf.js)
 *  9 👥 mur des descendants      10 🌿 un sous-site par branche     11 🔍 visionneuse plein écran     12 ⚡ images légères     13 🔒 verrou étendu aux pages
 * Jamais de personne vivante, peut-être vivante ou confidentielle : les blocs de la généalogie sont remplis par le serveur (website_privacy).
 * Réglages du site : site.avA (enregistrés avec le site). Rien en consultation (kiosque, invités). Essai : tests/test-site-avance-a.js
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const deNom = x => globalThis.LCNDA_I18N?.de?.(x) ?? `de ${x}`; // « de Jean », « d’Anne »
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const K = () => ext.siteKit;
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return root.LCNDA_I18N ? root.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const roNow = () => !!(root.document && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST));
    const clone = o => JSON.parse(JSON.stringify(o));
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d);
    const nid = p => p + Math.random().toString(36).slice(2, 9);
    const msrc = m => (K()?.mediaSrc ? K().mediaSrc(m) : `media/${encodeURIComponent(m.filename || m.file || '')}`);

    /* ═════ réglages (le serveur revérifie tout : website_avA_clean) ═════ */
    const THEME_KEYS = ['archives', 'carnet', 'moderne', 'campagne', 'nuit', 'contraste'];
    const DEF = () => ({theme: '', toggle: false, crumbs: false, plan: false, lightbox: true, light: {on: false, webp: true, avif: false}, lockMedia: true, parents: {}, locked: [], branches: []});
    function clean(v, pages = []) {
        const d = DEF(), o = v && typeof v === 'object' ? v : {}, ids = new Set(pages.map(p => p.id));
        const ok = x => typeof x === 'string' && /^[a-z0-9-]{1,40}$/.test(x) && (!ids.size || ids.has(x));
        const out = {...d, theme: THEME_KEYS.includes(o.theme) ? o.theme : '', toggle: !!o.toggle, crumbs: !!o.crumbs, plan: !!o.plan, lightbox: o.lightbox === undefined ? true : !!o.lightbox, lockMedia: o.lockMedia === undefined ? true : !!o.lockMedia};
        const l = o.light && typeof o.light === 'object' ? o.light : {}; out.light = {on: !!l.on, webp: l.webp === undefined ? true : !!l.webp, avif: !!l.avif};
        out.parents = Object.fromEntries(Object.entries(o.parents && typeof o.parents === 'object' ? o.parents : {}).filter(([k, p]) => ok(k) && ok(p) && k !== p));
        out.locked = [...new Set((Array.isArray(o.locked) ? o.locked : []).filter(ok))];
        out.branches = (Array.isArray(o.branches) ? o.branches : []).filter(b => b && b.name && Number(b.person) > 0).slice(0, 12).map(b => ({id: /^[a-z0-9-]{1,40}$/.test(b.id || '') ? b.id : nid('b'), name: String(b.name).slice(0, 80), person: Number(b.person), personName: String(b.personName || '').slice(0, 120), primary: hex(b.primary, '#2f4f6f'), accent: hex(b.accent, '#b98b4e')}));
        return out;
    }
    const av = ed => { if (!ed.site.avA) ed.site.avA = DEF(); return ed.site.avA; };

    /* ═════ 🎨 thèmes tout faits ═════ */
    const THEMES = [
        {key: 'archives', icon: '📜', name: 'Archives', hint: 'Papier ancien, petites capitales, photos sépia', t: {primary: '#5a3e1b', accent: '#a8834a', bg: '#f6f0e1', text: '#2e2413', font: 'Georgia', headFont: 'Georgia', radius: 2, size: 17}},
        {key: 'carnet', icon: '📓', name: 'Carnet ancien', hint: 'Lignes de cahier, photos collées', t: {primary: '#2b4a7a', accent: '#c0603a', bg: '#fbfaf4', text: '#25262b', font: 'Georgia', headFont: 'Georgia', radius: 4, size: 17}},
        {key: 'moderne', icon: '◼️', name: 'Moderne', hint: 'Net, bords francs, beaucoup d’air', t: {primary: '#111111', accent: '#055dff', bg: '#ffffff', text: '#111111', font: 'Helvetica Neue', headFont: 'Helvetica Neue', radius: 0, size: 17}},
        {key: 'campagne', icon: '🌾', name: SENS('Campagne', 'countryside'), hint: 'Vert doux, coins ronds', t: {primary: '#3d5a2a', accent: '#c9a227', bg: '#f8f7f1', text: '#28301f', font: 'Georgia', headFont: 'Georgia', radius: 14, size: 17}},
        {key: 'nuit', icon: '🌙', name: 'Nuit', hint: 'Fond sombre, texte clair', t: {primary: '#9db7ff', accent: '#e0b35a', bg: '#15171c', text: '#ecedf0', font: 'Verdana', headFont: 'Georgia', radius: 6, size: 17}},
        {key: 'contraste', icon: '◐', name: 'Grand contraste', hint: 'Très lisible : gros texte, liens soulignés', t: {primary: '#000000', accent: '#b00020', bg: '#ffffff', text: '#000000', font: 'Verdana', headFont: 'Verdana', radius: 0, size: 20}},
    ];
    let info = null, infoP = null, runtime = '';
    const loadInfo = ed => { if (info || infoP) return infoP; infoP = A().api?.('website_render', {blocks: '[]'}).then(r => { info = r?.avA || {themes: {}}; if (ed) ed.pushCss?.(); }).catch(() => { infoP = null; }); return infoP; };
    const loadRuntime = () => { if (runtime) return; fetch(document.querySelector('script[src*="heritage-site-web-avance"]') ? 'assets/js/site-avance-lcnda.js?v=1' : 'assets/js/site-avance-lcnda.js').then(r => (r.ok ? r.text() : '')).then(t => { runtime = t; }).catch(() => {}); };
    /** le CSS du thème choisi, pour l'aperçu (le même que le site publié : lib/website_avance.php) */
    function previewCss(site) { const a = site?.avA; if (!a?.theme) return ''; if (!info) { loadInfo(); return ''; } return `/* 🎨 ${a.theme} */\n${info.themes?.[a.theme] || ''}`; }
    /** ▶ Tester : le script du site publié tourne aussi dans l'aperçu */
    function playJs(site) { if (!runtime) { loadRuntime(); return ''; } const a = site?.avA; return `document.documentElement.setAttribute('data-lc-av',${JSON.stringify(JSON.stringify(TEXTS()))});${a?.lightbox ? "document.documentElement.setAttribute('data-lc-lb','');" : ''}\n${runtime}`; }
    const TEXTS = () => ({zin: i18n('Agrandir'), zout: i18n('Réduire'), reset: i18n('Recentrer'), open: i18n('Déplier'), prev: i18n('Précédente'), next: i18n('Suivante'), close: i18n('Fermer'), dark: i18n('Thème sombre'), light: i18n('Thème clair'), top: i18n('Haut de page'), days: i18n('jours'), hours: i18n('heures'), min: i18n('minutes'), sec: i18n('secondes'), done: i18n('C’est aujourd’hui !'), page: i18n('Page')});

    /* ═════ petites fenêtres ═════ */
    /** une fenêtre de formulaire → les champs (objet), ou null */
    const ask = ({title, body, ok = i18n('Valider'), onOpen = null, read}) => new Promise(resolve => {
        let done = false; const end = v => { if (!done) { done = true; resolve(v); } };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title, submitLabel: ok, wide: true, body: `<div class="sva">${body}</div>`,
            onOpen: d => { d.addEventListener('close', () => setTimeout(() => end(null), 0)); onOpen?.(d); },
            onSubmit: f => { const v = read(f); if (v === false) return false; end(v); return true; }});
    });
    const radios = (name, items, cur) => `<div class="sva-radios">${items.map(([v, l, pc]) => `<label><input type="radio" name="${name}" value="${esc(v)}"${v === cur ? ' checked' : ''}><span><b>${esc(l)}</b>${pc ? `<span class="sva-pc">${esc(pc)}</span>` : ''}</span></label>`).join('')}</div>`;

    /* ═════ 🧩 les blocs ═════ */
    const sec = (name, inner, cls = 'section') => `<section class="${cls}" data-lc-name="${esc(name)}">\n  <div class="conteneur">\n${inner}\n  </div>\n</section>`;
    const gblock = (kind, attrs, name, title) => sec(name, `    <h2>${esc(title)}</h2>\n    <div class="lc-bloc" data-lc-block="${kind}"${Object.entries(attrs).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')} data-lc-name="${esc(name)}"></div>`);
    const gridHtml = (n = 3) => sec('Grille', `    <div class="lc-grille lc-mob-pile" data-lc-name="Grille" style="grid-template-columns: ${Array(n).fill('1fr').join(' ')}; gap: 24px; align-items: start">\n${Array.from({length: n}, (_, i) => `      <div class="lc-col">\n        <h3>Colonne ${i + 1}</h3>\n        <p>Ton texte ici.</p>\n      </div>`).join('\n')}\n    </div>`);
    const askDate = async () => ask({title: i18n('⏳ Compte à rebours'), body: `<label class="sva-f"><span>${esc(i18n('Le grand jour'))}</span><input type="datetime-local" name="d" required value="${new Date(Date.now() + 90 * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}T14:00"></label><label class="sva-f"><span>${esc(i18n('Ce qu’on attend'))}</span><input name="what" maxlength="120" value="${esc(i18n('La cousinade'))}"></label>`, read: f => (f.elements.d.value ? {d: f.elements.d.value, what: f.elements.what.value.trim()} : false)});
    /** 📜 un acte : l'image, sa transcription (une ligne par ligne de l'acte), la cote ; les bandes de l'image suivent les lignes */
    async function askActe() {
        const l = await K().pickImages(false, i18n('L’image de l’acte')); const m = l?.[0]; if (!m) return null;
        if (m.id && (m.transcription == null || m.document_reference == null)) { try { const r = await A().api('media_transcription', {id: m.id}); Object.assign(m, {transcription: r.media?.transcription || '', document_reference: r.media?.document_reference || ''}); } catch (_) { /* sans transcription : on l’écrit */ } }
        return ask({title: i18n('📜 Acte : image et transcription'), ok: i18n('Mettre l’acte'),
            body: `<p class="sva-honest">⚖️ ${esc(i18n('Images d’archives : vérifie que tu as le droit de les montrer en ligne (conditions de réutilisation du service d’archives, mention de la source).'))}</p>
                <label class="checkbox-line"><input type="checkbox" name="rights" required> ${esc(i18n('J’ai vérifié que je peux montrer cette image'))}</label>
                <label class="sva-f"><span>${esc(i18n('Transcription (une ligne de l’acte par ligne)'))}</span><textarea name="tr" rows="8">${esc(m.transcription || '')}</textarea></label>
                <label class="sva-f"><span>${esc(i18n('Source (archives, cote, page)'))}</span><input name="src" maxlength="300" value="${esc(m.document_reference || '')}"></label>
                <details class="sva-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><div class="sva-g2"><label class="sva-f"><span>${esc(i18n('Le texte commence à (% du haut de l’image)'))}</span><input type="number" name="top" min="0" max="90" value="8"></label><label class="sva-f"><span>${esc(i18n('Le texte finit à (% du bas de l’image)'))}</span><input type="number" name="bot" min="0" max="90" value="8"></label></div></details>`,
            read: f => { if (!f.elements.rights.checked) { UI().fail?.(f.elements.rights, i18n('⛔ Coche la case quand tu as vérifié.')); return false; }
                return {m, lines: f.elements.tr.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 200), src: f.elements.src.value.trim(), top: Math.max(0, Math.min(90, Number(f.elements.top.value) || 0)), bot: Math.max(0, Math.min(90, Number(f.elements.bot.value) || 0))}; }});
    }
    function acteHtml(o) {
        const n = Math.max(1, o.lines.length), span = Math.max(1, 100 - o.top - o.bot) / n;
        const lines = (o.lines.length ? o.lines : ['…']).map((t, i) => `        <p data-lc-zone="${(o.top + i * span).toFixed(2)},${span.toFixed(2)}">${esc(t)}</p>`).join('\n');
        return sec('Acte', `    <h2>${esc(o.m.title || 'Acte')}</h2>\n    <div class="lc-acte" data-lc-name="Acte">\n      <figure class="lc-acte-image"><img src="${esc(msrc(o.m))}" alt="${esc(o.m.title || '')}"></figure>\n      <div class="lc-acte-texte">\n${lines}\n      </div>\n${o.src ? `      <p class="lc-acte-source">${esc(o.src)}</p>\n` : ''}    </div>`);
    }
    /** 📄 un PDF de tes médias : ses pages dessinées ici (pdf.js, livré avec l'app, Apache-2.0), gardées dans le site */
    let pdfjsP = null;
    const loadPdf = () => { if (!pdfjsP) { pdfjsP = (async () => { const m = await import(new URL('assets/vendor/pdfjs/pdf.min.mjs?v=1', location.href).href); m.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdfjs/pdf.worker.min.mjs?v=1', location.href).href; return ext.clearPdf?.(m) || m; })(); pdfjsP.catch(() => { pdfjsP = null; }); } return pdfjsP; };
    async function renderPdf(url, max = 30) {
        const lib = await loadPdf(), doc = await lib.getDocument({url, isEvalSupported: false}).promise, out = [];
        for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
            const pg = await doc.getPage(i), v0 = pg.getViewport({scale: 1}), vp = pg.getViewport({scale: Math.min(2.5, 1200 / v0.width)});
            const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
            const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
            await pg.render({canvasContext: cx, viewport: vp}).promise; out.push(c.toDataURL('image/jpeg', 0.8));
        }
        return {pages: out, total: doc.numPages};
    }
    async function askPdf(ed) {
        const r = await (root.LCNDA_PICKER || A()).openMediaPicker?.({types: ['document'], multiple: false, title: i18n('Quel document PDF ?')}); const m = Array.isArray(r) ? r[0] : r;
        if (!m || !/\.pdf$/i.test(m.filename || '')) { if (m) toast(i18n('Choisis un document PDF.'), 'error'); return null; }
        toast(i18n('Je dessine les pages du PDF…'));
        const got = await renderPdf(ed.mediaBase + encodeURIComponent(m.filename));
        got.pages.forEach((d, i) => { ed.site.frozen[`pdf:${m.id}:${i + 1}`] = d; });
        if (got.total > got.pages.length) toast(i18n('Les {n} premières pages seulement.', {n: got.pages.length}));
        return {m, n: got.pages.length};
    }
    const fixed = (key, icon, label, hint, html) => ({key, group: 'avance', icon, label, hint, html});
    const BLOCKS = [
        {key: 'grille', group: 'avance', icon: '🧱', label: 'Grille et colonnes', hint: '1 à 6 colonnes, largeurs à la souris, et sur téléphone', ask: async () => { const v = await ask({title: i18n('🧱 Grille et colonnes'), body: radios('n', [['2', i18n('2 colonnes')], ['3', i18n('3 colonnes')], ['4', i18n('4 colonnes')], ['6', i18n('6 colonnes')]], '3') + `<p class="sva-note">${esc(i18n('Ensuite : choisis la grille dans l’aperçu, panneau « Ceci est… » → 🧱 pour les largeurs, l’espace et le téléphone.'))}</p>`, read: f => ({n: Number(f.querySelector('[name=n]:checked')?.value) || 3})}); return v; }, html: (ctx, o) => gridHtml(o.n)},
        fixed('onglets', '🗂', 'Onglets', 'Plusieurs pages dans un même cadre', () => sec('Onglets', `    <div class="lc-onglets" data-lc-name="Onglets">\n${['Programme', 'Plan d’accès', 'Infos pratiques'].map((t, i) => `      <div class="lc-onglet">\n        <h3 class="lc-onglet-titre">${t}</h3>\n        <p>Contenu de l’onglet ${i + 1}.</p>\n      </div>`).join('\n')}\n    </div>`)),
        fixed('accordeon', '☰', 'Accordéon (questions-réponses)', 'Des questions qu’on déplie', () => sec('Accordéon', `    <h2>Questions</h2>\n    <div class="lc-accordeon" data-lc-name="Accordéon">\n${['Où a lieu la cousinade ?', 'Faut-il apporter quelque chose ?', 'Qui contacter ?'].map(q => `      <details>\n        <summary>${q}</summary>\n        <p>La réponse ici.</p>\n      </details>`).join('\n')}\n    </div>`)),
        {key: 'cartes', group: 'avance', icon: '🃏', label: 'Cartes', hint: 'Des cartes avec image, titre et texte', ask: async () => { const l = await K().pickImages(true, i18n('Les images des cartes (facultatif)')); return {list: l || []}; },
            html: (ctx, o) => sec('Cartes', `    <div class="lc-cartes" data-lc-name="Cartes">\n${(o.list?.length ? o.list : [null, null, null]).slice(0, 12).map((m, i) => `      <article class="lc-av-carte">\n${m ? `        <img src="${esc(msrc(m))}" alt="${esc(m.title || '')}">\n` : ''}        <div>\n          <h3>${esc(m?.title || `Carte ${i + 1}`)}</h3>\n          <p>Quelques mots.</p>\n        </div>\n      </article>`).join('\n')}\n    </div>`)},
        {key: 'rebours', group: 'avance', icon: '⏳', label: 'Compte à rebours', hint: 'Les jours qui restent avant la cousinade', ask: askDate,
            html: (ctx, o) => sec('Compte à rebours', `    <h2>${esc(o.what || 'Le grand jour')}</h2>\n    <div class="lc-rebours" data-lc-name="Compte à rebours" data-date="${esc(o.d)}">\n      <p class="lc-rebours-date">${esc(new Date(o.d).toLocaleString('fr-FR', {dateStyle: 'full', timeStyle: 'short'}))}</p>\n    </div>`)},
        {key: 'avap', group: 'avance', icon: '↔️', label: 'Avant / après', hint: 'Deux images, un curseur pour passer de l’une à l’autre', ask: async () => { const a = await K().pickImages(false, i18n('L’image « avant »')); if (!a?.[0]) return null; const b = await K().pickImages(false, i18n('L’image « après »')); return b?.[0] ? {a: a[0], b: b[0]} : null; },
            html: (ctx, o) => sec('Avant après', `    <figure class="lc-avap" data-lc-name="Avant après">\n      <img class="lc-avap-avant" src="${esc(msrc(o.a))}" alt="${esc(o.a.title || 'Avant')}">\n      <img class="lc-avap-apres" src="${esc(msrc(o.b))}" alt="${esc(o.b.title || 'Après')}">\n      <input type="range" min="0" max="100" value="50" aria-label="Avant / après">\n    </figure>\n    <p class="lc-avap-leg"><span>${esc(o.a.title || 'Avant')}</span><span>${esc(o.b.title || 'Après')}</span></p>`)},
        fixed('grandecitation', '❞', 'Grande citation', 'Une phrase en très grand', () => sec('Grande citation', '    <blockquote class="lc-grande-citation" data-lc-name="Grande citation">\n      <p>« Une famille, c’est une histoire qu’on se transmet. »</p>\n      <cite>— Un proverbe de chez nous</cite>\n    </blockquote>')),
        fixed('chiffres', '🔢', 'Chiffres animés', 'Des nombres qui montent (immobiles si l’appareil le demande)', () => sec('Chiffres', `    <div class="lc-chiffres" data-lc-name="Chiffres">\n${[[120, 'cousins invités'], [6, 'générations'], [3, 'jours de fête']].map(([n, l]) => `      <div class="lc-chiffre"><b data-lc-compte="${n}">${n}</b><span>${l}</span></div>`).join('\n')}\n    </div>`)),
        fixed('alerte', '📣', 'Bandeau d’alerte', 'Une annonce en haut, qu’on peut fermer', () => `<div class="lc-alerte" role="status" data-lc-name="Bandeau d’alerte" data-id="${nid('a')}">\n  <p><b>Nouveau :</b> les inscriptions sont ouvertes !</p>\n  <button type="button" class="lc-alerte-x">✕</button>\n</div>`),
        fixed('haut', '⬆', 'Bouton « haut de page »', 'Paraît quand on descend dans la page', () => '<a class="lc-haut" href="#" data-lc-name="Haut de page">↑ Haut de page</a>'),
        {key: 'arbrevif', group: 'genea', icon: '🌳', label: 'Arbre interactif', hint: 'On le fait glisser, on zoome, on déplie (au doigt aussi, sans réseau)', ask: async () => { const p = await K().pickPerson('L’arbre de qui ?'); return p && {p}; },
            html: (ctx, o) => gblock('arbrevif', {person: o.p.id, gens: 5, ouvert: 3}, `Arbre interactif ${deNom(o.p.name)}`, `L’arbre ${deNom(o.p.name)}`)},
        {key: 'frisevive', group: 'genea', icon: '📅', label: 'Frise interactive', hint: 'Les vies côte à côte, l’époque, les photos au survol', ask: async () => { const p = await K().pickPerson('La frise de qui ?'); return p && {p}; },
            html: (ctx, o) => gblock('frisevive', {person: o.p.id, scope: 'ancetres', epoque: 1}, `Frise interactive ${deNom(o.p.name)}`, `${o.p.name} et les siens dans l’histoire`)},
        {key: 'mur', group: 'genea', icon: '👥', label: 'Mur des descendants', hint: 'Tous les descendants qui peuvent paraître, en mosaïque ou en éventail', ask: async () => { const p = await K().pickPerson('Les descendants de qui ?'); return p && {p}; },
            html: (ctx, o) => gblock('mur', {person: o.p.id, gens: 4, style: 'mosaique'}, `Descendants ${deNom(o.p.name)}`, `Les descendants ${deNom(o.p.name)}`)},
        fixed('chiffresvifs', '🔢', 'Chiffres de la famille', 'Personnes, noms, lieux : comptés tout seuls, animés', () => gblock('chiffresvifs', {}, 'Chiffres de la famille', 'La famille en chiffres')),
        {key: 'acte', group: 'genea', icon: '📜', label: 'Acte : image et texte', hint: 'L’acte à gauche, sa transcription à droite, surlignés ensemble', ask: askActe, html: (ctx, o) => acteHtml(o)},
        {key: 'pdf', group: 'genea', icon: '📄', label: 'Document PDF', hint: 'Ses pages dans une visionneuse, et le PDF à télécharger', ask: async () => { const ed = ext.siteWeb?.current; if (!ed) return null; try { return await askPdf(ed); } catch (e) { throw new Error(i18n('Ce PDF n’a pas pu être lu : {err}', {err: e.message})); } },
            html: (ctx, o) => gblock('pdf', {media: o.m.id, pages: o.n, titre: o.m.title || ''}, `Document ${o.m.title || ''}`.trim(), o.m.title || 'Document')},
    ];
    const KINDS = ['arbrevif', 'frisevive', 'mur', 'chiffresvifs', 'pdf'];

    /* ═════ 🗂️ modèles de pages ═════ */
    const PAGE_TPLS = [
        {key: 'lieu', icon: '📍', name: 'Un lieu', hint: 'Le village, ses photos, les gens qui y ont vécu', make: async () => { const pl = await K().pickPlace('Quel lieu ?'); if (!pl) return null; const n = pl.name.split(',')[0].trim();
            return {name: n, html: [sec('Lieu', `    <h1>${esc(n)}</h1>\n    <p>Ce que nous savons ${deNom(esc(n))} : son histoire, ses maisons, ses familles.</p>`), gblock('place', {place: pl.id}, `Gens ${deNom(pl.name)}`, `Les nôtres à ${n}`), K().BLOCKS.find(b => b.key === 'text').html({}).replace('Un titre', 'Souvenirs')]}; }},
        {key: 'source', icon: '📚', name: 'Une source', hint: 'Un acte, sa transcription, ce qu’il nous apprend', make: async () => { const o = await askActe(); if (!o) return null;
            return {name: o.m.title || 'Source', html: [acteHtml(o), sec('Ce que la source nous apprend', '    <h2>Ce qu’elle nous apprend</h2>\n    <p>Les personnes citées, les dates, les témoins…</p>')]}; }},
        {key: 'evenement', icon: '🎉', name: 'Un événement', hint: 'Une date, un lieu, le récit, les photos', make: async () => ({name: 'Un événement', html: [sec('Événement', '    <h1>Le mariage de 1912</h1>\n    <p><b>Quand :</b> 14 mai 1912 · <b>Où :</b> Valombre</p>'), sec('Récit', '    <h2>Le récit</h2>\n    <p>Ce qui s’est passé ce jour-là.</p>'), BLOCKS.find(b => b.key === 'accordeon').html()]})},
        {key: 'objet', icon: '🏺', name: 'Un objet de famille (musée)', hint: 'Photo, description, d’où il vient, qui l’a eu', make: async () => { const l = await K().pickImages(false, i18n('La photo de l’objet')); const m = l?.[0];
            return {name: m?.title || 'Un objet de famille', html: [sec('Objet', `    <div class="lc-grille lc-mob-pile" style="grid-template-columns: 1fr 1fr; gap: 24px; align-items: start">\n      <div class="lc-col">${m ? `<figure class="image"><img src="${esc(msrc(m))}" alt="${esc(m.title || '')}"><figcaption>${esc(m.title || '')}</figcaption></figure>` : '<p>La photo ici.</p>'}</div>\n      <div class="lc-col">\n        <h1>${esc(m?.title || 'L’objet')}</h1>\n        <dl>\n          <dt>${i18n('Date')}</dt><dd>vers 1880</dd>\n          <dt>Matière</dt><dd>bois, laiton</dd>\n          <dt>Passé de main en main</dt><dd>de grand-mère à…</dd>\n        </dl>\n      </div>\n    </div>`), sec('Son histoire', '    <h2>Son histoire</h2>\n    <p>D’où il vient, ce qu’on en raconte.</p>')]}; }},
        {key: 'cousinade', icon: '🎪', name: 'Une cousinade', hint: 'Compte à rebours, programme, plan, inscription', make: async () => { const o = await askDate(); if (!o) return null; return {name: o.what || 'La cousinade', html: cousinadeParts(o)}; }},
    ];
    function cousinadeParts(o) {
        return [BLOCKS.find(b => b.key === 'rebours').html({}, o),
            sec('Programme', `    <h2>Programme</h2>\n    <div class="lc-onglets">\n${[['Samedi', 'Accueil à 11 h, repas, photo de famille.'], ['Dimanche', 'Promenade au village des anciens, pique-nique.']].map(([d, t]) => `      <div class="lc-onglet">\n        <h3 class="lc-onglet-titre">${d}</h3>\n        <p>${t}</p>\n      </div>`).join('\n')}\n    </div>`),
            sec('Plan', '    <h2>Plan d’accès</h2>\n    <p>L’adresse, le parking, la gare la plus proche.</p>'),
            sec('Inscription', '    <h2>Inscription</h2>\n    <p>Dis-nous combien vous serez :</p>\n    <p><a class="bouton" href="mailto:?subject=Inscription%20%C3%A0%20la%20cousinade">✉ S’inscrire par courriel</a></p>')];
    }
    async function addPageFrom(ed, tpl) {
        if (roNow()) return toast(i18n('Mode consultation : le site ne peut pas être changé.'), 'error');
        let r; try { r = await tpl.make(); } catch (e) { return toast(e.message, 'error'); } if (!r) return;
        const np = await ed.addPage({name: r.name, bare: true}); if (!np) return;
        let html = np.html; r.html.slice().reverse().forEach(part => { html = K().insertHtml(html, part, {}).html; });
        // insertHtml pose avant le pied de page : dans l'ordre inverse, chaque partie se retrouve à sa place
        np.html = html; ed.changed(true); ed.goPage(ed.site.pages.indexOf(np));
        A().undoToast?.(i18n('Page « {name} » créée', {name: np.name}), {undo: () => { if (ed.closed) throw new Error(i18n('Le site est fermé.')); const i = ed.site.pages.findIndex(x => x.id === np.id); if (i < 0) return {already: true}; if (i > 0) { ed.site.pages.splice(i, 1); ed.changed(true); ed.goPage(0); } }});
    }
    /* le modèle de site « Cousinade » */
    const SITE_TPL = {key: 'cousinade', icon: '🎪', name: 'Cousinade', hint: 'Compte à rebours, programme, inscription, l’arbre, les descendants', make: async () => {
        const p = await K().pickPerson('Les descendants de qui se retrouvent ?'); if (!p) return null;
        const o = await askDate(); if (!o) return null;
        const last = p.name.split(/\s+/).pop(), title = `Cousinade ${last}`, ctx = {title}, H = (k, x) => K().BLOCKS.find(b => b.key === k).html(ctx, x), pg = (name, slug, parts) => ({name, slug, html: parts.join('\n\n') + '\n', title: '', desc: ''});
        return {settings: {title, tpl: 'cousinade', desc: `La cousinade des descendants ${deNom(p.name)}.`}, theme: {primary: '#3d5a2a', accent: '#c9a227', bg: '#f8f7f1', text: '#28301f', font: 'Georgia', headFont: 'Georgia', width: 1100, radius: 14, size: 17}, css: K().BASE_CSS, js: '',
            avA: {...DEF(), theme: 'campagne', toggle: true, crumbs: true, plan: true},
            pages: [pg('Accueil', 'index', [H('header'), H('hero').replace('Une phrase pour dire de quoi parle ce site.', () => `Tous les descendants ${deNom(esc(p.name))} se retrouvent !`), ...cousinadeParts(o).slice(0, 2), H('chiffresvifs'), H('footer')]),
                pg('Les descendants', 'descendants', [H('header'), H('mur', {p}), H('footer')]),
                pg('Notre arbre', 'arbre', [H('header'), H('arbrevif', {p}), H('frisevive', {p}), H('footer')]),
                pg('Inscription', 'inscription', [H('header'), ...cousinadeParts(o).slice(2), H('footer')])]};
    }};

    /* ═════ le panneau « Ceci est… » : la grille, les blocs avancés ═════ */
    const gridCols = st => { const m = /grid-template-columns\s*:\s*([^;]+)/i.exec(st || ''); const v = m ? m[1].trim().split(/\s+/).map(x => parseFloat(x) || 1) : null; return v && v.length ? v : null; };
    function panelHtml(ed, s) {
        const U = UI(), cls = ` ${s.cls || ''} `;
        if (cls.includes(' lc-grille ')) {
            const el = K().elByPath(K().parse(ed.page().html), s.path); if (!el) return '';
            const cols = gridCols(el.getAttribute('style')) || Array(el.children.length || 3).fill(1), gap = parseInt(/gap\s*:\s*(\d+)/.exec(el.getAttribute('style') || '')?.[1] || '24', 10), al = /align-items\s*:\s*(\w+)/.exec(el.getAttribute('style') || '')?.[1] || 'start';
            const mob = cls.includes(' lc-mob-deux ') ? 'deux' : cls.includes(' lc-mob-pile ') ? 'pile' : 'garder';
            const tot = cols.reduce((a, b) => a + b, 0);
            setTimeout(() => ed.dlg && bindGrips(ed, ed.dlg), 0);
            return U.panelSection({title: i18n('🧱 Grille et colonnes'), key: 'sva-grid', open: true, body: `<div class="form-grid one-column sw-form">
                <label>${esc(i18n('Colonnes'))}<select data-sva-gcount>${[1, 2, 3, 4, 5, 6].map(n => `<option${n === cols.length ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
                <div class="sva-gbar" data-sva-gbar aria-label="${esc(i18n('Largeurs des colonnes : glisse les poignées'))}">${cols.map((c, i) => `<span style="flex:${c}">${Math.round(c / tot * 100)} %</span>${i < cols.length - 1 ? `<i data-sva-grip="${i}" title="${esc(i18n('Glisse pour élargir'))}" tabindex="0" role="separator" aria-orientation="vertical"></i>` : ''}`).join('')}</div>
                <button type="button" class="button small secondary" data-sw-act="avA-gequal">${esc(i18n('⇔ Colonnes égales'))}</button>
                <label class="sw-range">${esc(i18n('Espace entre les colonnes'))}<input type="range" min="0" max="80" value="${gap}" data-sva-ggap></label>
                <label>${esc(i18n('Alignement vertical'))}<select data-sva-galign>${[['start', i18n('En haut')], ['center', i18n('Au milieu')], ['end', i18n('En bas')], ['stretch', i18n('Même hauteur')]].map(([v, l]) => `<option value="${v}"${v === al ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <b>${esc(i18n('Sur téléphone'))}</b>${radios('sva-gmob', [['pile', i18n('Les colonnes l’une sous l’autre'), i18n('✓ toujours lisible · ✗ page plus longue')], ['deux', i18n('Deux par ligne'), i18n('✓ plus court · ✗ serré sur petit écran')], ['garder', i18n('Comme sur ordinateur'), i18n('✓ même allure · ✗ souvent trop étroit')]], mob)}
                <details class="sva-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><p class="sw-hint">${esc(i18n('Cacher une colonne sur téléphone :'))}</p>${[...el.children].map((c, i) => `<label class="checkbox-line"><input type="checkbox" data-sva-ghide="${i}"${c.classList.contains('lc-cache-mob') ? ' checked' : ''}> ${esc(i18n('Colonne {n}', {n: i + 1}))}</label>`).join('')}</details></div>`});
        }
        if (KINDS.includes(s.block)) {
            const a = s.battrs || {}, o = [];
            if (s.block !== 'chiffresvifs' && s.block !== 'pdf') o.push(`<button type="button" class="button small secondary" data-sw-act="avA-person">${esc(i18n('👤 Changer la personne…'))}</button>`);
            if (s.block === 'arbrevif') o.push(`<label>${esc(i18n('Générations'))}<select data-sw-ba="gens">${[3, 4, 5, 6, 7, 8].map(n => `<option${Number(a.gens) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>${esc(i18n('Dépliées au départ'))}<select data-sw-ba="ouvert">${[1, 2, 3, 4, 5].map(n => `<option${Number(a.ouvert) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`);
            if (s.block === 'frisevive') o.push(`<label>${esc(i18n('Qui'))}<select data-sw-ba="scope">${[['ancetres', i18n('La personne et ses ancêtres')], ['descendants', i18n('La personne et ses descendants')], ['famille', i18n('Ses parents et ses enfants')]].map(([v, l]) => `<option value="${v}"${a.scope === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label><label class="ui-toggle"><input type="checkbox" data-sw-ba="epoque" value="1"${String(a.epoque) !== '0' ? ' checked' : ''}><i></i>${esc(i18n('Les événements de l’époque'))}</label>`);
            if (s.block === 'mur') o.push(`<label>${esc(i18n('Forme'))}<select data-sw-ba="style"><option value="mosaique"${a.style !== 'eventail' ? ' selected' : ''}>${esc(i18n('Mosaïque de portraits'))}</option><option value="eventail"${a.style === 'eventail' ? ' selected' : ''}>${esc(i18n('Éventail'))}</option></select></label><label>${esc(i18n('Générations'))}<select data-sw-ba="gens">${[1, 2, 3, 4, 5, 6].map(n => `<option${Number(a.gens) === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`);
            if (['arbrevif', 'frisevive', 'mur'].includes(s.block)) o.push(`<label class="ui-toggle"><input type="checkbox" data-sw-ba="branche" value="1"${String(a.branche) === '1' ? ' checked' : ''}><i></i>${esc(i18n('Suit la branche (🌿 sous-sites : la personne de chaque branche)'))}</label>`);
            if (s.block === 'pdf') o.push(`<p class="sw-hint">⚖️ ${esc(i18n('Images d’archives : vérifie que tu as le droit de les montrer en ligne (conditions de réutilisation du service d’archives, mention de la source).'))}</p>`);
            if (s.block === 'mur') o.push(`<p class="sw-hint">${esc(i18n('Les vivants restent cachés (et leurs descendants aussi) : la page peut paraître incomplète.'))}</p>`);
            return U.panelSection({title: i18n('✨ Bloc avancé'), key: 'sva-blk', open: true, body: `<div class="form-grid one-column sw-form">${o.join('')}</div>`});
        }
        if (cls.includes(' lc-acte ')) return U.panelSection({title: i18n('📜 Acte'), key: 'sva-acte', open: true, body: `<p class="sw-hint">⚖️ ${esc(i18n('Images d’archives : vérifie que tu as le droit de les montrer en ligne (conditions de réutilisation du service d’archives, mention de la source).'))}</p><p class="sw-hint">${esc(i18n('Chaque ligne de la transcription a sa bande de l’image (data-lc-zone : début et hauteur en %), à ajuster dans le code si besoin.'))}</p>`});
        return '';
    }
    /** les champs de la grille (data-sva-…) : appelés pour chaque input / change du panneau */
    function gridField(ed, t, final) {
        if (!t.closest?.('[data-sw-panel]') || !ed.sel) return false;
        const put = fn => { ed.mutate((doc, el) => { if (!el || !el.classList.contains('lc-grille')) return false; fn(el, doc); }); if (final) { ed.hist.commit(); ed.post({type: 'info'}); } };
        const setStyle = (el, prop, val) => { const st = (el.getAttribute('style') || '').split(';').map(x => x.trim()).filter(x => x && !x.toLowerCase().startsWith(prop + ':') && !x.toLowerCase().startsWith(prop + ' :')); st.push(`${prop}: ${val}`); el.setAttribute('style', st.join('; ')); };
        if (t.matches('[data-sva-ggap]')) { put(el => setStyle(el, 'gap', `${Number(t.value) || 0}px`)); return true; }
        if (t.matches('[data-sva-galign]') && final) { put(el => setStyle(el, 'align-items', t.value)); return true; }
        if (t.name === 'sva-gmob' && final) { put(el => { el.classList.remove('lc-mob-pile', 'lc-mob-deux'); if (t.value !== 'garder') el.classList.add(`lc-mob-${t.value}`); }); ed.sel.cls = ''; return true; }
        if (t.matches('[data-sva-ghide]') && final) { put(el => el.children[Number(t.dataset.svaGhide)]?.classList.toggle('lc-cache-mob', t.checked)); return true; }
        if (t.matches('[data-sva-gcount]') && final) {
            const n = Number(t.value) || 3;
            put((el, doc) => { while (el.children.length < n) { const c = doc.createElement('div'); c.className = 'lc-col'; c.innerHTML = `<p>${esc(i18n('Colonne {n}', {n: el.children.length + 1}))}</p>`; el.appendChild(c); } while (el.children.length > n) el.lastElementChild.remove(); setStyle(el, 'grid-template-columns', Array(n).fill('1fr').join(' ')); });
            ed.undoable(i18n('Grille : {n} colonnes', {n}));
            ed.paintPanel(); return true;
        }
        return false;
    }
    /** 🖱 les poignées entre les colonnes : glisser pour élargir (clavier : ← →) */
    function bindGrips(ed, pane) {
        const bar = pane.querySelector('[data-sva-gbar]'); if (!bar || bar.dataset.bound) return; bar.dataset.bound = '1';
        const spans = [...bar.querySelectorAll('span')];
        const read = () => spans.map(s => Number(s.style.flexGrow || s.style.flex.split(' ')[0]) || 1);
        const write = cols => { const tot = cols.reduce((a, b) => a + b, 0); spans.forEach((s, i) => { s.style.flex = String(cols[i]); s.textContent = `${Math.round(cols[i] / tot * 100)} %`; }); };
        const commit = cols => { const v = cols.map(c => `${Math.round(c * 100) / 100}fr`).join(' '); ed.mutate((doc, el) => { if (!el?.classList.contains('lc-grille')) return false; const st = (el.getAttribute('style') || '').split(';').map(x => x.trim()).filter(x => x && !/^grid-template-columns\s*:/i.test(x)); st.unshift(`grid-template-columns: ${v}`); el.setAttribute('style', st.join('; ')); }); ed.hist.commit(); };
        const move = (i, dxFr) => { const c = read(), a = c[i] + dxFr, b = c[i + 1] - dxFr; if (a < 0.2 || b < 0.2) return c; c[i] = a; c[i + 1] = b; write(c); return c; };
        bar.addEventListener('pointerdown', e => { const g = e.target.closest('[data-sva-grip]'); if (!g) return; e.preventDefault(); const i = Number(g.dataset.svaGrip), w = bar.getBoundingClientRect().width, tot = read().reduce((x, y) => x + y, 0); let x0 = e.clientX, last = read();
            const mv = ev => { last = move(i, (ev.clientX - x0) / w * tot); x0 = ev.clientX; }; const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); commit(last); };
            addEventListener('pointermove', mv); addEventListener('pointerup', up); });
        bar.addEventListener('keydown', e => { const g = e.target.closest('[data-sva-grip]'); if (!g || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); commit(move(Number(g.dataset.svaGrip), e.key === 'ArrowRight' ? 0.1 : -0.1)); });
    }
    async function panelAction(ed, act) {
        if (act === 'avA-gequal') { ed.mutate((doc, el) => { if (!el?.classList.contains('lc-grille')) return false; const st = (el.getAttribute('style') || '').split(';').map(x => x.trim()).filter(x => x && !/^grid-template-columns\s*:/i.test(x)); st.unshift(`grid-template-columns: ${Array(el.children.length || 1).fill('1fr').join(' ')}`); el.setAttribute('style', st.join('; ')); }); ed.hist.commit(); return ed.paintPanel(); }
        if (act === 'avA-person') { const p = await K().pickPerson(i18n('Quelle personne ?')); if (!p) return; ed.setBlockAttr('person', String(p.id)); return; }
    }
    /** l'aperçu : un bloc « pdf » montre ses pages gardées dans le site (frozen) */
    function fill(ed, el, a) {
        if (a.kind !== 'pdf') return false;
        const n = Number(a.pages) || 0, imgs = []; for (let i = 1; i <= n; i++) { const d = ed.site.frozen[`pdf:${Number(a.media) || 0}:${i}`]; if (typeof d === 'string') imgs.push(`<img src="${esc(d)}" alt="${esc(i18n('Page'))} ${i}"${i === 1 ? ' class="is-vue"' : ''}>`); }
        el.innerHTML = `<figure class="lc-av-pdf"><div class="lc-av-pdf-pages">${imgs.join('') || `<p class="lc-note">${esc(i18n('Les pages de ce PDF ne sont pas encore dessinées.'))}</p>`}</div><figcaption>${esc(a.titre || '')}</figcaption></figure>`;
        return true;
    }
    function usedFrozen(ed) { const out = new Set(); ed.site.pages.forEach(p => K().parse(p.html).querySelectorAll('[data-lc-block="pdf"]').forEach(el => { const m = Number(el.getAttribute('data-media')) || 0, n = Number(el.getAttribute('data-pages')) || 0; for (let i = 1; i <= n; i++) out.add(`pdf:${m}:${i}`); })); return out; }

    /* ═════ ⚡ images légères : les formats que PHP ne sait pas faire, préparés par ce navigateur (canvas) ═════ */
    async function prepareImages(ed, out) {
        if (!await ed.ensureSaved()) { out.textContent = i18n('Enregistre d’abord le site.'); return; }
        const r = await A().api('website_avance', {op: 'img_need', id: ed.id}); const need = r.need || [];
        if (!need.length) { out.textContent = i18n('Rien à préparer : PHP fait déjà tout.'); return; }
        let done = 0, skip = 0;
        for (const n of need) {
            out.textContent = i18n('Je prépare les images : {a} / {b}', {a: done + skip + 1, b: need.length});
            try {
                const im = new Image(); im.decoding = 'async'; im.src = ed.mediaBase + encodeURIComponent(n.file); await im.decode();
                const k = Math.min(1, n.w / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
                c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
                const mime = `image/${n.fmt}`, blob = await new Promise(res => c.toBlob(res, mime, 0.7));
                if (!blob || blob.type !== mime) { skip++; continue; } // ce navigateur ne sait pas écrire ce format : l'image reste en JPEG / WebP
                const b64 = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
                await A().api('website_avance', {}, {method: 'POST', body: {op: 'img_put', file: n.file, w: n.w, fmt: n.fmt, data: b64}}); done++;
            } catch (_) { skip++; }
        }
        out.textContent = skip && !done ? i18n('Ce navigateur ne sait pas écrire ces formats : les images partiront en JPEG et WebP.') : i18n('{n} images préparées ; {s} laissées de côté.', {n: done, s: skip});
    }

    /* ═════ 🌿 sous-site d'une branche (.zip) ═════ */
    async function branchZip(ed, b, out) {
        if (!await ed.ensureSaved()) { out.textContent = i18n('Enregistre d’abord le site.'); return; }
        out.textContent = i18n('Je fabrique le site de la branche…');
        try {
            const r = await fetch(new URL('api.php?action=website_avance', location.href), {method: 'POST', credentials: 'same-origin', headers: {'Accept': 'application/json, application/zip', 'Content-Type': 'application/json', 'X-CSRF-Token': A().state.csrf, ...(typeof root.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': root.LCNDA_GENEALOGY} : {})}, body: JSON.stringify({op: 'branch', id: ed.id, branch: b.id, csrf: A().state.csrf})});
            if (!r.ok || !/zip/.test(r.headers.get('content-type') || '')) { const j = await r.json().catch(() => ({})); throw new Error(j.error || i18n('Le site n’a pas pu être fabriqué.')); }
            const blob = await r.blob(), name = (/filename="([^"]+)"/.exec(r.headers.get('content-disposition') || '') || [])[1] || 'branche.zip';
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
            out.textContent = i18n('Site de la branche prêt : {name}. Il se publie à sa propre adresse.', {name});
        } catch (e) { out.textContent = e.message; toast(e.message, 'error'); }
    }

    /* ═════ la fenêtre « ✨ Site avancé » ═════ */
    const CB = (name, label, on, note = '') => `<label class="checkbox-line"><input type="checkbox" name="${name}"${on ? ' checked' : ''}> ${esc(i18n(label))}</label>${note ? `<p class="sva-note">${esc(i18n(note))}</p>` : ''}`;
    function open(ed) {
        if (!ed?.site) return;
        if (roNow()) return toast(i18n('Mode consultation : le site ne peut pas être changé.'), 'error');
        loadInfo(ed);
        const before = clone({avA: ed.site.avA ?? null, theme: ed.site.theme, v5a: ed.site.v5a ?? null});
        ed.site.avA = clean(ed.site.avA, ed.site.pages); let v = ed.site.avA;
        const pages = ed.site.pages;
        const parentSel = (p) => `<select data-sva-parent="${esc(p.id)}" aria-label="${esc(i18n('Page au-dessus de « {name} »', {name: p.name}))}"><option value="">${esc(i18n('Accueil'))}</option>${pages.slice(1).filter(x => x !== p).map(x => `<option value="${esc(x.id)}"${v.parents[p.id] === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
        const branchesHtml = () => v.branches.length ? `<ul class="sva-list">${v.branches.map((b, i) => `<li data-sva-b="${i}"><b>${esc(b.name)}</b> <small>${esc(b.personName || '')}</small><span class="sva-row"><span data-sva-bcol="primary"></span><span data-sva-bcol="accent"></span><button type="button" class="button small" data-sva-bzip>${esc(i18n('⤓ Fabriquer le sous-site (.zip)'))}</button><button type="button" class="link-button" data-sva-bdel>${esc(i18n('Retirer'))}</button></span></li>`).join('')}</ul>` : `<p class="sva-note">${esc(i18n('Aucune branche pour l’instant.'))}</p>`;
        const body = `<div class="sva">
            <section class="sva-sec"><h3>🎨 ${esc(i18n('Thèmes tout faits'))}</h3><p class="sva-note">${esc(i18n('Un clic l’applique (couleurs, polices, décor) ; tu peux tout retoucher ensuite dans 🎨 Styles.'))}</p>
                <div class="sva-themes">${THEMES.map(th => `<button type="button" class="sva-theme${v.theme === th.key ? ' is-on' : ''}" data-sva-theme="${th.key}" style="--b:${th.t.bg};--t:${th.t.text};--p:${th.t.primary};--a:${th.t.accent}"><span class="sva-th-prev" aria-hidden="true"><i></i><em>Aa</em><u></u></span><b>${th.icon} ${esc(i18n(th.name))}</b><small>${esc(i18n(th.hint))}</small></button>`).join('')}</div>
                ${CB('toggle', '🌗 Un bouton clair / sombre pour le visiteur', v.toggle, 'Sans clic, le site suit le réglage de l’appareil du visiteur.')}</section>
            <section class="sva-sec"><h3>🧭 ${esc(i18n('Fil d’Ariane et plan du site'))}</h3>${CB('crumbs', 'Le chemin « Accueil › … › cette page » en haut de chaque page', v.crumbs)}${CB('plan', 'Une page « Plan du site » (plan-du-site.html), tenue à jour toute seule', v.plan)}
                ${pages.length > 1 ? `<details class="sva-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸ — quelle page est sous quelle page'))}</summary><div class="sva-parents">${pages.slice(1).map(p => `<label class="sva-f"><span>${esc(p.name)}</span>${parentSel(p)}</label>`).join('')}</div></details>` : ''}</section>
            <section class="sva-sec"><h3>🗂️ ${esc(i18n('Modèles de pages'))}</h3><div class="sw-tpls">${PAGE_TPLS.map(t => `<button type="button" class="sw-tpl" data-sva-ptpl="${t.key}"><span class="sw-tpl-ico" aria-hidden="true">${t.icon}</span><b>${esc(i18n(t.name))}</b><small>${esc(i18n(t.hint))}</small></button>`).join('')}</div></section>
            <section class="sva-sec"><h3>🔍 ${esc(i18n('Visionneuse plein écran'))}</h3>${CB('lightbox', 'Cliquer une photo l’ouvre en grand (clavier, doigt, légende, date, lieu, personnes)', v.lightbox)}</section>
            <section class="sva-sec"><h3>⚡ ${esc(i18n('Images légères'))}</h3>${radios('light', [['non', i18n('Une seule taille (comme avant)'), i18n('✓ export rapide · ✗ site plus lourd sur téléphone')], ['webp', i18n('Plusieurs tailles et WebP'), i18n('✓ deux à cinq fois plus léger · ✗ l’export prend un peu plus de temps')], ['avif', i18n('Plusieurs tailles, WebP et AVIF'), i18n('✓ le plus léger · ✗ export plus long ; AVIF seulement si l’ordinateur ou le navigateur sait le faire')]], !v.light.on ? 'non' : v.light.avif ? 'avif' : 'webp')}
                <details class="sva-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><p class="sva-note" data-sva-gdinfo></p><button type="button" class="button small secondary" data-sva-prep>${esc(i18n('⚡ Préparer dans ce navigateur les formats que PHP ne sait pas faire'))}</button><p class="sva-note" data-sva-prepout aria-live="polite"></p></details></section>
            <section class="sva-sec"><h3>🔒 ${esc(i18n('Verrou étendu aux pages et aux photos'))}</h3>
                <div class="sva-honest"><ul><li>${esc(i18n('Une page cochée est chiffrée (AES-256-GCM, mot de passe) ; ses photos, vidéos et documents voyagent dedans, chiffrés aussi.'))}</li><li>${esc(i18n('Le mot de passe se donne en fabriquant le site : 🌳 Familial → ⤓ Fabriquer. Sans lui, la page part vide.'))}</li><li>${esc(i18n('Si on perd le mot de passe, personne ne peut plus lire ces pages.'))}</li></ul></div>
                <div class="sva-pages">${pages.map((p, i) => i ? `<label class="checkbox-line"><input type="checkbox" data-sva-lock="${esc(p.id)}"${v.locked.includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>` : '').join('') || `<p class="sva-note">${esc(i18n('Ajoute d’abord une page (l’accueil reste toujours ouvert).'))}</p>`}</div>
                ${CB('lockMedia', 'Les photos et médias de ces pages sont chiffrés avec elles', v.lockMedia)}</section>
            <section class="sva-sec"><h3>🌿 ${esc(i18n('Un sous-site par branche'))}</h3><p class="sva-note">${esc(i18n('Le même travail, un site par branche : ses couleurs, une page « Notre branche » (arbre, descendants, frise), et toutes les pages communes. Un bloc réglé sur « Suit la branche » prend la personne de la branche.'))}</p>
                <div data-sva-branches>${branchesHtml()}</div><div class="sva-row"><input name="bname" maxlength="80" placeholder="${esc(i18n('Côté MAZAUD'))}" aria-label="${esc(i18n('Nom de la branche'))}"><button type="button" class="button small secondary" data-sva-badd>${esc(i18n('＋ Ajouter une branche…'))}</button></div><p class="sva-note" data-sva-bout aria-live="polite"></p></section>
        </div>`;
        const sync = () => { v = clean(v, ed.site.pages); ed.site.avA = v; ed.changed(true); ed.pushCss?.(); ed.pushHtml?.(); };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('✨ Site avancé'), wide: true, submitLabel: i18n('Fermer'), body,
            onOpen: d => {
                d.classList.add('sva-dlg'); const f = d.querySelector('form');
                const gd = d.querySelector('[data-sva-gdinfo]'); const paintGd = () => { if (info) gd.textContent = i18n('Sur cet ordinateur, PHP fait : {list}.', {list: ['JPEG', info.webp ? 'WebP' : '', info.avif ? 'AVIF' : ''].filter(Boolean).join(', ')}); }; paintGd(); loadInfo(ed)?.then?.(paintGd);
                const paintBranches = () => { const box = d.querySelector('[data-sva-branches]'); box.innerHTML = branchesHtml();
                    box.querySelectorAll('[data-sva-b]').forEach(li => { const b = v.branches[Number(li.dataset.svaB)]; li.querySelectorAll('[data-sva-bcol]').forEach(h => { const k = h.dataset.svaBcol; if (!UI().colorField) return; const cf = UI().colorField({value: b[k], compact: true}); cf.input.addEventListener('change', () => { b[k] = hex(cf.input.value, b[k]); sync(); }); h.appendChild(cf); }); }); };
                paintBranches();
                f.addEventListener('change', e => {
                    const t = e.target;
                    if (['toggle', 'crumbs', 'plan', 'lightbox', 'lockMedia'].includes(t.name)) { v[t.name] = t.checked; return sync(); }
                    if (t.name === 'light') { v.light = {on: t.value !== 'non', webp: true, avif: t.value === 'avif'}; return sync(); }
                    if (t.dataset.svaParent) { if (t.value) v.parents[t.dataset.svaParent] = t.value; else delete v.parents[t.dataset.svaParent]; return sync(); }
                    if (t.dataset.svaLock) { const id = t.dataset.svaLock; v.locked = t.checked ? [...new Set([...v.locked, id])] : v.locked.filter(x => x !== id);
                        if (v.locked.length) { ed.site.v5a = {...(ed.site.v5a || {}), lock: true}; } return sync(); }
                });
                d.addEventListener('click', async e => {
                    const th = e.target.closest('[data-sva-theme]');
                    if (th) { const T = THEMES.find(x => x.key === th.dataset.svaTheme); ed.site.theme = {...ed.site.theme, ...T.t}; v.theme = T.key; d.querySelectorAll('[data-sva-theme]').forEach(b => b.classList.toggle('is-on', b === th)); sync(); ed.paintLeft?.(); return; }
                    const pt = e.target.closest('[data-sva-ptpl]'); if (pt) { d.close(); return addPageFrom(ed, PAGE_TPLS.find(x => x.key === pt.dataset.svaPtpl)); }
                    if (e.target.closest('[data-sva-prep]')) { const out = d.querySelector('[data-sva-prepout]'); try { await prepareImages(ed, out); } catch (er) { out.textContent = er.message; } return; }
                    if (e.target.closest('[data-sva-badd]')) { const name = f.elements.bname.value.trim(); if (!name) return UI().fail?.(f.elements.bname, i18n('⛔ Donne un nom à la branche.'));
                        const p = await K().pickPerson(i18n('La personne de départ de cette branche ?')); if (!p) return;
                        v.branches.push({id: nid('b'), name, person: p.id, personName: p.name, primary: '#2f4f6f', accent: '#b98b4e'}); f.elements.bname.value = ''; sync(); paintBranches(); return; }
                    const li = e.target.closest('[data-sva-b]'); if (!li) return; const i = Number(li.dataset.svaB), b = v.branches[i];
                    if (e.target.closest('[data-sva-bdel]')) { v.branches.splice(i, 1); sync(); paintBranches(); A().undoToast?.(i18n('Branche « {name} » retirée', {name: b.name}), {undo: () => { if (ed.closed) throw new Error(i18n('Le site est fermé.')); if (!d.isConnected) v = clean(ed.site.avA, ed.site.pages); if (v.branches.some(x => x.id === b.id)) return {already: true}; v.branches.splice(i, 0, b); sync(); if (d.isConnected) paintBranches(); }}); return; }
                    if (e.target.closest('[data-sva-bzip]')) return branchZip(ed, b, d.querySelector('[data-sva-bout]'));
                });
                d.addEventListener('close', () => {
                    const now = () => ({avA: ed.site.avA ?? null, theme: ed.site.theme, v5a: ed.site.v5a ?? null});
                    if (JSON.stringify(now()) === JSON.stringify(before)) return;
                    const put = x => { if (x.avA) ed.site.avA = x.avA; else delete ed.site.avA; ed.site.theme = x.theme; if (x.v5a) ed.site.v5a = x.v5a; else delete ed.site.v5a; ed.changed(true); ed.pushCss?.(); ed.pushHtml?.(); ed.paintLeft?.(); };
                    ed.undoPart(i18n('Réglages du site avancé changés'), now, put, before);
                });
            }, onSubmit: () => true});
    }

    /* ═════ branchement dans l'éditeur ═════ */
    function install() {
        const k = K(); if (!k || k.__avA) return false; k.__avA = true;
        const gi = k.GROUPS.findIndex(([g]) => g === 'genea'); k.GROUPS.splice(gi < 0 ? k.GROUPS.length : gi, 0, ['avance', '✨ Blocs avancés']);
        BLOCKS.forEach(b => { if (!k.BLOCKS.some(x => x.key === b.key)) k.BLOCKS.push(b); });
        if (!k.TEMPLATES.some(t => t.key === SITE_TPL.key)) k.TEMPLATES.push(SITE_TPL);
        return true;
    }
    if (!install() && root.document) document.addEventListener('DOMContentLoaded', install);
    const api = {open, clean, DEF, THEMES, BLOCKS, PAGE_TPLS, SITE_TPL, KINDS, previewCss, playJs, panelHtml, panelAction, gridField, bindGrips, fill, usedFrozen, addPageFrom, install};
    ext.siteAvance = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
