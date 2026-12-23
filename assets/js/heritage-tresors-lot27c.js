/**
 * ✨ Trésors — lot 27 (3/4). Les aides de cette moitié du lot (ext.L27b) sont ici, lues aussi par heritage-tresors-lot27d.js ; celles
 * des lots 21 (ext.L21), 24 (styles h-l24) et 26 (ext.L26) sont reprises telles quelles. Ce que la base donne en plus vient de
 * lib/tresors_lot27b.php (action tresor27b) ; rien ne part sur Internet.
 * Ici : ▦ Les étiquettes à code QR des objets de famille (le texte de l'histoire est DANS le code : aucun lien, lu même sans réseau ;
 * le générateur QR de l'app, heritage-qr.js), 📄 Le CV de l'ancêtre (3 modèles), 🎙 L'interview imaginaire (ce qui est inventé est
 * en italique et annoncé ; les faits ont leur source), ⏱ La famille racontée en une minute (3 versions, chronomètre, voix de
 * l'ordinateur), 📢 L'affiche « Avez-vous connu… ? » (un ancêtre décédé seulement ; le contact est tapé, jamais rempli d'avance),
 * 💌 La lettre à un cousin retrouvé (le petit arbre jusqu'aux ancêtres communs, décédés seulement ; le modèle se modifie).
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) ; réglages sous « genealogie-tresors-lot27 »
 * (réglages enregistrés, la même clé que la 1re moitié du lot) ; couleurs : UI.colorField ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26;
    if (!X) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();

    /* ═════════ Les aides communes (ext.L27b) ═════════ */
    const STYLE = `.h-l27b-qa{display:grid;gap:10px;margin:0 0 14px}
.h-l27b-qa>div{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:10px 12px;min-width:0;overflow-wrap:anywhere}
.h-l27b-q{font-weight:700;margin:0 0 4px}
.h-l27b-a{margin:0}
.h-l27b-inv{font-style:italic;background:#fff6d6;color:#3d2c00;padding:0 3px}
.h-l27b-tag{display:inline-block;border:1px solid currentColor;font-size:11px;font-style:normal;padding:0 4px;margin-left:4px}
.h-l27b-src{font-size:12px;color:var(--muted,#555);margin:4px 0 0}
.h-l27b-text{width:100%;min-height:11em;font:inherit;font-size:18px;line-height:1.6;box-sizing:border-box}
.h-l27b-clock{font-size:clamp(34px,10vw,58px);font-weight:800;font-variant-numeric:tabular-nums;font-family:Georgia,serif;line-height:1}
.h-l27b-letter{border:2px solid var(--ink,#111);background:#fffdf6;color:#111;padding:16px;white-space:pre-line;font-family:Georgia,serif;font-size:16px;line-height:1.6;min-width:0;overflow-wrap:anywhere;margin:0 0 14px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l27b-stage{position:relative;overflow:hidden;border:2px solid var(--ink,#111);background:#f4efe3;aspect-ratio:4/3;max-height:60vh;margin:0 0 12px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l27b-stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform-origin:50% 50%}
.h-l27b-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,170px),1fr));gap:8px;margin:0 0 12px}
.h-l27b-choices .button{white-space:normal;min-width:0}
.h-l27b-ok{background:#d6f5d6!important;color:#111!important}.h-l27b-no{background:#ffd7d2!important;color:#111!important}
:root[data-theme="dark"] .h-l27b-inv{background:#4a3c00;color:#fff}:root[data-theme="dark"] .h-l27b-letter{background:#1d1d1d;color:#eee}
:root[data-theme="dark"] .h-l27b-ok{background:#1e5b2a!important;color:#fff!important}:root[data-theme="dark"] .h-l27b-no{background:#7a2a22!important;color:#fff!important}`;
    const css = () => { X.css(); if (document.getElementById('h-l27b-css')) return; const st = document.createElement('style'); st.id = 'h-l27b-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Y = ext.L27b = {css, i18n, esc, N};
    Y.kiosk = () => X.kiosk();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot27 », partagé avec la 1re moitié du lot) */
    const P_KEY = 'genealogie-tresors-lot27';
    Y.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Y.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    Y.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l27b-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Y.color = (form, name, def) => X.color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    Y.setup = (form, key) => {
        const saved = Y.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l27b-color]').forEach(sl => { const n = sl.dataset.l27bColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Y.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l27b); form._l27b = setTimeout(save, 400); });
        return saved;
    };
    Y.get = (T, what, q = {}) => T.api('tresor27b', {what, ...q}).catch(() => ({}));
    Y.write = (T, body) => T.post('tresor27b_write', body).then(r => r?.result || r);
    /** décédé à coup sûr (pour l'affiche et la lettre) : montrable, et une date de décès ou une naissance de plus de 110 ans */
    Y.dead = p => H().safe(p) && (!!p.dy || (!!p.by && p.by < yearNow() - 110));
    Y.txt = s => new Blob(['﻿' + String(s).replace(/\n/g, '\r\n')], {type: 'text/plain;charset=utf-8'});
    /** une page « à côté » : le formulaire, puis ce que draw(form) rend ({html, pages, title, name, …}) ; rend {form, out, redraw, last} */
    Y.page = (host, T, {intro = '', controls = '', draw, key = ''}) => {
        css(); H().injectCss(); host.classList.add('h-l24');
        host.innerHTML = `${intro}<form class="h-l21-panel h-l21-form h-tr-noprint" data-l21-form data-lc-nosubmit>${controls}</form><div data-l27b-out></div>`;
        const form = host.querySelector('[data-l21-form]'), out = host.querySelector('[data-l27b-out]'); let last = null, busy = 0;
        const redraw = async () => { const my = ++busy; let r; try { r = await draw(form); } catch (err) { console.error(err); out.innerHTML = T.empty(i18n('Impossible de dessiner : {err}', {err: err.message || err}), {icon: '⛔'}); return; }
            if (my !== busy) return; last = r; out.innerHTML = r?.html ?? ''; r?.after?.(out); };
        form.addEventListener('change', redraw);
        form.addEventListener('input', e => { if (e.target.matches('textarea,input[type=text],input:not([type]),input[type=number],input[type=date]')) { clearTimeout(form._t); form._t = setTimeout(redraw, 300); } });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); redraw(); });
        if (key) Y.setup(form, key);
        setTimeout(redraw, 0);
        return {form, out, redraw, get last() { return last; }};
    };
    /** des pages A4 de texte (titre, paragraphes, questions, passages imaginés en italique, sources) */
    const STY = {h: {size: 5.2, w: 64, gap: 3, a: 'font-weight="700"'}, p: {size: 4, w: 84, gap: 2.4, a: ''}, q: {size: 4.2, w: 80, gap: 1.2, a: 'font-weight="700"'}, a: {size: 4, w: 84, gap: 1.2, a: ''},
        inv: {size: 4, w: 84, gap: 1.2, a: 'font-style="italic" fill="#6b4e00"'}, src: {size: 3, w: 112, gap: 3.4, a: 'fill="#555"'}, big: {size: 6.4, w: 52, gap: 4, a: ''}};
    Y.textPages = (title, blocks, {ink = '#1f2a44', sub = ''} = {}) => { const x = H().x, pages = []; let s = '', y = 0;
        const start = () => { s = `<text x="105" y="22" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(title)}</text>${sub ? `<text x="105" y="29" text-anchor="middle" font-size="3.6" fill="#555">${x(sub)}</text>` : ''}<line x1="20" y1="${sub ? 33 : 27}" x2="190" y2="${sub ? 33 : 27}" stroke="${ink}" stroke-width="0.4"/>`; y = sub ? 40 : 34; };
        start();
        blocks.forEach(b => { const st = STY[b.t] || STY.p, lines = H().wrap(b.s, st.w).slice(0, 56), h = lines.length * st.size * 1.35 + st.gap;
            if (y + h > 284 && y > 46) { pages.push(H().a4(s)); start(); }
            s += H().lines(20, H().r(y + st.size), lines, st.size, 1.35, b.t === 'h' ? `${st.a} fill="${ink}"` : st.a); y += h; });
        pages.push(H().a4(s)); return pages; };
    /** le lien de parenté d'un numéro Sosa (2 : le père, 3 : la mère…) */
    Y.rel = (sosa, female) => { if (sosa === 2) return i18n('le père'); if (sosa === 3) return i18n('la mère');
        const g = Math.floor(Math.log2(sosa)), side = sosa < 2 ** g * 1.5 ? i18n('côté père') : i18n('côté mère');
        if (g === 2) return `${female ? i18n('la grand-mère') : i18n('le grand-père')} (${side})`;
        if (g === 3) return `${female ? i18n('l’arrière-grand-mère') : i18n('l’arrière-grand-père')} (${side})`;
        return i18n('un ancêtre, {n} générations plus haut ({side})', {n: String(g), side}); };
    /** les faits d'une fiche avec leurs sources (lib/tresors_lot27b.php), gardés le temps de la page */
    const factsMemo = new Map();
    Y.facts = (T, id) => { if (!factsMemo.has(id)) factsMemo.set(id, Y.get(T, 'facts', {person_id: id}).then(r => r.events || [])); return factsMemo.get(id); };
    window.addEventListener('lcnda:data-changed', () => factsMemo.clear());
    Y.srcHtml = ev => (ev?.sources?.length ? `<p class="h-l27b-src">📎 ${ev.sources.map(s => (s.url ? H().src(s.url, s.title) : esc(s.title))).join(' · ')}</p>` : `<p class="h-l27b-src">📎 ${esc(i18n('D’après la fiche (aucune source notée)'))}</p>`);
    Y.srcText = ev => (ev?.sources?.length ? i18n('Source : {list}', {list: ev.sources.map(s => s.title + (s.url ? ` ↗ ${s.url}` : '')).join(' ; ')}) : i18n('D’après la fiche (aucune source notée)'));

    /* ═════════ ▦ 14. Les étiquettes à code QR des objets de famille ═════════ */
    const utf8Len = s => new TextEncoder().encode(s).length;
    /** le texte qui tient dans le code (le générateur de l'app va jusqu'à 213 octets) : coupé au mot, avec « … » */
    Y.fit = (text, max) => { let t = String(text || '').trim(); if (utf8Len(t) <= max) return t; const w = t.split(/(\s+)/); while (w.length && utf8Len(w.join('') + '…') > max) w.pop(); t = w.join('').trim(); return (t || String(text).slice(0, Math.floor(max / 4))) + '…'; };
    /** l'histoire d'un objet, tirée de l'inventaire : le nom, la sorte, l'histoire, d'où il vient, et ses passages de main en main (les fiches montrables) */
    Y.objStory = (T, tr, o) => { const who = pp => { const p = pp ? tr.byId.get(Number(pp.id)) : null; return p && H().safe(p) ? T.name(p) : ''; };
        const steps = (o.transfers || []).map(t => { const a = who(t.from_person), b = who(t.to_person), y = t.year || String(t.date_text || '').match(/\d{4}/)?.[0] || ''; return a && b ? `${y ? y + ' : ' : ''}${a} → ${b}` : b ? `${y ? y + ' : ' : ''}→ ${b}` : ''; }).filter(Boolean);
        return [o.title + (o.kind ? ` (${o.kind})` : ''), o.description, o.origin_text, steps.join('. ')].map(s => String(s || '').trim()).filter(Boolean).join('\n'); };
    /** le code QR dessiné en millimètres (un seul tracé, net à l'impression) */
    Y.qrSvg = (text, x, y, w, dark = '#111111') => { const q = ext.qr.encode(text), n = q.size + 2, k = w / n; let d = '';
        q.modules.forEach((row, yy) => { let xx = 0; while (xx < q.size) { if (!row[xx]) { xx++; continue; } let e = xx; while (e < q.size && row[e]) e++; d += `M${xx + 1},${yy + 1}h${e - xx}v1h${xx - e}z`; xx = e; } });
        return `<rect x="${H().r(x)}" y="${H().r(y)}" width="${H().r(w)}" height="${H().r(w)}" fill="#fff"/><path transform="translate(${H().r(x)} ${H().r(y)}) scale(${H().r(k * 1000) / 1000})" d="${d}" fill="${dark}" shape-rendering="crispEdges"/>`; };
    const QR_FMT = {petit: {w: 38, h: 46, cols: 5, rows: 6, q: 30}, moyen: {w: 62, h: 72, cols: 3, rows: 4, q: 50}, carte: {w: 90, h: 52, cols: 2, rows: 5, q: 42}};
    async function renderQr(host, T) {
        css(); host.classList.add('h-l24');
        const [tr, objs] = await Promise.all([T.tree(), T.api('family_objects').then(r => r.objects || []).catch(() => [])]);
        if (!ext.qr?.encode) { host.innerHTML = T.empty(i18n('Le générateur de codes QR de l’app n’est pas chargé.'), {icon: '▦'}); return; }
        if (!objs.length) { host.innerHTML = T.empty(i18n('Aucun objet de famille pour l’instant.'), {icon: '▦', hint: i18n('Ajoute les objets dans 🏺 L’inventaire des objets de famille : le nom, l’histoire, de qui il vient.')}); return; }
        const MAX = Math.min(200, ext.qr.maxBytes?.() || 200);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une étiquette à coller sous chaque objet de famille : le code QR contient directement le texte de son histoire, sans aucun lien Internet. N’importe quel téléphone l’affiche, même sans réseau, même dans cent ans.'))}</p>`,
            controls: `<label>${esc(i18n('L’objet'))}<select name="obj"><option value="">${esc(i18n('Tous les objets'))}</option>${objs.map(o => `<option value="${o.id}">${esc(o.title)}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le format'))}</span>${H().seg('fmt', [['petit', i18n('Petites (30 par page)')], ['moyen', i18n('Moyennes (12 par page)')], ['carte', i18n('Cartes avec le texte (10 par page)')]], 'moyen')}</div>
                ${Y.kiosk() ? '' : `<label style="flex:1 1 100%">${esc(i18n('Le texte du code, pour l’objet choisi (modifiable, gardé nulle part)'))}<textarea name="txt" rows="3" maxlength="400" data-nosave></textarea></label>`}
                <label class="checkbox-line"><input type="checkbox" name="name" checked> ${esc(i18n('Le nom de l’objet sous le code'))}</label>
                ${Y.colorSlot('ink', i18n('Le cadre et le nom'), '#1f4e9a')}${Y.colorSlot('dark', i18n('Le code'), '#111111')}`,
            draw: form => {
                const one = objs.find(o => String(o.id) === form.elements.obj.value), list = one ? [one] : objs, fmt = QR_FMT[H().segVal(form, 'fmt')] || QR_FMT.moyen, ink = Y.color(form, 'ink', '#1f4e9a'), dark = Y.color(form, 'dark', '#111111'), x = H().x, pages = [];
                const own = one && !Y.kiosk() ? String(form.elements.txt?.value || '').trim() : '';
                const labels = list.map(o => { const full = own || Y.objStory(T, tr, o), text = Y.fit(full, MAX); return {o, full, text, cut: text !== full.trim()}; });
                const per = fmt.cols * fmt.rows, reps = one ? per : 1, all = one ? Array.from({length: reps}, () => labels[0]) : labels, ox = (210 - fmt.cols * fmt.w) / 2, oy = (297 - fmt.rows * fmt.h) / 2;
                for (let i = 0; i < all.length; i += per) { let s = '';
                    all.slice(i, i + per).forEach((l, k) => { const cx = ox + (k % fmt.cols) * fmt.w, cy = oy + Math.floor(k / fmt.cols) * fmt.h, wide = fmt === QR_FMT.carte;
                        s += `<rect x="${H().r(cx + 1)}" y="${H().r(cy + 1)}" width="${fmt.w - 2}" height="${fmt.h - 2}" fill="#fff" stroke="${ink}" stroke-width="0.4" stroke-dasharray="1.6 1"/>`;
                        s += Y.qrSvg(l.text, wide ? cx + 4 : cx + (fmt.w - fmt.q) / 2, cy + 4, fmt.q, dark);
                        if (wide) { s += `<text x="${cx + 50}" y="${cy + 10}" font-size="3.6" font-weight="700" fill="${ink}">${x(H().wrap(l.o.title, 22)[0])}</text>` + H().lines(cx + 50, cy + 15, H().wrap(l.text.split('\n').slice(1).join(' '), 26).slice(0, 9), 2.5, 1.3, 'fill="#333"'); }
                        else if (form.elements.name.checked) s += `<text x="${H().r(cx + fmt.w / 2)}" y="${H().r(cy + fmt.q + 8.5)}" text-anchor="middle" font-size="${fmt === QR_FMT.petit ? 2.6 : 3.6}" font-weight="700" fill="${ink}">${x(H().wrap(l.o.title, fmt === QR_FMT.petit ? 20 : 30)[0])}</text>`; });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('Les étiquettes à code QR'), name: 'etiquettes-qr', labels};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ul class="h-l21-list" data-qr-list style="grid-column:1/-1">${res.labels.map(l => `<li><b>${esc(l.o.title)}</b> · <span class="h-l26-muted">${esc(i18n('{n} octets sur {m}', {n: String(utf8Len(l.text)), m: String(MAX)}))}${l.cut ? ' · ' + esc(i18n('raccourci : écris un texte plus court ci-dessus')) : ''}</span><br><span data-qr-text style="white-space:pre-line">${esc(l.text)}</span></li>`).join('')}</ul>`)});
        Y.setup(c.form, 'qr-objets');
        X.acts(host, T, c, [{icon: '📄', label: i18n('Les textes des codes (fichier texte)'), name: 'etiquettes-qr.txt', make: () => Y.txt((c.last?.labels || []).map(l => l.text).join('\n\n———\n\n'))}]);
    }
    F.push({key: 'qr-objets', group: 'creer', icon: '▦', title: 'Les étiquettes à code QR des objets de famille', desc: 'Une étiquette à coller sous chaque objet : le code QR contient l’histoire de l’objet elle-même, sans lien Internet, lisible par n’importe quel téléphone.', render: renderQr});
    ext.tresorRelated['qr-objets'] = [[i18n('🏺 L’inventaire des objets de famille'), () => ext.tresors.open('objets-famille')]];

    /* ═════════ 📄 15. Le CV de l'ancêtre ═════════ */
    /** des savoir-faire devinés d'après le métier (des repères généraux, présentés comme « déduits ») */
    const SKILLS = [[/cultiv|laboureu|agricult|fermier|métayer|paysan|vigneron|journalier/i, [N('le travail de la terre'), N('le soin des bêtes'), N('la lecture du temps et des saisons')]],
        [/meunier/i, [N('la mouture du grain'), N('l’entretien des meules'), N('la conduite de l’eau du bief')]], [/forgeron|maréchal/i, [N('le travail du fer au feu'), N('le ferrage des chevaux')]],
        [/menuis|charpent|ébénist|tonnel|charron|sabotier/i, [N('le travail du bois'), N('le tracé et l’assemblage')]], [/tisser|tisserand|couturi|lingère|tailleur|fileuse|brodeu/i, [N('la couture et le travail des tissus'), N('la patience et la précision')]],
        [/boulang|pâtiss|cuisin|boucher|charcut/i, [N('la cuisine et la conservation des aliments'), N('le lever avant le jour')]], [/institut|maître d’école|professeur|régent/i, [N('la lecture, l’écriture et le calcul'), N('la transmission du savoir')]],
        [/marchand|commerç|négociant|épicier|colporteur/i, [N('le commerce et le calcul'), N('la parole et la négociation')]], [/domestique|servante|bonne|valet/i, [N('la tenue d’une maison'), N('le service et l’organisation')]],
        [/maçon|tailleur de pierre|couvreur|carrier/i, [N('la construction en pierre'), N('le travail en hauteur')]], [/pêcheur|marin|matelot|batelier/i, [N('la navigation'), N('la pêche et les nœuds')]],
        [/cordonn|bourrelier|tanneur/i, [N('le travail du cuir')]], [/mineur/i, [N('le travail sous terre'), N('la solidarité d’équipe')]], [/sage-femme|infirmi/i, [N('les soins aux autres')]], [/notaire|clerc|greffier|employé|comptable/i, [N('l’écriture des actes'), N('l’ordre et la rigueur')]]];
    Y.skills = occs => { const out = new Set(); occs.forEach(o => SKILLS.forEach(([re, l]) => { if (re.test(o)) l.forEach(s => out.add(i18n(s))); })); return [...out]; };
    const CV_PLACE = new Set(['BIRT', 'CHR', 'BAPM', 'RESI', 'CENS', 'MARR', 'DEAT', 'BURI', 'EMIG', 'IMMI']);
    /** le modèle du CV : état civil, parcours, domiciles (et déménagements), famille, compétences, sources */
    Y.cv = async (T, tr, p, langs = []) => {
        const ev = await Y.facts(T, p.id), occ = ev.filter(e => e.tag === 'OCCU' && e.what), jobs = occ.length ? occ.map(e => ({y: e.year, s: e.what, place: e.place, ev: e})) : p.occ ? [{y: null, s: p.occ, place: ''}] : [];
        const moves = []; ev.filter(e => CV_PLACE.has(e.tag) && e.place).forEach(e => { if (!moves.length || moves[moves.length - 1].place !== e.place) moves.push({y: e.year, place: e.place, label: e.label}); });
        const spouses = (tr.fams.get(p.id) || []).map(f => ({o: tr.byId.get(f.a === p.id ? f.b : f.a), y: f.my, place: T.place(tr, f.mplace)})), kids = [...new Set(tr.kids.get(p.id) || [])].length;
        const other = ev.filter(e => !CV_PLACE.has(e.tag) && e.tag !== 'OCCU' && e.label).slice(0, 6), age = p.by && p.dy ? p.dy - p.by : null;
        const skills = Y.skills(jobs.map(j => j.s));
        if (moves.length > 2) skills.push(i18n('le sens de l’adaptation ({n} lieux de vie)', {n: String(moves.length)}));
        if (kids >= 3) skills.push(i18n('l’organisation d’une grande famille ({n} enfants)', {n: String(kids)}));
        if (age >= 80) skills.push(i18n('une belle endurance ({n} ans de vie)', {n: String(age)}));
        const srcs = [...new Map(ev.flatMap(e => e.sources || []).map(s => [s.title, s])).values()];
        return {p, jobs, moves, spouses, kids, other, skills, srcs, langs, born: T.g(p, 'Né {when}{where}', 'Née {when}{where}', {when: T.on(p.bd, p.by) || '?', where: p.bplace ? ' ' + T.at(T.place(tr, p.bplace)) : ''}),
            died: p.dy ? T.g(p, 'Mort {when}{where}', 'Morte {when}{where}', {when: T.on(p.dd, p.dy), where: p.dplace ? ' ' + T.at(T.place(tr, p.dplace)) : ''}) : ''};
    };
    Y.cvSections = (T, m, withSkills) => [
        [i18n('Parcours professionnel'), m.jobs.length ? m.jobs.map(j => `${j.y ? j.y + ' — ' : ''}${j.s}${j.place ? ' ' + T.at(j.place) : ''}`) : [i18n('Métier non noté sur la fiche')]],
        [i18n('Domiciles et déménagements'), m.moves.length ? [...m.moves.map(v => `${v.y ? v.y + ' — ' : ''}${v.place} (${v.label})`), i18n('{n} déménagements connus', {n: String(Math.max(0, m.moves.length - 1))})] : [i18n('Aucun lieu noté')]],
        [i18n('Situation de famille'), [...m.spouses.map(s => (s.o && H().safe(s.o) ? i18n('Marié(e) à {name}{when}', {name: T.name(s.o), when: s.y ? ' ' + T.on(null, s.y) : ''}) : i18n('Marié(e)'))), ...(m.kids ? [T.pl(m.kids, 'enfant')] : [])].filter(Boolean)],
        ...(m.other.length ? [[i18n('Autres étapes'), m.other.map(e => `${e.year ? e.year + ' — ' : ''}${e.label}${e.what ? ' : ' + e.what : ''}`)]] : []),
        ...(withSkills && m.skills.length ? [[i18n('Compétences (déduites, pour sourire)'), m.skills]] : []),
        ...(m.langs.length ? [[i18n('Langues'), m.langs]] : []),
        [i18n('Références (sources)'), m.srcs.length ? m.srcs.slice(0, 5).map(s => s.title) : [i18n('D’après la fiche (aucune source notée)')]]];
    Y.cvPage = (T, m, tpl, ink, withSkills) => { const x = H().x, r = H().r, secs = Y.cvSections(T, m, withSkills), name = T.name(m.p);
        const block = (x0, y0, w, list, size = 3.4, head = ink) => { let s = '', y = y0, cw = Math.floor(w / (size * 0.5));
            list.forEach(([h, items]) => { if (y > 280) return; s += `<text x="${x0}" y="${r(y)}" font-size="${size + 1.4}" font-weight="700" fill="${head}">${x(h)}</text><line x1="${x0}" y1="${r(y + 1.6)}" x2="${x0 + w}" y2="${r(y + 1.6)}" stroke="${head}" stroke-width="0.3"/>`; y += size + 4;
                items.forEach(it => { const ls = H().wrap(`• ${it}`, cw).slice(0, 4); if (y > 285) return; s += H().lines(x0, r(y), ls, size, 1.3); y += ls.length * size * 1.3 + 1.2; }); y += 4; }); return s; };
        if (tpl === 'moderne') return H().a4(`<rect width="210" height="46" fill="${ink}"/><text x="16" y="24" font-size="11" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${x(name)}</text><text x="16" y="33" font-size="4.2" fill="#fff" font-family="system-ui,sans-serif">${x(m.born)}${m.died ? ' · ' + x(m.died) : ''}</text><text x="16" y="40" font-size="3.6" fill="#fff" font-family="system-ui,sans-serif">${x(m.jobs[0]?.s || '')}</text>
            <g font-family="system-ui,sans-serif">${block(16, 58, 112, secs.slice(0, 3))}${block(138, 58, 58, secs.slice(3), 3, ink)}</g>`);
        if (tpl === 'ancien') return H().a4(`<rect width="210" height="297" fill="#f6edd8"/><rect x="9" y="9" width="192" height="279" fill="none" stroke="${ink}" stroke-width="0.8"/><rect x="12" y="12" width="186" height="273" fill="none" stroke="${ink}" stroke-width="0.3"/>
            <text x="105" y="28" text-anchor="middle" font-size="5" font-style="italic" fill="${ink}">${x(i18n('Curriculum vitæ'))}</text><text x="105" y="40" text-anchor="middle" font-size="10" font-weight="700" fill="${ink}">${x(name)}</text><text x="105" y="48" text-anchor="middle" font-size="3.8">${x(m.born)}${m.died ? ' · ' + x(m.died) : ''}</text>
            <text x="105" y="55" text-anchor="middle" font-size="5" fill="${ink}">❦</text>${block(24, 66, 162, secs, 3.6)}`);
        return H().a4(`<rect width="64" height="297" fill="${ink}" opacity="0.12"/><rect width="3" height="297" fill="${ink}"/><text x="10" y="26" font-size="7.5" font-weight="800" fill="${ink}">${x(H().wrap(name, 16)[0])}</text>${H().wrap(name, 16)[1] ? `<text x="10" y="34" font-size="7.5" font-weight="800" fill="${ink}">${x(H().wrap(name, 16)[1])}</text>` : ''}
            ${H().lines(10, 46, H().wrap(m.born, 28), 3.2, 1.3)}${m.died ? H().lines(10, 60, H().wrap(m.died, 28), 3.2, 1.3) : ''}${block(10, 78, 48, secs.slice(4), 3)}${block(74, 22, 122, secs.slice(0, 4))}`); };
    async function renderCv(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr), list = tr.people.filter(Y.dead);
        if (!st || !list.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '📄'}); return; }
        const langRows = (await T.api('tresor26', {what: 'languages'}).catch(() => ({}))).rows || [], def = Y.dead(st) ? st : list[0];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Le parcours d’un ancêtre mis en page comme un CV d’aujourd’hui : ses métiers, ses déménagements, sa famille, et quelques « compétences » devinées d’après son métier. Tout vient de sa fiche et de ses sources.'))}</p>`,
            controls: `<label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le modèle'))}</span>${H().seg('tpl', [['classique', i18n('Classique')], ['moderne', i18n('Moderne')], ['ancien', i18n('À l’ancienne')]], 'classique')}</div>
                <label class="checkbox-line"><input type="checkbox" name="skills" checked> ${esc(i18n('Les compétences déduites'))}</label>${Y.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: async form => { const p = tr.byId.get(Number(form.elements.who.value)) || def; if (!Y.dead(p)) return {empty: T.empty(i18n('Choisis un ancêtre disparu.'), {icon: '📄'})};
                const m = await Y.cv(T, tr, p, langRows.filter(l => l.person_id === p.id).map(l => l.language));
                return {pages: [Y.cvPage(T, m, H().segVal(form, 'tpl') || 'classique', Y.color(form, 'ink', '#1f4e9a'), form.elements.skills.checked)], title: i18n('Le CV de {name}', {name: T.name(p)}), name: 'cv-ancetre', m}; },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-cv-sum style="grid-column:1/-1">${esc(i18n('{n} métiers, {m} lieux de vie, {k} sources', {n: String(res.m.jobs.length), m: String(res.m.moves.length), k: String(res.m.srcs.length)}))}</p>`)});
        Y.setup(c.form, 'cv-ancetre');
        X.acts(host, T, c, [{icon: '📄', label: i18n('Le CV en texte'), name: 'cv-ancetre.txt', make: () => { const m = c.last?.m; return m ? Y.txt([T.name(m.p), m.born, m.died, '', ...Y.cvSections(T, m, true).flatMap(([h, l]) => [h.toUpperCase(), ...l.map(s => '• ' + s), ''])].filter(s => s != null).join('\n')) : null; }}]);
    }
    F.push({key: 'cv-ancetre', group: 'creer', icon: '📄', title: 'Le CV de l’ancêtre', desc: 'Le parcours d’un ancêtre façon CV : métiers, déménagements, famille, « compétences » devinées d’après son métier, avec ses sources. Trois modèles.', render: renderCv});
    ext.tresorRelated['cv-ancetre'] = [[i18n('🧭 Les métiers de la lignée'), () => ext.tresors.open('metiers-lignee')]];

    /* ═════════ 🎙 16. L'interview imaginaire d'un ancêtre ═════════ */
    /** les questions et les réponses : {q, a, ev (le fait et ses sources) | inv: true (imaginé)} */
    Y.interview = async (T, tr, p, inv) => {
        const ev = await Y.facts(T, p.id), first = X.first(p) || T.name(p), out = [], g = (m, f, v) => T.g(p, m, f, v), bp = T.place(tr, p.bplace) || '';
        const b = ev.find(e => ['BIRT', 'CHR', 'BAPM'].includes(e.tag));
        if (p.by) out.push({q: i18n('Bonjour {first}. Où et quand êtes-vous venu au monde ?', {first}), a: g('Je suis né {when}{where}.', 'Je suis née {when}{where}.', {when: T.on(p.bd, p.by), where: bp ? ' ' + T.at(bp) : ''}), ev: b || null});
        const fa = tr.byId.get(p.father), mo = tr.byId.get(p.mother), par = [fa, mo].filter(H().safe);
        if (par.length) out.push({q: i18n('Qui étaient vos parents ?'), a: i18n('Mes parents s’appelaient {list}.', {list: T.and(par.map(x => T.name(x)))}), ev: null, tree: true});
        ev.filter(e => e.tag === 'OCCU' && e.what).slice(0, 3).forEach((e, i) => out.push({q: i ? i18n('Avez-vous fait un autre métier ?') : i18n('Quel était votre métier ?'), a: i18n('J’étais {occ}{when}{where}.', {occ: e.what, when: e.year ? ' ' + T.on(e.date, e.year) : '', where: e.place ? ' ' + T.at(e.place) : ''}), ev: e}));
        if (!ev.some(e => e.tag === 'OCCU') && p.occ) out.push({q: i18n('Quel était votre métier ?'), a: i18n('J’étais {occ}{when}{where}.', {occ: p.occ, when: '', where: ''}), ev: null});
        if (inv && (p.occ || ev.some(e => e.tag === 'OCCU'))) out.push({q: i18n('Qu’est-ce qui était le plus dur dans ce travail ?'), a: i18n('Peut-être les journées longues et le froid de l’hiver ; on ne se plaignait pas beaucoup, il fallait que le travail soit fait.'), inv: true});
        (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (!o || !H().safe(o)) return; const e = ev.find(x => ['MARR', 'MRCI', 'MRRE'].includes(x.tag) && x.year === f.my) || null;
            out.push({q: i18n('Parlez-nous de votre mariage.'), a: i18n('J’ai épousé {name}{when}{where}.', {name: T.name(o), when: f.my ? ' ' + T.on(f.md, f.my) : '', where: f.mplace ? ' ' + T.at(T.place(tr, f.mplace)) : ''}), ev: e});
            if (inv) out.push({q: i18n('Comment vous êtes-vous rencontrés ?'), a: i18n('Peut-être à un bal de village, à une foire ou à une fête des moissons, comme beaucoup à l’époque.'), inv: true}); });
        const kids = [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(Boolean);
        if (kids.length) { const named = kids.filter(H().safe).map(k => X.first(k) || T.name(k)); out.push({q: i18n('Avez-vous eu des enfants ?'), a: named.length ? i18n('J’ai eu {n} enfants, dont {list}.', {n: String(kids.length), list: T.and(named.slice(0, 8))}) : i18n('J’ai eu {n} enfants.', {n: String(kids.length)}), ev: null, tree: true}); }
        ev.filter(e => ['RESI', 'CENS', 'EMIG', 'IMMI'].includes(e.tag) && e.place).slice(0, 3).forEach(e => out.push({q: i18n('Où avez-vous habité ?'), a: i18n('{when}, je vivais {where}.', {when: e.year ? T.on(e.date, e.year) : i18n('Un temps'), where: T.at(e.place)}).replace(/^./, c => c.toUpperCase()), ev: e}));
        if (inv) out.push({q: i18n('Comment était la vie {where} ?', {where: bp ? T.at(bp) : i18n('au village')}), a: i18n('On imagine les chemins de terre, les veillées au coin du feu et les nouvelles qui arrivaient lentement ; chacun connaissait tout le monde.'), inv: true},
            {q: i18n('Qu’aimeriez-vous dire à vos descendants ?'), a: i18n('Prenez soin les uns des autres, et n’oubliez pas d’où vous venez.'), inv: true});
        const d = ev.find(e => e.tag === 'DEAT');
        if (p.dy) out.push({q: i18n('Le mot de la fin'), a: g('Note : {first} est mort {when}{where}{age}.', 'Note : {first} est morte {when}{where}{age}.', {first, when: T.on(p.dd, p.dy), where: p.dplace ? ' ' + T.at(T.place(tr, p.dplace)) : '', age: p.by ? i18n(', à {n} ans', {n: String(T.ageAt(p, p.dd, p.dy))}) : ''}), ev: d || null, note: true});
        return out; };
    async function renderInterview(host, T) {
        css(); const tr = await T.tree(), st = H().startSafe(T, tr), list = tr.people.filter(Y.dead);
        if (!st || !list.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🎙'}); return; }
        const def = Y.dead(st) ? st : list[0];
        const pg = Y.page(host, T, {key: 'interview-imaginaire', intro: `<p class="h-l21-note">${esc(i18n('Une interview écrite comme si on pouvait parler à l’ancêtre : les réponses viennent des faits connus, chacun avec sa source. Ce qui est inventé est écrit en italique et annoncé « imaginé » : rien ne dit que c’est vrai.'))}</p>`,
            controls: `<label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label>
                <label class="checkbox-line"><input type="checkbox" name="inv" checked> ${esc(i18n('Ajouter des passages imaginés (signalés)'))}</label>`,
            draw: async form => { const p = tr.byId.get(Number(form.elements.who.value)) || def, qa = await Y.interview(T, tr, p, form.elements.inv.checked);
                const html = `<h3>${esc(i18n('Interview imaginaire de {name}', {name: T.name(p)}))}</h3><div class="h-l27b-qa" data-iv>${qa.map(o => `<div data-iv-inv="${o.inv ? 1 : 0}"><p class="h-l27b-q">${esc(o.q)}</p>
                    ${o.inv ? `<p class="h-l27b-a"><span class="h-l27b-inv">${esc(o.a)}</span><span class="h-l27b-tag">${esc(i18n('✍ imaginé'))}</span></p>` : `<p class="h-l27b-a">${esc(o.a)}</p>${o.tree ? `<p class="h-l27b-src">📎 ${esc(i18n('D’après l’arbre'))}</p>` : Y.srcHtml(o.ev)}`}</div>`).join('')}</div>
                    ${qa.some(o => o.inv) ? `<p class="h-l21-warn">${esc(i18n('Les passages en italique marqués « imaginé » sont inventés pour donner vie à l’interview.'))}</p>` : ''}`;
                return {html, p, qa}; }});
        const blocks = () => { const r = pg.last; if (!r) return []; return [...r.qa.flatMap(o => [{t: 'q', s: o.q}, o.inv ? {t: 'inv', s: `${o.a} [${i18n('imaginé')}]`} : {t: 'a', s: o.a}, ...(o.inv ? [] : [{t: 'src', s: o.tree ? i18n('D’après l’arbre') : Y.srcText(o.ev)}])]),
            ...(r.qa.some(o => o.inv) ? [{t: 'src', s: i18n('Les passages en italique marqués « imaginé » sont inventés pour donner vie à l’interview.')}] : [])]; };
        const title = () => i18n('Interview imaginaire de {name}', {name: pg.last ? T.name(pg.last.p) : ''});
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => H().print(title(), Y.textPages(title(), blocks()))},
            exports: [{icon: '📄', label: i18n('L’interview en texte'), name: 'interview-imaginaire.txt', media: false, make: async () => Y.txt([title(), '', ...blocks().map(b => (b.t === 'q' ? '— ' + b.s : b.t === 'src' ? '   ' + b.s + '\n' : b.s))].join('\n'))}]});
    }
    F.push({key: 'interview-imaginaire', group: 'memoire', icon: '🎙', title: 'L’interview imaginaire d’un ancêtre', desc: 'Des questions et des réponses écrites d’après les faits connus, avec leurs sources ; ce qui est inventé est en italique et annoncé comme imaginé.', render: renderInterview});
    ext.tresorRelated['interview-imaginaire'] = [[i18n('🎙️ L’entretien guidé'), () => ext.tresors.open('entretien')]];

    /* ═════════ ⏱ 17. La famille racontée en une minute ═════════ */
    const WPM = {enfants: 110, adultes: 150, discours: 125};
    /** les chiffres de la famille (ancêtres montrables de la personne choisie) */
    Y.minuteFacts = (T, tr, root) => { const all = X.tree(T, tr, root, 10).filter(a => H().safe(a.p)), ps = all.map(a => a.p), top = arr => { const m = new Map(); arr.filter(Boolean).forEach(v => m.set(v, (m.get(v) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]); };
        const oldest = ps.filter(p => p.by).sort((a, b) => a.by - b.by)[0], longest = ps.filter(p => p.by && p.dy).sort((a, b) => (b.dy - b.by) - (a.dy - a.by))[0];
        return {n: ps.length, gens: all.length ? Math.max(...all.map(a => a.gen)) + 1 : 0, oldest, longest, places: top(ps.map(p => T.place(tr, p.bplace))).slice(0, 3), jobs: top(ps.map(p => p.occ && p.occ.toLowerCase())).slice(0, 3), name: X.surname(T, tr) || (root.last || '').toUpperCase()}; };
    Y.minuteText = (T, f, v) => { const pl = T.and(f.places), jb = T.and(f.jobs), o = f.oldest, l = f.longest, out = [];
        if (v === 'enfants') { out.push(i18n('Il était une fois la famille {name}.', {name: f.name}));
            if (o) out.push(i18n('Le plus ancien ancêtre que l’on connaît s’appelait {who}. Il est venu au monde en {year}, il y a {n} ans !', {who: T.name(o), year: String(o.by), n: String(yearNow() - o.by)}));
            if (pl) out.push(i18n('Nos ancêtres vivaient à {places}.', {places: pl})); if (jb) out.push(i18n('Ils étaient {jobs}.', {jobs: jb}));
            if (l) out.push(i18n('{who} a vécu {n} ans : c’est le record de la famille.', {who: T.name(l), n: String(l.dy - l.by)}));
            out.push(i18n('Nous connaissons {n} ancêtres, sur {g} générations. Et toi, tu es la suite de l’histoire !', {n: String(f.n), g: String(f.gens)})); }
        else if (v === 'discours') { out.push(i18n('Chers tous, chère famille {name},', {name: f.name}));
            out.push(i18n('Si nous sommes réunis aujourd’hui, c’est grâce à {n} ancêtres que nous connaissons, sur {g} générations.', {n: String(f.n), g: String(f.gens)}));
            if (o) out.push(i18n('Tout commence avec {who}, né en {year}.', {who: T.name(o), year: String(o.by)})); if (pl) out.push(i18n('Ils ont vécu à {places}', {places: pl}) + (jb ? i18n(', ils étaient {jobs}.', {jobs: jb}) : '.'));
            if (l) out.push(i18n('{who} nous a montré l’exemple en vivant {n} ans.', {who: T.name(l), n: String(l.dy - l.by)}));
            out.push(i18n('Levons notre verre à eux, et à tous ceux qui viendront après nous !')); }
        else { out.push(i18n('La famille {name}, en une minute.', {name: f.name}));
            out.push(i18n('L’arbre compte {n} ancêtres connus sur {g} générations.', {n: String(f.n), g: String(f.gens)}));
            if (o) out.push(i18n('Le plus ancien est {who}, né en {year}{where}.', {who: T.name(o), year: String(o.by), where: ''}));
            if (pl) out.push(i18n('Les lieux qui reviennent le plus : {places}.', {places: pl})); if (jb) out.push(i18n('Les métiers les plus fréquents : {jobs}.', {jobs: jb}));
            if (l) out.push(i18n('La vie la plus longue : {who}, {n} ans.', {who: T.name(l), n: String(l.dy - l.by)}));
            out.push(i18n('Chaque génération a transmis quelque chose à la suivante : c’est à nous de continuer.')); }
        return out.join(' '); };
    const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
    async function renderMinute(host, T) {
        css(); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '⏱'}); return; }
        let timer = 0, t0 = 0, speaking = false;
        const stopAll = () => { clearInterval(timer); timer = 0; if (speaking) { T.hush(); speaking = false; } };
        const pg = Y.page(host, T, {key: 'famille-minute', intro: `<p class="h-l21-note">${esc(i18n('Un petit texte à lire à voix haute, en une minute environ : pour les enfants, pour les adultes, ou comme un discours de fête. Tu peux le modifier avant de le lire ; le chronomètre te dit si tu tiens la minute.'))}</p>`,
            controls: `<label>${esc(i18n('La famille de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('La version'))}</span>${H().seg('v', [['enfants', i18n('Pour les enfants')], ['adultes', i18n('Pour les adultes')], ['discours', i18n('Un discours')]], 'adultes')}</div>`,
            draw: form => { stopAll(); const root = tr.byId.get(Number(form.elements.who.value)) || st, v = H().segVal(form, 'v') || 'adultes', text = Y.minuteText(T, Y.minuteFacts(T, tr, root), v);
                return {v, text, html: `<textarea class="h-l27b-text" data-min-text aria-label="${esc(i18n('Le texte à lire'))}">${esc(text)}</textarea>
                    <p class="h-l26-muted" data-min-est></p><div class="h-l26-row h-tr-noprint"><span class="h-l27b-clock" data-min-clock>0,0 s</span>
                    <button type="button" class="button" data-min-go>${esc(i18n('▶ Chronomètre'))}</button><button type="button" class="button secondary" data-min-stop>⏹</button>
                    <button type="button" class="button secondary" data-min-say>${esc(i18n('🔊 Lire à voix haute'))}</button><button type="button" class="button secondary" data-min-reset>${esc(i18n('↺ Le texte de départ'))}</button></div><p data-min-res></p>`,
                    after: out => { const ta = out.querySelector('[data-min-text]'), est = () => { const n = words(ta.value), s = Math.round(n / WPM[v] * 60); out.querySelector('[data-min-est]').textContent = i18n('{n} mots · lecture estimée : {s} s (à {w} mots par minute)', {n: String(n), s: String(s), w: String(WPM[v])}); };
                        ta.addEventListener('input', est); est();
                        out.querySelector('[data-min-reset]').addEventListener('click', () => { ta.value = text; est(); });
                        out.querySelector('[data-min-go]').addEventListener('click', () => { clearInterval(timer); t0 = performance.now(); out.querySelector('[data-min-res]').textContent = ''; timer = setInterval(() => { out.querySelector('[data-min-clock]').textContent = `${((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')} s`; }, 100); });
                        out.querySelector('[data-min-stop]').addEventListener('click', () => { if (!timer && !speaking) return; const s = (performance.now() - t0) / 1000; stopAll(); out.querySelector('[data-min-clock]').textContent = `${s.toFixed(1).replace('.', ',')} s`;
                            out.querySelector('[data-min-res]').textContent = s < 50 ? i18n('Un peu rapide : tu as encore le temps de respirer.') : s <= 70 ? i18n('Bravo : pile une minute !') : i18n('Un peu long : raccourcis une phrase.'); });
                        out.querySelector('[data-min-say]').addEventListener('click', async () => { if (!window.speechSynthesis) { T.toast(i18n('Ce navigateur ne sait pas lire à voix haute.'), 'error'); return; }
                            stopAll(); speaking = true; t0 = performance.now(); timer = setInterval(() => { out.querySelector('[data-min-clock]').textContent = `${((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')} s`; }, 100);
                            await T.say(ta.value, {rate: v === 'enfants' ? 0.9 : 1}); if (speaking) { speaking = false; clearInterval(timer); timer = 0; } }); } }; }});
        const obs = new MutationObserver(() => { if (!host.isConnected) { stopAll(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        const cur = () => host.querySelector('[data-min-text]')?.value || pg.last?.text || '';
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => H().print(i18n('La famille en une minute'), Y.textPages(i18n('La famille en une minute'), cur().split(/(?<=[.!?])\s+/).map(s => ({t: 'big', s}))))},
            exports: [{icon: '📄', label: i18n('Le texte (fichier texte)'), name: 'famille-en-une-minute.txt', media: false, make: async () => Y.txt(cur())}]});
    }
    F.push({key: 'famille-minute', group: 'memoire', icon: '⏱', title: 'La famille racontée en une minute', desc: 'Un texte à lire à voix haute en une minute, pour les enfants, les adultes ou en discours, avec un chronomètre et la voix de l’ordinateur si on veut.', render: renderMinute});
    ext.tresorRelated['famille-minute'] = [[i18n('🍽️ L’ancêtre du jour à raconter à table'), () => ext.tresors.open('ancetre-table')]];

    /* ═════════ 📢 19. L'affiche « Avez-vous connu… ? » ═════════ */
    async function renderPoster(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), list = tr.people.filter(Y.dead);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '📢'}); return; }
        const st = H().startSafe(T, tr), def = list.includes(st) ? st : list[0], ro = Y.kiosk();
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une affiche d’appel à témoins pour un ancêtre disparu, à poser à la mairie, à la boulangerie ou au club des aînés du village. Le contact, c’est toi qui l’écris : rien n’est rempli d’avance.'))}</p>`,
            controls: `<label>${esc(i18n('L’ancêtre (disparu)'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('Avez-vous connu…'))}"></label>
                ${ro ? '' : `<label style="flex:1 1 100%">${esc(i18n('Ce que nous cherchons'))}<textarea name="want" rows="3" maxlength="400" data-nosave>${esc(i18n('Des souvenirs, une photo, une lettre, ou simplement quelqu’un qui l’a croisé.'))}</textarea></label>
                <label style="flex:1 1 100%">${esc(i18n('Pour nous contacter (écris-le toi-même)'))}<textarea name="contact" rows="2" maxlength="200" data-nosave placeholder="${esc(i18n('un téléphone, une adresse…'))}"></textarea></label>`}
                <label class="checkbox-line"><input type="checkbox" name="photo" checked> ${esc(i18n('Son portrait'))}</label><label class="checkbox-line"><input type="checkbox" name="tabs" checked> ${esc(i18n('Les languettes à détacher'))}</label>
                ${Y.colorSlot('ink', i18n('La couleur'), '#b3261e')}`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)) || def; if (!Y.dead(p)) return {empty: T.empty(i18n('Choisis un ancêtre disparu.'), {icon: '📢'})};
                const ink = Y.color(form, 'ink', '#b3261e'), x = H().x, want = ro ? i18n('Des souvenirs, une photo, une lettre, ou simplement quelqu’un qui l’a croisé.') : form.elements.want.value.trim(), contact = ro ? '' : form.elements.contact.value.trim(), url = form.elements.photo.checked ? T.portraitUrl(p) : '';
                const facts = [T.life(p), p.bplace ? T.g(p, 'né {where}', 'née {where}', {where: T.at(T.place(tr, p.bplace))}) : '', p.dplace ? T.g(p, 'mort {where}', 'morte {where}', {where: T.at(T.place(tr, p.dplace))}) : '', p.occ].filter(Boolean);
                let s = `<rect x="8" y="8" width="194" height="281" fill="none" stroke="${ink}" stroke-width="2"/><rect x="8" y="8" width="194" height="34" fill="${ink}"/><text x="105" y="32" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${x(form.elements.title.value.trim() || i18n('Avez-vous connu…'))}</text>`;
                s += url ? `<image href="${esc(url)}" x="65" y="50" width="80" height="96" preserveAspectRatio="xMidYMid slice"/><rect x="65" y="50" width="80" height="96" fill="none" stroke="#111" stroke-width="0.6"/>` : `<rect x="65" y="50" width="80" height="96" fill="#f1ede4" stroke="#111" stroke-width="0.6"/><circle cx="105" cy="84" r="16" fill="#cfc6b5"/><path d="M77,146 q28,-48 56,0z" fill="#cfc6b5"/>`;
                s += `<text x="105" y="162" text-anchor="middle" font-size="11" font-weight="800">${x(T.name(p))} ?</text>` + H().lines(105, 171, facts.map(f => f), 4.6, 1.3, 'text-anchor="middle" fill="#333"');
                const yw = 171 + facts.length * 6 + 6;
                s += `<text x="20" y="${yw}" font-size="5" font-weight="700" fill="${ink}">${x(i18n('Nous cherchons :'))}</text>` + H().lines(20, yw + 7, H().wrap(want, 70).slice(0, 5), 4.4, 1.3);
                s += `<text x="20" y="${yw + 42}" font-size="4.4" font-style="italic">${x(i18n('Vous l’avez connu, vous avez une photo, une lettre, un souvenir ? Merci de nous le dire.'))}</text>`;
                if (contact) s += `<text x="20" y="${yw + 52}" font-size="5" font-weight="700" fill="${ink}">${x(i18n('Contact :'))}</text>` + H().lines(44, yw + 52, H().wrap(contact, 56).slice(0, 3), 4.6, 1.3);
                if (form.elements.tabs.checked && contact) { const n = 8, w = 194 / n; for (let i = 0; i < n; i++) { const tx = 8 + i * w; s += `<line x1="${H().r(tx)}" y1="262" x2="${H().r(tx)}" y2="289" stroke="#888" stroke-width="0.3" stroke-dasharray="1.4 1"/><text transform="translate(${H().r(tx + w / 2 + 1.2)} 287) rotate(-90)" font-size="2.6">${x(contact.replace(/\s*\n\s*/g, ' · ').slice(0, 40))}</text>`; }
                    s += `<line x1="8" y1="262" x2="202" y2="262" stroke="#888" stroke-width="0.3" stroke-dasharray="1.4 1"/>`; }
                return {pages: [H().a4(s)], title: i18n('Avez-vous connu {name} ?', {name: T.name(p)}), name: 'avez-vous-connu'};
            }});
        Y.setup(c.form, 'avez-vous-connu'); X.acts(host, T, c);
    }
    F.push({key: 'avez-vous-connu', group: 'creer', icon: '📢', title: 'L’affiche « Avez-vous connu… ? »', desc: 'Un appel à témoins pour un ancêtre disparu : son portrait, ce qu’on cherche, et le contact que tu écris toi-même, avec des languettes à détacher.', render: renderPoster});

    /* ═════════ 💌 20. La lettre de présentation à un cousin retrouvé ═════════ */
    /** les ancêtres d'une personne avec le chemin pour redescendre : Map(id → {gen, child}) */
    const upMap = (tr, id) => { const m = new Map([[id, {gen: 0, child: null}]]); let cur = [id];
        for (let g = 1; g <= 14 && cur.length; g++) { const nx = []; cur.forEach(c => { const p = tr.byId.get(c); [p?.father, p?.mother].filter(Boolean).forEach(a => { if (!m.has(a)) { m.set(a, {gen: g, child: c}); nx.push(a); } }); }); cur = nx; } return m; };
    /** les ancêtres communs les plus proches de a et b → {anc: [personnes], ga, gb, pathA, pathB} ou null */
    Y.common = (tr, a, b) => { if (!a || !b || a === b) return null; const A = upMap(tr, a), B = upMap(tr, b); let best = Infinity, anc = [];
        A.forEach((v, id) => { const w = B.get(id); if (!w) return; const s = v.gen + w.gen; if (s < best) { best = s; anc = [id]; } else if (s === best) anc.push(id); });
        if (!anc.length) return null; const down = (M, id) => { const out = []; for (let q = M.get(id)?.child; q != null; q = M.get(q)?.child) out.push(q); return out; };
        return {anc: anc.map(id => tr.byId.get(id)), ga: A.get(anc[0]).gen, gb: B.get(anc[0]).gen, pathA: down(A, anc[0]), pathB: down(B, anc[0])}; };
    Y.cousinWord = (ga, gb) => { if (!Math.min(ga, gb)) return i18n('parents en ligne directe'); if (ga === 1 && gb === 1) return i18n('frères et sœurs'); if (ga === 2 && gb === 2) return i18n('cousins germains'); if (ga === 3 && gb === 3) return i18n('cousins issus de germains');
        if (Math.min(ga, gb) === 1) return i18n('oncle (ou tante) et neveu (ou nièce), à quelques générations près'); return i18n('cousins éloignés ({a} et {b} générations jusqu’aux ancêtres communs)', {a: String(ga), b: String(gb)}); };
    /** le modèle de départ (un paragraphe par phrase traduite) */
    const LETTER = [N('Cher {cousin},'), N('Je m’appelle {moi}. En faisant l’arbre de notre famille, j’ai découvert que nous sommes {lien} : nos ancêtres communs sont {ancetres}.'), N('J’aimerais beaucoup faire ta connaissance, échanger des photos et des souvenirs, et compléter l’arbre ensemble.'), N('À bientôt, j’espère,')];
    const letterDef = () => `${LETTER.map(x => i18n(x)).join('\n\n')}\n{moi}`;
    async function renderLetter(host, T) {
        css(); const tr = await T.tree(), st = T.start(tr);
        if (!st || tr.people.length < 3) { host.innerHTML = T.empty(i18n('Il faut un arbre avec au moins quelques générations.'), {icon: '💌'}); return; }
        const ro = Y.kiosk(), opts = tr.people.filter(Y.dead), cand = opts.find(p => p.id !== st.id && Y.common(tr, st.id, p.id)?.ga >= 2) || opts.find(p => p.id !== st.id);
        const pg = Y.page(host, T, {key: 'lettre-cousin', intro: `<p class="h-l21-note">${esc(i18n('Une lettre pour te présenter à un cousin retrouvé : qui tu es, comment vous êtes parents, et un petit arbre jusqu’à vos ancêtres communs (seuls les disparus y sont nommés). Le modèle se modifie à ta façon.'))}</p>`,
            controls: `<label>${esc(i18n('De mon côté (dans l’arbre)'))}<select name="me"><option value="">${esc(i18n('La personne de départ'))}</option>${H().personOptions(T, opts.filter(p => p.id !== st.id), 0)}</select></label>
                <label>${esc(i18n('Le cousin (ou son parent connu dans l’arbre)'))}<select name="cos">${H().personOptions(T, opts, cand?.id)}</select></label>
                <label>${esc(i18n('Générations entre le cousin et cette personne'))}<input type="number" name="plus" min="0" max="6" value="0" style="width:5em"></label>
                ${ro ? '' : `<label>${esc(i18n('Ton prénom'))}<input name="moi" maxlength="60" data-nosave autocomplete="off"></label><label>${esc(i18n('Son prénom'))}<input name="cousin" maxlength="60" data-nosave autocomplete="off"></label>
                <label style="flex:1 1 100%">${esc(i18n('Le modèle de la lettre ({moi}, {cousin}, {lien}, {ancetres} se remplissent seuls)'))}<textarea name="tpl" rows="7" maxlength="3000">${esc(letterDef())}</textarea></label>`}
                ${Y.colorSlot('ink', i18n('La couleur'), '#7a3e9d')}`,
            draw: form => {
                const me = tr.byId.get(Number(form.elements.me.value)) || st, plus = Math.max(0, Math.min(6, Number(form.elements.plus.value) || 0)), co = tr.byId.get(Number(form.elements.cos.value)), cm = Y.common(tr, me?.id, co?.id), ink = Y.color(form, 'ink', '#7a3e9d');
                const moi = (form.elements.moi?.value || '').trim() || i18n('(ton prénom)'), cousin = (form.elements.cousin?.value || '').trim() || i18n('(son prénom)');
                if (!cm) return {html: T.empty(i18n('Pas d’ancêtre commun trouvé entre ces deux personnes.'), {icon: '💌'}), none: true};
                const anc = cm.anc.filter(Y.dead), ancTxt = anc.length ? T.and(anc.map(p => `${T.name(p)} (${T.life(p)})`)) : i18n('des ancêtres encore à découvrir');
                const text = String(ro ? letterDef() : form.elements.tpl.value || letterDef()).replace(/\{moi\}/g, () => moi).replace(/\{cousin\}/g, () => cousin).replace(/\{lien\}/g, Y.cousinWord(cm.ga, cm.gb + plus)).replace(/\{ancetres\}/g, () => ancTxt);
                const lab = id => { const p = tr.byId.get(id); return id === me.id ? moi : id === co.id && !plus ? cousin : Y.dead(p) ? `${T.name(p)} (${T.life(p)})` : i18n('une personne de la famille'); };
                const x = H().x, colA = [...cm.pathA], colB = [...cm.pathB], rows = Math.max(colA.length, colB.length), box = (cx, y, t, strong) => `<rect x="${cx - 40}" y="${y}" width="80" height="11" fill="${strong ? ink : '#fff'}" fill-opacity="${strong ? 0.15 : 1}" stroke="${ink}" stroke-width="0.5"/><text x="${cx}" y="${y + 7}" text-anchor="middle" font-size="3.2">${x(H().wrap(t, 44)[0])}</text>`;
                let tree = `<text x="105" y="${14}" text-anchor="middle" font-size="4.4" font-weight="700" fill="${ink}">${x(i18n('Notre petit arbre commun'))}</text>${box(105, 18, anc.length ? anc.map(p => T.name(p)).join(' & ') : i18n('nos ancêtres communs'), true)}`;
                for (let i = 0; i < rows; i++) { const y = 36 + i * 17; if (colA[i] != null) tree += `<line x1="55" y1="${y - 6}" x2="55" y2="${y}" stroke="${ink}" stroke-width="0.4"/>${box(55, y, lab(colA[i]))}`; if (colB[i] != null) tree += `<line x1="155" y1="${y - 6}" x2="155" y2="${y}" stroke="${ink}" stroke-width="0.4"/>${box(155, y, lab(colB[i]))}`; }
                tree += `<path d="M105,29 V31 H55 V36 M105,31 H155 V36" fill="none" stroke="${ink}" stroke-width="0.4"/>`; const th = 42 + rows * 17;
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 ${th}" font-family="Georgia,serif"><rect width="210" height="${th}" fill="#fff"/>${tree}</svg>`;
                return {text, tree, th, title: i18n('Lettre à mon cousin'), html: `<div class="h-l27b-letter" data-letter>${esc(text)}</div><div class="h-l26-svg" data-letter-tree>${svg}</div>`};
            }});
        const page = () => { const r = pg.last; if (!r || r.none) return []; const lines = H().wrap(r.text, 78).slice(0, 40), ink = Y.color(pg.form, 'ink', '#7a3e9d'), ty = Math.min(200, 30 + lines.length * 6.2 + 8);
            return [H().a4(`<rect x="10" y="10" width="190" height="277" fill="none" stroke="${ink}" stroke-width="0.6"/>${H().lines(22, 28, lines, 4.4, 1.4)}<g transform="translate(0 ${H().r(ty)})">${r.tree}</g>`)]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const pp = page(); if (pp.length) H().print(i18n('Lettre à mon cousin'), pp); }},
            exports: [{icon: '📄', label: i18n('La lettre (fichier texte)'), name: 'lettre-au-cousin.txt', media: false, make: async () => (pg.last?.text ? Y.txt(pg.last.text) : null)}]});
    }
    F.push({key: 'lettre-cousin', group: 'creer', icon: '💌', title: 'La lettre à un cousin retrouvé', desc: 'Une lettre pour te présenter : qui tu es, comment vous êtes parents, et le petit arbre jusqu’à vos ancêtres communs. Un modèle à modifier.', render: renderLetter});
    ext.tresorRelated['lettre-cousin'] = [[i18n('📓 Le carnet qui voyage entre cousins'), () => ext.tresors.open('carnet-cousins')]];
})();
