/* LCNDA — 🧩 Pièces des modèles de blocs, 3e série (heritage-modeles-blocs.js) : branchées sur la bibliothèque commune
 *  (heritage-blocs-communs.js, add()), donc dans une enquête, dans une fiche et comme morceaux d'un bloc fait dans l'Éditeur de blocs.
 *  1. 🔢 Photo numérotée : une photo de la base ; un clic sur un visage y pose un numéro ; chaque numéro est une personne choisie avec le
 *     menu de choix standard (ou un nom écrit, ou « à identifier ») ; la légende dessous, dans l'ordre des numéros (↑ ↓ pour les changer).
 *  2. 📏 Âges et durées calculés : des dates (écrites comme dans un acte : « 7 mai 1925 », « vers 1850 », « an II ») ; l'âge à chaque date
 *     depuis un point de départ (sa naissance, reprise de sa fiche), l'écart avec la date d'avant, la durée du premier au dernier ; tout
 *     se recalcule seul. La précision suit les dates (une année seule : « à un an près »).
 *  Et pour les blocs des Personnes (champ « 🤖 Calculé par l'app », heritage-blocs-personne-plus.js) : 📏 « Âges, durées et écarts »
 *  (d'après les dates du bloc et la naissance de la fiche) et ➕ « Total des nombres » (la somme de chaque champ Nombre du bloc).
 *  Chaque geste est enregistré tout de suite, avec « ↶ Annuler » (H.saveC) ; jamais de question avant. Consultation : lecture seule.
 *  Serveur : lib/blocs_modeles3.php (et CUSTOM_AUTO_CALCS de lib/heritage_more.php). Essais : tests/test-modeles-blocs-3.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const P = () => window.LCNDA_PICKER || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n)}</button>` : `👤 ${esc(p?.n || '?')}`);
    const hasP = p => !!(p && (Number(p.id) > 0 || p.n));
    const pickOne = async title => { const it = P().openPicker ? await P().openPicker({kind: 'person', title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const pickMedia = async title => { const pick = P().openMediaPicker || A().openMediaPicker; return pick ? pick({types: ['image'], title}) : null; };
    const BOTH = ['enquete', 'fiche'];

    /* ═════════ 📏 le calcul des dates (aussi pour les blocs des Personnes) ═════════ */
    /** une date écrite comme dans un acte → {y, m, d, prec (3 jour, 2 mois, 1 année), approx, label} ; null si on ne la comprend pas */
    function readD(raw) {
        const s = String(raw || '').trim(); if (!s) return null;
        const r = UI().readDate ? UI().readDate(s) : null;
        if (r && r.ok && Number.isFinite(r.k)) { const y = Math.floor(r.k / 10000), m = Math.floor(r.k / 100) % 100, d = r.k % 100; return {y, m, d, prec: d ? 3 : m ? 2 : 1, approx: /^(vers|entre|avant|après)\b/.test(r.label), label: r.label}; }
        const iso = s.match(/^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/); // sans l'app (essais) : AAAA, AAAA-MM, AAAA-MM-JJ
        if (iso) { const y = +iso[1], m = +(iso[2] || 0), d = +(iso[3] || 0); return {y, m, d, prec: d ? 3 : m ? 2 : 1, approx: false, label: s}; }
        return null;
    }
    const keyOf = x => x.y * 10000 + (x.m || 0) * 100 + (x.d || 0);
    /** l'écart entre deux dates : {y, m, d, prec, approx, neg} (la précision de la moins précise des deux) */
    function gap(a, b) {
        let neg = false; if (keyOf(b) < keyOf(a)) { [a, b] = [b, a]; neg = true; }
        const prec = Math.min(a.prec, b.prec), approx = a.approx || b.approx;
        if (prec === 1) return {y: b.y - a.y, m: 0, d: 0, prec, approx, neg};
        if (prec === 2) { const mo = (b.y - a.y) * 12 + (b.m - a.m); return {y: Math.floor(mo / 12), m: mo % 12, d: 0, prec, approx, neg}; }
        let y = b.y - a.y, m = b.m - a.m, d = b.d - a.d;
        if (d < 0) { m--; d += new Date(b.y, b.m - 1, 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        return {y, m, d, prec, approx, neg};
    }
    /** « 34 ans 2 mois », « 3 jours », « 12 ans (à un an près) », « ≈ 40 ans » */
    function gapText(g, age = false) {
        if (!g) return '';
        const bits = [];
        if (g.y) bits.push(g.y === 1 ? T('1 an') : T('{n} ans', {n: g.y}));
        if (g.m) bits.push(T('{n} mois', {n: g.m}));
        if (g.d) bits.push(g.d === 1 ? T('1 jour') : T('{n} jours', {n: g.d}));
        let t = bits.join(' ') || (age && g.prec === 3 ? T('le jour même') : g.prec === 3 ? T('0 jour') : g.prec === 2 ? T('moins d’un mois') : T('moins d’un an'));
        if (g.prec === 1) t += ` ${T('(à un an près)')}`;
        return `${g.approx ? '≈ ' : ''}${t}`;
    }
    /** les lignes rangées par date, avec l'âge (depuis ref), l'écart avec la ligne d'avant, et la durée totale */
    function calcRows(rows, ref) {
        const r0 = ref ? readD(ref) : null;
        const ok = [], bad = [];
        rows.forEach(r => { const x = readD(r.d); if (x) ok.push({r, x}); else bad.push({r, x: null}); });
        ok.sort((a, b) => keyOf(a.x) - keyOf(b.x));
        ok.forEach((it, i) => { it.age = r0 ? gap(r0, it.x) : null; it.prev = i ? gap(ok[i - 1].x, it.x) : null; });
        const span = ok.length > 1 ? gap(ok[0].x, ok[ok.length - 1].x) : null;
        return {ok, bad, span, r0};
    }

    /* ═════════ 📏 Âges et durées calculés ═════════ */
    function dcalcHtml(c, o) {
        const ref = obj(c.ref), rows = arr(c.rows), {ok, bad, span, r0} = calcRows(rows, ref.d);
        const refLine = ref.d || hasP(ref.p)
            ? `<p class="m3-ref"><span class="m3-lab">${esc(T('Point de départ'))}</span><span>🎂 <b>${esc(ref.t || T('Naissance'))}</b>${hasP(ref.p) ? ` ${esc(T('de'))} ${personBtn(ref.p, o)}` : ''} · ${r0 ? esc(r0.label) : ref.d ? `<span class="m3-warn">${esc(T('date à revoir : {d}', {d: ref.d}))}</span>` : esc(T('sans date'))}</span></p>`
            : `<p class="m3-ref muted"><small>${esc(T('Pas de point de départ : les écarts sont calculés, pas les âges.'))}</small></p>`;
        const t = tools(o, `${btn('data-m3-dc-add', `＋ ${esc(T('Une date'))}`, rows.length ? 'button small secondary' : 'button small')}${btn('data-m3-dc-ref', `🎂 ${esc(T('Le point de départ'))}`)}`);
        if (!rows.length) return refLine + empty('📏', T('Ajoute des dates : l’âge, la durée et l’écart entre elles se calculent tout seuls.')) + t;
        const acts = r => (o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-m3-dc-edit="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-m3-dc-del="${esc(r.id)}"`, '×', T('Retirer'))}</span>`);
        const li = ({r, x, age, prev}) => `<li data-m3-dc-row="${esc(r.id)}"><span class="m3-date">${esc(x ? x.label : r.d || '—')}</span><span class="m3-body"><b>${esc(r.t || T('Sans titre'))}</b>${hasP(r.p) ? ` <small>${personBtn(r.p, o)}</small>` : ''}
            <span class="m3-calc">${!x ? `<span class="m3-warn">${esc(T('date à revoir : on ne la comprend pas'))}</span>` : `${age ? `<span class="ui-badge" data-m3-age>${esc(age.neg ? T('{t} avant le point de départ', {t: gapText(age)}) : T('âge : {t}', {t: gapText(age, true)}))}</span>` : ''}${prev ? `<span class="ui-badge is-soft" data-m3-gap>${esc(T('+ {t} depuis la date d’avant', {t: gapText(prev)}))}</span>` : ''}`}</span>${r.note ? `<small class="muted">${esc(r.note)}</small>` : ''}</span>${acts(r)}</li>`;
        const sum = span ? `<p class="m3-span" data-m3-span><span class="m3-lab">${esc(T('Du premier au dernier'))}</span><b>${esc(gapText(span))}</b> <small class="muted">(${esc(T('{n} dates', {n: ok.length}))})</small></p>` : '';
        return `${refLine}<ol class="m3-dates">${[...ok, ...bad].map(li).join('')}</ol>${sum}${t}`;
    }
    function dcalcRowDialog(H, ref, rid) {
        const c = H.getC(ref); if (!c) return null;
        const r = arr(c.rows).find(x => x.id === rid) || {};
        const picked = {p: {id: Number(obj(r.p).id) || 0, n: String(obj(r.p).n || '')}};
        const dlg = H.dialog('m3-dlg', T('ÂGES ET DURÉES'), rid ? `✎ ${T('Modifier la date')}` : `＋ ${T('Une date')}`, `<div class="form-grid enq-k-form m3-form">
            <label class="span-2">${esc(T('Ce qui s’est passé'))}<input name="t" maxlength="200" value="${esc(r.t || '')}" placeholder="${esc(T('Ex. mariage, départ au service, achat de la maison'))}"></label>
            <label>${esc(T('La date'))}<input name="d" data-ui-date maxlength="80" value="${esc(r.d || '')}" placeholder="${esc(T('7 mai 1925, vers 1850, an II…'))}"></label>
            ${pickRow('p', T('Une personne (facultatif)'), picked.p)}
            <label class="span-2">${esc(T('Note (facultatif)'))}<input name="note" maxlength="300" value="${esc(r.note || '')}"></label></div>`);
        bindPick(dlg, picked);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = k => String(f.elements[k]?.value || '').trim();
            if (!v('t') && !v('d')) return H.fail(f.elements.t, T('Écris ce qui s’est passé, ou la date.'));
            if (v('d') && !readD(v('d'))) return H.fail(f.elements.d, T('Je ne comprends pas cette date (exemples : 7 mai 1925, vers 1784, an II).'));
            const row = {t: v('t').slice(0, 200), d: v('d').slice(0, 80), p: picked.p, note: v('note').slice(0, 300)};
            dlg.close();
            H.saveC(ref, x => { x.rows = arr(x.rows); const y = x.rows.find(z => z.id === rid); if (y) Object.assign(y, row); else x.rows.push({id: uid('r'), ...row}); x.rows = x.rows.slice(0, 80); }, T(rid ? 'Date modifiée' : 'Date ajoutée'));
        });
        return dlg;
    }
    function dcalcRefDialog(H, ref) {
        const c = H.getC(ref); if (!c) return null;
        const r = obj(c.ref), picked = {p: {id: Number(obj(r.p).id) || 0, n: String(obj(r.p).n || '')}};
        const dlg = H.dialog('m3-dlg', T('ÂGES ET DURÉES'), `🎂 ${T('Le point de départ')}`, `<div class="form-grid enq-k-form m3-form">
            ${pickRow('p', T('La personne'), picked.p)}
            <label>${esc(T('Ce que c’est'))}<input name="t" maxlength="120" value="${esc(r.t || T('Naissance'))}"></label>
            <label>${esc(T('La date'))}<input name="d" data-ui-date maxlength="80" value="${esc(r.d || '')}" placeholder="${esc(T('7 mai 1925, vers 1850, an II…'))}"><small class="ui-hint">${esc(T('Vide : reprise de sa fiche (sa naissance), si elle y est.'))}</small></label></div>`);
        bindPick(dlg, picked, async it => { // 🎂 la naissance reprise de sa fiche, si la date est vide
            const inp = dlg.querySelector('[name=d]'); if (!inp || String(inp.value || '').trim()) return;
            const d = await birthOf(it.id); if (d && !String(inp.value || '').trim()) { inp.value = d; inp.dispatchEvent(new Event('input', {bubbles: true})); }
        });
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target, v = k => String(f.elements[k]?.value || '').trim();
            let d = v('d'); if (!d && picked.p.id) d = await birthOf(picked.p.id);
            if (d && !readD(d)) return H.fail(f.elements.d, T('Je ne comprends pas cette date (exemples : 7 mai 1925, vers 1784, an II).'));
            dlg.close();
            H.saveC(ref, x => { x.ref = {t: (v('t') || T('Naissance')).slice(0, 120), d: d.slice(0, 80), p: picked.p}; }, T('Point de départ enregistré'));
        });
        return dlg;
    }
    /** 🎂 la date de naissance (ou de baptême) écrite dans la fiche d'une personne */
    async function birthOf(pid) {
        try {
            const r = await A().api('person', {id: pid}), own = arr(r?.events).filter(e => !Number(e.person_id) || Number(e.person_id) === Number(pid)), ev = own.find(e => e.gedcom_tag === 'BIRT') || own.find(e => e.gedcom_tag === 'CHR');
            return String(ev?.date_text || ev?.date || (Number(r?.person?.birth_year) ? r.person.birth_year : '') || '').slice(0, 80);
        } catch (_) { return ''; }
    }
    /** une ligne « personne » : le menu de choix standard, jamais un champ fait à la main */
    const pickRow = (k, label, cur) => `<div class="span-2 m3-pick"><span>${esc(label)}</span><span class="m3-pick-row"><b data-m3-show="${k}">${esc(cur.n || '—')}</b> ${btn(`data-m3-pick="${k}"`, `👤 ${esc(T('Choisir…'))}`)} ${btn(`data-m3-unpick="${k}"`, '×', 'icon-button small', T('Aucune'))}</span></div>`;
    function bindPick(dlg, picked, after) {
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-m3-pick], [data-m3-unpick]'); if (!b) return; ev.preventDefault();
            if (b.dataset.m3Unpick) { picked[b.dataset.m3Unpick] = {id: 0, n: ''}; dlg.querySelector(`[data-m3-show="${b.dataset.m3Unpick}"]`).textContent = '—'; return; }
            const it = await pickOne(T('Une personne de la base')); if (!it) return;
            picked[b.dataset.m3Pick] = it; dlg.querySelector(`[data-m3-show="${b.dataset.m3Pick}"]`).textContent = it.n;
            if (after) after(it);
        });
    }

    /* ═════════ 🔢 Photo numérotée ═════════ */
    const pct = v => Math.max(0, Math.min(100, Math.round(Number(v) * 100) / 100 || 0));
    const dotName = (x, o) => (Number(obj(x.p).id) > 0 ? personBtn(x.p, o) : x.who || obj(x.p).n ? `<b>${esc(x.who || x.p.n)}</b>` : `<span class="muted">❔ ${esc(T('à identifier'))}</span>`);
    function photonumHtml(c, o) {
        const dots = arr(c.dots), edit = !(o.ro || o.plain);
        const t = tools(o, `${btn('data-m3-pn-img', `🖼 ${esc(T(c.f ? 'Une autre photo' : 'Choisir la photo'))}`, c.f ? 'button small secondary' : 'button small')}${c.f ? btn('data-m3-pn-add', `＋ ${esc(T('Un numéro'))}`, 'button small') : ''}${btn('data-m3-pn-src', `✎ ${esc(T('Légende de la photo'))}`)}`);
        if (!c.f) return empty('🔢', T(Number(c.mid) ? 'Photo privée ou introuvable.' : 'Choisis une photo de la base, puis clique sur chaque visage : un numéro s’y pose, avec le nom de la personne.')) + t;
        const pic = `<figure class="m3-photo${edit ? ' is-edit' : ''}" ${edit ? `data-m3-pn-place title="${esc(T('Clique sur un visage pour y poser un numéro'))}"` : ''}><img src="${esc(mediaSrc(c.f))}" alt="${esc(c.src || c.title || T('Photo de groupe'))}" loading="lazy" draggable="false">${dots.map((x, i) => `<span class="m3-dot" data-m3-dot="${esc(x.id)}" style="left:${pct(x.x)}%;top:${pct(x.y)}%" title="${esc(x.who || obj(x.p).n || T('à identifier'))}">${i + 1}</span>`).join('')}</figure>`;
        const acts = x => (edit ? `<span class="enq-k-acts">${mini(`data-m3-pn-up="${esc(x.id)}"`, '↑', T('Monter'))}${mini(`data-m3-pn-down="${esc(x.id)}"`, '↓', T('Descendre'))}${mini(`data-m3-pn-move="${esc(x.id)}"`, '📍', T('Déplacer sur la photo'))}${mini(`data-m3-pn-edit="${esc(x.id)}"`, '✎', T('Modifier'))}${mini(`data-m3-pn-del="${esc(x.id)}"`, '×', T('Retirer'))}</span>` : '');
        const list = dots.length ? `<ol class="m3-legend">${dots.map((x, i) => `<li data-m3-pn-row="${esc(x.id)}"><span class="m3-num">${i + 1}</span><span class="m3-body">${dotName(x, o)}${x.note ? `<small class="muted">${esc(x.note)}</small>` : ''}</span>${acts(x)}</li>`).join('')}</ol>`
            : empty('👆', T('Clique sur un visage de la photo : un numéro s’y pose.'));
        const known = dots.filter(x => hasP(x.p) || x.who).length;
        return `${c.src ? `<p class="m3-cap"><small>📷 ${esc(c.src)}</small></p>` : ''}${pic}${dots.length ? `<p class="muted m3-count"><small>${esc(T('{a} reconnue(s) sur {n}', {a: known, n: dots.length}))}</small></p>` : ''}${list}${t}`;
    }
    function dotDialog(H, ref, did, at) {
        const c = H.getC(ref); if (!c) return null;
        const x = arr(c.dots).find(z => z.id === did) || {}, n = did ? arr(c.dots).findIndex(z => z.id === did) + 1 : arr(c.dots).length + 1;
        const picked = {p: {id: Number(obj(x.p).id) || 0, n: String(obj(x.p).n || '')}};
        const dlg = H.dialog('m3-dlg', T('PHOTO NUMÉROTÉE'), `🔢 ${T('N° {n}', {n})}`, `<div class="form-grid enq-k-form m3-form">
            ${pickRow('p', T('Qui est-ce ?'), picked.p)}
            <label class="span-2">${esc(T('Ou son nom, s’il n’est pas dans la base'))}<input name="who" maxlength="120" value="${esc(x.who || '')}"></label>
            <label class="span-2">${esc(T('Note (facultatif)'))}<input name="note" maxlength="300" value="${esc(x.note || '')}" placeholder="${esc(T('Ex. au 2e rang, à gauche ; c’est sûr, dit sa fille'))}"></label>
            <p class="span-2 muted"><small>${esc(T('Personne choisie ni nom écrit : le numéro reste « à identifier ».'))}</small></p></div>`);
        bindPick(dlg, picked);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = k => String(f.elements[k]?.value || '').trim();
            const row = {p: picked.p, who: v('who').slice(0, 120), note: v('note').slice(0, 300)};
            dlg.close();
            H.saveC(ref, y => { y.dots = arr(y.dots); const z = y.dots.find(q => q.id === did); if (z) Object.assign(z, row); else y.dots.push({id: uid('d'), x: at ? at[0] : 50, y: at ? at[1] : 50, ...row}); y.dots = y.dots.slice(0, 80); },
                did ? T('N° {n} modifié', {n}) : T('N° {n} posé sur la photo', {n}));
        });
        return dlg;
    }
    function srcDialog(H, ref) {
        const c = H.getC(ref); if (!c) return null;
        const dlg = H.dialog('m3-dlg', T('PHOTO NUMÉROTÉE'), `✎ ${T('Légende de la photo')}`, `<div class="form-grid enq-k-form m3-form"><label class="span-2">${esc(T('La légende : quand, où, l’occasion, d’où vient la photo'))}<input name="src" maxlength="300" value="${esc(c.src || '')}" placeholder="${esc(T('Ex. mariage MAZAUD – LACOMBE, Tulle, 1912'))}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); const v = String(ev.target.elements.src.value || '').trim().slice(0, 300); dlg.close(); H.saveC(ref, x => { x.src = v; }, T('Légende enregistrée')); });
        return dlg;
    }

    /* ═════════ la bibliothèque ═════════ */
    const KINDS = {photonum: ['🔢', 'Photo numérotée'], dcalc: ['📏', 'Âges et durées calculés']};
    const LIB = [
        ['photonum', 'Une photo de groupe : un numéro sur chaque visage, et le nom de chacun dessous'],
        ['dcalc', 'Des dates : l’âge, la durée et l’écart entre elles, calculés tout seuls'],
    ];
    const HOSTS = {photonum: BOTH, dcalc: BOTH};
    const GROUP = {photonum: 'famille', dcalc: 'organiser'};
    const ENQ_GROUP = {photonum: 'search', dcalc: 'person'};
    const WIDE = ['photonum'];
    // (rien de « plein » dans la forme : un bloc de l'Éditeur de blocs remis à sa définition garde ainsi le point de départ choisi — mesBlocs.sync)
    function fresh(kind) { return kind === 'photonum' ? {mid: 0, f: '', src: '', dots: []} : {ref: {}, rows: []}; }
    const skeleton = c => fresh(c.kind);
    function body(c, o) { return c.kind === 'photonum' ? photonumHtml(c, o) : c.kind === 'dcalc' ? dcalcHtml(c, o) : ''; }
    const moving = new Map(); // réf. du bloc → numéro à déplacer au prochain clic sur la photo
    function bind(page, H, K) {
        const {refOf, ro} = K;
        page.addEventListener('click', async ev => {
            const fig = ev.target.closest('[data-m3-pn-place]');
            const t = ev.target.closest('button');
            if (fig && !t && page.contains(fig)) { // 👆 un clic sur la photo : un numéro (ou celui qu'on déplace)
                const ref = refOf(fig); if (!ref || ro()) return; const c = H.getC(ref); if (!c || c.kind !== 'photonum') return;
                const img = fig.querySelector('img'), r = img.getBoundingClientRect(); if (!r.width || !r.height) return;
                const at = [pct((ev.clientX - r.left) / r.width * 100), pct((ev.clientY - r.top) / r.height * 100)];
                const mv = moving.get(ref); moving.delete(ref); fig.classList.remove('is-moving');
                const dot = ev.target.closest('[data-m3-dot]'); if (dot && !mv) return dotDialog(H, ref, dot.dataset.m3Dot); // un numéro déjà posé : le modifier
                if (mv && arr(c.dots).some(z => z.id === mv)) return H.saveC(ref, x => { const z = arr(x.dots).find(q => q.id === mv); if (z) { z.x = at[0]; z.y = at[1]; } }, T('Numéro déplacé'));
                return dotDialog(H, ref, '', at);
            }
            if (!t || !page.contains(t)) return;
            const d = t.dataset; if (!Object.keys(d).some(k => k.startsWith('m3'))) return;
            const ref = refOf(t); if (!ref) return;
            const c = H.getC(ref); if (!c || !KINDS[c.kind] || ro()) return;
            if (d.m3DcAdd !== undefined) return dcalcRowDialog(H, ref, '');
            if (d.m3DcEdit) return dcalcRowDialog(H, ref, d.m3DcEdit);
            if (d.m3DcDel) return H.saveC(ref, x => { x.rows = arr(x.rows).filter(r => r.id !== d.m3DcDel); }, T('Date retirée'));
            if (d.m3DcRef !== undefined) return dcalcRefDialog(H, ref);
            if (d.m3PnImg !== undefined) { const m = await pickMedia(T('La photo')); if (!m || !Number(m.id)) return; return H.saveC(ref, x => { x.mid = Number(m.id); x.f = String(m.filename || ''); }, T('Photo choisie')); }
            if (d.m3PnSrc !== undefined) return srcDialog(H, ref);
            if (d.m3PnAdd !== undefined) { const fg = page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-m3-pn-place]`); fg?.classList.add('is-moving'); moving.delete(ref); return H.toast(T('Clique sur la photo, à l’endroit du visage.')); }
            if (d.m3PnMove) { moving.set(ref, d.m3PnMove); page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-m3-pn-place]`)?.classList.add('is-moving'); return H.toast(T('Clique sur la photo, au nouvel endroit.')); }
            if (d.m3PnEdit) return dotDialog(H, ref, d.m3PnEdit);
            if (d.m3PnDel) return H.saveC(ref, x => { x.dots = arr(x.dots).filter(r => r.id !== d.m3PnDel); }, T('Numéro retiré'));
            if (d.m3PnUp || d.m3PnDown) { const id = d.m3PnUp || d.m3PnDown, up = !!d.m3PnUp; return H.saveC(ref, x => { const r = arr(x.dots), i = r.findIndex(y => y.id === id), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; }, T('Numéros changés')); }
        });
    }
    const reportCss = '.m3-photo{position:relative;display:inline-block;margin:0;max-width:100%}.m3-photo img{display:block;max-width:100%;max-height:120mm}'
        + '.m3-dot{position:absolute;transform:translate(-50%,-50%);min-width:14pt;height:14pt;line-height:14pt;text-align:center;font:bold 8pt sans-serif;background:#fff;border:1.5pt solid #111;border-radius:0}'
        + '.m3-legend,.m3-dates{margin:3pt 0;padding-left:0;list-style:none}.m3-legend li,.m3-dates li{display:flex;gap:6pt;border-bottom:1px solid #ccc}.m3-num,.m3-date{min-width:14mm;font-weight:bold}.m3-calc .ui-badge{margin-right:6pt}';

    /* ═════════ 🤖 pour les blocs des Personnes : 📏 âges et écarts, ➕ total des nombres ═════════ */
    const fmtNum = n => (Math.round(n * 100) / 100).toLocaleString(document.documentElement.lang || 'fr-FR', {maximumFractionDigits: 2});
    const numOf = v => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
    const txtOf = v => (v && typeof v === 'object' ? String(v.text || v.name || v.n || '') : String(v ?? ''));
    function totalHtml(b) {
        const nums = arr(b?.fields).filter(f => f.type === 'number');
        if (!nums.length) return `<p class="bpp-none muted">${esc(T('Ajoute un champ « Nombre » à ce bloc : son total s’affichera ici.'))}</p>`;
        const lines = nums.map(f => { let s = 0, n = 0; arr(b.entries).forEach(en => { const x = numOf(en.data?.[f.key]); if (x !== null) { s += x; n++; } }); return {f, s, n}; });
        return `<dl class="m3-totals">${lines.map(({f, s, n}) => `<div data-m3-total="${esc(f.key)}"><dt>➕ ${esc(f.label)}</dt><dd><b>${esc(fmtNum(s))}</b> <small class="muted">${esc(T('{n} ligne(s)', {n}))}</small></dd></div>`).join('')}</dl>`;
    }
    function gapsHtml(b, detail) {
        const dateF = arr(b?.fields).filter(f => f.type === 'date'), labF = arr(b?.fields).find(f => ['text', 'select'].includes(f.type));
        const rows = [];
        arr(b?.entries).forEach((en, i) => dateF.forEach(f => { const d = txtOf(en.data?.[f.key]).trim(); if (d) rows.push({id: `${i}_${f.key}`, d, t: [labF ? txtOf(en.data?.[labF.key]).trim() : '', dateF.length > 1 ? f.label : ''].filter(Boolean).join(' · ') || f.label}); }));
        if (!rows.length) return `<p class="bpp-none muted">${esc(T('Écris des dates dans ce bloc : l’âge, la durée et l’écart entre elles se calculeront ici.'))}</p>`;
        const evs = arr(detail?.events), birth = evs.find(e => e.gedcom_tag === 'BIRT') || evs.find(e => e.gedcom_tag === 'CHR');
        const by = Number(detail?.person?.birth_year) || 0, ref = birth?.date_text || (by ? String(by) : '');
        const {ok, bad, span} = calcRows(rows, ref);
        return `<ol class="m3-dates is-person">${[...ok, ...bad].map(({r, x, age, prev}) => `<li><span class="m3-date">${esc(x ? x.label : r.d)}</span><span class="m3-body"><b>${esc(r.t)}</b><span class="m3-calc">${!x ? `<span class="m3-warn">${esc(T('date à revoir : on ne la comprend pas'))}</span>` : `${age ? `<span class="ui-badge" data-m3-age>${esc(age.neg ? T('{t} avant sa naissance', {t: gapText(age)}) : T('âge : {t}', {t: gapText(age, true)}))}</span>` : ''}${prev ? `<span class="ui-badge is-soft" data-m3-gap>${esc(T('+ {t} depuis la date d’avant', {t: gapText(prev)}))}</span>` : ''}`}</span></span></li>`).join('')}</ol>`
            + (span ? `<p class="m3-span" data-m3-span><span class="m3-lab">${esc(T('Du premier au dernier'))}</span><b>${esc(gapText(span))}</b></p>` : '')
            + (ref ? '' : `<p class="muted"><small>${esc(T('Sa naissance n’est pas dans sa fiche : les âges ne sont pas calculés.'))}</small></p>`);
    }
    const CALCS3 = [['gaps', '📏 Âges, durées et écarts (d’après les dates du bloc)'], ['total', '➕ Total des nombres du bloc']];
    function hookBpp() {
        const B = ext.bpp; if (!B || B.m3) return;
        B.m3 = true;
        CALCS3.forEach(c => { if (Array.isArray(B.CALCS) && !B.CALCS.some(x => x[0] === c[0])) B.CALCS.push(c); });
        const orig = B.autoHtml;
        B.autoHtml = (f, b, detail) => {
            if (f?.calc !== 'gaps' && f?.calc !== 'total') return orig ? orig(f, b, detail) : '';
            let html = ''; try { html = f.calc === 'gaps' ? gapsHtml(b, detail) : totalHtml(b); } catch (e) { console.error(e); html = `<p class="bpp-none muted">${esc(T('Calcul impossible pour cette fiche.'))}</p>`; }
            return `<div class="bpp-auto" data-bpp-calc="${esc(f.calc)}"><span class="section-label">🤖 ${esc(f.label)}</span>${html}</div>`;
        };
    }
    hookBpp(); document.addEventListener('DOMContentLoaded', hookBpp);

    ext.blocsModeles3 = {KINDS, LIB, HOSTS, readD, gap, gapText, calcRows, totalHtml, gapsHtml}; // pour les essais
    const X = ext.blocsCommuns; if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-modeles-3.js'); return; }
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, WIDE, fresh, skeleton, body, bind, reportCss});
})();
