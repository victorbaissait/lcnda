/**
 * ✨ Trésors — lot 30 « 9 idées de plus » (maquette : docs/design/tresors-plus-9.html, choix « conseillés »).
 * Ici : 🎟 La tombola de la cousinade, 🕵️ La soirée enquête d'époque, 👶 Les pronostics de naissance, 🎤 Le karaoké de la famille
 * (🎲 Jouer en famille) ; 📸 La bande photomaton de l'ancêtre, 🎬 La bande-annonce de la famille (🎨 Créer et fabriquer) ;
 * 💌 La lettre de valeurs, 🃏 La carte à tampons des visites aux aînés (🕯️ Garder la mémoire). Le 🍾 millésime est dans
 * 🏷️ Les étiquettes de la famille (heritage-tresors-lot21.js).
 * On reprend : les aides des lots 21, 26, 27 et 29 (ext.L21, ext.L26, ext.L27b, ext.L29h : pages A4, réglages, 📐 vers l'atelier de mise
 * en page), les photos de famille (ext.L21t.photos, ext.L21t.crop) et les effets de 🎞 La photo façon ancienne (ext.L28d.oldify),
 * l'enregistrement en vidéo de 🎞️ Le film des migrations (WebM), 🎶 Les chansons de la famille (paroles, enregistrement : le rythme
 * calé et la marque « écrite dans la famille / domaine public » sont gardés avec la chanson), ✉️ Lettres aux descendants (la
 * capsule), 👵 Le planning des visites aux aînés (un tampon en un clic).
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) ; les prénoms des invités sont tapés à la
 * main et jamais gardés (data-nosave) ; la tombola, les bulletins, la lettre et les tampons restent sur cet ordinateur
 * (lib/tresors_lot30.php : jamais en consultation ni chez un invité, jamais sur le site de la famille) ; réglages sous
 * « genealogie-tresors-lot30 » ; couleurs : UI.colorField ; chaque dessin part dans l'atelier de mise en page (📐, T.toLayout).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = () => ext.L27b, Z = () => ext.L29h, A = () => window.LCNDA_APP || {};
    if (!X) return;
    const {i18n, esc, N} = X;
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const HAND = `'Segoe Script','Bradley Hand','Brush Script MT','Comic Sans MS',cursive`;

    /* ═════════ Les aides communes (ext.L30) ═════════ */
    const STYLE = `.h-l30-sheets{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:0 0 14px}
.h-l30-sheet{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0}.h-l30-sheet svg{display:block;width:100%;height:auto}
.h-l30-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0;min-width:0}
.h-l30-list{list-style:none;margin:0 0 12px;padding:0;min-width:0}.h-l30-list li{display:flex;gap:8px;align-items:center;justify-content:space-between;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:6px 10px;margin:0 0 6px;min-width:0;overflow-wrap:anywhere}
.h-l30-list li>span{min-width:0}.h-l30-list .h-l30-n{font-weight:800;margin-right:6px}
.h-l30-add{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px;align-items:end;border:2px dashed var(--ink,#111);padding:12px;margin:0 0 14px}
.h-l30-add label{display:grid;gap:4px;min-width:0}.h-l30-add input,.h-l30-add select{min-width:0;max-width:100%}
.h-l30-stage{background:#121212;color:#fff;border:2px solid #000;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:18px 12px;text-align:center;margin:0 0 12px;min-width:0;overflow:hidden}
.h-l30-stage:fullscreen{display:flex;flex-direction:column;justify-content:center;padding:4vw}
.h-l30-k{letter-spacing:.2em;font-size:13px;color:#bbb}.h-l30-big{font:800 clamp(64px,22vw,170px)/1 Georgia,serif;color:#ffd166;margin:8px 0}
.h-l30-lot{font:700 clamp(18px,5vw,30px)/1.25 Georgia,serif;margin:0 0 6px;overflow-wrap:anywhere}.h-l30-stage small{color:#bbb}
.h-l30-kara{max-height:min(60vh,420px);overflow-y:auto;text-align:center;padding:8px 4px}.h-l30-stage:fullscreen .h-l30-kara{max-height:80vh}
.h-l30-kl{margin:.25em 0;opacity:.55;font-family:Georgia,serif;overflow-wrap:anywhere;line-height:1.3}.h-l30-kl.is-on{opacity:1;color:#ffd400;font-weight:700}
.h-l30-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.h-l30-chips button{white-space:normal;text-align:left;min-width:0}
.h-l30-q{font:700 clamp(18px,4.8vw,24px)/1.3 Georgia,serif;margin:4px 0 8px;overflow-wrap:anywhere}
.h-l30-text{width:100%;min-height:9em;font:inherit;font-size:17px;line-height:1.6;box-sizing:border-box}
.h-l30-lock{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:8px 10px;margin:0 0 12px}
.h-l30-card{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;max-width:560px;margin:0 0 12px}
.h-l30-cell{aspect-ratio:1;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);display:grid;place-items:center;text-align:center;font-size:12px;min-width:0;overflow:hidden;padding:2px}
.h-l30-cell b{display:block;font-size:clamp(20px,6vw,30px);line-height:1;color:#b3261e}.h-l30-cell.is-gift{border-style:dashed}
.h-l30-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;margin:0 0 12px}
.h-l30-thumbs button{padding:0;border:2px solid var(--ink,#111);background:#fff;min-width:0;position:relative;cursor:pointer}.h-l30-thumbs button[aria-pressed=true]{outline:4px solid #2a7de1;outline-offset:-4px}
.h-l30-thumbs img{display:block;width:100%;aspect-ratio:1;object-fit:cover}.h-l30-thumbs small{display:block;font-size:11px;color:#111;background:#fff}
.h-l30-video{border:2px solid #000;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);background:#000;margin:0 0 10px;min-width:0}.h-l30-video canvas{display:block;width:100%;height:auto}
.h-l30-scenes{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:8px;margin:0 0 10px}
.h-l30-scenes button{white-space:normal;text-align:left;min-width:0;display:block}.h-l30-scenes button[aria-pressed=true]{background:#ffd166;color:#111}
.h-l30-res{list-style:none;padding:0;margin:0 0 12px}.h-l30-res li{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:8px 10px;margin:0 0 6px;overflow-wrap:anywhere}
.h-l30-phone{max-width:420px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:14px;margin:0 0 14px}
.h-l30-phone label{display:grid;gap:4px;margin:0 0 10px}.h-l30-phone input{font-size:18px;min-width:0}
.h-l30-step[hidden]{display:none}`;
    const css = () => { Z().css(); if (document.getElementById('h-l30-css')) return; const st = document.createElement('style'); st.id = 'h-l30-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const W = ext.L30 = {css, i18n, esc, N};
    W.kiosk = () => X.kiosk();
    W.ro = () => X.ro() || X.kiosk();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot30 », dans les réglages enregistrés) ; jamais un prénom tapé */
    const P_KEY = 'genealogie-tresors-lot30';
    W.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    W.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    W.patch = (k, v) => W.setPref(k, {...W.pref(k), ...v});
    W.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l30-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    W.setup = (form, key) => {
        const saved = W.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l30-color]').forEach(sl => { const n = sl.dataset.l30Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {...W.pref(key)}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); W.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l30); form._l30 = setTimeout(save, 400); });
        return saved;
    };
    /** les couleurs seulement (UI.colorField), sans garder les réglages : le document du trésor les garde */
    W.colors = form => { const U = window.LCNDA_UI; form.querySelectorAll('[data-l30-color]').forEach(sl => { const n = sl.dataset.l30Color, v = sl.dataset.def;
        if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; }); };
    const formSig = f => JSON.stringify([...f.elements].map(e => (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value)).concat([...f.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v || '')));
    /** la page à côté (ext.L27b) avec les réglages de ce lot */
    W.page = (host, T, o) => { css(); let sig = null; const draw = form => { sig = formSig(form); return o.draw(form); };
        const pg = Y().page(host, T, {...o, draw, key: ''});
        pg.form.addEventListener('change', e => { if (sig !== null && formSig(pg.form) === sig) e.stopImmediatePropagation(); }, true);
        if (o.key) W.setup(pg.form, o.key); return pg; };
    /** 📐 une page dessinée → l'atelier de mise en page (les textes y deviennent des blocs modifiables) : la même aide que les autres trésors */
    W.layout = (T, name, svg, land = false) => Z().layout(T, name, svg, land);
    W.layoutBtn = which => (W.ro() || !ext.layoutKit?.openEditor ? '' : `<button type="button" class="button small secondary" data-l30-layout="${esc(which)}">${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button>`);
    W.sheets = pages => `<div class="h-l30-sheets">${pages.map((p, i) => `<div class="h-l30-sheet" data-l21-page="${i}">${p}</div>`).join('')}</div>`;
    W.first = p => String(p?.first || '').trim().split(/[\s-]/)[0] || '';
    W.noKiosk = (host, T) => { css(); host.innerHTML = T.empty(i18n('Pas en mode consultation : ce trésor parle des vivants d’aujourd’hui.'), {icon: '🔒'}); };
    W.lock = () => `<p class="h-l30-lock">${esc(i18n('🔒 Tout reste sur cet ordinateur. Rien sur le site de la famille, rien en mode consultation.'))}</p>`;
    /** ce qui reste sur cet ordinateur (lib/tresors_lot30.php) : un document par trésor */
    W.doc = async (T, kind) => (await T.api('tresor30', {what: 'doc', kind}).catch(() => ({})))?.data || null;
    const timers = {};
    W.save = (T, kind, data, now = false) => { if (W.ro()) return Promise.resolve(); clearTimeout(timers[kind]);
        const go = () => T.post('tresor30_write', {op: 'save', kind, data}).catch(err => T.toast(err?.message || String(err), 'error'));
        if (now) return go(); return new Promise(res => { timers[kind] = setTimeout(() => res(go()), 500); }); };
    /** retirer un élément d'une liste, tout de suite, avec « ↶ Annuler » (il revient à sa place) */
    W.removeUndo = (list, idx, msg, after) => { const [it] = list.splice(idx, 1); after();
        const undo = () => { list.splice(Math.min(idx, list.length), 0, it); after(); };
        if (A().undoToast) A().undoToast(msg, {undo}); else A().toast?.(msg); };
    W.shuffle = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const seedNow = () => Math.floor(Math.random() * 2e9) + 1;
    W.fold = s => H().fold(s);
    const fs = (n, d = 1) => String(Number(n).toFixed(d)).replace('.', ',');
    const rel = (k, list) => { ext.tresorRelated[k] = [...(ext.tresorRelated[k] || []).filter(x => !list.some(y => y[0] === x[0])), ...list]; };
    const go = k => () => ext.tresors.open(k);
    // les 📐 sous les aperçus : le même geste que le ⋯ de l'en-tête (page._trLayout)
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-l30-layout]'); if (!b) return; const page = b.closest('.h-tr-page'); const fn = page?._l30Layout || page?._trLayout; if (typeof fn === 'function') { e.preventDefault(); Promise.resolve(fn(b.dataset.l30Layout)).catch(err => T0().toast(err?.message || String(err), 'error')); } });
    const T0 = () => ext.tresors.T;
    const setLayout = (host, fn) => { const page = host.closest('.h-tr-page'); if (page) page._l30Layout = fn; };

    /* ═════════ 🎟 1. La tombola de la cousinade ═════════ */
    const TB_DEF = () => ({title: '', date: '', count: 60, stub: 'avec', color: '#b3261e', lots: [], drawn: [], absent: []});
    W.ticketPages = (d, max = 300) => { const x = H().x, n = Math.max(1, Math.min(max, Number(d.count) || 60)), pages = [], stub = d.stub !== 'sans', col = d.color || '#b3261e';
        for (let p = 0; p * 10 < n; p++) { let s = '';
            for (let k = 0; k < 10; k++) { const num = p * 10 + k + 1; if (num > n) break; const c = k % 2, r = Math.floor(k / 2), X0 = 8 + c * 99, Y0 = 8 + r * 56.5, w = 95, h = 53, sx = stub ? X0 + 27 : X0, no = String(num).padStart(3, '0');
                s += `<rect x="${X0}" y="${Y0}" width="${w}" height="${h}" fill="#fffdf6" stroke="#111" stroke-width="0.5"/><rect x="${sx + 2}" y="${Y0 + 2}" width="${X0 + w - sx - 4}" height="${h - 4}" fill="none" stroke="${col}" stroke-width="0.4"/>`;
                if (stub) s += `<line x1="${sx}" y1="${Y0}" x2="${sx}" y2="${Y0 + h}" stroke="#111" stroke-width="0.3" stroke-dasharray="1.2 1"/><text x="${X0 + 13.5}" y="${Y0 + 12}" text-anchor="middle" font-size="3">${x(i18n('TALON'))}</text><text x="${X0 + 13.5}" y="${Y0 + 22}" text-anchor="middle" font-size="7" font-weight="700" fill="${col}">${no}</text><text x="${X0 + 3}" y="${Y0 + 32}" font-size="2.6">${x(i18n('Nom :'))}</text><line x1="${X0 + 3}" y1="${Y0 + 39}" x2="${X0 + 24}" y2="${Y0 + 39}" stroke="#999" stroke-width="0.2"/><line x1="${X0 + 3}" y1="${Y0 + 46}" x2="${X0 + 24}" y2="${Y0 + 46}" stroke="#999" stroke-width="0.2"/>`;
                const cx = (sx + X0 + w) / 2;
                s += H().lines(cx, Y0 + 9, H().wrap(d.title || i18n('Tombola de la cousinade'), stub ? 30 : 40).slice(0, 2), 3.6, 1.2, 'text-anchor="middle" font-weight="700"');
                if (d.date) s += `<text x="${cx}" y="${Y0 + 20}" text-anchor="middle" font-size="3">${x(d.date)}</text>`;
                s += `<text x="${cx}" y="${Y0 + 38}" text-anchor="middle" font-size="15" font-weight="700" fill="${col}">${no}</text><text x="${cx}" y="${Y0 + 47.5}" text-anchor="middle" font-size="2.6" font-style="italic" fill="#555">${x(i18n('Pour le plaisir, sans argent'))}</text>`; }
            pages.push(H().a4(s)); }
        return pages; };
    W.lotsPoster = d => { const x = H().x, col = d.color || '#b3261e', lots = d.lots.slice(0, 20), h = Math.min(12, 200 / Math.max(1, lots.length));
        let s = `<rect x="10" y="10" width="190" height="277" fill="none" stroke="#111" stroke-width="1.2"/><rect x="13" y="13" width="184" height="271" fill="none" stroke="${col}" stroke-width="0.5"/>`;
        s += H().lines(105, 34, H().wrap(d.title || i18n('Tombola de la cousinade'), 32).slice(0, 2), 10, 1.15, `text-anchor="middle" font-weight="700" fill="${col}"`);
        if (d.date) s += `<text x="105" y="56" text-anchor="middle" font-size="5">${x(d.date)}</text>`;
        s += `<text x="105" y="70" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Les lots'))}</text>`;
        lots.forEach((l, i) => { const y = 84 + i * h; s += `<circle cx="28" cy="${H().r(y - 1.5)}" r="${H().r(Math.min(4.5, h * .38))}" fill="${col}"/><text x="28" y="${H().r(y)}" text-anchor="middle" font-size="${H().r(Math.min(4.6, h * .4))}" font-weight="700" fill="#fff">${i + 1}</text><text x="38" y="${H().r(y)}" font-size="${H().r(Math.min(5.2, h * .45))}">${x(H().wrap(l.t, 70)[0])}</text>`; });
        if (!lots.length) s += `<text x="105" y="120" text-anchor="middle" font-size="5" fill="#777">${x(i18n('Les lots viendront ici.'))}</text>`;
        s += `<text x="105" y="276" text-anchor="middle" font-size="4.4" font-style="italic">${x(i18n('Pour le plaisir, sans argent : aucun billet ne se vend.'))}</text>`;
        return H().a4(s); };
    async function renderTombola(host, T) {
        css(); if (W.kiosk()) return W.noKiosk(host, T);
        const tr = await T.tree(), sur = X.surname(T, tr);
        const d = {...TB_DEF(), ...(await W.doc(T, 'tombola') || {})}; if (!d.title) d.title = sur ? i18n('Tombola de la cousinade {name}', {name: sur}) : i18n('Tombola de la cousinade');
        ['lots', 'drawn', 'absent'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
        let view = W.pref('tombola').view === 'tirage' ? 'tirage' : 'prep', rolling = null;
        const persist = () => W.save(T, 'tombola', d);
        const cnt = () => Math.max(1, Math.min(300, Number(d.count) || 60));
        const prep = () => `<p class="h-l21-note">${esc(i18n('Des billets numérotés à imprimer, la liste des lots, puis le tirage à l’écran. Pour le plaisir, sans argent : aucun prix, aucun montant.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-tb-form onsubmit="return false">
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="60" value="${esc(d.title)}"></label>
                <label>${esc(i18n('La date'))}<input name="date" maxlength="30" value="${esc(d.date)}" placeholder="${esc(i18n('ex. 14 août 2027'))}"></label>
                <label>${esc(i18n('Combien de billets'))}<input name="count" type="number" min="10" max="300" step="10" value="${esc(cnt())}" style="width:7em"></label>
                <div><span class="pk-lab">${esc(i18n('Le talon'))}</span>${H().seg('stub', [['avec', i18n('Avec talon')], ['sans', i18n('Sans')]], d.stub === 'sans' ? 'sans' : 'avec')}</div>
                ${W.colorSlot('color', i18n('La couleur du numéro'), d.color)}</form>
            <h3>${esc(i18n('Les lots ({n})', {n: String(d.lots.length)}))}</h3>
            <ol class="h-l30-list" data-tb-lots>${d.lots.map((l, i) => `<li><span><span class="h-l30-n">${i + 1}</span>${esc(l.t)}</span><button type="button" class="icon-button" data-tb-del="${i}" title="${esc(i18n('Retirer ce lot'))}" aria-label="${esc(i18n('Retirer ce lot'))}">🗑</button></li>`).join('')}</ol>
            <form class="h-l30-add h-tr-noprint" data-tb-add onsubmit="return false"><label>${esc(i18n('Un nouveau lot'))}<input name="lot" maxlength="90" placeholder="${esc(i18n('Le pot de confiture de mirabelles de Tante Odile'))}" data-nosave></label><button type="submit" class="button secondary">${esc(i18n('＋ Ajouter le lot'))}</button></form>
            <p class="h-l30-row h-tr-noprint"><button type="button" class="button" data-tb-go>${esc(i18n('▶ Passer au tirage'))}</button></p>
            <h3>${esc(i18n('Aperçu de l’impression — les billets'))}</h3><p class="h-l21-note" data-tb-pagesnote>${esc(i18n('Billets 001 à {last} : {pages} page(s) A4, 10 billets par page.', {last: String(Math.min(10, cnt())).padStart(3, '0'), pages: String(Math.ceil(cnt() / 10))}))}</p>
            <div data-tb-prev>${W.sheets([W.ticketPages(d)[0], W.lotsPoster(d)])}</div><p class="h-l30-row h-tr-noprint">${W.layoutBtn('billets')}${W.layoutBtn('lots')}</p>`;
        const lotNo = () => d.drawn.length, cur = () => d.drawn[d.drawn.length - 1];
        const tirage = () => { const c = cur(), done = d.drawn.length >= d.lots.length;
            return `<div class="h-l30-stage" data-tb-stage>${d.lots.length ? `<div class="h-l30-k" data-tb-k>${esc(c ? i18n('LOT {k} SUR {n}', {k: String(d.drawn.length), n: String(d.lots.length)}) : i18n('PRÊTS POUR LE TIRAGE ?'))}</div>
                <div class="h-l30-big" data-tb-num>${c ? String(c.n).padStart(3, '0') : '???'}</div><p class="h-l30-lot" data-tb-lot>${esc(c ? d.lots[c.lot]?.t || '' : i18n('{n} lots à gagner', {n: String(d.lots.length)}))}</p>`
                : `<p class="h-l30-lot">${esc(i18n('Ajoute d’abord les lots.'))}</p>`}<small>${esc(i18n('Pour le plaisir, sans argent'))}</small></div>
            <p class="h-l30-row h-tr-noprint"><button type="button" class="button" data-tb-draw ${done || !d.lots.length ? 'disabled' : ''}>${esc(i18n('🎲 Tirer le billet suivant'))}</button><button type="button" class="button secondary" data-tb-redraw ${c ? '' : 'disabled'}>${esc(i18n('↺ Re-tirer (billet absent)'))}</button><button type="button" class="button secondary" data-tb-full>${esc(i18n('⛶ Plein écran'))}</button><button type="button" class="button secondary" data-tb-back>${esc(i18n('← Préparer'))}</button><button type="button" class="button secondary" data-tb-new ${d.drawn.length ? '' : 'disabled'}>${esc(i18n('Nouvelle tombola'))}</button></p>
            ${done && d.lots.length ? `<p><b>${esc(i18n('🎉 Tous les lots sont tirés !'))}</b></p>` : ''}
            <ol class="h-l30-list" data-tb-drawn>${d.drawn.map(x => `<li><span><span class="h-l30-n">${x.lot + 1}</span>${esc(d.lots[x.lot]?.t || '')} — ${esc(i18n('billet {n}', {n: String(x.n).padStart(3, '0')}))}</span></li>`).join('')}</ol>
            <p class="h-l21-note">${esc(i18n('Un billet déjà sorti ne ressort pas. Les numéros tirés restent sur cet ordinateur jusqu’à « Nouvelle tombola ».'))}</p>
            <h3>${esc(i18n('Aperçu de l’impression — l’affiche des lots'))}</h3>${W.sheets([W.lotsPoster(d)])}<p class="h-l30-row h-tr-noprint">${W.layoutBtn('lots')}</p>`; };
        const paintPrev = () => { const pv = host.querySelector('[data-tb-prev]'); if (pv) pv.innerHTML = W.sheets([W.ticketPages(d)[0], W.lotsPoster(d)]);
            const pn = host.querySelector('[data-tb-pagesnote]'); if (pn) pn.textContent = i18n('Billets 001 à {last} : {pages} page(s) A4, 10 billets par page.', {last: String(Math.min(10, cnt())).padStart(3, '0'), pages: String(Math.ceil(cnt() / 10))}); };
        const paint = () => { clearInterval(rolling); host.innerHTML = view === 'prep' ? prep() : tirage(); W.patch('tombola', {view});
            const f = host.querySelector('[data-tb-form]'); if (f) { W.colors(f);
                const sync = () => { d.title = f.elements.title.value.trim(); d.date = f.elements.date.value.trim(); d.count = Math.max(10, Math.min(300, Number(f.elements.count.value) || 60)); d.stub = H().segVal(f, 'stub') || 'avec'; d.color = X.color(f, 'color', '#b3261e'); persist(); paintPrev(); };
                f.addEventListener('input', () => { clearTimeout(f._t); f._t = setTimeout(sync, 250); }); f.addEventListener('change', sync);
                f.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); sync(); }); } };
        const pool = () => { const used = new Set([...d.drawn.map(x => x.n), ...d.absent]); const out = []; for (let i = 1; i <= cnt(); i++) if (!used.has(i)) out.push(i); return out; };
        const roll = final => { const el = host.querySelector('[data-tb-num]'); if (!el) return; let k = 0; clearInterval(rolling);
            rolling = setInterval(() => { k++; el.textContent = String(1 + Math.floor(Math.random() * cnt())).padStart(3, '0'); if (k > 22) { clearInterval(rolling); el.textContent = String(final).padStart(3, '0'); } }, 60); };
        const drawOne = () => { const p = pool(); if (!p.length) { T.toast(i18n('Plus aucun billet dans le chapeau.'), 'error'); return null; } return p[Math.floor(Math.random() * p.length)]; };
        host.addEventListener('submit', e => { if (!e.target.matches('[data-tb-add]')) return; e.preventDefault(); const inp = e.target.elements.lot, v = inp.value.trim().slice(0, 90); if (!v) return T.fail(inp, i18n('Écris le lot.')); d.lots.push({t: v}); persist(); paint(); host.querySelector('[data-tb-add] input')?.focus(); });
        host.addEventListener('click', e => {
            const del = e.target.closest('[data-tb-del]'); if (del) { const i = Number(del.dataset.tbDel), t = d.lots[i]?.t || ''; W.removeUndo(d.lots, i, i18n('Lot « {t} » retiré.', {t}), () => { persist(); paint(); }); return; }
            if (e.target.closest('[data-tb-go]')) { view = 'tirage'; paint(); return; }
            if (e.target.closest('[data-tb-back]')) { view = 'prep'; paint(); return; }
            if (e.target.closest('[data-tb-draw]')) { if (d.drawn.length >= d.lots.length) return; const n = drawOne(); if (n == null) return; d.drawn.push({lot: d.drawn.length, n}); persist(); const fsEl = document.fullscreenElement; paint(); roll(n); if (fsEl) host.querySelector('[data-tb-stage]')?.requestFullscreen?.().catch(() => {}); return; }
            if (e.target.closest('[data-tb-redraw]')) { const c = d.drawn.pop(); if (!c) return; d.absent.push(c.n); const n = drawOne(); if (n == null) { d.drawn.push(c); d.absent.pop(); return; } d.drawn.push({lot: c.lot, n}); persist(); paint(); roll(n); return; }
            if (e.target.closest('[data-tb-full]')) { host.querySelector('[data-tb-stage]')?.requestFullscreen?.().catch(() => {}); return; }
            if (e.target.closest('[data-tb-new]')) { const old = {drawn: d.drawn.slice(), absent: d.absent.slice()}; d.drawn = []; d.absent = []; persist(); paint();
                A().undoToast?.(i18n('Nouvelle tombola : les numéros tirés sont effacés.'), {undo: () => { d.drawn = old.drawn; d.absent = old.absent; persist(); paint(); }}); }
        });
        paint();
        const title = () => d.title || i18n('Tombola de la cousinade');
        setLayout(host, which => W.layout(T, title(), which === 'lots' || (!which && view === 'tirage') ? W.lotsPoster(d) : W.ticketPages(d)[0]));
        T.actions(host, {print: [{label: i18n('Les billets (10 par page, avec talon)'), run: () => H().print(i18n('Les billets de la tombola'), W.ticketPages(d))}, {label: i18n('L’affiche des lots'), run: () => H().print(i18n('Les lots de la tombola'), [W.lotsPoster(d)])}],
            layout: () => W.layout(T, title(), view === 'tirage' ? W.lotsPoster(d) : W.ticketPages(d)[0]),
            exports: [{icon: '⤓', label: i18n('Les billets, page 1 (SVG)'), name: 'tombola-billets.svg', make: () => W.ticketPages(d)[0], media: false}]});
    }
    F.push({key: 'tombola', group: 'jouer', icon: '🎟', title: 'La tombola de la cousinade', desc: 'Des billets numérotés à imprimer, les lots, et le tirage à l’écran. Pour le plaisir, sans argent.', render: renderTombola});
    rel('tombola', [[i18n('🎡 La roue à tourner à table'), go('roue-tirage')], [i18n('🏆 Le concours photo de la cousinade'), go('concours-photo')]]);

    /* ═════════ 🕵️ 2. La soirée enquête d'époque ═════════ */
    const PLOTS = {tresor: [N('Le trésor de famille disparu'), N('le coffret de famille')], lettre: [N('La lettre perdue'), N('la lettre cachetée de la famille')], recette: [N('La recette volée'), N('le cahier de recettes de la maison')]};
    const REASONS = [N('pour le mettre à l’abri de l’orage'), N('pour préparer une surprise à toute la famille'), N('pour le faire réparer en secret'), N('pour qu’on ne l’oublie pas dans le déménagement')];
    const SECRETS = [N('Tu caches une boîte de bonbons dans ta poche.'), N('Tu as cassé une tasse ce matin et personne ne le sait.'), N('Tu prépares une chanson pour la fin du repas.'), N('Tu as perdu ton chapeau dans le pré.'),
        N('Tu rêves de voir la mer.'), N('Tu as oublié l’anniversaire de quelqu’un ici.'), N('Tu connais la recette secrète du gâteau.'), N('Tu as vu un renard près du poulailler.'), N('Tu écris des poèmes en cachette.'),
        N('Tu as emprunté un livre sans le dire.'), N('Tu as gagné une course de brouettes.'), N('Tu as peur des orages.')];
    W.cands = (tr, year) => tr.people.filter(p => H().play(p) && Y().dead(p) && p.by && p.by >= year - 75 && p.by <= year - 15 && (!p.dy || p.dy >= year));
    W.bestYears = tr => { const out = [], top = new Date().getFullYear() - 30; for (let y = 1700; y <= top; y += 5) { const n = W.cands(tr, y).length; if (n >= 2) out.push([y, n]); } return out; };
    W.clues = (T, tr, c, roles, year, rnd) => { const out = [], ins = W.inv;
        const objs = Z().OBJ.filter(o => o.y && o.y <= year).concat(Z().OBJ.filter(o => !o.y)), obj = objs[Math.floor(rnd() * objs.length)];
        out.push(c.occ ? i18n('Dans la cachette, une trace qui fait penser au métier de {occ}.', {occ: c.occ}) : i18n('Dans la cachette, on a trouvé {obj}, qu’on ne range jamais là.', {obj: i18n(obj.l)}));
        out.push(c.gender === 'female' ? i18n('On a vu une silhouette de femme près de la cachette.') : i18n('On a vu une silhouette d’homme près de la cachette.'));
        const place = T.place(tr, c.bplace); if (place) out.push(i18n('Un témoin a entendu la personne parler de {place}, son village natal.', {place}));
        const ys = roles.map(p => p.by).filter(Boolean).sort((a, b) => a - b), mid = ys[Math.floor(ys.length / 2)] || c.by;
        out.push(c.by <= mid ? i18n('La personne qui l’a caché est parmi les plus âgés de la soirée.') : i18n('La personne qui l’a caché est parmi les plus jeunes de la soirée.'));
        out.push(i18n('Le prénom de la personne commence par « {l} ».', {l: (W.first(c) || '?')[0].toUpperCase()}));
        void ins; return out; };
    W.inv = s => `${s} (${i18n('inventé pour le jeu')})`;
    W.sheetSvg = (T, tr, o, p, i) => { const x = H().x, r = H().r, ink = '#3a2a14', inv = '#6b4e00'; let s = '', y = 0;
        s += `<rect x="10" y="10" width="190" height="277" fill="#fbf6ea" stroke="#111" stroke-width="0.8"/><rect x="14" y="14" width="182" height="269" fill="none" stroke="${ink}" stroke-width="0.3"/>`;
        s += `<text x="105" y="26" text-anchor="middle" font-size="4.2" fill="${ink}">${x(i18n('Soirée enquête — {house}', {house: o.house}))}</text>`;
        s += `<text x="105" y="34" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n(PLOTS[o.plot][0]))}</text>`;
        if (o.guests[i]) s += `<text x="20" y="46" font-size="4">${x(i18n('Pour : {name}', {name: o.guests[i]}))}</text>`;
        s += `<text x="105" y="62" text-anchor="middle" font-size="5" fill="#555">${x(i18n('Ce soir, tu es'))}</text><text x="105" y="76" text-anchor="middle" font-size="10" font-weight="700" fill="${ink}">${x(T.name(p))}</text>`;
        s += `<text x="105" y="84" text-anchor="middle" font-size="4">${x(T.life(p))}</text>`;
        y = 98; s += `<text x="20" y="${y}" font-size="4.6" font-weight="700" fill="${ink}">${x(i18n('Ce qui est vrai (d’après l’arbre)'))}</text>`; y += 7;
        const age = p.by ? o.year - p.by : null, facts = [age != null ? T.g(p, 'En {y}, il a {n} ans.', 'En {y}, elle a {n} ans.', {y: String(o.year), n: String(age)}) : '', p.occ ? T.g(p, 'Il est {occ}.', 'Elle est {occ}.', {occ: p.occ}) : '',
            p.bplace ? T.g(p, 'Il est né à {place}.', 'Elle est née à {place}.', {place: T.place(tr, p.bplace)}) : '',
            ...Z().kin(T, tr, p).filter(k => o.ids.includes(k.q.id)).map(k => i18n('{rel} est là ce soir : {name}.', {rel: k.rel.replace(/^./, c => c.toUpperCase()), name: T.name(k.q)}))].filter(Boolean);
        facts.forEach(f => { const ls = H().wrap('• ' + f, 80); s += H().lines(22, y, ls, 4, 1.35); y += ls.length * 5.4 + 1.5; });
        y += 6; s += `<text x="20" y="${y}" font-size="4.6" font-weight="700" fill="${inv}">${x(i18n('Inventé pour le jeu'))}</text>`; y += 7;
        const guilty = p.id === o.culprit, rnd = T.rng(o.seed + p.id), inventions = [i18n(SECRETS[(i + o.seed) % SECRETS.length]),
            guilty ? i18n('Ton rôle secret : c’est toi qui as caché {obj}, {why}. Personne n’est méchant : ne le dis pas tout de suite !', {obj: i18n(PLOTS[o.plot][1]), why: i18n(REASONS[o.seed % REASONS.length])})
                : i18n('Ce que tu as remarqué : {clue}', {clue: o.clues[(i + Math.floor(rnd() * 3)) % o.clues.length]})];
        inventions.forEach(f => { const ls = H().wrap(W.inv(f), 78); s += H().lines(22, y, ls, 4, 1.35, `font-style="italic" fill="${inv}"`); y += ls.length * 5.4 + 2; });
        y += 6; s += `<text x="20" y="${r(Math.min(y, 262))}" font-size="3.6" fill="#555">${x(i18n('Pendant le repas, réponds aux questions comme {name} l’aurait fait.', {name: W.first(p) || T.name(p)}))}</text>`;
        s += `<text x="105" y="278" text-anchor="middle" font-size="3" fill="#777">${x(i18n('En italique : ce qui est inventé pour le jeu. Le reste vient de l’arbre.'))}</text>`;
        return H().a4(s); };
    W.envelopeSvg = (o, k, text) => { const x = H().x; let s = '';
        s += `<path d="M18,20 L148.5,105 L279,20 Z M18,190 L148.5,105 L279,190 Z" fill="#f3ead6" stroke="#111" stroke-width="0.4" stroke-dasharray="2 1.4"/><rect x="18" y="20" width="261" height="170" fill="none" stroke="#111" stroke-width="0.6"/>`;
        s += `<rect x="78" y="62" width="141" height="86" fill="#fffdf6" stroke="#6b4e00" stroke-width="0.4"/><text x="148.5" y="74" text-anchor="middle" font-size="5" font-weight="700">${x(i18n('Enveloppe {k}', {k: String(k)}))}</text>`;
        s += H().lines(148.5, 86, H().wrap(text, 46).slice(0, 7), 4.2, 1.3, 'text-anchor="middle" font-style="italic" fill="#6b4e00"');
        s += `<text x="148.5" y="144" text-anchor="middle" font-size="2.8" fill="#777">${x(i18n('inventé pour le jeu'))}</text>`;
        s += `<text x="148.5" y="200" text-anchor="middle" font-size="3.4">${x(i18n('{house} — à plier sur les pointillés', {house: o.house}))}</text>`;
        return H().a4(s, true); };
    W.hostPages = (T, tr, o) => { const blocks = [], obj = i18n(PLOTS[o.plot][1]);
        blocks.push({t: 'h', s: i18n('L’histoire')}, {t: 'inv', s: W.inv(i18n('{house}. Toute la famille est réunie. Mais ce soir, {obj} a disparu ! Personne n’est méchant : quelqu’un l’a caché, et chacun va chercher qui.', {house: o.house, obj}))});
        blocks.push({t: 'h', s: i18n('Les personnages')}); o.people.forEach((p, i) => blocks.push({t: 'a', s: `${o.guests[i] ? o.guests[i] + ' → ' : ''}${T.name(p)} (${T.life(p)})${p.occ ? ', ' + p.occ : ''}`}));
        blocks.push({t: 'h', s: i18n('Le déroulement')}, {t: 'p', s: i18n('1. À l’apéritif, chacun lit sa fiche et se présente.')}, {t: 'p', s: i18n('2. Après l’entrée, ouvrez l’enveloppe 1 ; après le plat, l’enveloppe 2 ; au dessert, l’enveloppe 3.')}, {t: 'p', s: i18n('3. Chacun dit qui il soupçonne, puis la personne qui a caché l’objet se dévoile.')});
        blocks.push({t: 'h', s: i18n('Les enveloppes')}); o.env.forEach((c, k) => blocks.push({t: 'inv', s: `${i18n('Enveloppe {k}', {k: String(k + 1)})} : ${W.inv(c)}`}));
        const c = o.people.find(p => p.id === o.culprit);
        blocks.push({t: 'h', s: i18n('La solution (à garder secrète)')}, {t: 'inv', s: W.inv(i18n('{name} a caché {obj}, {why}.', {name: c ? T.name(c) : '?', obj, why: i18n(REASONS[o.seed % REASONS.length])}))});
        blocks.push({t: 'src', s: i18n('Les dates, les métiers et les villages viennent de l’arbre ; tout ce qui est en italique est inventé pour le jeu.')});
        return Y().textPages(i18n('Le livret de l’hôte — {house}', {house: o.house}), blocks, {ink: '#3a2a14'}); };
    async function renderEnquete(host, T) {
        css(); const tr = await T.tree(), years = W.bestYears(tr), sur = X.surname(T, tr);
        if (!years.length) { host.innerHTML = T.empty(i18n('Pas encore assez d’ancêtres disparus d’une même époque'), {icon: '🕵️', hint: i18n('Il faut au moins 6 ancêtres disparus nés à moins de 30 ans d’écart, avec leur année de naissance.')}); return; }
        const pref = W.pref('soiree-enquete'), best = years.filter(([, n]) => n >= 6).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] || years.sort((a, b) => b[1] - a[1])[0];
        let seed = Number(pref.seed) || seedNow(), roles = Array.isArray(pref.roles) ? pref.roles.map(Number) : [], culprit = Number(pref.culprit) || 0;
        const pg = W.page(host, T, {key: 'soiree-enquete', intro: `<p class="h-l21-note">${esc(i18n('Une soirée jeu de rôle : chaque invité joue un vrai ancêtre disparu (fiche tirée de l’arbre), avec des indices d’époque, un livret pour l’hôte et des enveloppes à imprimer. Personne n’est tué, personne n’est méchant : on cherche un objet.'))}</p>`,
            controls: `<div style="grid-column:1/-1"><span class="pk-lab">${esc(i18n('Les étapes'))}</span>${H().seg('step', [['1', i18n('1 · L’époque')], ['2', i18n('2 · Les rôles')], ['3', i18n('3 · Les indices')], ['4', i18n('4 · Imprimer')]], '1')}</div>
                <label>${esc(i18n('L’année de la soirée'))}<select name="year">${years.map(([y, n]) => `<option value="${y}" ${y === best[0] ? 'selected' : ''}>${esc(i18n('{y} ({n} ancêtres possibles)', {y: String(y), n: String(n)}))}</option>`).join('')}</select></label>
                <label>${esc(i18n('La maison'))}<input name="house" maxlength="60" value="${esc(sur ? i18n('La maison {name}', {name: sur}) : i18n('La maison de famille'))}"></label>
                <label>${esc(i18n('Les invités'))}<select name="n">${[6, 7, 8, 9, 10, 11, 12].map(n => `<option value="${n}" ${n === 6 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('L’intrigue'))}</span>${H().seg('plot', Object.entries(PLOTS).map(([k, v]) => [k, i18n(v[0])]), 'tresor')}</div>`,
            draw: form => {
                const year = Number(form.elements.year.value) || best[0], all = W.cands(tr, year), n = Math.min(Number(form.elements.n.value) || 6, all.length), step = H().segVal(form, 'step') || '1', plot = H().segVal(form, 'plot') || 'tresor';
                const rnd = T.rng(seed), ok = roles.filter((id, i, a) => all.some(p => p.id === id) && a.indexOf(id) === i), free = W.shuffle(all.filter(p => !ok.includes(p.id)), rnd).map(p => p.id);
                roles = [...ok, ...free].slice(0, n); if (!roles.includes(culprit)) culprit = roles[Math.floor(T.rng(seed + 7)() * roles.length)] || 0;
                W.patch('soiree-enquete', {roles, culprit, seed});
                const people = roles.map(id => tr.byId.get(id)), c = tr.byId.get(culprit), guests = roles.map((_, i) => String(pg?.guests?.[i] || '').replace(/[<>]/g, '').trim().slice(0, 30));
                const clues = c ? W.clues(T, tr, c, people, year, T.rng(seed + 3)) : [], env = [clues[0], [clues[1], clues[3]].filter(Boolean).join(' '), [clues[2], clues[4]].filter(Boolean).join(' ')].filter(Boolean);
                const o = {year, house: form.elements.house.value.trim() || i18n('La maison de famille'), plot, ids: roles, people, culprit, seed, guests, clues, env};
                const html = `${all.length < 6 ? `<p class="h-l21-note">${esc(i18n('Seulement {n} ancêtres disparus pour cette année : choisis une autre année pour jouer à 6 ou plus.', {n: String(all.length)}))}</p>` : ''}
                    <section class="h-l30-step" data-se-step="1" ${step === '1' ? '' : 'hidden'}><p>${esc(i18n('{house}, {y} : {n} ancêtres disparus de cette époque peuvent être joués (nés entre {a} et {b}).', {house: o.house, y: String(year), n: String(all.length), a: String(year - 75), b: String(year - 15)}))}</p></section>
                    <section class="h-l30-step" data-se-step="2" ${step === '2' ? '' : 'hidden'}><ol class="h-l30-list" data-se-roles>${people.map((p, i) => `<li><span style="display:grid;gap:4px;min-width:0;flex:1"><input data-se-guest="${i}" data-nosave maxlength="30" placeholder="${esc(i18n('Prénom de l’invité'))}" value="${esc(guests[i])}" aria-label="${esc(i18n('Prénom de l’invité'))}">
                        <select data-se-role="${i}" aria-label="${esc(i18n('L’ancêtre joué'))}">${H().personOptions(T, all.filter(q => q.id === p.id || !roles.includes(q.id)), p.id)}</select><small>${esc([T.life(p), p.occ].filter(Boolean).join(' · '))}</small></span><button type="button" class="icon-button" data-se-reroll="${i}" title="${esc(i18n('Un autre ancêtre'))}" aria-label="${esc(i18n('Un autre ancêtre'))}">↻</button></li>`).join('')}</ol>
                        <p class="h-l21-note">${esc(i18n('Les prénoms des invités sont tapés ici et ne sont jamais gardés. Seuls des ancêtres disparus sont proposés.'))}</p>
                        <div class="h-l30-row"><label>${esc(i18n('Qui a caché l’objet (secret de l’hôte)'))}<select data-se-culprit>${people.map(p => `<option value="${p.id}" ${p.id === culprit ? 'selected' : ''}>${esc(T.name(p))}</option>`).join('')}</select></label><button type="button" class="button secondary" data-se-draw>${esc(i18n('🎲 Tirer qui a caché le trésor'))}</button></div></section>
                    <section class="h-l30-step" data-se-step="3" ${step === '3' ? '' : 'hidden'}><ol class="h-l30-list" data-se-clues>${env.map((t, k) => `<li><span><b>${esc(i18n('Enveloppe {k}', {k: String(k + 1)}))}</b> — <i>${esc(W.inv(t))}</i></span></li>`).join('')}</ol></section>
                    <section class="h-l30-step" data-se-step="4" ${step === '4' ? '' : 'hidden'}><p>${esc(i18n('🖨 Imprimer ▾ : une fiche par invité, le livret de l’hôte et les enveloppes.'))}</p></section>
                    <h3>${esc(i18n('Aperçu de l’impression — la fiche d’un invité'))}</h3>${people[0] ? W.sheets([W.sheetSvg(T, tr, o, people[0], 0), W.envelopeSvg(o, 1, env[0] || '')]) : ''}<p class="h-l30-row h-tr-noprint">${W.layoutBtn('fiche')}${W.layoutBtn('livret')}${W.layoutBtn('enveloppe')}</p>`;
                return {html, o}; }});
        host.addEventListener('click', e => {
            const rr = e.target.closest('[data-se-reroll]'); if (rr) { const i = Number(rr.dataset.seReroll), year = Number(pg.form.elements.year.value), all = W.cands(tr, year).filter(p => !roles.includes(p.id)); if (!all.length) return T.toast(i18n('Aucun autre ancêtre de cette époque.')); const was = roles[i]; roles[i] = all[Math.floor(Math.random() * all.length)].id; if (culprit === was) culprit = roles[i]; keepGuests(); pg.redraw(); return; }
            if (e.target.closest('[data-se-draw]')) { culprit = roles[Math.floor(Math.random() * roles.length)]; keepGuests(); pg.redraw(); T.toast(i18n('C’est tiré ! L’hôte peut le changer dans le menu.')); }
        });
        host.addEventListener('change', e => { const s = e.target.closest('[data-se-role]'); if (s) { const i = Number(s.dataset.seRole), was = roles[i]; roles[i] = Number(s.value); if (culprit === was) culprit = roles[i]; keepGuests(); pg.redraw(); }
            if (e.target.closest('[data-se-culprit]')) { culprit = Number(e.target.value); keepGuests(); pg.redraw(); } });
        host.addEventListener('input', e => { if (e.target.closest('[data-se-guest]')) keepGuests(); });
        const keepGuests = () => { pg.guests = [...host.querySelectorAll('[data-se-guest]')].map(i => i.value); }; // en mémoire seulement : jamais gardés
        const title = () => i18n('La soirée enquête d’époque');
        const cur = () => { keepGuests(); const o = pg.last?.o; return o ? {...o, guests: o.ids.map((_, i) => String(pg.guests?.[i] || '').replace(/[<>]/g, '').trim().slice(0, 30))} : null; };
        const sheets = () => { const o = cur(); return o ? o.people.map((p, i) => W.sheetSvg(T, tr, o, p, i)) : []; };
        const book = () => { const o = cur(); return o ? W.hostPages(T, tr, o) : []; };
        const envs = () => (pg.last?.o ? pg.last.o.env.map((t, k) => W.envelopeSvg(pg.last.o, k + 1, t)) : []);
        setLayout(host, which => (which === 'livret' ? W.layout(T, i18n('Le livret de l’hôte'), book()[0]) : which === 'enveloppe' ? W.layout(T, i18n('Une enveloppe'), envs()[0], true) : W.layout(T, title(), sheets()[0])));
        T.actions(host, {print: [{label: i18n('Les fiches personnages (une par invité)'), run: () => { const p = sheets(); if (p.length) H().print(i18n('Les fiches personnages'), p); }},
            {label: i18n('Le livret de l’hôte'), run: () => { const p = book(); if (p.length) H().print(i18n('Le livret de l’hôte'), p); }},
            {label: i18n('Les enveloppes (A4 paysage)'), run: () => { const p = envs(); if (p.length) H().print(i18n('Les enveloppes'), p, true); }}],
        layout: () => W.layout(T, title(), sheets()[0])});
    }
    F.push({key: 'soiree-enquete', group: 'jouer', icon: '🕵️', title: 'La soirée enquête d’époque', desc: 'Chacun joue un vrai ancêtre. Le trésor de famille a disparu : indices d’époque, livret de l’hôte, enveloppes.', render: renderEnquete});
    rel('soiree-enquete', [[i18n('🕵️ L’ancêtre mystère'), go('mystere')], [i18n('📇 La carte de visite à l’ancienne d’un ancêtre'), go('carte-visite-ancetre')], [i18n('👀 Le jeu de Kim des objets d’autrefois'), go('jeu-kim')]]);

    /* ═════════ 👶 3. Les pronostics de naissance ═════════ */
    const LIKE = [['papa', N('à papa')], ['maman', N('à maman')], ['gp', N('à un grand-parent')], ['autre', N('à quelqu’un d’autre')]];
    const likeTxt = v => i18n((LIKE.find(l => l[0] === v) || ['', ''])[1] || '');
    W.days = (a, b) => (a && b ? Math.round(Math.abs(new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5) : null);
    /** le classement par question (sans grand gagnant) : [{k, icon, label, rows: [{who, diff, txt}], best}] */
    W.ranking = (list, res) => { const q = [];
        const add = (k, icon, label, f, txt) => { const rows = list.map(b => ({who: b.who, diff: f(b)})).filter(r => r.diff != null && Number.isFinite(r.diff)).sort((a, b) => a.diff - b.diff).map(r => ({...r, txt: txt(r.diff)}));
            if (rows.length) q.push({k, icon, label, rows, best: rows.filter(r => r.diff === rows[0].diff)}); };
        if (res.date) add('date', '📅', i18n('La date'), b => W.days(b.date, res.date), d => (d === 0 ? i18n('le jour même') : d > 1 ? i18n('{n} jours d’écart', {n: String(d)}) : i18n('{n} jour d’écart', {n: String(d)})));
        if (Number(res.kg) > 0) add('kg', '⚖️', i18n('Le poids'), b => (Number(b.kg) > 0 ? Math.round(Math.abs(Number(b.kg) - Number(res.kg)) * 1000) : null), g => (g === 0 ? i18n('pile') : i18n('{n} g d’écart', {n: String(g)})));
        if (Number(res.cm) > 0) add('cm', '📏', i18n('La taille'), b => (Number(b.cm) > 0 ? Math.round(Math.abs(Number(b.cm) - Number(res.cm)) * 10) / 10 : null), c => (c === 0 ? i18n('pile') : i18n('{n} cm d’écart', {n: fs(c, c % 1 ? 1 : 0)})));
        if (res.name) add('name', '✍️', i18n('Le prénom'), b => (b.name ? (W.fold(b.name) === W.fold(res.name) ? 0 : 1) : null), d => (d === 0 ? i18n('trouvé !') : i18n('pas trouvé')));
        if (res.like) add('like', '👪', i18n('À qui il ressemble'), b => (b.like ? (b.like === res.like ? 0 : 1) : null), d => (d === 0 ? i18n('trouvé !') : i18n('pas trouvé')));
        q.forEach(x => { if (['name', 'like'].includes(x.k) && x.rows[0].diff !== 0) x.best = []; });
        return q; };
    W.ballotsSvg = d => { const x = H().x; let s = '';
        for (let k = 0; k < 4; k++) { const c = k % 2, r = Math.floor(k / 2), X0 = 10 + c * 97, Y0 = 10 + r * 140, w = 93, h = 135;
            s += `<rect x="${X0}" y="${Y0}" width="${w}" height="${h}" fill="#fff" stroke="#111" stroke-width="0.5" stroke-dasharray="${k ? '' : ''}"/><rect x="${X0 + 2.5}" y="${Y0 + 2.5}" width="${w - 5}" height="${h - 5}" fill="none" stroke="#c2185b" stroke-width="0.4"/>`;
            s += `<text x="${X0 + w / 2}" y="${Y0 + 13}" text-anchor="middle" font-size="6" font-weight="700" fill="#c2185b">${x(i18n('Mon pronostic'))}</text>`;
            s += `<text x="${X0 + w / 2}" y="${Y0 + 20}" text-anchor="middle" font-size="3.4">${x(d.for ? i18n('Pour le bébé de {name}', {name: d.for}) : i18n('Pour le bébé'))}</text>`;
            if (d.due) s += `<text x="${X0 + w / 2}" y="${Y0 + 25.5}" text-anchor="middle" font-size="3" fill="#555">${x(i18n('naissance prévue vers le {date}', {date: T0().dateFr(d.due)}))}</text>`;
            [i18n('Mon prénom'), i18n('Il ou elle naîtra le'), i18n('Son poids (kg)'), i18n('Sa taille (cm)'), i18n('Son prénom, à mon avis')].forEach((l, i) => { const y = Y0 + 36 + i * 15; s += `<text x="${X0 + 6}" y="${y}" font-size="3.4">${x(l)}</text><line x1="${X0 + 6}" y1="${y + 6}" x2="${X0 + w - 6}" y2="${y + 6}" stroke="#999" stroke-width="0.25"/>`; });
            s += `<text x="${X0 + 6}" y="${Y0 + 113}" font-size="3.4">${x(i18n('Il ou elle ressemblera'))}</text>`;
            LIKE.forEach(([, l], i) => { const xx = X0 + 6 + (i % 2) * 42, yy = Y0 + 119 + Math.floor(i / 2) * 7; s += `<rect x="${xx}" y="${yy - 3}" width="3.2" height="3.2" fill="none" stroke="#111" stroke-width="0.3"/><text x="${xx + 5}" y="${yy}" font-size="3">${x(i18n(l))}</text>`; }); }
        return H().a4(s); };
    W.resultsSvg = (d, q) => { const x = H().x; let s = `<rect x="10" y="10" width="190" height="277" fill="none" stroke="#c2185b" stroke-width="0.8"/>`, y = 30;
        s += `<text x="105" y="${y}" text-anchor="middle" font-size="9" font-weight="700" fill="#c2185b">${x(i18n('Les résultats des pronostics'))}</text>`; y += 10;
        const res = d.res || {}; s += `<text x="105" y="${y}" text-anchor="middle" font-size="4.2">${x([res.date ? i18n('Né(e) le {date}', {date: T0().dateFr(res.date)}) : '', Number(res.kg) > 0 ? `${fs(res.kg, 2)} kg` : '', Number(res.cm) > 0 ? `${fs(res.cm, 0)} cm` : '', res.name].filter(Boolean).join(' · '))}</text>`; y += 14;
        q.forEach(z => { s += `<text x="20" y="${y}" font-size="5.6" font-weight="700">${x(`${z.label} : ${z.best.length ? z.best.map(r => r.who).join(', ') : i18n('personne')}`)}</text>`; y += 6.5;
            z.rows.slice(0, 6).forEach((r, i) => { s += `<text x="26" y="${y}" font-size="3.8" fill="#333">${x(`${i + 1}. ${r.who} — ${r.txt}`)}</text>`; y += 5; }); y += 6; });
        if (!q.length) s += `<text x="105" y="${y}" text-anchor="middle" font-size="4.4" fill="#777">${x(i18n('Les résultats viendront après la naissance.'))}</text>`;
        return H().a4(s); };
    async function renderPronos(host, T) {
        css(); if (W.kiosk()) return W.noKiosk(host, T);
        const d = {for: '', due: '', list: [], res: {}, ...(await W.doc(T, 'prono') || {})}; if (!Array.isArray(d.list)) d.list = []; if (!d.res || typeof d.res !== 'object') d.res = {};
        let view = W.pref('pronostics').view === 'apres' ? 'apres' : 'avant', phone = false;
        const persist = () => W.save(T, 'prono', d);
        const line = b => [b.who, b.date ? T.dateFr(b.date) : '', Number(b.kg) > 0 ? `${fs(b.kg, 2)} kg` : '', Number(b.cm) > 0 ? `${fs(b.cm, 0)} cm` : '', b.name, b.like ? likeTxt(b.like) : ''].filter(Boolean).join(' · ');
        const fields = (pre = '') => `<label>${esc(i18n('Son prénom (qui parie)'))}<input name="${pre}who" maxlength="30" data-nosave></label><label>${esc(i18n('Il ou elle naîtra le'))}<input name="${pre}date" type="date" data-nosave></label>
            <label>${esc(i18n('Son poids (kg)'))}<input name="${pre}kg" type="number" min="0.5" max="7" step="0.05" data-nosave></label><label>${esc(i18n('Sa taille (cm)'))}<input name="${pre}cm" type="number" min="30" max="65" step="0.5" data-nosave></label>
            <label>${esc(i18n('Son prénom, à mon avis'))}<input name="${pre}name" maxlength="30" data-nosave></label><label>${esc(i18n('Il ou elle ressemblera'))}<select name="${pre}like" data-nosave><option value="">—</option>${LIKE.map(([v, l]) => `<option value="${v}">${esc(i18n(l))}</option>`).join('')}</select></label>`;
        const read = (f, pre = '') => ({who: f.elements[pre + 'who'].value.trim().slice(0, 30), date: f.elements[pre + 'date'].value, kg: Number(f.elements[pre + 'kg'].value) || null, cm: Number(f.elements[pre + 'cm'].value) || null, name: f.elements[pre + 'name'].value.trim().slice(0, 30), like: f.elements[pre + 'like'].value});
        const rankHtml = q => q.map(z => `<li data-pr-q="${z.k}">${z.icon} <b>${esc(z.label)} : ${esc(z.best.length ? z.best.map(r => r.who).join(', ') : i18n('personne'))}</b>${z.best.length ? ` (${esc(z.best[0].txt)}) 🥇` : ''}<br><small>${esc(z.rows.slice(0, 5).map((r, i) => `${i + 1}. ${r.who} — ${r.txt}`).join(' · '))}</small></li>`).join('') || `<li>${esc(i18n('Note la naissance ci-dessus : le classement se fait question par question, sans grand gagnant.'))}</li>`;
        const paint = () => { W.patch('pronostics', {view});
            if (phone) { host.innerHTML = `<form class="h-l30-phone" data-pr-phone onsubmit="return false"><h3>${esc(i18n('👶 Mon pronostic'))}</h3>${fields()}<p class="h-l30-row"><button type="submit" class="button">${esc(i18n('✓ Garder et passer au suivant'))}</button><button type="button" class="button secondary" data-pr-done>${esc(i18n('Fini'))}</button></p><p class="h-l21-note">${esc(i18n('Le téléphone passe de main en main.'))}</p></form>`; return; }
            const q = W.ranking(d.list, d.res);
            host.innerHTML = `${W.lock()}<div class="h-tr-noprint" style="margin:0 0 10px">${H().seg('prview', [['avant', i18n('Avant la naissance')], ['apres', i18n('Après : les résultats')]], view)}</div>
                ${view === 'avant' ? `<form class="h-l21-panel h-l21-form h-tr-noprint" data-pr-form onsubmit="return false"><label>${esc(i18n('Pour le bébé de'))}<input name="for" maxlength="40" value="${esc(d.for)}" placeholder="${esc(i18n('ex. Camille'))}"></label><label>${esc(i18n('Naissance prévue vers'))}<input name="due" type="date" value="${esc(d.due)}"></label></form>
                    <h3>${esc(i18n('Les bulletins reçus ({n})', {n: String(d.list.length)}))}</h3><ul class="h-l30-list" data-pr-list>${d.list.map((b, i) => `<li><span>${esc(line(b))}</span><button type="button" class="icon-button" data-pr-del="${i}" title="${esc(i18n('Retirer ce bulletin'))}" aria-label="${esc(i18n('Retirer ce bulletin'))}">🗑</button></li>`).join('')}</ul>
                    <form class="h-l30-add h-tr-noprint" data-pr-add onsubmit="return false">${fields()}<button type="submit" class="button secondary">${esc(i18n('＋ Un bulletin'))}</button></form>
                    <p class="h-l30-row h-tr-noprint"><button type="button" class="button secondary" data-pr-phonebtn>${esc(i18n('📱 Remplir sur ce téléphone'))}</button></p>
                    <h3>${esc(i18n('Aperçu de l’impression — 4 bulletins par page'))}</h3>${W.sheets([W.ballotsSvg(d)])}<p class="h-l30-row h-tr-noprint">${W.layoutBtn('bulletins')}</p>`
                : `<form class="h-l21-panel h-l21-form h-tr-noprint" data-pr-res onsubmit="return false"><label>${esc(i18n('Né(e) le'))}<input name="date" type="date" value="${esc(d.res.date || '')}"></label><label>${esc(i18n('Poids (kg)'))}<input name="kg" type="number" min="0.5" max="7" step="0.01" value="${esc(d.res.kg || '')}"></label>
                    <label>${esc(i18n('Taille (cm)'))}<input name="cm" type="number" min="30" max="65" step="0.5" value="${esc(d.res.cm || '')}"></label><label>${esc(i18n('Prénom'))}<input name="name" maxlength="30" value="${esc(d.res.name || '')}"></label>
                    <label>${esc(i18n('Il ou elle ressemble'))}<select name="like"><option value="">—</option>${LIKE.map(([v, l]) => `<option value="${v}" ${d.res.like === v ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label></form>
                    <ul class="h-l30-res" data-pr-ranking>${rankHtml(q)}</ul>
                    <h3>${esc(i18n('Aperçu de l’impression — la page des résultats'))}</h3><div data-pr-resprev>${W.sheets([W.resultsSvg(d, q)])}</div><p class="h-l30-row h-tr-noprint">${W.layoutBtn('resultats')}</p>
                    <p class="h-l21-note">${esc(i18n('Ensuite :'))} <button type="button" class="h-tr-link" data-pr-next="tes-ancetres">${esc(i18n('👶 La lettre « tes ancêtres » pour un nouveau-né'))}</button> · <button type="button" class="h-tr-link" data-pr-next="jour-naissance">${esc(i18n('🍼 Le jour de ta naissance'))}</button></p>`}`;
            const f = host.querySelector('[data-pr-form]'); f?.addEventListener('input', () => { d.for = f.elements.for.value.trim().slice(0, 40); d.due = f.elements.due.value; persist(); host.querySelector('.h-l30-sheet').innerHTML = W.ballotsSvg(d); });
            const r = host.querySelector('[data-pr-res]'); r?.addEventListener('change', () => { d.res = {date: r.elements.date.value, kg: Number(r.elements.kg.value) || null, cm: Number(r.elements.cm.value) || null, name: r.elements.name.value.trim().slice(0, 30), like: r.elements.like.value}; persist();
                // sans tout redessiner : la saisie continue (le curseur reste dans le champ)
                const q = W.ranking(d.list, d.res), rk = host.querySelector('[data-pr-ranking]'), pv = host.querySelector('[data-pr-resprev]'); if (rk) rk.innerHTML = rankHtml(q); if (pv) pv.innerHTML = W.sheets([W.resultsSvg(d, q)]); });
        };
        host.addEventListener('submit', e => { const f = e.target.closest('[data-pr-add], [data-pr-phone]'); if (!f) return; e.preventDefault(); const b = read(f); if (!b.who) return T.fail(f.elements.who, i18n('Écris le prénom de qui parie.'));
            d.list.push(b); persist(); T.toast(i18n('Bulletin de « {who} » gardé.', {who: b.who}), 'success'); if (phone) { f.reset(); f.elements.who.focus(); } else paint(); });
        host.addEventListener('click', e => {
            const sv = e.target.closest('[data-seg="prview"] [data-v]'); if (sv) { view = sv.dataset.v; paint(); return; }
            const del = e.target.closest('[data-pr-del]'); if (del) { const i = Number(del.dataset.prDel), who = d.list[i]?.who || ''; W.removeUndo(d.list, i, i18n('Bulletin de « {who} » retiré.', {who}), () => { persist(); paint(); }); return; }
            if (e.target.closest('[data-pr-phonebtn]')) { phone = true; paint(); host.querySelector('[data-pr-phone] input')?.focus(); return; }
            if (e.target.closest('[data-pr-done]')) { phone = false; paint(); return; }
            const nx = e.target.closest('[data-pr-next]'); if (nx) ext.tresors.open(nx.dataset.prNext);
        });
        paint();
        const title = () => i18n('Les pronostics de naissance');
        setLayout(host, which => W.layout(T, title(), which === 'resultats' || (!which && view === 'apres') ? W.resultsSvg(d, W.ranking(d.list, d.res)) : W.ballotsSvg(d)));
        T.actions(host, {print: [{label: i18n('Les bulletins à découper (4 par page)'), run: () => H().print(i18n('Les bulletins des pronostics'), [W.ballotsSvg(d)])}, {label: i18n('La page des résultats'), run: () => H().print(i18n('Les résultats des pronostics'), [W.resultsSvg(d, W.ranking(d.list, d.res))])}],
            layout: () => W.layout(T, title(), view === 'apres' ? W.resultsSvg(d, W.ranking(d.list, d.res)) : W.ballotsSvg(d))});
    }
    F.push({key: 'pronostics-naissance', group: 'jouer', icon: '👶', title: 'Les pronostics de naissance', desc: 'La date, le poids, la taille, le prénom, à qui il ressemblera… puis les résultats après la naissance.', render: renderPronos});
    rel('pronostics-naissance', [[i18n('👶 La lettre au futur bébé'), go('lettre-bebe')], [i18n('👶 Des idées de prénoms pour un bébé'), go('prenoms-bebe')]]);

    /* ═════════ 📸 4. La bande photomaton de l'ancêtre ═════════ */
    const PM_PROC = {nb: [N('Noir et blanc'), 'verre'], sepia: [N('Sépia'), 'sepia'], s70: [N('Années 1970'), 'autochrome']};
    const pmCache = new Map();
    const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(i18n('Image impossible à lire.'))); im.src = src; });
    W.booth = async (m, p, proc) => { const k = `${m.id}|${p.id}|${proc}`; if (pmCache.has(k)) return pmCache.get(k);
        const job = (async () => { const face = (m.faces || []).find(f => f.p === p.id || f.person_id === p.id), box = face ? {x: face.x, y: face.y, w: face.w, h: face.h} : null;
            const cut = await ext.L21t.crop(m.src, box, 360, 360, 2.2); if (!cut) return '';
            const O = ext.L28d; if (!O?.oldify) return cut;
            try { const im = await loadImg(cut), cv = O.oldify(im, {proc: PM_PROC[proc]?.[1] || 'verre', amt: proc === 's70' ? 70 : 100, grain: true, vignette: false, scratches: false, seed: m.id}); return cv.toDataURL('image/jpeg', 0.86); } catch (_) { return cut; } })();
        pmCache.set(k, job); return job; };
    W.stripSvg = (imgs, caption) => { const x = H().x; let s = '';
        [18, 80, 142].forEach((sx, j) => { s += `<rect x="${sx}" y="14" width="50" height="232" fill="#fff" stroke="#111" stroke-width="0.5"/>`;
            for (let i = 0; i < 4; i++) { const y = 18 + i * 46; s += imgs[i] ? `<image x="${sx + 4}" y="${y}" width="42" height="42" preserveAspectRatio="xMidYMid slice" href="${imgs[i]}"/><rect x="${sx + 4}" y="${y}" width="42" height="42" fill="none" stroke="#111" stroke-width="0.3"/>`
                : `<rect x="${sx + 4}" y="${y}" width="42" height="42" fill="#ddd" stroke="#111" stroke-width="0.3"/><text x="${sx + 25}" y="${y + 25}" text-anchor="middle" font-size="9" fill="#999">?</text>`; }
            if (caption) s += H().lines(sx + 25, 212, H().wrap(caption, 22).slice(0, 3), 4.4, 1.25, `text-anchor="middle" font-family="${HAND}" fill="#222"`);
            if (j < 2) s += `<line x1="${sx + 56}" y1="10" x2="${sx + 56}" y2="250" stroke="#999" stroke-width="0.25" stroke-dasharray="1.5 1.2"/>`; });
        s += `<text x="105" y="262" text-anchor="middle" font-size="3.2" fill="#777">${x(i18n('3 bandes par page : découpe sur les pointillés.'))}</text>`;
        return H().a4(s); };
    async function renderBooth(host, T) {
        css(); const tr = await T.tree(), photos = ext.L21t?.photos ? await ext.L21t.photos(T, tr) : [];
        const byP = new Map(); photos.forEach(m => (m.people || []).forEach(id => { const p = tr.byId.get(id); if (!H().safe(p)) return; if (!byP.has(id)) byP.set(id, []); byP.get(id).push(m); }));
        const who = [...byP.keys()].map(id => tr.byId.get(id)).sort((a, b) => byP.get(b.id).length - byP.get(a.id).length);
        if (!who.length) { host.innerHTML = T.empty(i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '📸', hint: i18n('Rattache des photos aux fiches des ancêtres disparus (Médias), si possible à des âges différents : elles viendront ici.')}); T.actions(host, {more: [{label: i18n('🎞 La photo façon ancienne'), run: go('photo-ancienne')}]}); return; }
        const picks = {...(W.pref('photomaton').picks || {})};
        const list = p => byP.get(p.id).slice().sort((a, b) => (a.y || 9999) - (b.y || 9999));
        const defPicks = p => { const l = list(p); if (l.length <= 4) return l.map(m => m.id); return [0, 1, 2, 3].map(i => l[Math.round(i * (l.length - 1) / 3)].id); };
        const pg = W.page(host, T, {key: 'photomaton', intro: `<p class="h-l21-note">${esc(i18n('4 photos l’une sous l’autre, comme dans les cabines d’autrefois, avec la petite légende écrite à la main. 3 bandes par page. Les effets viennent de 🎞 La photo façon ancienne.'))}</p>`,
            controls: `<label>${esc(i18n('La personne'))}<select name="who">${who.map(p => `<option value="${p.id}">${esc(T.name(p))}${T.life(p) ? ` (${esc(T.life(p))})` : ''} — ${esc(i18n('{n} photo(s)', {n: String(byP.get(p.id).length)}))}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le rendu'))}</span>${H().seg('proc', Object.entries(PM_PROC).map(([k, v]) => [k, i18n(v[0])]), 'nb')}</div>
                <label class="checkbox-line"><input type="checkbox" name="cap" checked> ${esc(i18n('La légende écrite à la main'))}</label>`,
            draw: async form => { const p = tr.byId.get(Number(form.elements.who.value)) || who[0], l = list(p), proc = H().segVal(form, 'proc') || 'nb';
                const mine = (picks[p.id] || defPicks(p)).filter(id => l.some(m => m.id === id)).slice(0, 4), chosen = mine.map(id => l.find(m => m.id === id));
                const imgs = await Promise.all(chosen.map(m => W.booth(m, p, proc))), caption = form.elements.cap.checked ? [W.first(p), (p.last || '').toUpperCase(), T.life(p).replace(/\s/g, '')].filter(Boolean).join(' · ') : '';
                const svg = W.stripSvg(imgs, caption), years = chosen.map(m => m.y || '?');
                const html = `<p class="h-l21-note">${esc(i18n('Ses photos (touche pour choisir, 4 au plus) :'))}</p><div class="h-l30-thumbs" data-pm-thumbs>${l.map(m => `<button type="button" data-pm-pick="${m.id}" aria-pressed="${mine.includes(m.id)}"><img src="${esc(m.thumb || m.src)}" alt="${esc(m.title || '')}" loading="lazy"><small>${esc(m.y ? String(m.y) : '—')}</small></button>`).join('')}</div>
                    <p class="h-l21-note" data-pm-years>${esc(chosen.length ? i18n('{list} — de la plus jeune à la plus âgée.', {list: years.join(' · ')}) : i18n('Choisis jusqu’à 4 photos.'))}</p>
                    <h3>${esc(i18n('Aperçu de l’impression — 3 bandes par page'))}</h3>${W.sheets([svg])}<p class="h-l30-row h-tr-noprint">${W.layoutBtn('bande')}</p>`;
                return {html, svg, p}; }});
        host.addEventListener('click', e => { const b = e.target.closest('[data-pm-pick]'); if (!b) return; const p = pg.last?.p; if (!p) return; const id = Number(b.dataset.pmPick), l = list(p);
            let cur = (picks[p.id] || defPicks(p)).filter(x => l.some(m => m.id === x)); cur = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id].slice(-4);
            cur.sort((a, c) => (l.find(m => m.id === a).y || 9999) - (l.find(m => m.id === c).y || 9999)); picks[p.id] = cur; W.patch('photomaton', {picks}); pg.redraw(); });
        const title = () => i18n('La bande photomaton de {name}', {name: pg.last?.p ? T.name(pg.last.p) : ''});
        setLayout(host, () => W.layout(T, title(), pg.last?.svg));
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (pg.last?.svg) H().print(title(), [pg.last.svg]); }}, layout: () => W.layout(T, title(), pg.last?.svg),
            exports: [{icon: '🖼', label: i18n('La page (PNG)'), name: 'photomaton.png', make: async () => (pg.last?.svg ? T.svgPng(pg.last.svg, 2400) : null)}], media: W.ro() ? null : true});
    }
    F.push({key: 'photomaton', group: 'creer', icon: '📸', title: 'La bande photomaton de l’ancêtre', desc: '4 photos l’une sous l’autre, comme dans les cabines d’autrefois. 3 bandes par page.', render: renderBooth});
    rel('photomaton', [[i18n('🎞 La photo façon ancienne'), go('photo-ancienne')], [i18n('🖼 Le cadre photo géant de la cousinade'), go('cadre-photo')]]);

    /* ═════════ 🎬 5. La bande-annonce de la famille ═════════ */
    const GENRES = {aventure: [N('Aventure'), N('UNE FAMILLE allait tout quitter.')], drame: [N('Grand drame'), N('UNE FAMILLE que rien ne séparerait.')], comedie: [N('Comédie'), N('UNE FAMILLE qui ne se prenait pas au sérieux.')]};
    const imgCache = new Map(), imgOf = src => { if (!imgCache.has(src)) imgCache.set(src, loadImg(src).catch(() => null)); return imgCache.get(src); };
    W.trailer = (T, tr, root, genre, title, photos) => { const lin = [{p: root, gen: 0}, ...T.ancestors(tr, root.id, 4).map(a => ({p: tr.byId.get(a.id), gen: a.gen}))].filter(a => H().safe(a.p));
        const y0 = Math.min(...lin.map(a => a.p.by).filter(Boolean), 9999), cast = lin.filter(a => a.gen > 0 || H().safe(root)).map(a => a.p).slice(0, 3);
        const pl = lin.map(a => X.ll(tr, a.p.bplace)).filter(Boolean), far = pl.length > 1 ? pl.reduce((m, a) => { const k = X.km(pl[0], a); return k > m.k ? {k, a} : m; }, {k: 0, a: null}) : {k: 0};
        const star = lin.find(a => a.p.portrait && a.gen > 0) || lin.find(a => a.p.portrait) || lin[1] || lin[0];
        const sc = [i18n('EN {y}…', {y: String(y0 < 9999 ? y0 : new Date().getFullYear() - 100)}), i18n(GENRES[genre]?.[1] || GENRES.aventure[1]), star ? T.name(star.p).toUpperCase() : title,
            far.k > 20 ? i18n('UN VOYAGE de {n} km', {n: String(Math.round(far.k))}) : pl.length > 1 && pl[0].name !== pl[pl.length - 1].name ? i18n('DE {a} À {b}', {a: pl[pl.length - 1].name, b: pl[0].name}) : i18n('DES GÉNÉRATIONS de courage'),
            cast.length ? i18n('Avec : {list}…', {list: cast.map(p => T.name(p)).join(', ')}) : i18n('Avec toute la famille…'), i18n('{title} — bientôt dans votre salon', {title})];
        return sc.map((t, i) => ({t, photo: photos.length ? photos[(i === 2 && star ? Math.max(0, photos.findIndex(ph => ph.pid === star.p.id)) : i) % photos.length].v : ''})); };
    W.sceneSvg = (sc, src, w = 297, h = 167) => { const x = H().x, bar = h * 0.11, lines = H().wrap(sc.t, 26).slice(0, 3), fz = Math.min(15, 150 / Math.max(10, Math.max(...lines.map(l => l.length))) * 1.4);
        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}mm" height="${h}mm" font-family="Georgia,'Times New Roman',serif"><rect width="${w}" height="${h}" fill="#000"/>${src ? `<image x="0" y="${bar}" width="${w}" height="${h - 2 * bar}" preserveAspectRatio="xMidYMid slice" href="${x(src)}" opacity="0.62"/>` : ''}<rect x="0" y="0" width="${w}" height="${bar}" fill="#000"/><rect x="0" y="${h - bar}" width="${w}" height="${bar}" fill="#000"/>${H().lines(w / 2, h / 2 - (lines.length - 1) * fz * 0.6 + fz * 0.35, lines, H().r(fz), 1.2, 'text-anchor="middle" font-weight="700" fill="#fff"')}</svg>`; };
    W.boardSvg = (scenes, srcOf, dur, title) => { const x = H().x; let s = `<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(title)}</text>`;
        scenes.forEach((sc, i) => { const c = i % 2, r = Math.floor(i / 2), X0 = 14 + c * 94, Y0 = 32 + r * 84; s += `<svg x="${X0}" y="${Y0}" width="88" height="49.5" viewBox="0 0 297 167">${W.sceneSvg(sc, srcOf(sc)).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg><rect x="${X0}" y="${Y0}" width="88" height="49.5" fill="none" stroke="#111" stroke-width="0.4"/><text x="${X0}" y="${Y0 + 56}" font-size="3.4">${x(`${i + 1}. ${fmtT(i * dur / scenes.length)} — ${H().wrap(sc.t, 46)[0]}`)}</text>`; });
        s += `<text x="105" y="286" text-anchor="middle" font-size="3" fill="#777">${x(i18n('La planche des scènes de la bande-annonce (la vidéo se fait à l’écran, en WebM).'))}</text>`;
        return H().a4(s); };
    const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    async function renderTrailer(host, T) {
        css(); const tr = await T.tree(), ph = ext.L21t?.photos ? await ext.L21t.photos(T, tr) : [];
        const people = tr.people.filter(H().safe), photos = [...people.filter(p => p.portrait).map(p => ({v: 'p' + p.id, pid: p.id, l: i18n('Portrait de {name}', {name: T.name(p)}), src: T.portraitUrl(p)})), ...ph.map(m => ({v: 'm' + m.id, pid: m.people?.[0], l: m.title || i18n('Une photo de famille'), src: m.src}))];
        const st = H().startSafe(T, tr); if (!st) { host.innerHTML = T.empty(i18n('Pas encore d’ancêtre disparu à mettre à l’affiche'), {icon: '🎬'}); return; }
        const songs = await T.api('tresor_memories', {kind: 'song'}).then(r => r.items || []).catch(() => []), mids = [...new Set(songs.flatMap(s => s.data?.media || []))];
        const media = new Map(); if (mids.length) ((await T.api('tresor_media', {ids: mids.join(',')}).catch(() => ({}))).media || []).forEach(m => media.set(Number(m.id), m));
        const tunes = songs.map(s => ({id: s.id, title: s.title, m: (s.data?.media || []).map(id => media.get(Number(id))).find(m => m?.media_type === 'audio')})).filter(s => s.m);
        const pref = W.pref('bande-annonce'); let edits = pref.edits && typeof pref.edits === 'object' ? {...pref.edits} : {}, sel = 0, raf = 0, t0 = 0, playing = false, audio = null;
        const sur = X.surname(T, tr);
        const pg = W.page(host, T, {key: 'bande-annonce', intro: `<p class="h-l21-note">${esc(i18n('Un petit film façon bande-annonce : de grands titres sur les photos, des bandes noires, « bientôt dans votre salon ». Les titres viennent de l’arbre ; les personnes vivantes n’y sont jamais. La vidéo s’enregistre comme 🎞️ Le film des migrations (WebM).'))}</p>`,
            controls: `<label>${esc(i18n('La famille ou la personne'))}<select name="who">${H().personOptions(T, people, st.id)}</select></label>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="60" value="${esc(sur ? i18n('La famille {name}', {name: sur}) : i18n('Notre famille'))}"></label>
                <div><span class="pk-lab">${esc(i18n('Le genre'))}</span>${H().seg('genre', Object.entries(GENRES).map(([k, v]) => [k, i18n(v[0])]), 'aventure')}</div>
                <div><span class="pk-lab">${esc(i18n('La durée'))}</span>${H().seg('dur', [['30', '30 s'], ['45', '45 s'], ['60', '60 s']], '45')}</div>
                <label>${esc(i18n('La musique'))}<select name="music"><option value="">${esc(i18n('Aucune'))}</option>${tunes.map(s => `<option value="${esc(s.id)}">${esc(i18n('🎶 {title} (famille)', {title: s.title}))}</option>`).join('')}</select></label>`,
            draw: form => { const root = tr.byId.get(Number(form.elements.who.value)) || st, genre = H().segVal(form, 'genre') || 'aventure', dur = Number(H().segVal(form, 'dur')) || 45, title = form.elements.title.value.trim() || i18n('Notre famille');
                const key = `${root.id}|${genre}`, base = W.trailer(T, tr, root, genre, title, photos), e0 = edits[key] || {}, scenes = base.map((s, i) => ({t: String(e0[i]?.t ?? s.t), photo: String(e0[i]?.photo ?? s.photo)}));
                sel = Math.min(sel, scenes.length - 1); const cur = scenes[sel];
                const html = `<div class="h-l30-video"><canvas width="960" height="540" data-ba-cv></canvas></div>
                    <p class="h-l30-row h-tr-noprint"><button type="button" class="button" data-ba-play>${esc(i18n('▶ Lire'))}</button><button type="button" class="button secondary" data-ba-stop>⏸</button><span data-ba-time>0:00 / ${fmtT(dur)}</span></p>
                    <p class="h-l21-note">${esc(i18n('Les scènes (touche une scène pour changer son titre ou sa photo) :'))}</p>
                    <div class="h-l30-scenes" data-ba-scenes>${scenes.map((s, i) => `<button type="button" class="button secondary" data-ba-sc="${i}" aria-pressed="${i === sel}"><small>${fmtT(i * dur / scenes.length)}</small><br>${esc(s.t)}</button>`).join('')}</div>
                    <div class="h-l30-add h-tr-noprint" data-ba-edit><label>${esc(i18n('Le titre de la scène'))}<input data-ba-t maxlength="80" value="${esc(cur.t)}"></label><label>${esc(i18n('Sa photo'))}<select data-ba-ph><option value="">${esc(i18n('(sans photo)'))}</option>${photos.map(p => `<option value="${esc(p.v)}" ${p.v === cur.photo ? 'selected' : ''}>${esc(p.l)}</option>`).join('')}</select></label></div>
                    <h3>${esc(i18n('Une scène en grand (aperçu)'))}</h3><div class="h-l30-sheets"><div class="h-l30-sheet" data-ba-big>${W.sceneSvg(cur, srcOf(cur))}</div></div><p class="h-l30-row h-tr-noprint">${W.layoutBtn('scene')}</p>
                    <p class="h-l21-note">${esc(i18n('📐 envoie une image de la scène choisie à l’atelier (pour en faire l’affiche ou une carte). L’affiche qui va avec se fait dans 🎬 L’affiche de film de la famille.'))}</p>`;
                return {html, scenes, dur, title, key, music: form.elements.music.value, after: out => { stop(); frame(out.querySelector('[data-ba-cv]'), scenes, dur, 0); }}; }});
        const srcOf = sc => photos.find(p => p.v === sc.photo)?.src || '';
        const ease = v => Math.max(0, Math.min(1, v));
        /** une image du film à l'instant t (secondes) */
        async function frame(cv, scenes, dur, t) { if (!cv) return; const g = cv.getContext('2d'), W0 = cv.width, H0 = cv.height, per = dur / scenes.length, i = Math.min(scenes.length - 1, Math.floor(t / per)), u = (t - i * per) / per, sc = scenes[i], src = srcOf(sc), im = src ? await imgOf(src) : null;
            g.fillStyle = '#000'; g.fillRect(0, 0, W0, H0); const bar = H0 * 0.11;
            if (im) { const z = 1.04 + 0.08 * u, k = Math.max(W0 / im.naturalWidth, (H0 - 2 * bar) / im.naturalHeight) * z, w = im.naturalWidth * k, h = im.naturalHeight * k; g.globalAlpha = 0.62 * ease(Math.min(u * 4, (1 - u) * 4)); g.drawImage(im, (W0 - w) / 2, (H0 - h) / 2, w, h); g.globalAlpha = 1; }
            g.fillStyle = '#000'; g.fillRect(0, 0, W0, bar); g.fillRect(0, H0 - bar, W0, bar);
            const lines = H().wrap(sc.t, 26).slice(0, 3), fz = Math.min(64, 620 / Math.max(10, Math.max(...lines.map(l => l.length))) * 1.4);
            g.globalAlpha = ease(Math.min((u - 0.08) * 5, (1 - u) * 6)); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(fz)}px Georgia, serif`; g.shadowColor = '#000'; g.shadowBlur = 12;
            lines.forEach((l, k) => g.fillText(l, W0 / 2, H0 / 2 + (k - (lines.length - 1) / 2) * fz * 1.2)); g.globalAlpha = 1; g.shadowBlur = 0; }
        const stop = () => { cancelAnimationFrame(raf); playing = false; try { audio?.pause(); } catch (_) {} };
        const tuneSrc = id => { const s = tunes.find(x => x.id === id); return s ? `media/${encodeURIComponent(s.m.filename)}` : ''; };
        const play = (onEnd, withAudio = true) => { const r0 = pg.last; if (!r0) return; stop(); const cv = host.querySelector('[data-ba-cv]'), tm = host.querySelector('[data-ba-time]'); playing = true; t0 = performance.now();
            if (withAudio && r0.music) { audio = new Audio(tuneSrc(r0.music)); audio.play().catch(() => {}); }
            const step = async now => { if (!playing) return; const t = (now - t0) / 1000; await frame(cv, r0.scenes, r0.dur, Math.min(t, r0.dur - 0.01)); if (tm) tm.textContent = `${fmtT(Math.min(t, r0.dur))} / ${fmtT(r0.dur)}`;
                if (t < r0.dur && host.isConnected) raf = requestAnimationFrame(step); else { stop(); onEnd?.(); } }; raf = requestAnimationFrame(step); };
        /** la vidéo (WebM) : le film se joue une fois pendant l'enregistrement, avec l'enregistrement de la famille s'il y en a un */
        const video = () => new Promise(res => { const cv = host.querySelector('[data-ba-cv]'), r0 = pg.last; if (!cv || !r0) return res(null);
            if (!window.MediaRecorder || !cv.captureStream) { T.toast(i18n('Ce navigateur ne sait pas enregistrer de vidéo.'), 'error'); return res(null); }
            const stream = cv.captureStream(30), chunks = []; let ac = null;
            if (r0.music) { try { const a = new Audio(tuneSrc(r0.music)); ac = new (window.AudioContext || window.webkitAudioContext)(); const srcN = ac.createMediaElementSource(a), dest = ac.createMediaStreamDestination(); srcN.connect(dest); srcN.connect(ac.destination); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); a.play().catch(() => {}); audio = a; } catch (_) { ac = null; } }
            const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
            let rec; try { rec = new MediaRecorder(stream, mime ? {mimeType: mime, videoBitsPerSecond: 4e6} : {}); } catch (err) { T.toast(i18n('Enregistrement impossible : {err}', {err: err.message}), 'error'); return res(null); }
            rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); }; rec.onstop = () => { try { ac?.close(); } catch (_) {} res(new Blob(chunks, {type: 'video/webm'})); };
            T.toast(i18n('🔴 Enregistrement de la bande-annonce…')); rec.start(500); play(() => setTimeout(() => rec.stop(), 300), false); });
        const keep = () => { const r0 = pg.last; if (!r0) return; edits[r0.key] = r0.scenes.map(s => ({t: s.t, photo: s.photo})); W.patch('bande-annonce', {edits}); };
        host.addEventListener('click', e => { if (e.target.closest('[data-ba-play]')) return play(); if (e.target.closest('[data-ba-stop]')) return stop();
            const b = e.target.closest('[data-ba-sc]'); if (b) { sel = Number(b.dataset.baSc); pg.redraw(); } });
        host.addEventListener('change', e => { if (e.target.matches('[data-ba-ph]')) { const r0 = pg.last; if (!r0) return; r0.scenes[sel].photo = e.target.value; keep(); pg.redraw(); } });
        host.addEventListener('input', e => { if (e.target.matches('[data-ba-t]')) { const r0 = pg.last; if (!r0) return; r0.scenes[sel].t = e.target.value.slice(0, 80); keep(); clearTimeout(host._baT); host._baT = setTimeout(() => pg.redraw().then?.(() => host.querySelector('[data-ba-t]')?.focus()), 600); } });
        const obs = new MutationObserver(() => { if (!host.isConnected) { stop(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        const title = () => i18n('La bande-annonce de la famille');
        const sceneLayout = async () => { const r0 = pg.last; if (!r0) return; const sc = r0.scenes[sel]; const s = await H().inline(W.sceneSvg(sc, srcOf(sc))); return T.toLayout(title(), 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), {w: 297, h: 167}); };
        const board = () => (pg.last ? W.boardSvg(pg.last.scenes, srcOf, pg.last.dur, pg.last.title) : null);
        setLayout(host, sceneLayout);
        T.actions(host, {print: {label: i18n('La planche des scènes'), title: i18n('La planche des scènes (A4)'), run: () => { const b = board(); if (b) H().print(title(), [b]); }}, layout: sceneLayout,
            exports: [{icon: '🎬', label: i18n('La vidéo (WebM)'), help: i18n('Le film se joue une fois pendant l’enregistrement'), name: 'bande-annonce.webm', make: video}],
            media: W.ro() ? null : {title: () => title(), kind: 'video', help: i18n('La vidéo, enregistrée pendant que le film se joue'), make: async () => { const b = await video(); return b ? {blob: b, name: 'bande-annonce.webm'} : null; }}});
    }
    F.push({key: 'bande-annonce', group: 'creer', icon: '🎬', title: 'La bande-annonce de la famille', desc: 'Un petit film façon bande-annonce : de grands titres sur les photos. En vidéo.', render: renderTrailer});
    rel('bande-annonce', [[i18n('🎬 L’affiche de film de la famille'), go('affiche-film')], [i18n('🎞 Une vie en diaporama'), go('une-vie')]]);
    rel('affiche-film', [[i18n('🎬 La bande-annonce de la famille'), go('bande-annonce')]]);

    /* ═════════ 🎤 6. Le karaoké de la famille ═════════ */
    const RIGHTS = [['famille', N('Écrite dans la famille')], ['public', N('Domaine public')], ['non', N('Ni l’un ni l’autre')]];
    W.lyrics = body => String(body || '').split(/\n/).map(l => l.trim()).filter(Boolean);
    W.allowed = s => ['famille', 'public'].includes(s?.data?.rights);
    async function renderKaraoke(host, T) {
        css(); const tr = await T.tree(), ro = W.ro();
        let songs = await T.api('tresor_memories', {kind: 'song'}).then(r => r.items || []).catch(() => []);
        const mids = [...new Set(songs.flatMap(s => s.data?.media || []))], media = new Map();
        if (mids.length) ((await T.api('tresor_media', {ids: mids.join(',')}).catch(() => ({}))).media || []).forEach(m => media.set(Number(m.id), m));
        const rec = s => (s?.data?.media || []).map(id => media.get(Number(id))).find(m => m?.media_type === 'audio');
        const author = s => { const f = String(s?.data?.from || ''); if (/^\d+$/.test(f)) { const p = tr.byId.get(Number(f)); return H().safe(p) ? T.name(p) : ''; } return W.kiosk() ? '' : f.replace(/^txt:/, ''); };
        const pref = W.pref('karaoke'); let mark = false, cue = -1, raf = 0, playing = false, audio = null, tStart = 0, calib = null;
        const stopAll = () => { cancelAnimationFrame(raf); playing = false; try { audio?.pause(); } catch (_) {} calib = null; };
        const saveSong = async (s, extra) => { s.data = {...(s.data || {}), ...extra}; await T.post('tresor_memory_write', {op: 'save', item: {id: s.id, kind: 'song', person_id: s.person_id || null, title: s.title, body: s.body, data: s.data}}); };
        const paint = () => { stopAll(); const ok = songs.filter(W.allowed), unmarked = songs.filter(s => !s.data?.rights), size = ['a', 'a1', 'a2'].includes(pref.size) ? pref.size : 'a1';
            const cur = ok.find(s => s.id === pref.song) || ok[0]; if (cur) pref.song = cur.id; cue = -1;
            const lines = W.lyrics(cur?.body), r = rec(cur), sound = r && pref.sound !== 'none' ? 'rec' : 'none', fz = {a: 22, a1: 30, a2: 40}[size];
            host.innerHTML = `${cur ? `<form class="h-l21-panel h-l21-form h-tr-noprint" data-ka-form onsubmit="return false"><label>${esc(i18n('La chanson'))}<select name="song">${ok.map(s => `<option value="${esc(s.id)}" ${s === cur ? 'selected' : ''}>${esc(`🎶 ${s.title}${author(s) ? ' — ' + author(s) : ''}`)}</option>`).join('')}</select></label>
                    <div><span class="pk-lab">${esc(i18n('Le son'))}</span>${H().seg('sound', [...(r ? [['rec', i18n('L’enregistrement de la famille')]] : []), ['none', i18n('Sans son')]], sound)}</div>
                    <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['a', 'A'], ['a1', 'A+'], ['a2', 'A++']], size)}</div></form>
                <div class="h-l30-stage" data-ka-stage><div class="h-l30-k">${esc(`🎤 ${cur.title}`)}</div><small>${esc([author(cur), i18n(RIGHTS.find(x => x[0] === cur.data.rights)?.[1] || '')].filter(Boolean).join(' · '))}</small>
                    <div class="h-l30-kara" data-ka-lines style="font-size:${fz}px">${lines.map((l, i) => `<p class="h-l30-kl" data-ka-l="${i}">${esc(l)}</p>`).join('') || `<p>${esc(i18n('Pas encore de paroles pour cette chanson.'))}</p>`}</div></div>
                <p class="h-l30-row h-tr-noprint"><button type="button" class="button" data-ka-play>${esc(i18n('▶ Chanter'))}</button><button type="button" class="button secondary" data-ka-pause>⏸</button><button type="button" class="button secondary" data-ka-restart>${esc(i18n('⟲ Depuis le début'))}</button>${ro ? '' : `<button type="button" class="button secondary" data-ka-calib>${esc(i18n('⏱ Caler le rythme'))}</button>`}<button type="button" class="button secondary" data-ka-full>${esc(i18n('⛶ Plein écran'))}</button></p>
                <p class="h-l30-row h-tr-noprint" data-ka-calbar hidden><button type="button" class="button" data-ka-next>${esc(i18n('➜ Ligne suivante (Espace)'))}</button><span>${esc(i18n('Touche Espace au début de chaque ligne.'))}</span></p>
                <p class="h-l21-note" data-ka-rhythm>${esc(Array.isArray(cur.data.kara) && cur.data.kara.length === lines.length ? i18n('Le rythme est calé : les lignes suivent l’enregistrement.') : i18n('Le rythme n’est pas encore calé : les lignes défilent à vitesse égale. ⏱ Caler le rythme : on écoute l’enregistrement et on touche Espace au début de chaque ligne. C’est gardé avec la chanson.'))}</p>`
                : T.empty(i18n('Aucune chanson pour le karaoké pour l’instant'), {icon: '🎤', hint: i18n('Seulement les chansons du carnet marquées « écrite dans la famille » ou « domaine public ». Les autres restent dans le carnet, sans karaoké.')})}
                <p class="h-l21-note">${esc(i18n('© Seulement les chansons écrites dans la famille ou du domaine public (auteur et compositeur morts depuis plus de 70 ans). Les autres restent dans le carnet, sans karaoké.'))}${unmarked.length && !ro ? ` ${esc(i18n('{n} chanson(s) du carnet ne sont pas marquées :', {n: String(unmarked.length)}))} <button type="button" class="h-tr-link" data-ka-mark>${esc(i18n('Les marquer'))}</button>` : ''}</p>
                ${mark && !ro ? `<ul class="h-l30-list" data-ka-marks>${unmarked.map(s => `<li><span>🎶 ${esc(s.title)}</span><span class="h-l21-seg" role="group">${RIGHTS.map(([v, l]) => `<button type="button" data-ka-set="${esc(s.id)}" data-v="${v}" aria-pressed="false">${esc(i18n(l))}</button>`).join('')}</span></li>`).join('')}</ul>` : ''}
                ${cur ? `<p class="h-l30-row h-tr-noprint">${W.layoutBtn('paroles')}</p>` : ''}`;
            setTimesFor(cur, lines);
        };
        let curSong = null, curLines = [];
        const setTimesFor = (s, l) => { curSong = s; curLines = l; };
        const times = () => { const k = curSong?.data?.kara; return Array.isArray(k) && k.length === curLines.length ? k.map(Number) : curLines.map((_, i) => i * 4); };
        const light = i => { if (i === cue) return; cue = i; const box = host.querySelector('[data-ka-lines]'); host.querySelectorAll('[data-ka-l]').forEach(el => el.classList.toggle('is-on', Number(el.dataset.kaL) === i));
            const el = box?.querySelector(`[data-ka-l="${i}"]`); if (box && el) box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - box.clientHeight / 2 + el.clientHeight / 2); };
        const clock = () => (audio && !audio.paused ? audio.currentTime : (performance.now() - tStart) / 1000);
        const play = (from = 0) => { if (!curSong || !curLines.length) return; stopAll(); const ts = times(), useRec = H().segVal(host.querySelector('[data-ka-form]'), 'sound') === 'rec' && rec(curSong);
            if (useRec) { audio = new Audio(`media/${encodeURIComponent(rec(curSong).filename)}`); audio.currentTime = from; audio.play().catch(() => {}); } else audio = null;
            tStart = performance.now() - from * 1000; playing = true; const end = ts[ts.length - 1] + 5;
            const step = () => { if (!playing) return; const t = clock(); let i = 0; ts.forEach((x, k) => { if (t >= x) i = k; }); light(i); if ((t < end || (audio && !audio.ended && !audio.paused)) && host.isConnected) raf = requestAnimationFrame(step); else playing = false; };
            raf = requestAnimationFrame(step); };
        const calibrate = () => { if (!curSong || !curLines.length) return; stopAll(); const r = rec(curSong); if (r && H().segVal(host.querySelector('[data-ka-form]'), 'sound') === 'rec') { audio = new Audio(`media/${encodeURIComponent(r.filename)}`); audio.play().catch(() => {}); } else audio = null;
            tStart = performance.now(); calib = []; host.querySelector('[data-ka-calbar]').hidden = false; light(-1); T.toast(i18n('⏱ Touche Espace (ou le bouton) au début de chaque ligne.')); };
        const tap = async () => { if (!calib) return; calib.push(Math.round(clock() * 100) / 100); light(calib.length - 1);
            if (calib.length >= curLines.length) { const k = calib; stopAll(); host.querySelector('[data-ka-calbar]').hidden = true; await saveSong(curSong, {kara: k}); T.toast(i18n('Le rythme est gardé avec la chanson.'), 'success'); paint(); } };
        host.addEventListener('click', async e => {
            if (e.target.closest('[data-ka-play]')) return play(playing ? clock() : 0); if (e.target.closest('[data-ka-pause]')) return stopAll(); if (e.target.closest('[data-ka-restart]')) return play(0);
            if (e.target.closest('[data-ka-full]')) return host.querySelector('[data-ka-stage]')?.requestFullscreen?.().catch(() => {});
            if (e.target.closest('[data-ka-calib]')) return calibrate(); if (e.target.closest('[data-ka-next]')) return tap();
            if (e.target.closest('[data-ka-mark]')) { mark = true; paint(); return; }
            const st = e.target.closest('[data-ka-set]'); if (st) { const s = songs.find(x => x.id === st.dataset.kaSet); if (!s) return; await saveSong(s, {rights: st.dataset.v}); T.toast(i18n('« {t} » marquée.', {t: s.title}), 'success'); paint(); return; }
            const sg = e.target.closest('[data-ka-form] [data-seg] [data-v]'); if (sg) { sg.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === sg))); const n = sg.parentElement.dataset.seg; pref[n] = sg.dataset.v; W.patch('karaoke', {[n]: sg.dataset.v}); if (n === 'size') { const box = host.querySelector('[data-ka-lines]'); if (box) box.style.fontSize = `${{a: 22, a1: 30, a2: 40}[sg.dataset.v]}px`; } }
        });
        host.addEventListener('change', e => { if (e.target.matches('[data-ka-form] [name=song]')) { pref.song = e.target.value; W.patch('karaoke', {song: pref.song}); paint(); } });
        const onKey = e => { if (!host.isConnected) { document.removeEventListener('keydown', onKey); stopAll(); return; } if (calib && (e.code === 'Space' || e.key === ' ')) { e.preventDefault(); tap(); } };
        document.addEventListener('keydown', onKey);
        paint();
        const title = () => (curSong ? i18n('🎤 {t}', {t: curSong.title}) : i18n('Le karaoké de la famille'));
        const lyricPages = () => (curSong ? Y().textPages(curSong.title, [...(author(curSong) ? [{t: 'src', s: author(curSong)}] : []), ...curLines.map(l => ({t: 'big', s: l}))], {ink: '#5a2d82'}) : []);
        setLayout(host, () => W.layout(T, title(), lyricPages()[0]));
        T.actions(host, {print: {label: i18n('Les paroles en grand'), title: i18n('Les paroles à imprimer (A4)'), run: () => { const p = lyricPages(); if (p.length) H().print(title(), p); }}, layout: () => W.layout(T, title(), lyricPages()[0])});
    }
    F.push({key: 'karaoke', group: 'jouer', icon: '🎤', title: 'Le karaoké de la famille', desc: 'Les paroles du carnet de chansons défilent en rythme. Chansons de la famille ou du domaine public.', render: renderKaraoke});
    rel('karaoke', [[i18n('🎶 Les chansons de la famille'), go('chansons')], [i18n('🎵 Le blind test des chansons d’époque'), go('blind-test')]]);
    rel('chansons', [[i18n('🎤 En karaoké'), go('karaoke')]]);

    /* ═════════ 💌 7. La lettre de valeurs ═════════ */
    const STEPS = [[N('Ce qui compte'), [N('Qu’est-ce qui compte le plus pour vous dans la vie ?'), N('De quoi êtes-vous le plus fier ou la plus fière ?'), N('Qu’est-ce qui vous rend heureux, tout simplement ?'), N('Quelle valeur de la famille voulez-vous garder vivante ?'), N('Qu’est-ce que l’argent ne peut pas acheter ?'), N('Qui vous a appris à être qui vous êtes ?'), N('Qu’est-ce qu’une vie réussie, pour vous ?')]],
        [N('Mes conseils'), [N('Quel conseil auriez-vous aimé recevoir à 20 ans ?'), N('Qu’est-ce que vos parents vous ont appris sans le dire ?'), N('Une erreur dont vous êtes fier ou fière ?'), N('Que faire quand tout va mal ?'), N('Comment garder une amitié toute une vie ?'), N('Quel geste, quel savoir-faire faut-il apprendre ?'), N('Comment rester une famille unie ?')]],
        [N('Un souvenir'), [N('Racontez un jour où vous avez été très heureux ou heureuse.'), N('Quel est votre plus beau souvenir de famille ?'), N('Racontez un repas dont vous vous souvenez encore.'), N('Quelle maison, quel jardin gardez-vous en mémoire ?'), N('Un souvenir de vos grands-parents ?'), N('Une bêtise d’enfance qui vous fait encore rire ?')]],
        [N('Pour finir'), [N('Que souhaitez-vous à ceux qui liront cette lettre ?'), N('Que voulez-vous qu’on se rappelle de vous ?'), N('Quel mot voulez-vous leur laisser pour finir ?'), N('Que leur souhaitez-vous pour les jours difficiles ?'), N('Que voulez-vous leur dire, que vous n’avez jamais dit ?')]]];
    const VAL_IDEAS = [N('l’entraide'), N('la parole donnée'), N('le travail bien fait'), N('l’hospitalité'), N('la curiosité')];
    W.letterSvgs = d => { const x = H().x, ink = '#7a2340', pages = []; let s = '', y = 0;
        const start = first => { s = `<rect x="12" y="12" width="186" height="273" fill="#fffaf3" stroke="${ink}" stroke-width="0.5"/>`; y = first ? 34 : 26;
            if (first) { s += `<text x="105" y="28" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(i18n('Ma lettre de valeurs'))}</text>`; y = 44; if (d.to) { s += `<text x="24" y="${y}" font-size="5" font-family="${HAND}">${x(i18n('À {to},', {to: d.to}))}</text>`; y += 12; } } };
        start(true);
        STEPS.forEach((st, i) => { const a = d.steps?.[i] || {}; if (!String(a.text || '').trim()) return; const ql = H().wrap(i18n(a.q || st[1][0]), 80), tl = H().wrap(a.text, 74).slice(0, 60), h = ql.length * 5 + tl.length * 6.6 + 10;
            if (y + Math.min(h, 60) > 272) { pages.push(H().a4(s)); start(false); }
            s += H().lines(24, y, ql, 3.6, 1.3, `font-style="italic" fill="#777"`); y += ql.length * 4.8 + 3;
            tl.forEach(l => { if (y > 272) { pages.push(H().a4(s)); start(false); } s += `<text x="24" y="${H().r(y)}" font-size="4.8">${x(l)}</text>`; y += 6.6; }); y += 6; });
        if (y > 262) { pages.push(H().a4(s)); start(false); }
        if (d.sign) s += `<text x="186" y="${H().r(Math.max(y + 8, 250))}" text-anchor="end" font-size="7" font-family="${HAND}" fill="${ink}">${x(d.sign)}</text>`;
        pages.push(H().a4(s)); return pages; };
    async function renderLetter(host, T) {
        css(); if (W.kiosk()) return W.noKiosk(host, T);
        const tr = await T.tree(), st = T.start(tr);
        const d = {to: '', sign: '', step: 0, steps: [], ...(await W.doc(T, 'lettre') || {})}; if (!Array.isArray(d.steps)) d.steps = []; STEPS.forEach((s, i) => { d.steps[i] = {q: s[1][0], shown: s[1].slice(0, 3), text: '', ...(d.steps[i] || {})}; });
        const anc = st ? T.ancestors(tr, st.id, 2).map(a => ({q: tr.byId.get(a.id), gen: a.gen})).filter(a => H().safe(a.q)) : [];
        const relOf = a => (a.gen === 1 ? T.g(a.q, 'votre père', 'votre mère') : T.g(a.q, 'votre grand-père', 'votre grand-mère'));
        const values = await T.items('value').catch(() => []);
        const ideas = [...new Set([...anc.filter(a => a.q.occ).map(a => `${a.q.occ} (${relOf(a)})`), ...anc.filter(a => a.q.bplace).map(a => `${T.place(tr, a.q.bplace)} (${relOf(a)})`), ...values.map(v => v.data?.value || v.title).filter(Boolean), ...VAL_IDEAS.map(v => i18n(v))])].slice(0, 9);
        const persist = () => W.save(T, 'lettre', d);
        const paint = () => { const i = Math.max(0, Math.min(3, Number(d.step) || 0)), a = d.steps[i], others = (a.shown || []).filter(q => q !== a.q).slice(0, 2);
            host.innerHTML = `${W.lock()}<div class="h-tr-noprint" style="margin:0 0 10px">${H().seg('lstep', STEPS.map((s, k) => [String(k), `${k + 1} · ${i18n(s[0])}`]), String(i))}</div>
                <form class="h-l21-panel h-l21-form h-tr-noprint" data-lv-form onsubmit="return false"><label>${esc(i18n('Pour'))}<input name="to" maxlength="60" value="${esc(d.to)}" placeholder="${esc(i18n('mes petits-enfants'))}"></label><label>${esc(i18n('Signé'))}<input name="sign" maxlength="40" value="${esc(d.sign)}" placeholder="${esc(i18n('ex. Jeanne'))}"></label></form>
                <p class="h-l30-q" data-lv-q>${esc(i18n(a.q))}</p>
                <div class="h-l30-chips h-tr-noprint"><button type="button" class="button small secondary" data-lv-more>${esc(i18n('↻ Une autre question'))}</button>${others.map(q => `<button type="button" class="button small secondary" data-lv-pick="${esc(q)}">${esc(i18n(q))}</button>`).join('')}</div>
                <textarea class="h-l30-text" data-lv-text aria-label="${esc(i18n('Votre réponse'))}">${esc(a.text)}</textarea>
                ${ideas.length ? `<p class="h-l21-note">${esc(i18n('Des idées de l’arbre :'))}</p><div class="h-l30-chips h-tr-noprint" data-lv-ideas>${ideas.map(t => `<button type="button" class="button small secondary" data-lv-idea="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
                <p class="h-l30-row h-tr-noprint">${i ? `<button type="button" class="button secondary" data-lv-go="${i - 1}">${esc(`‹ ${i18n(STEPS[i - 1][0])}`)}</button>` : ''}${i < 3 ? `<button type="button" class="button" data-lv-go="${i + 1}">${esc(`${i18n(STEPS[i + 1][0])} ›`)}</button>` : ''}<button type="button" class="button secondary" data-lv-seal>${esc(i18n('🔒 Sceller dans la capsule…'))}</button></p>
                <h3>${esc(i18n('Aperçu de l’impression — la lettre (A4)'))}</h3><div data-lv-prev>${W.sheets(W.letterSvgs(d).slice(0, 1))}</div><p class="h-l30-row h-tr-noprint">${W.layoutBtn('lettre')}</p>`;
            const f = host.querySelector('[data-lv-form]'); f.addEventListener('input', () => { d.to = f.elements.to.value.trim().slice(0, 60); d.sign = f.elements.sign.value.trim().slice(0, 40); persist(); prev(); }); };
        const prev = () => { const pv = host.querySelector('[data-lv-prev]'); if (pv) pv.innerHTML = W.sheets(W.letterSvgs(d).slice(0, 1)); };
        host.addEventListener('input', e => { if (!e.target.matches('[data-lv-text]')) return; d.steps[Number(d.step) || 0].text = e.target.value.slice(0, 6000); persist(); clearTimeout(host._lv); host._lv = setTimeout(prev, 300); });
        host.addEventListener('click', e => { const i = Number(d.step) || 0, a = d.steps[i];
            const sg = e.target.closest('[data-seg="lstep"] [data-v]'); if (sg) { d.step = Number(sg.dataset.v); persist(); paint(); return; }
            const g = e.target.closest('[data-lv-go]'); if (g) { d.step = Number(g.dataset.lvGo); persist(); paint(); return; }
            const pk = e.target.closest('[data-lv-pick]'); if (pk) { a.q = pk.dataset.lvPick; persist(); paint(); return; }
            if (e.target.closest('[data-lv-more]')) { const pool = STEPS[i][1].filter(q => q !== a.q && !(a.shown || []).includes(q)), rnd = Math.random, next = W.shuffle(pool.length >= 2 ? pool : STEPS[i][1].filter(q => q !== a.q), rnd).slice(0, 2); a.shown = [a.q, ...next]; persist(); paint(); return; }
            const idea = e.target.closest('[data-lv-idea]'); if (idea) { const ta = host.querySelector('[data-lv-text]'); ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, ' ') : '') + idea.dataset.lvIdea; ta.dispatchEvent(new Event('input', {bubbles: true})); ta.focus(); return; }
            if (e.target.closest('[data-lv-seal]')) { const L = ext.tresorLetters; if (!L?.editLetter) return T.toast(i18n('✉️ Lettres aux descendants n’est pas disponible ici.'), 'error');
                const body = STEPS.map((s, k) => (d.steps[k]?.text?.trim() ? `${i18n(d.steps[k].q)}\n${d.steps[k].text.trim()}` : '')).filter(Boolean).join('\n\n') + (d.sign ? `\n\n${d.sign}` : '');
                L.editLetter(T, null, () => {}); setTimeout(() => { const dl = document.querySelector('dialog[open]'); if (!dl) return; const set = (n, v) => { const el = dl.querySelector(`[name="${n}"]`); if (el && v) { el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); } }; set('to', d.to); set('title', i18n('Ma lettre de valeurs')); set('body', body); }, 400); }
        });
        paint();
        const title = () => i18n('La lettre de valeurs');
        setLayout(host, () => W.layout(T, title(), W.letterSvgs(d)[0]));
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => H().print(title(), W.letterSvgs(d))}, layout: () => W.layout(T, title(), W.letterSvgs(d)[0])});
    }
    F.push({key: 'lettre-valeurs', group: 'memoire', icon: '💌', title: 'La lettre de valeurs', desc: 'Ce que je veux transmettre : ce qui compte, mes conseils, mes souvenirs. Des questions pour aider, une belle lettre à imprimer.', render: renderLetter});
    rel('lettre-valeurs', [[i18n('🧭 Les valeurs de la famille'), go('valeurs-famille')], [i18n('✉️ Lettres aux descendants'), go('lettres')]]);

    /* ═════════ 🃏 8. La carte à tampons des visites aux aînés ═════════ */
    const SYMS = [['coeur', '♥'], ['fleur', '✿'], ['soleil', '☀'], ['etoile', '★']];
    const symOf = k => (SYMS.find(s => s[0] === k) || SYMS[0])[1];
    W.round = c => { const n = c.stamps.length, r = n && n % 10 === 0 ? n / 10 - 1 : Math.floor(n / 10); return c.stamps.slice(r * 10, r * 10 + 10); };
    W.cardSvg = (c, stamps, y0) => { const x = H().x, col = '#b3261e'; let s = `<rect x="12" y="${y0}" width="186" height="64" fill="#fffdf6" stroke="#111" stroke-width="0.5"/><rect x="14.5" y="${y0 + 2.5}" width="181" height="59" fill="none" stroke="${col}" stroke-width="0.3"/>`;
        s += `<text x="105" y="${y0 + 10}" text-anchor="middle" font-size="5" font-weight="700">${x(i18n('Les visites à {name}', {name: c.elder || i18n('notre aîné(e)')}))}</text>`;
        for (let i = 0; i < 10; i++) { const cx = 24 + (i % 5) * 35.5, cy = y0 + 22 + Math.floor(i / 5) * 21, st = stamps[i], gift = i === 9;
            s += `<circle cx="${cx}" cy="${cy}" r="8" fill="#fff" stroke="#111" stroke-width="0.4" ${gift ? 'stroke-dasharray="1.2 0.8"' : ''}/>`;
            s += st ? `<text x="${cx}" y="${cy + 2.6}" text-anchor="middle" font-size="8" fill="${col}">${x(symOf(c.sym))}</text><text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="2.6">${x(T0().dayMonth(Number(st.d.slice(5, 7)), Number(st.d.slice(8, 10))))}</text>`
                : `<text x="${cx}" y="${cy + 2}" text-anchor="middle" font-size="${gift ? 3 : 5}" fill="#999">${x(gift ? i18n('surprise') : String(i + 1))}</text>`; }
        s += `<text x="105" y="${y0 + 60}" text-anchor="middle" font-size="3">${x(i18n('À 10 visites : {s}', {s: c.surprise || i18n('la page souvenir des 10 visites')}))}</text>`;
        return s; };
    W.cardsPage = c => { const r = W.round(c); return H().a4([0, 1, 2, 3].map(k => W.cardSvg(c, k ? [] : r, 12 + k * 69)).join('')); };
    W.memoryPage = c => { const x = H().x, r = W.round(c); let s = `<rect x="12" y="12" width="186" height="273" fill="#fffdf6" stroke="#b3261e" stroke-width="0.6"/><text x="105" y="32" text-anchor="middle" font-size="8" font-weight="700" fill="#b3261e">${x(i18n('Nos visites à {name}', {name: c.elder || i18n('notre aîné(e)')}))}</text>`;
        r.forEach((st, i) => { const y = 50 + i * 22; s += `<text x="26" y="${y}" font-size="9" fill="#b3261e">${x(symOf(c.sym))}</text><text x="38" y="${y}" font-size="5" font-weight="700">${x(`${T0().dateFr(st.d)} — ${st.who}`)}</text>${st.note ? `<text x="38" y="${y + 7}" font-size="4.2" font-style="italic">${x(`« ${H().wrap(st.note, 70)[0]} »`)}</text>` : ''}`; });
        if (!r.length) s += `<text x="105" y="80" text-anchor="middle" font-size="5" fill="#777">${x(i18n('Les visites viendront ici, tampon après tampon.'))}</text>`;
        return H().a4(s); };
    const newCard = (elder = '') => ({id: 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), elder, sym: 'coeur', surprise: i18n('Un goûter avec toute la famille + la page souvenir'), stamps: []});
    const loadCards = async T => { const d = {cards: [], cur: '', ...(await W.doc(T, 'tampons') || {})}; if (!Array.isArray(d.cards)) d.cards = []; d.cards.forEach(c => { if (!Array.isArray(c.stamps)) c.stamps = []; }); return d; };
    /** 👵 un tampon en un clic depuis une visite faite du planning (heritage-tresors-lot21ter-d.js : data-l30-stamp) */
    W.stampVisit = async (T, id) => { const v = (await T.items('visit').catch(() => [])).find(x => x.id === Number(id)); if (!v) return;
        const d = await loadCards(T); let c = d.cards.find(k => W.fold(k.elder) === W.fold(v.data?.elder)); if (!c) { c = newCard(String(v.data?.elder || '').slice(0, 40)); d.cards.push(c); }
        if (c.stamps.some(s => s.visit === v.id)) return T.toast(i18n('Cette visite a déjà son tampon.'));
        c.stamps.push({d: v.data?.date || today(), who: String(v.data?.who || '').slice(0, 40), note: String(v.data?.note || '').slice(0, 120), visit: v.id}); c.stamps.sort((a, b) => a.d.localeCompare(b.d)); d.cur = c.id;
        await W.save(T, 'tampons', d, true);
        A().undoToast?.(i18n('🃏 Tampon posé sur la carte de {name}.', {name: c.elder}), {undo: async () => { c.stamps = c.stamps.filter(s => s.visit !== v.id); await W.save(T, 'tampons', d, true); }}); };
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-l30-stamp]'); if (!b || W.ro()) return; e.preventDefault(); W.stampVisit(T0(), b.dataset.l30Stamp).catch(err => T0().toast(err?.message || String(err), 'error')); });
    async function renderStamps(host, T) {
        css(); if (W.kiosk()) return W.noKiosk(host, T);
        const d = await loadCards(T); if (!d.cards.length) d.cards.push(newCard('')); let c = d.cards.find(k => k.id === d.cur) || d.cards[0]; d.cur = c.id;
        let visits = await T.items('visit').catch(() => []);
        const persist = () => W.save(T, 'tampons', d);
        const pending = () => visits.filter(v => c.elder && W.fold(v.data?.elder) === W.fold(c.elder) && (v.data?.date || '9999') <= today() && !c.stamps.some(s => s.visit === v.id));
        const paint = () => { const r = W.round(c), n = r.length, pend = pending();
            host.innerHTML = `${W.lock()}<form class="h-l21-panel h-l21-form h-tr-noprint" data-ct-form onsubmit="return false">
                    ${d.cards.length > 1 ? `<label>${esc(i18n('La carte'))}<select name="card">${d.cards.map(k => `<option value="${esc(k.id)}" ${k === c ? 'selected' : ''}>${esc(k.elder || i18n('(sans nom)'))}</option>`).join('')}</select></label>` : ''}
                    <label>${esc(i18n('Pour (tapé ici)'))}<input name="elder" maxlength="40" value="${esc(c.elder)}" placeholder="${esc(i18n('ex. Mamie Jeanne'))}"></label>
                    <div><span class="pk-lab">${esc(i18n('Le tampon'))}</span>${H().seg('sym', SYMS, c.sym)}</div>
                    <label>${esc(i18n('La surprise à 10 visites'))}<input name="surprise" maxlength="80" value="${esc(c.surprise)}" placeholder="${esc(i18n('sinon : la page souvenir des 10 visites'))}"></label>
                    <button type="button" class="button small secondary" data-ct-newcard>${esc(i18n('＋ Une autre carte'))}</button></form>
                <p><b data-ct-count>${esc(n >= 10 ? i18n('🎁 10 visites ! La surprise : {s}', {s: c.surprise || i18n('la page souvenir des 10 visites')}) : n === 9 ? i18n('9 sur 10 — encore une visite avant la surprise !') : i18n('{n} sur 10', {n: String(n)}))}</b></p>
                <div class="h-l30-card" data-ct-card>${Array.from({length: 10}, (_, i) => { const st = r[i]; return `<div class="h-l30-cell${i === 9 ? ' is-gift' : ''}">${st ? `<span><b>${esc(symOf(c.sym))}</b>${esc(T.dayMonth(Number(st.d.slice(5, 7)), Number(st.d.slice(8, 10))))}</span>` : i === 9 ? `<span>🎁<br>${esc(i18n('surprise'))}</span>` : `<span>${i + 1}</span>`}</div>`; }).join('')}</div>
                <ul class="h-l30-list" data-ct-list>${r.map((st, i) => ({st, i})).reverse().map(({st, i}) => `<li><span>${esc(`${T.dateFr(st.d)} — ${st.who}${st.note ? ` · « ${st.note} »` : ''}`)}</span><button type="button" class="icon-button" data-ct-del="${i}" title="${esc(i18n('Retirer ce tampon'))}" aria-label="${esc(i18n('Retirer ce tampon'))}">🗑</button></li>`).join('')}</ul>
                ${pend.length ? `<p class="h-l30-lock" data-ct-pending>${esc(i18n('✓ {n} visite(s) faite(s) dans le planning n’ont pas encore de tampon.', {n: String(pend.length)}))} <button type="button" class="button small" data-ct-pose>${esc(i18n('Les poser'))}</button></p>` : ''}
                <form class="h-l30-add h-tr-noprint" data-ct-add onsubmit="return false"><label>${esc(i18n('Le jour'))}<input type="date" name="d" value="${today()}"></label><label>${esc(i18n('Qui est venu'))}<input name="who" maxlength="40"></label><label>${esc(i18n('Un mot (facultatif)'))}<input name="note" maxlength="120" placeholder="${esc(i18n('On a fait les crêpes'))}"></label><button type="submit" class="button">${esc(`${symOf(c.sym)} ${i18n('Tamponner')}`)}</button></form>
                <p class="h-l30-row h-tr-noprint"><button type="button" class="button secondary" data-ct-plan>${esc(i18n('👵 Voir le planning'))}</button></p>
                <h3>${esc(i18n('Aperçu de l’impression — 4 cartes et la page souvenir (A4)'))}</h3>${W.sheets([W.cardsPage(c), W.memoryPage(c)])}<p class="h-l30-row h-tr-noprint">${W.layoutBtn('cartes')}${W.layoutBtn('souvenir')}</p>`;
            const f = host.querySelector('[data-ct-form]');
            f.addEventListener('input', e => { if (e.target.name === 'card') return; c.elder = f.elements.elder.value.trim().slice(0, 40); c.surprise = f.elements.surprise.value.trim().slice(0, 80); persist(); clearTimeout(f._t); f._t = setTimeout(() => { const pv = host.querySelectorAll('.h-l30-sheet'); if (pv[0]) pv[0].innerHTML = W.cardsPage(c); if (pv[1]) pv[1].innerHTML = W.memoryPage(c); }, 300); });
            f.addEventListener('change', e => { if (e.target.name === 'card') { c = d.cards.find(k => k.id === e.target.value) || c; d.cur = c.id; persist(); paint(); } else if (e.target.name === 'elder') paint(); }); };
        host.addEventListener('submit', e => { if (!e.target.matches('[data-ct-add]')) return; e.preventDefault(); const f = e.target, who = f.elements.who.value.trim().slice(0, 40); if (!who) return T.fail(f.elements.who, i18n('Écris qui est venu.'));
            c.stamps.push({d: f.elements.d.value || today(), who, note: f.elements.note.value.trim().slice(0, 120)}); c.stamps.sort((a, b) => a.d.localeCompare(b.d)); persist(); paint(); T.toast(i18n('Tampon posé !'), 'success'); });
        host.addEventListener('click', e => {
            const sg = e.target.closest('[data-seg="sym"] [data-v]'); if (sg) { c.sym = sg.dataset.v; persist(); paint(); return; }
            const del = e.target.closest('[data-ct-del]'); if (del) { const r = W.round(c), st = r[Number(del.dataset.ctDel)], idx = c.stamps.indexOf(st); if (idx < 0) return; W.removeUndo(c.stamps, idx, i18n('Tampon du {date} retiré.', {date: T.dateFr(st.d)}), () => { persist(); paint(); }); return; }
            if (e.target.closest('[data-ct-pose]')) { pending().forEach(v => c.stamps.push({d: v.data?.date || today(), who: String(v.data?.who || '').slice(0, 40), note: String(v.data?.note || '').slice(0, 120), visit: v.id})); c.stamps.sort((a, b) => a.d.localeCompare(b.d)); persist(); paint(); return; }
            if (e.target.closest('[data-ct-plan]')) { ext.tresors.open('visites-aines'); return; }
            if (e.target.closest('[data-ct-newcard]')) { c = newCard(''); d.cards.push(c); d.cur = c.id; persist(); paint(); host.querySelector('[name=elder]')?.focus(); }
        });
        paint();
        const title = () => i18n('La carte à tampons des visites');
        setLayout(host, which => W.layout(T, title(), which === 'souvenir' ? W.memoryPage(c) : W.cardsPage(c)));
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('4 cartes + la page souvenir (A4)'), run: () => H().print(title(), [W.cardsPage(c), W.memoryPage(c)])}, layout: () => W.layout(T, title(), W.cardsPage(c))});
        void visits;
    }
    F.push({key: 'carte-tampons', group: 'memoire', icon: '🃏', title: 'La carte à tampons des visites aux aînés', desc: 'Un tampon par visite à Mamie, la date et qui est venu. À 10, une petite surprise. Va avec le planning des visites.', render: renderStamps});
    rel('carte-tampons', [[i18n('👵 Le planning des visites aux aînés'), go('visites-aines')], [i18n('💌 La boîte à mots doux pour les aînés'), go('mots-doux')]]);
    rel('visites-aines', [[i18n('🃏 La carte à tampons des visites aux aînés'), go('carte-tampons')]]);
    rel('etiquettes', [[i18n('💍 Le carnet des anniversaires de mariage'), go('noces-carnet')]]);
    rel('valeurs-famille', [[i18n('💌 La lettre de valeurs'), go('lettre-valeurs')]]);
    rel('roue-tirage', [[i18n('🎟 La tombola de la cousinade'), go('tombola')]]);
})();
