/**
 * ✨ Trésors — lot 28, groupe B « raconter ». Les aides des lots 21 (ext.L21), 26 (ext.L26) et 27 (ext.L27b : la page à côté, les
 * pages de texte A4) sont reprises telles quelles ; ce que la base donne en plus vient de lib/tresors_lot28b.php (action tresor28b).
 * Ici : 💌 Les lettres croisées (deux lettres imaginées qui se répondent, ou qui traversent le temps ; version « croisée » à l'ancienne),
 * 📺 Le journal télévisé d'époque (le texte à lire, la voix de l'ordinateur, s'enregistrer au micro, puis le 🎚️ Studio son),
 * 📜 L'inventaire après décès illustré (chaque objet dessiné, sa valeur d'alors et son équivalent d'aujourd'hui),
 * 📸 La photo de famille imaginaire (une année : toute la famille alors en vie, en silhouettes, rangée par âge),
 * 😀 La vie en 3 émojis (et le jeu « Qui est-ce ? »), 🥇 Le livre des « premières » de la famille.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'affiche, s'imprime ou s'exporte (H.safe) ; les mondes et les prix ont leur
 * source ↗ ; la voix et le micro restent sur l'ordinateur (l'enregistrement va dans les médias de l'app) ; réglages sous
 * « genealogie-tresors-lot28b » (réglages enregistrés) ; couleurs : UI.colorField ; consultation : lecture seule (ni micro, ni envoi).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = () => ext.L27b, A = () => window.LCNDA_APP || {};
    if (!X) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();

    /* ═════════ Les aides communes (ext.L28b) ═════════ */
    const STYLE = `.h-l28b-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:12px;margin:0 0 14px}
.h-l28b-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l28b-card h4{margin:0 0 4px}
.h-l28b-card svg{display:block;width:64px;height:64px;float:left;margin:0 10px 4px 0}
.h-l28b-room{margin:14px 0 8px;font-size:16px}
.h-l28b-muted{color:var(--muted,#555);font-size:13px}
.h-l28b-emo{font-size:34px;line-height:1.2;letter-spacing:4px;margin:4px 0}
.h-l28b-big{font-size:clamp(48px,14vw,84px);line-height:1.1;text-align:center;margin:8px 0;letter-spacing:8px}
.h-l28b-emo-in{width:9em;max-width:100%;font-size:20px}
.h-l28b-letters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin:0 0 14px}
.h-l28b-letters label{display:grid;gap:4px;min-width:0}
.h-l28b-letters textarea{width:100%;box-sizing:border-box;min-height:18em;font-family:Georgia,serif;font-size:15px;line-height:1.55;background:#fffdf6;color:#111}
.h-l28b-script{width:100%;box-sizing:border-box;min-height:20em;font-family:Georgia,serif;font-size:16px;line-height:1.6}
.h-l28b-list{margin:0 0 14px;padding-left:22px;min-width:0;overflow-wrap:anywhere}.h-l28b-list li{margin:0 0 4px}.h-l28b-list .h-l21-src{white-space:normal}
.h-l28b-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.h-l28b-rec{color:#b00020;font-weight:700}
.h-l28b-sheet{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;margin:0 0 14px}
.h-l28b-sheet svg{display:block;width:100%;height:auto}
.h-l28b-first{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;align-items:start}
.h-l28b-first .h-l28b-ic{font-size:30px;line-height:1}
.h-l28b-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,170px),1fr));gap:8px;margin:0 0 12px}
.h-l28b-choices .button{white-space:normal;min-width:0}
.h-l28b-ok{background:#d6f5d6!important;color:#111!important}.h-l28b-no{background:#ffd7d2!important;color:#111!important}
:root[data-theme="dark"] .h-l28b-letters textarea{background:#1d1d1d;color:#eee}
:root[data-theme="dark"] .h-l28b-ok{background:#1e5b2a!important;color:#fff!important}:root[data-theme="dark"] .h-l28b-no{background:#7a2a22!important;color:#fff!important}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l28b-letters textarea{background:#1d1d1d;color:#eee}}`;
    const css = () => { Y().css(); if (document.getElementById('h-l28b-css')) return; const st = document.createElement('style'); st.id = 'h-l28b-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Z = ext.L28b = {css, i18n, esc, N};
    Z.kiosk = () => X.kiosk();
    Z.ro = () => X.ro() || X.kiosk();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot28b », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot28b';
    Z.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Z.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    Z.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l28b-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Z.color = (form, name, def) => X.color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    Z.setup = (form, key) => {
        const saved = Z.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l28b-color]').forEach(sl => { const n = sl.dataset.l28bColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {...Z.pref(key)}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Z.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l28b); form._l28b = setTimeout(save, 400); });
        return saved;
    };
    /** la page à côté (ext.L27b) avec les réglages de ce lot */
    /* le « change » qui arrive quand on quitte une case déjà dessinée (après la saisie) ne redessine plus : sinon le bouton visé
       au même moment est remplacé entre l'appui et le relâchement, et le clic est perdu */
    const formSig = f => JSON.stringify([...f.elements].map(e => (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value)).concat([...f.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v || '')));
    Z.page = (host, T, o) => { css(); let sig = null; const draw = form => { sig = formSig(form); return o.draw(form); };
        const pg = Y().page(host, T, {...o, draw, key: ''});
        pg.form.addEventListener('change', e => { if (sig !== null && formSig(pg.form) === sig) e.stopImmediatePropagation(); }, true);
        if (o.key) Z.setup(pg.form, o.key); return pg; };
    Z.get = (T, what, q = {}) => T.api('tresor28b', {what, ...q}).catch(() => ({}));
    /** 📐 une page dessinée → l'atelier de mise en page (les textes y deviennent des blocs modifiables) */
    Z.layout = async (T, name, svg, land = false) => { if (!svg) return; const s = await H().inline(svg); return T.toLayout(name, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), land ? {w: 297, h: 210} : {}); };
    /** en vie cette année-là (sans date de décès : jusqu'à 95 ans) */
    Z.alive = (p, y) => !!p?.by && p.by <= y && (p.dy ? p.dy >= y : y - p.by <= 95);
    Z.age = (p, y) => (p?.by ? y - p.by : null);
    /** le lieu où vivait une personne une année donnée : le dernier événement placé avant, sinon sa naissance */
    Z.placeAt = (T, tr, p, y) => { const ev = (tr.evBy?.get('p' + p.id) || []).filter(e => e.place && (!y || !e.y || e.y <= y)).sort((a, b) => (a.y || 0) - (b.y || 0)).pop();
        return T.place(tr, ev?.place || p.bplace) || ''; };
    Z.kids = (tr, p) => [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(Boolean);
    Z.spouses = (tr, p) => (tr.fams.get(p.id) || []).map(f => ({f, o: tr.byId.get(f.a === p.id ? f.b : f.a)})).filter(x => x.o);
    Z.first = p => String(p?.first || '').trim().split(/\s+/)[0] || ''; // « Jean-Paul » reste entier
    Z.txt = s => Y().txt(s);
    Z.lines = (T, s, w) => H().wrap(s, w);
    const fold = s => H().fold(s);

    /* ═════════ 💌 5. Les lettres croisées ═════════ */
    /** le lien entre deux personnes, vu de a vers b */
    Z.relation = (T, tr, a, b) => {
        if (Z.spouses(tr, a).some(x => x.o.id === b.id)) return 'spouse';
        if (a.father === b.id || a.mother === b.id) return 'child'; // a est l'enfant de b
        if (b.father === a.id || b.mother === a.id) return 'parent';
        if ((a.father && a.father === b.father) || (a.mother && a.mother === b.mother)) return 'sibling';
        if (T.ancestors(tr, b.id, 30).some(x => x.id === a.id)) return 'ancestor';
        if (T.ancestors(tr, a.id, 30).some(x => x.id === b.id)) return 'descendant';
        return 'family';
    };
    const salute = (T, to, rel) => (rel === 'spouse' ? T.g(to, 'Mon cher {first},', 'Ma chère {first},', {first: Z.first(to)})
        : rel === 'parent' ? T.g(to, 'Mon cher fils,', 'Ma chère fille,') : rel === 'child' ? T.g(to, 'Cher papa,', 'Chère maman,')
            : rel === 'sibling' ? T.g(to, 'Mon cher frère,', 'Ma chère sœur,') : T.g(to, 'Cher {first},', 'Chère {first},', {first: Z.first(to)}));
    /** l'année où l'un écrit à l'autre : les deux en vie (et l'auteur a 16 ans), l'année la plus riche en nouvelles ; null : ils ne se sont pas connus */
    Z.letterYear = (tr, a, b) => {
        if (!a.by || !b.by) return null; const lo = Math.max(a.by + 16, b.by + 6), hi = Math.min(a.dy || a.by + 80, b.dy || b.by + 80);
        if (lo > hi) return null; let best = Math.round((lo + hi) / 2), score = -1;
        for (let y = lo; y <= hi; y++) { const s = tr.events.filter(e => e.y === y || e.y === y - 1).filter(e => [a.id, b.id].includes(e.p) || [...Z.kids(tr, a), ...Z.kids(tr, b)].some(k => k.id === e.p)).length; if (s > score) { score = s; best = y; } }
        return best; };
    const dateIn = (T, y, seed, plusDays = 0) => { const r = T.rng(seed * 31 + y), m = 1 + Math.floor(r() * 11), d = 1 + Math.floor(r() * 20) + plusDays; const dt = new Date(y, m - 1, d); dt.setFullYear(y); return T.dateFr(`${String(y).padStart(4, '0')}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`); };
    /** les nouvelles d'une personne une année donnée (seulement des fiches montrables) */
    const news = (T, tr, w, y, skip) => {
        const out = {born: [], kids: [], deaths: [], marr: []};
        Z.kids(tr, w).filter(k => H().safe(k) && k.by && k.by <= y && Z.alive(k, y) && k.id !== skip).forEach(k => (k.by >= y - 1 ? out.born : out.kids).push(k));
        tr.events.filter(e => e.y === y).forEach(e => {
            if (e.tag === 'DEAT' && e.p && e.p !== w.id && e.p !== skip) { const p = tr.byId.get(e.p); if (H().safe(p) && (p.father === w.id || p.mother === w.id || w.father === p.id || w.mother === p.id || Z.spouses(tr, w).some(x => x.o.id === p.id) || (w.father && p.father === w.father))) out.deaths.push(p); }
            if (e.tag === 'MARR' && e.f) { const f = tr.families.find(x => x.id === e.f); const pa = f && tr.byId.get(f.a), pb = f && tr.byId.get(f.b); if (pa && pb && H().safe(pa) && H().safe(pb) && ![pa.id, pb.id].includes(w.id) && [pa, pb].some(p => p.father === w.id || p.mother === w.id || (w.father && p.father === w.father))) out.marr.push([pa, pb]); }
        });
        return out; };
    const kidsList = (T, list, y) => T.and(list.map(k => i18n('{first} ({n} ans)', {first: Z.first(k), n: String(y - k.by)})));
    /** la lettre de w à r (même époque) : des paragraphes ; reply : la lettre d'avant (pour y répondre) */
    Z.letter = (T, tr, w, r, y, rel, reply = null) => {
        const out = [], where = Z.placeAt(T, tr, w, y), nw = news(T, tr, w, y, r.id);
        out.push(`${where ? where + ', ' : ''}${i18n('le {date}', {date: reply ? reply.date2 : reply === null ? dateIn(T, y, w.id) : ''})}`.replace(/, $/, ''));
        out.push(salute(T, r, rel));
        if (reply) { out.push(i18n('J’ai bien reçu ta lettre du {date}, elle m’a fait grand plaisir.', {date: reply.date1}));
            reply.nw.born.forEach(k => out.push(T.g(k, 'Quelle joie, la naissance du petit {first} ! Embrasse-le pour moi.', 'Quelle joie, la naissance de la petite {first} ! Embrasse-la pour moi.', {first: Z.first(k)})));
            reply.nw.deaths.forEach(p => out.push(i18n('J’ai été bien triste d’apprendre la mort de {name}. Je pense fort à vous.', {name: T.name(p)})));
            reply.nw.marr.forEach(([a, b]) => out.push(i18n('Tous mes vœux de bonheur à {a} et {b} pour leur mariage.', {a: Z.first(a), b: Z.first(b)}))); }
        out.push(where ? i18n('Je t’écris {where}, où la vie suit son cours.', {where: T.at(where)}) : i18n('Je t’écris ces quelques lignes pour te donner des nouvelles.'));
        if (w.occ) out.push(i18n('Le travail ne manque pas : je suis toujours {occ}.', {occ: w.occ.toLowerCase()}));
        const sp = Z.spouses(tr, w).find(x => x.o.id !== r.id && H().safe(x.o) && (!x.f.my || x.f.my <= y) && Z.alive(x.o, y));
        if (sp) out.push(i18n('{first} va bien et t’embrasse.', {first: Z.first(sp.o)}));
        nw.born.forEach(k => out.push(T.g(k, 'Grande nouvelle : le petit {first} est né {when}.', 'Grande nouvelle : la petite {first} est née {when}.', {first: Z.first(k), when: T.on(k.bd, k.by)})));
        if (nw.kids.length) out.push(i18n('Les enfants grandissent : {list}.', {list: kidsList(T, nw.kids.slice(0, 6), y)}));
        nw.marr.slice(0, 2).forEach(([a, b]) => out.push(i18n('Ici, on a fêté le mariage de {a} et {b}.', {a: T.name(a), b: T.name(b)})));
        nw.deaths.slice(0, 2).forEach(p => out.push(i18n('Nous avons eu la peine de perdre {name}.', {name: T.name(p)})));
        out.push(r.occ ? i18n('Et toi, comment va ton travail de {occ} ?', {occ: r.occ.toLowerCase()}) : i18n('Et toi, comment vas-tu ?'));
        const rk = Z.kids(tr, r).filter(k => H().safe(k) && Z.alive(k, y) && k.id !== w.id); if (rk.length && !reply) out.push(i18n('Donne-moi vite des nouvelles de {list}.', {list: T.and(rk.slice(0, 4).map(Z.first))}));
        out.push(reply ? i18n('Écris-moi vite. Je t’embrasse bien fort,') : i18n('Je t’embrasse de tout cœur,'));
        out.push(Z.first(w) || T.name(w));
        return {paras: out, nw};
    };
    /** les lettres à travers le temps : old écrit à un descendant qu’il ne connaîtra pas ; young lui répond */
    Z.letterTime = (T, tr, old, young) => {
        const yo = Math.min(old.dy || (old.by || 1800) + 60, (old.by || 1800) + 45), yy = Math.min(young.dy || (young.by || 1900) + 60, (young.by || 1900) + 45);
        const gap = T.ancestors(tr, young.id, 40).find(x => x.id === old.id)?.gen || 0, chain = []; let cur = young;
        if (gap) for (let i = 0; i < gap; i++) { const up = [cur.father, cur.mother].map(id => tr.byId.get(id)).find(p => p && (p.id === old.id || T.ancestors(tr, p.id, 40).some(x => x.id === old.id))); if (!up) break; if (up.id !== old.id) chain.unshift(up); cur = up; }
        const wa = Z.placeAt(T, tr, old, yo), wb = Z.placeAt(T, tr, young, yy), a = [], b = [];
        a.push(`${wa ? wa + ', ' : ''}${i18n('le {date}', {date: dateIn(T, yo, old.id)})}`);
        a.push(i18n('À toi qui liras cette lettre un jour,'));
        a.push(T.g(old, 'Je m’appelle {name}. Je suis né {when}{where}.', 'Je m’appelle {name}. Je suis née {when}{where}.', {name: T.name(old), when: T.on(old.bd, old.by) || '?', where: old.bplace ? ' ' + T.at(T.place(tr, old.bplace)) : ''}));
        if (old.occ) a.push(i18n('Je suis {occ}, comme on l’est souvent par ici.', {occ: old.occ.toLowerCase()}));
        const ok = Z.kids(tr, old).filter(H().safe); if (ok.length) a.push(i18n('J’ai {n} enfants : {list}.', {n: String(Z.kids(tr, old).length), list: T.and(ok.slice(0, 8).map(Z.first))}));
        a.push(i18n('Je ne te connaîtrai jamais, mais je me demande ce que deviendra la famille. Habitera-t-elle encore {where} ? Saura-t-elle encore nos prénoms ?', {where: wa || i18n('au village')}));
        a.push(i18n('Je t’embrasse à travers les années,')); a.push(Z.first(old) || T.name(old));
        b.push(`${wb ? wb + ', ' : ''}${i18n('le {date}', {date: dateIn(T, yy, young.id)})}`);
        b.push(T.g(old, 'Cher {first},', 'Chère {first},', {first: Z.first(old)}));
        b.push(i18n('Ta lettre a traversé {n} ans pour arriver jusqu’à moi.', {n: String(Math.max(1, yy - yo))}));
        b.push(T.g(young, 'Je m’appelle {name}. Je suis né {when}{where}.', 'Je m’appelle {name}. Je suis née {when}{where}.', {name: T.name(young), when: T.on(young.bd, young.by) || '?', where: young.bplace ? ' ' + T.at(T.place(tr, young.bplace)) : ''}));
        if (gap) b.push(gap === 1 ? i18n('Je suis ton enfant.') : i18n('Je descends de toi : {n} générations nous séparent.', {n: String(gap)}));
        if (chain.length) b.push(i18n('La famille a continué : {list}, puis moi.', {list: T.and(chain.filter(H().safe).map(p => T.name(p)))}));
        if (young.occ) b.push(i18n('Aujourd’hui, je suis {occ}.', {occ: young.occ.toLowerCase()}));
        b.push(wa && wb && fold(wa) === fold(wb) ? i18n('Et oui : nous habitons toujours {where} !', {where: wa}) : wb ? i18n('Nous habitons maintenant {where}.', {where: T.at(wb)}) : i18n('La famille a bougé, mais elle n’a pas oublié d’où elle vient.'));
        b.push((young.by || 0) >= 1890 ? i18n('La vie a bien changé : on s’éclaire à l’électricité, on voyage en train, et les nouvelles vont beaucoup plus vite.') : i18n('La vie a un peu changé : les routes sont meilleures, et on apprend à lire à l’école.'));
        b.push(i18n('Oui, nous savons encore ton prénom. Je t’embrasse,')); b.push(Z.first(young) || T.name(young));
        return {a, b, yo, yy};
    };
    /** une lettre sur une page A4 (droite, ou en travers pour la version croisée) */
    const letterSvg = (paras, ink, rot = false) => { const x = H().x, out = [], size = 4.3, lh = 1.75, w = rot ? 108 : 74;
        const lines = paras.flatMap((p, i) => [...H().wrap(p, w), ...(i < paras.length - 1 && i > 0 ? [''] : [])]);
        const top = rot ? 53.5 : 24, left = rot ? -33.5 : 20, max = rot ? 25 : 37; let y = top;
        lines.slice(0, max * 2).forEach((l, i) => { if (i === 0) { out.push(`<text x="${rot ? 243.5 : 190}" y="${H().r(y)}" text-anchor="end" font-size="${size}" fill="${ink}" font-style="italic">${x(l)}</text>`); y += size * lh * 1.4; return; }
            out.push(`<text x="${left}" y="${H().r(y)}" font-size="${size}" fill="${ink}" font-style="italic">${x(l)}</text>`); y += l ? size * lh * (rot ? 1.18 : 1) : size * 0.8; });
        return rot ? `<g transform="rotate(90 105 148.5)">${out.join('')}</g>` : out.join(''); };
    const paper = (paperCol, inner) => H().a4(`<rect x="6" y="6" width="198" height="285" fill="${paperCol}" stroke="#b9a77d" stroke-width="0.4"/>${inner}`, false, 'font-family="\'Segoe Script\',\'Brush Script MT\',\'Apple Chancery\',cursive,Georgia,serif"');
    async function renderLetters(host, T) {
        css(); const tr = await T.tree(), list = tr.people.filter(p => Y().dead(p));
        if (list.length < 2) { host.innerHTML = T.empty(i18n('Il faut au moins deux ancêtres disparus dans l’arbre.'), {icon: '💌'}); return; }
        const st = H().startSafe(T, tr) || list[0], fa = tr.byId.get(st.father), mo = tr.byId.get(st.mother);
        const [defA, defB] = Y().dead(fa) && Y().dead(mo) ? [fa, mo] : (() => { const sp = Z.spouses(tr, st).find(x => Y().dead(x.o)); return Y().dead(st) && sp ? [st, sp.o] : [list[0], list[1]]; })();
        let edits = {key: '', a: null, b: null};
        const pg = Z.page(host, T, {key: 'lettres-croisees', intro: `<p class="h-l21-note">${esc(i18n('Deux lettres qui se répondent, écrites d’après ce que dit l’arbre : les nouvelles de chacun, les naissances, les mariages, les deuils de l’année. Si les deux ne se sont pas connus, la lettre traverse le temps : l’ancêtre écrit à un descendant qu’il ne connaîtra jamais, qui lui répond. Rien n’est une vraie lettre ; tu peux tout récrire.'))}</p>`,
            controls: `<label>${esc(i18n('La première lettre est de'))}<select name="a">${H().personOptions(T, list, defA.id)}</select></label>
                <label>${esc(i18n('Elle est pour'))}<select name="b">${H().personOptions(T, list, defB.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('La version imprimée'))}</span>${H().seg('look', [['croisee', i18n('Croisée, à l’ancienne')], ['cote', i18n('Une lettre par page')]], 'croisee')}</div>
                ${Z.colorSlot('inka', i18n('L’encre de la 1re lettre'), '#1f2a44')}${Z.colorSlot('inkb', i18n('L’encre de la réponse'), '#8a1c1c')}${Z.colorSlot('paper', i18n('Le papier'), '#fbf4e2')}`,
            draw: form => {
                const a = tr.byId.get(Number(form.elements.a.value)) || defA, b = tr.byId.get(Number(form.elements.b.value)) || defB;
                if (a.id === b.id) return {html: T.empty(i18n('Choisis deux personnes différentes.'), {icon: '💌'})};
                const y = Z.letterYear(tr, a, b), rel = Z.relation(T, tr, a, b), key = `${a.id}-${b.id}`;
                let la, lb, mode;
                if (y) { const L1 = Z.letter(T, tr, a, b, y, rel), d1 = L1.paras[0].replace(/^.*, /, ''), d2 = dateIn(T, y, a.id, 21);
                    const L2 = Z.letter(T, tr, b, a, y, rel === 'parent' ? 'child' : rel === 'child' ? 'parent' : rel === 'ancestor' ? 'descendant' : rel === 'descendant' ? 'ancestor' : rel, {date1: d1.replace(/^le /, ''), date2: d2, nw: L1.nw});
                    la = L1.paras; lb = L2.paras; mode = 'same'; }
                else { const [o, yg] = (a.by || 0) <= (b.by || 0) ? [a, b] : [b, a], L = Z.letterTime(T, tr, o, yg); la = L.a; lb = L.b; mode = 'time'; }
                if (edits.key !== key) edits = {key, a: null, b: null};
                const ta = edits.a ?? la.join('\n\n'), tb = edits.b ?? lb.join('\n\n');
                const html = `<p class="h-l28b-muted" data-lc-mode="${mode}">${esc(mode === 'same' ? i18n('Les deux lettres sont datées de {y}, quand les deux étaient en vie.', {y: String(y)}) : i18n('Ces deux-là ne se sont pas connus : une lettre à travers le temps.'))}</p>
                    <div class="h-l28b-letters"><label>${esc(i18n('La lettre'))}<textarea data-lc-a data-nosave>${esc(ta)}</textarea></label><label>${esc(i18n('La réponse'))}<textarea data-lc-b data-nosave>${esc(tb)}</textarea></label></div>
                    <div class="h-l28b-sheet h-tr-noprint" data-lc-svg></div><button type="button" class="link-button h-tr-noprint" data-lc-reset>${esc(i18n('↺ Les lettres de départ'))}</button>`;
                const res = {html, a, b, mode, texts: () => [host.querySelector('[data-lc-a]')?.value ?? ta, host.querySelector('[data-lc-b]')?.value ?? tb],
                    after: out => { const put = () => { out.querySelector('[data-lc-svg]').innerHTML = pages(form, res)[0]; };
                        out.querySelector('[data-lc-a]').addEventListener('input', e => { edits.a = e.target.value; put(); }); out.querySelector('[data-lc-b]').addEventListener('input', e => { edits.b = e.target.value; put(); });
                        out.querySelector('[data-lc-reset]').addEventListener('click', () => { edits = {key: '', a: null, b: null}; pg.redraw(); }); put(); }};
                return res; }});
        const split = t => String(t || '').split(/\n\s*\n/).map(s => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
        const pages = (form, r) => { if (!r?.texts) return []; const [ta, tb] = r.texts(), ia = Z.color(form, 'inka', '#1f2a44'), ib = Z.color(form, 'inkb', '#8a1c1c'), pp = Z.color(form, 'paper', '#fbf4e2');
            const one = paper(pp, letterSvg(split(ta), ia)), two = paper(pp, letterSvg(split(tb), ib));
            return H().segVal(form, 'look') === 'cote' ? [one, two] : [paper(pp, letterSvg(split(ta), ia) + letterSvg(split(tb), ib, true)), one, two]; };
        const title = () => i18n('Lettres croisées');
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(pg.form, pg.last); if (p.length) H().print(title(), p); }},
            layout: () => Z.layout(T, title(), pages(pg.form, pg.last)[0]),
            exports: [{icon: '📄', label: i18n('Les deux lettres (texte)'), name: 'lettres-croisees.txt', media: false, make: async () => { const r = pg.last; if (!r?.texts) return null; const [a, b] = r.texts(); return Z.txt(`${a}\n\n— — —\n\n${b}`); }},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'lettres-croisees.png', make: async () => { const p = pages(pg.form, pg.last)[0]; return p ? T.svgPng(await H().inline(p), 2000) : null; }}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'lettres-croisees', group: 'memoire', icon: '💌', title: 'Les lettres croisées', desc: 'Deux lettres imaginées qui se répondent, d’après l’arbre : les nouvelles de l’année, ou une lettre à travers le temps entre un ancêtre et son descendant. Version croisée à l’ancienne à imprimer.', render: renderLetters});
    ext.tresorRelated['lettres-croisees'] = [[i18n('✉️ Lettres aux descendants'), () => ext.tresors.open('lettres')]];

    /* ═════════ 📺 6. Le journal télévisé d'époque ═════════ */
    const JT_CATS = 'invention,découverte,société,hiver,épidémie,famine,crise,monde,guerre'; // ni religion, ni régimes politiques
    const POLITICS = /élection|président|ministre|parti |député|sénat|religio|pape|église|concordat|laïcit/i;
    /** l'année la plus riche en nouvelles de la famille (seulement les fiches montrables) */
    Z.bestYear = (tr, safe) => { const c = new Map(); tr.events.forEach(e => { if (!e.y || !['BIRT', 'MARR', 'DEAT'].includes(e.tag)) return; if (e.p && !safe(tr.byId.get(e.p))) return; if (e.f) { const f = tr.families.find(x => x.id === e.f); if (!f || ![f.a, f.b].every(id => !id || safe(tr.byId.get(id)))) return; } c.set(e.y, (c.get(e.y) || 0) + 1); });
        return [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] || 1900; };
    const showName = (y) => (y < 1895 ? N('Le journal parlé') : y < 1949 ? N('Les actualités filmées') : N('Le journal télévisé'));
    /** les nouvelles de la famille une année donnée → [{s, ev}] */
    Z.familyNews = (T, tr, y) => { const out = [], safe = H().safe;
        tr.events.filter(e => e.y === y).sort((a, b) => String(a.d || '').localeCompare(String(b.d || ''))).forEach(e => {
            const p = e.p ? tr.byId.get(e.p) : null, where = e.place ? ' ' + T.at(T.place(tr, e.place)) : '';
            if (e.tag === 'BIRT' && safe(p)) { const par = [tr.byId.get(p.father), tr.byId.get(p.mother)].filter(safe);
                out.push(T.g(p, '{name} est né {when}{where}.', '{name} est née {when}{where}.', {name: T.name(p), when: T.on(e.d, y), where}) + (par.length ? ' ' + i18n('Toutes nos félicitations aux parents, {list}.', {list: T.and(par.map(x => T.name(x)))}) : '')); }
            if (e.tag === 'DEAT' && safe(p)) { const a = T.ageAt(p, e.d, y); out.push(i18n('Nous apprenons avec tristesse le décès de {name}{age}.', {name: T.name(p), age: a != null ? i18n(', à {n} ans', {n: String(a)}) : ''})); }
            if (e.tag === 'MARR' && e.f) { const f = tr.families.find(x => x.id === e.f), pa = f && tr.byId.get(f.a), pb = f && tr.byId.get(f.b); if (safe(pa) && safe(pb)) out.push(i18n('{a} et {b} se sont mariés {when}{where}. Tous nos vœux de bonheur !', {a: T.name(pa), b: T.name(pb), when: T.on(e.d, y), where})); }
            if (['RESI', 'EMIG', 'IMMI'].includes(e.tag) && safe(p) && e.place) out.push(T.g(p, '{name} s’installe {where}.', '{name} s’installe {where}.', {name: T.name(p), where: T.at(T.place(tr, e.place))}));
        });
        return out.slice(0, 12); };
    Z.jtScript = (T, tr, y, world, host, inv) => {
        const out = [], P = i18n('PRÉSENTATEUR'), R = i18n('REPORTER'), safe = H().safe, alive = tr.people.filter(p => safe(p) && Z.alive(p, y));
        const fam = Z.familyNews(T, tr, y), w = world.slice(0, 5), show = i18n(showName(y));
        out.push({who: '', s: i18n('♪ Générique ♪')});
        out.push({who: P, s: i18n('Mesdames, messieurs, bonsoir. Nous sommes en {y}, et voici {show} de la famille.', {y: String(y), show: show.toLowerCase()})});
        if (y < 1895) out.push({who: '', s: i18n('(Imaginons que la télévision existe déjà : elle n’arrivera que bien plus tard.)')});
        const tops = [fam[0], w[0] ? w[0].title : ''].filter(Boolean);
        if (tops.length) out.push({who: P, s: i18n('À la une ce soir : {list}', {list: tops.join(' — ')})});
        out.push({who: P, s: i18n('Dans la famille, d’abord.')});
        if (fam.length) fam.forEach(s => out.push({who: P, s})); else out.push({who: P, s: i18n('Pas de grande nouvelle dans la famille cette année : on travaille, on attend la suite.')});
        const oldest = alive.filter(p => p.by).sort((a, b) => a.by - b.by)[0];
        if (oldest && y - oldest.by >= 60) out.push({who: P, s: T.g(oldest, 'Notre doyen, {name}, a {n} ans cette année.', 'Notre doyenne, {name}, a {n} ans cette année.', {name: T.name(oldest), n: String(y - oldest.by)})});
        const rep = alive.filter(p => p.occ && y - (p.by || y) >= 18).sort((a, b) => a.id - b.id)[0];
        if (rep) { const pl = Z.placeAt(T, tr, rep, y);
            out.push({who: P, s: i18n('Le reportage de la semaine : notre envoyé spécial est allé voir {name}.', {name: T.name(rep)})});
            out.push({who: R, s: i18n('Je suis {where}, avec {name}, {occ}.', {where: pl ? T.at(pl) : i18n('au village'), name: Z.first(rep), occ: rep.occ.toLowerCase()})});
            if (inv) out.push({who: R, s: T.g(rep, '« Le travail commence tôt le matin et finit tard le soir », nous confie-t-il.', '« Le travail commence tôt le matin et finit tard le soir », nous confie-t-elle.'), inv: true}); }
        if (w.length) { out.push({who: P, s: i18n('En France et dans le monde, maintenant.')}); w.forEach(e => out.push({who: P, s: `${e.title}. ${e.desc || ''}`.trim(), src: e})); }
        const cold = world.find(e => e.cat === 'hiver');
        if (cold) out.push({who: P, s: i18n('La météo : on parle encore de « {t} ». Couvrez-vous bien !', {t: cold.title}), src: cold});
        else if (inv) out.push({who: P, s: i18n('La météo : un temps de saison, des éclaircies le matin et quelques averses l’après-midi.'), inv: true});
        out.push({who: P, s: i18n('C’est la fin de ce journal. Merci de nous avoir suivis, et à demain !')});
        out.push({who: '', s: i18n('♪ Générique de fin ♪')});
        void host; return out; };
    const scriptText = lines => lines.map(l => (l.who ? `${l.who} : ` : '') + l.s + (l.inv ? ` [${i18n('imaginé')}]` : '')).join('\n\n');
    async function renderJt(host, T) {
        css(); const tr = await T.tree(), safe = H().safe, st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '📺'}); return; }
        const def = Z.bestYear(tr, safe); let rec = null, chunks = [], stream = null, lastMedia = null, speaking = false;
        const stopAll = () => { if (speaking) { T.hush(); speaking = false; } try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (_) {} stream?.getTracks().forEach(t => t.stop()); stream = null; };
        const worldMemo = new Map();
        const world = async y => { const who = tr.people.filter(p => safe(p) && Z.alive(p, y)).sort((a, b) => (a.id === st.id ? -1 : 0) - (b.id === st.id ? -1 : 0))[0] || st;
            const k = `${y}:${who.id}`; if (!worldMemo.has(k)) worldMemo.set(k, T.api('world_around', {id: who.id, from: y, to: y, level: 2, cats: JT_CATS}).then(r => (r?.events || []).filter(e => !POLITICS.test(`${e.title} ${e.desc}`))).catch(() => []));
            return worldMemo.get(k); };
        let edited = null;
        const pg = Z.page(host, T, {key: 'jt-epoque', intro: `<p class="h-l21-note">${esc(i18n('Le journal d’une année, comme à la télévision : les nouvelles de la famille, un reportage, ce qui se passait en France et dans le monde (chaque nouvelle a sa source ↗), la météo. Lis-le à voix haute, fais-le lire par l’ordinateur, ou enregistre-toi au micro puis retravaille le son dans le 🎚️ Studio son.'))}</p>`,
            controls: `<label>${esc(i18n('L’année'))}<input type="number" name="y" min="1600" max="${yearNow()}" value="${def}" style="width:6em"></label>
                <label class="checkbox-line"><input type="checkbox" name="inv" checked> ${esc(i18n('Ajouter des passages imaginés (signalés)'))}</label>`,
            draw: async form => { stopAll(); const y = Math.max(1600, Math.min(yearNow(), Number(form.elements.y.value) || def)), w = await world(y), lines = Z.jtScript(T, tr, y, w, host, form.elements.inv.checked);
                edited = null; const text = scriptText(lines), ro = Z.ro();
                const srcs = lines.filter(l => l.src);
                const html = `<h3 data-jt-title>${esc(i18n('{show} de {y}', {show: i18n(showName(y)), y: String(y)}))}</h3>
                    <textarea class="h-l28b-script" data-jt-text aria-label="${esc(i18n('Le texte à lire'))}">${esc(text)}</textarea>
                    <div class="h-l28b-row h-tr-noprint"><button type="button" class="button secondary" data-jt-say>${esc(i18n('🔊 Lire à voix haute'))}</button><button type="button" class="button secondary" data-jt-stop>⏹</button>
                    ${ro ? '' : `<button type="button" class="button" data-jt-rec>${esc(i18n('⏺ M’enregistrer au micro'))}</button><button type="button" class="button secondary" data-jt-studio>${esc(i18n('🎚️ Ouvrir dans le Studio son'))}</button>`}
                    <span data-jt-state aria-live="polite"></span></div>
                    ${srcs.length ? `<h4>${esc(i18n('Les sources'))}</h4><ul class="h-l28b-list" data-jt-src>${srcs.map(l => `<li>${esc(l.src.title)} ${l.src.url ? H().src(l.src.url, l.src.src || i18n('source')) : `<span class="h-l28b-muted">(${esc(l.src.src || '')})</span>`}</li>`).join('')}</ul>` : ''}
                    ${lines.some(l => l.inv) ? `<p class="h-l21-warn">${esc(i18n('Les passages marqués « imaginé » sont inventés pour le jeu.'))}</p>` : ''}`;
                return {html, y, lines, text, after: out => {
                    const ta = out.querySelector('[data-jt-text]'), state = out.querySelector('[data-jt-state]');
                    ta.addEventListener('input', () => { edited = ta.value; });
                    out.querySelector('[data-jt-say]').addEventListener('click', async () => { if (!window.speechSynthesis) { T.toast(i18n('Ce navigateur ne sait pas lire à voix haute.'), 'error'); return; } stopAll(); speaking = true; await T.say(ta.value.replace(/\[[^\]]*\]/g, '').replace(/^[A-ZÀ-Ý ]{3,}\s*:\s*/gm, '')); speaking = false; });
                    out.querySelector('[data-jt-stop]').addEventListener('click', () => { if (rec && rec.state === 'recording') { rec.stop(); return; } stopAll(); });
                    out.querySelector('[data-jt-rec]')?.addEventListener('click', async () => {
                        if (rec && rec.state === 'recording') { rec.stop(); return; }
                        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { T.toast(i18n('Ce navigateur ne sait pas enregistrer.'), 'error'); return; }
                        try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { T.toast(i18n('Le micro n’est pas disponible.'), 'error'); return; }
                        chunks = []; rec = new MediaRecorder(stream); rec.ondataavailable = ev => { if (ev.data.size) chunks.push(ev.data); };
                        rec.onstop = async () => { stream?.getTracks().forEach(t => t.stop()); stream = null; state.textContent = ''; const blob = new Blob(chunks, {type: rec.mimeType || 'audio/webm'}); rec = null; if (!blob.size) return;
                            try { const ttl = i18n('{show} de {y}', {show: i18n(showName(y)), y: String(y)}); const m = await T.upload(blob, 'audio', ttl, /ogg/.test(blob.type) ? 'journal.ogg' : 'journal.webm'); lastMedia = {id: m.media_id, filename: m.filename, title: ttl, media_type: 'audio'};
                                T.toast(i18n('L’enregistrement est rangé dans les médias : « {title} ».', {title: ttl}), 'success'); } catch (err) { T.toast(err.message || String(err), 'error'); } };
                        rec.start(1000); state.innerHTML = `<span class="h-l28b-rec">${esc(i18n('🔴 Enregistrement… (⏹ pour finir)'))}</span>`; });
                    out.querySelector('[data-jt-studio]')?.addEventListener('click', () => { if (!lastMedia) { T.toast(i18n('Enregistre-toi d’abord : le son ira ensuite dans le Studio son.')); return; } if (ext.openAudioStudio) ext.openAudioStudio(lastMedia); else T.toast(i18n('Le Studio son n’est pas disponible ici.'), 'error'); });
                }}; }});
        const obs = new MutationObserver(() => { if (!host.isConnected) { stopAll(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        const cur = () => edited ?? host.querySelector('[data-jt-text]')?.value ?? pg.last?.text ?? '';
        const title = () => (pg.last ? i18n('{show} de {y}', {show: i18n(showName(pg.last.y)), y: String(pg.last.y)}) : i18n('Le journal télévisé'));
        const blocks = () => [...cur().split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).map(s => (/^[A-ZÀ-Ý ]{3,} :/.test(s) ? {t: /\[[^\]]+\]$/.test(s) ? 'inv' : 'a', s} : {t: 'q', s})),
            ...(pg.last?.lines || []).filter(l => l.src).map(l => ({t: 'src', s: i18n('Source : {list}', {list: `${l.src.src || ''}${l.src.url ? ' ↗ ' + l.src.url : ''}`})}))];
        const pages = () => Y().textPages(title(), blocks());
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le texte à lire (aperçu, ⤓ PDF)'), run: () => H().print(title(), pages())},
            layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📄', label: i18n('Le texte (fichier texte)'), name: 'journal-epoque.txt', media: false, make: async () => Z.txt(`${title()}\n\n${cur()}`)}]});
    }
    F.push({key: 'jt-epoque', group: 'creer', icon: '📺', title: 'Le journal télévisé d’époque', desc: 'Le journal d’une année comme à la télévision : les nouvelles de la famille, un reportage, la France et le monde (sourcés ↗), la météo. À lire, à faire lire par l’ordinateur, ou à enregistrer pour le Studio son.', render: renderJt});
    ext.tresorRelated['jt-epoque'] = [[i18n('📺 Le programme télé rigolo'), () => ext.tresors.open('programme-tele')], [i18n('🗞️ La une du jour'), () => ext.tresors.open('une-du-jour')]];

    /* ═════════ 📜 7. L'inventaire après décès illustré ═════════ */
    const PICTO = {
        bed: '<rect x="4" y="19" width="32" height="10"/><rect x="4" y="11" width="5" height="22"/><rect x="31" y="15" width="5" height="18"/><rect x="11" y="15" width="9" height="5" rx="2"/>',
        cabinet: '<rect x="9" y="4" width="22" height="32"/><line x1="20" y1="4" x2="20" y2="36"/><circle cx="17.5" cy="20" r="1"/><circle cx="22.5" cy="20" r="1"/>',
        table: '<rect x="4" y="13" width="32" height="4"/><line x1="8" y1="17" x2="8" y2="34"/><line x1="32" y1="17" x2="32" y2="34"/>',
        chair: '<rect x="12" y="4" width="4" height="30"/><rect x="12" y="19" width="16" height="4"/><line x1="26" y1="23" x2="26" y2="34"/>',
        chest: '<rect x="5" y="15" width="30" height="19"/><path d="M5 15 Q20 5 35 15"/><rect x="18" y="20" width="4" height="5"/>',
        clock: '<rect x="13" y="3" width="14" height="34"/><circle cx="20" cy="11" r="5"/><line x1="20" y1="11" x2="20" y2="8"/><line x1="20" y1="11" x2="22.5" y2="12"/><line x1="20" y1="16" x2="20" y2="25"/><circle cx="20" cy="27" r="2.5"/>',
        cow: '<rect x="7" y="14" width="22" height="12" rx="4"/><rect x="27" y="10" width="9" height="9" rx="2"/><path d="M28 10 l-2 -4 M35 10 l2 -4 M10 26 v8 M14 26 v8 M23 26 v8 M27 26 v8"/><circle cx="15" cy="19" r="2.5" fill="#111"/>',
        horse: '<rect x="7" y="16" width="20" height="10" rx="4"/><path d="M25 18 L30 6 L36 9 L33 13 L29 20 M9 26 v9 M13 26 v9 M22 26 v9 M26 26 v9 M7 18 q-4 4 -3 10"/>',
        pig: '<ellipse cx="18" cy="21" rx="13" ry="8"/><circle cx="32" cy="20" r="3.5"/><path d="M8 27 v6 M13 28 v6 M23 28 v6 M28 27 v6 M5 18 q-3 -2 -1 -5"/>',
        sheep: '<path d="M8 22 a5 5 0 0 1 6 -8 a6 6 0 0 1 11 -1 a5 5 0 0 1 7 6 a4 4 0 0 1 -2 8 H11 a4 4 0 0 1 -3 -5z"/><ellipse cx="33" cy="17" rx="4" ry="3"/><path d="M13 27 v7 M27 27 v7"/>',
        hen: '<path d="M9 23 a10 9 0 0 0 20 0 L32 12 l-4 -1 L25 18 H13 L7 13 z"/><path d="M28 11 l1 -4 l2 3 l2 -3 v4 M16 31 v5 M22 31 v5"/>',
        tool: '<line x1="8" y1="36" x2="28" y2="6"/><path d="M25 4 Q38 5 36 17"/><line x1="12" y1="30" x2="18" y2="33"/>',
        pot: '<path d="M8 14 H32 L30 31 Q20 37 10 31 Z"/><path d="M8 14 Q4 8 12 8 M32 14 Q36 8 28 8"/>',
        plate: '<ellipse cx="20" cy="22" rx="15" ry="9"/><ellipse cx="20" cy="22" rx="8" ry="4.5"/>',
        linen: '<rect x="6" y="10" width="28" height="7"/><rect x="6" y="17" width="28" height="7"/><rect x="6" y="24" width="28" height="7"/>',
        clothes: '<path d="M14 6 L6 12 L9 18 L13 16 V34 H27 V16 L31 18 L34 12 L26 6 Q20 11 14 6Z"/>',
        grain: '<path d="M20 36 V14 M20 22 L13 12 M20 22 L27 12 M20 28 L12 18 M20 28 L28 18 M14 30 H26"/><ellipse cx="20" cy="10" rx="2" ry="4"/><ellipse cx="12" cy="10" rx="2" ry="4"/><ellipse cx="28" cy="10" rx="2" ry="4"/>',
        barrel: '<path d="M10 6 Q6 20 10 34 H30 Q34 20 30 6 Z"/><line x1="8" y1="13" x2="32" y2="13"/><line x1="8" y1="27" x2="32" y2="27"/>',
        book: '<path d="M6 10 Q13 7 20 10 Q27 7 34 10 V32 Q27 29 20 32 Q13 29 6 32 Z"/><line x1="20" y1="10" x2="20" y2="32"/>',
        ring: '<circle cx="20" cy="24" r="10"/><circle cx="20" cy="24" r="7" fill="#fff"/><path d="M16 12 L20 6 L24 12 Z"/>',
        house: '<path d="M6 20 L20 7 L34 20"/><rect x="10" y="19" width="20" height="16"/><rect x="17" y="26" width="6" height="9"/>',
        coins: '<ellipse cx="15" cy="28" rx="10" ry="4"/><ellipse cx="15" cy="24" rx="10" ry="4"/><ellipse cx="25" cy="16" rx="10" ry="4"/>',
        debt: '<rect x="8" y="6" width="24" height="28"/><line x1="13" y1="14" x2="27" y2="14"/><line x1="13" y1="20" x2="27" y2="20"/><line x1="15" y1="28" x2="25" y2="28" stroke-width="2.6"/>',
        lamp: '<path d="M14 31 H26 L23 23 H17 Z"/><path d="M20 23 V14"/><path d="M17 14 Q20 5 23 14 Z"/>',
        box: '<path d="M6 14 L20 8 L34 14 L20 20 Z"/><path d="M6 14 V28 L20 34 V20 M34 14 V28 L20 34"/>',
    };
    const PICTO_WORDS = [[/\b(lit|lits|couche|paillasse|berceau|traversin|matelas)\b/, 'bed'], [/armoire|buffet|bahut|vaisselier|commode|placard|meuble/, 'cabinet'], [/\btables?\b|guéridon|gueridon/, 'table'],
        [/chaise|banc|fauteuil|escabeau|tabouret/, 'chair'], [/coffre|malle|huche|maie|caisse/, 'chest'], [/horloge|pendule|montre/, 'clock'], [/vache|boeuf|bœuf|veau|genisse|génisse|taureau|bovin/, 'cow'],
        [/cheval|chevaux|jument|\bane\b|âne|mulet|poulain/, 'horse'], [/cochon|porc|truie|goret/, 'pig'], [/mouton|brebis|agneau|chevre|chèvre|bélier|belier/, 'sheep'], [/poule|coq|volaille|\boies?\b|canard|lapin/, 'hen'],
        [/charrue|herse|faux|faucille|fourche|pioche|beche|bêche|outil|hache|scie|marteau|enclume|rateau|râteau|serpe|araire|tombereau|charrette/, 'tool'], [/chaudron|marmite|poele|poêle|\bpot|cruche|seau|bassine|chaudière|crémaillère|cremaillere/, 'pot'],
        [/assiette|ecuelle|écuelle|\bplats?\b|verre|tasse|cuill|fourchette|couteau|vaisselle|soupière|soupiere/, 'plate'], [/drap|nappe|serviette|torchon|linge|couverture|edredon|édredon|toile/, 'linen'],
        [/chemise|habit|robe|veste|manteau|jupe|tablier|sabot|soulier|chapeau|bonnet|culotte|gilet|v[eê]tement/, 'clothes'], [/\bbl[eé]\b|seigle|avoine|orge|farine|foin|paille|grain|pommes? de terre|r[eé]colte|froment|sarrasin|châtaigne|chataigne/, 'grain'],
        [/\bvins?\b|barrique|tonneau|cidre|futaille|cuve/, 'barrel'], [/livre|papier|titre|registre|cahier/, 'book'], [/bague|alliance|collier|bijou|boucle|broche/, 'ring'],
        [/maison|grange|\bterres?\b|\bpr[eé]s?\b|champ|vigne|jardin|\bbois\b|parcelle|étable|etable|bâtiment|batiment/, 'house'], [/argent|[eé]cus?\b|louis|pi[eè]ces?|cr[eé]ance|billet|esp[eè]ces/, 'coins'],
        [/lampe|chandelier|lanterne|bougeoir|chandelle/, 'lamp']];
    const PICTO_CAT = {meubles: 'cabinet', betail: 'cow', outils: 'tool', linge: 'linen', vetements: 'clothes', vaisselle: 'plate', grains: 'grain', argent: 'coins', immeubles: 'house', livres: 'book', bijoux: 'ring', dettes: 'debt', autre: 'box'};
    Z.picto = it => { if (it.category === 'dettes') return 'debt'; const t = String(it.description || '').toLowerCase(); return (PICTO_WORDS.find(([re]) => re.test(t)) || [])[1] || PICTO_CAT[it.category] || 'box'; };
    Z.pictoSvg = (k, x, y, size, fill) => `<g transform="translate(${H().r(x)} ${H().r(y)}) scale(${H().r(size / 40)})" fill="${fill}" stroke="#111" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">${PICTO[k] || PICTO.box}</g>`;
    Z.money = (v, cur) => { const n = Number(v) || 0; if (cur === 'livre') { const t = Math.round(n * 240), l = Math.floor(t / 240), s = Math.floor((t % 240) / 12), d = t % 12; return `${l} l${s ? ` ${s} s` : ''}${d ? ` ${d} d` : ''}`; } return `${(Math.round(n * 100) / 100).toLocaleString('fr-FR')} ${cur === 'nf' ? 'NF' : 'F'}`; };
    /** 💰 en euros d'aujourd'hui (🪙 Convertisseur d'autrefois) et en journées de travail d'un journalier */
    Z.euros = (v, cur, y) => { const E = window.LCNDA_AUTREFOIS; if (!E || !y || !v) return null; const w = E.worth({ok: true, kind: cur === 'livre' ? 'deniers' : cur === 'nf' ? 'nf' : 'franc', value: cur === 'livre' ? Number(v) * 240 : Number(v)}, y); return w ? w.euros : null; };
    Z.days = (v, cur, y) => { if (!y || !v || !A().journalierWageSols) return null; let sols = Number(v) * 20; if (cur === 'nf' || (cur === 'franc' && y >= 1960)) sols *= 100; const w = A().journalierWageSols(y); return w ? sols / w : null; };
    const estText = (v, cur, y, how) => { if (!v || how === 'aucune') return ''; if (how === 'jours') { const d = Z.days(v, cur, y); return d ? i18n('≈ {n} journées de travail', {n: String(Math.max(1, Math.round(d)))}) : ''; } const e = Z.euros(v, cur, y); return e != null ? i18n('{x} d’aujourd’hui', {x: window.LCNDA_AUTREFOIS.euroText(e)}) : ''; };
    async function renderInventory(host, T) {
        css(); const tr = await T.tree(), r = await Z.get(T, 'inventories'), rows = (r.rows || []).filter(x => H().safe(tr.byId.get(x.person_id)) && x.items?.length);
        if (!rows.length) { host.innerHTML = T.empty(i18n('Aucun inventaire après décès transcrit pour l’instant'), {icon: '📜', hint: i18n('Listes → « Inventaires après décès » : note la personne, la date, puis chaque objet (la pièce, la sorte, la valeur). Ils apparaîtront ici, dessinés.'), ...(Z.ro() ? {} : {action: {label: i18n('＋ Inventaire'), attrs: 'data-h-open-list="probate" data-h-edit="0"'}})}); return; }
        const label = x => `${T.name(tr.byId.get(x.person_id))}${x.date_text || x.year ? ' — ' + (x.date_text || x.year) : ''}`;
        const E = window.LCNDA_AUTREFOIS;
        const pg = Z.page(host, T, {key: 'inventaire-illustre', intro: `<p class="h-l21-note">${esc(i18n('L’inventaire dressé par le notaire après le décès, pièce par pièce : chaque objet est dessiné, avec ce qu’il valait alors et une idée de ce que cela ferait aujourd’hui (une estimation, pas un prix).'))}</p>`,
            controls: `<label>${esc(i18n('L’inventaire'))}<select name="inv">${rows.map(x => `<option value="${x.id}">${esc(label(x))}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('L’estimation'))}</span>${H().seg('est', [['euros', i18n('En euros d’aujourd’hui')], ['jours', i18n('En journées de travail')], ['aucune', i18n('Aucune')]], 'euros')}</div>
                ${Z.colorSlot('fill', i18n('La couleur des dessins'), '#f2d6a2')}`,
            draw: form => { const inv = rows.find(x => String(x.id) === form.elements.inv.value) || rows[0], how = H().segVal(form, 'est') || 'euros', fill = Z.color(form, 'fill', '#f2d6a2'), p = tr.byId.get(inv.person_id), y = inv.year;
                const rooms = new Map(); inv.items.forEach(it => { const k = it.room?.trim() || i18n('Sans pièce'); if (!rooms.has(k)) rooms.set(k, []); rooms.get(k).push(it); });
                const val = it => (it.value != null ? Z.money(it.value, inv.currency) : it.value_text || '');
                const card = it => { const k = Z.picto(it); return `<div class="h-l28b-card" data-inv-item="${esc(k)}"><svg viewBox="0 0 40 40" aria-hidden="true">${Z.pictoSvg(k, 0, 0, 40, fill)}</svg><h4>${esc(it.description || i18n('(sans description)'))}</h4>
                    ${it.quantity ? `<div class="h-l28b-muted">${esc(i18n('Quantité : {q}', {q: it.quantity}))}</div>` : ''}${val(it) ? `<div><b>${esc(val(it))}</b></div>` : ''}${it.category !== 'dettes' && it.value ? `<div class="h-l28b-muted" data-inv-est>${esc(estText(it.value, inv.currency, y, how))}</div>` : ''}</div>`; };
                const tot = `${i18n('Total : {x}', {x: Z.money(inv.total, inv.currency)})}${inv.debts ? ' · ' + i18n('dettes {x}', {x: Z.money(inv.debts, inv.currency)}) + ' · ' + i18n('net {x}', {x: Z.money(inv.net, inv.currency)}) : ''}`;
                const est = estText(inv.net || inv.total, inv.currency, y, how);
                const html = `<h3>${esc(i18n('Inventaire après décès de {name}', {name: T.name(p)}))}</h3><p class="h-l28b-muted">${esc([inv.date_text || (y ? String(y) : ''), inv.place_text, inv.notary ? i18n('notaire : {n}', {n: inv.notary}) : ''].filter(Boolean).join(' · '))}</p>
                    <p data-inv-total><b>${esc(tot)}</b>${est ? ` — ${esc(est)}` : ''}</p>
                    ${[...rooms].map(([room, items]) => `<h4 class="h-l28b-room">🚪 ${esc(room)}</h4><div class="h-l28b-cards">${items.map(card).join('')}</div>`).join('')}
                    ${how === 'euros' && E ? `<p class="h-l21-note">${esc(i18n('Estimation : 🪙 Convertisseur d’autrefois de l’app'))} ${H().src(E.SOURCE_URL, E.SOURCE)}</p>` : how === 'jours' ? `<p class="h-l21-note">${esc(i18n('Estimation : le salaire d’un journalier de l’époque (convertisseur de pouvoir d’achat de l’app).'))}</p>` : ''}`;
                return {html, inv, p, rooms, how, fill, val}; }});
        const pages = () => { const r0 = pg.last; if (!r0?.inv) return []; const {inv, p, rooms, how, fill, val} = r0, x = H().x, rr = H().r, out = [], y0 = 42, cw = 56, ch = 40, gx = 4;
            const head = () => `<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700" fill="#3b2a12">${x(i18n('Inventaire après décès de {name}', {name: T.name(p)}))}</text><text x="105" y="25" text-anchor="middle" font-size="3.6" fill="#555">${x([inv.date_text || inv.year || '', inv.place_text, inv.notary].filter(Boolean).join(' · '))}</text><line x1="15" y1="29" x2="195" y2="29" stroke="#3b2a12" stroke-width="0.5"/>`;
            let s = head(), y = y0 - 6, col = 0;
            const flush = () => { out.push(H().a4(`<rect x="6" y="6" width="198" height="285" fill="#fbf6ea" stroke="#3b2a12" stroke-width="0.6"/>${s}`)); s = head(); y = y0 - 6; col = 0; };
            [...rooms].forEach(([room, items]) => { if (col) { y += ch + gx; col = 0; } if (y + 10 + ch > 285) flush(); s += `<text x="15" y="${rr(y + 4)}" font-size="4.6" font-weight="700" fill="#3b2a12">${x(room)}</text>`; y += 8;
                items.forEach(it => { if (y + ch > 285) { flush(); s += `<text x="15" y="${rr(y + 4)}" font-size="4.6" font-weight="700" fill="#3b2a12">${x(room)}</text>`; y += 8; }
                    const cx = 15 + col * (cw + gx), k = Z.picto(it), lines = H().wrap(it.description || '', 30).slice(0, 3), e = it.category !== 'dettes' && it.value ? estText(it.value, inv.currency, inv.year, how) : '';
                    s += `<rect x="${cx}" y="${rr(y)}" width="${cw}" height="${ch}" fill="#fff" stroke="#3b2a12" stroke-width="0.4"/>${Z.pictoSvg(k, cx + 3, y + 3, 18, fill)}`;
                    s += H().lines(cx + 23, rr(y + 7), lines, 3, 1.25, 'font-weight="700"') + (it.quantity ? `<text x="${cx + 23}" y="${rr(y + 19)}" font-size="2.6" fill="#555">${x(H().wrap(i18n('Quantité : {q}', {q: it.quantity}), 26)[0])}</text>` : '');
                    s += `<text x="${cx + 4}" y="${rr(y + 30)}" font-size="3.6" font-weight="700" fill="#3b2a12">${x(val(it))}</text>${e ? `<text x="${cx + 4}" y="${rr(y + 36)}" font-size="2.6" fill="#555">${x(e)}</text>` : ''}`;
                    col++; if (col === 3) { col = 0; y += ch + gx; } }); });
            if (col) y += ch + gx; if (y + 16 > 285) flush();
            s += `<text x="15" y="${rr(y + 6)}" font-size="4.2" font-weight="700">${x(`${i18n('Total : {x}', {x: Z.money(inv.total, inv.currency)})}${inv.debts ? ' · ' + i18n('net {x}', {x: Z.money(inv.net, inv.currency)}) : ''}`)}</text>`;
            const est = estText(inv.net || inv.total, inv.currency, inv.year, how); if (est) s += `<text x="15" y="${rr(y + 12)}" font-size="3.2" fill="#555">${x(`${est} — ${i18n('une estimation, pas un prix')}`)}</text>`;
            out.push(H().a4(`<rect x="6" y="6" width="198" height="285" fill="#fbf6ea" stroke="#3b2a12" stroke-width="0.6"/>${s}`)); return out; };
        const title = () => (pg.last?.p ? i18n('Inventaire après décès de {name}', {name: T.name(pg.last.p)}) : i18n('Inventaire après décès'));
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }},
            layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'inventaire-illustre.csv', make: () => { const r0 = pg.last; if (!r0?.inv) return null; return X.csv([[i18n('Pièce'), i18n('Objet'), i18n('Quantité'), i18n('Valeur'), i18n('Estimation')], ...r0.inv.items.map(it => [it.room, it.description, it.quantity, r0.val(it), it.value ? estText(it.value, r0.inv.currency, r0.inv.year, r0.how === 'aucune' ? 'euros' : r0.how) : ''])]); }},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'inventaire-illustre.png', make: async () => { const p = pages()[0]; return p ? T.svgPng(p, 2000) : null; }}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'inventaire-illustre', group: 'memoire', icon: '📜', title: 'L’inventaire après décès illustré', desc: 'L’inventaire du notaire, pièce par pièce : chaque objet dessiné, sa valeur d’alors et une estimation d’aujourd’hui (en euros ou en journées de travail). À imprimer.', render: renderInventory});
    ext.tresorRelated['inventaire-illustre'] = [[i18n('🏺 L’inventaire des objets de famille'), () => ext.tresors.open('objets-famille')]];

    /* ═════════ 📸 8. La photo de famille imaginaire ═════════ */
    const AGE_GROUP = a => (a < 4 ? 'bebe' : a < 13 ? 'enfant' : a < 60 ? 'adulte' : 'aine');
    /** une silhouette (mm) : les pieds en (x, base), la taille h ; assise sur une chaise pour les aînés */
    Z.silhouette = (T, p, x, base, h, col, sit, face) => { const r = H().r, fem = p.gender === 'female', kid = h < 40, hr = h * (kid ? 0.12 : 0.095), top = base - h, w = h * 0.26, cy = top + hr;
        let s = '';
        if (sit) s += `<rect x="${r(x - w * 0.8)}" y="${r(base - h * 0.95)}" width="${r(w * 1.6)}" height="${r(h * 0.55)}" fill="#7a5a33" opacity="0.55"/><rect x="${r(x - w * 0.95)}" y="${r(base - h * 0.42)}" width="${r(w * 1.9)}" height="${r(h * 0.05)}" fill="#7a5a33"/><path d="M${r(x - w * 0.85)} ${r(base - h * 0.37)} V${base} M${r(x + w * 0.85)} ${r(base - h * 0.37)} V${base}" stroke="#7a5a33" stroke-width="${r(h * 0.03)}"/>`;
        const sh = top + hr * 2.1, hip = top + h * 0.55;
        if (fem) s += `<path d="M${r(x - w / 2)} ${r(sh)} Q${r(x)} ${r(sh - hr * 0.4)} ${r(x + w / 2)} ${r(sh)} L${r(x + w * 0.75)} ${r(base - h * 0.08)} L${r(x - w * 0.75)} ${r(base - h * 0.08)} Z" fill="${col}"/><path d="M${r(x - w * 0.2)} ${r(base - h * 0.08)} V${base} M${r(x + w * 0.2)} ${r(base - h * 0.08)} V${base}" stroke="${col}" stroke-width="${r(w * 0.18)}"/>`;
        else s += `<path d="M${r(x - w / 2)} ${r(sh)} Q${r(x)} ${r(sh - hr * 0.4)} ${r(x + w / 2)} ${r(sh)} L${r(x + w * 0.42)} ${r(hip)} L${r(x - w * 0.42)} ${r(hip)} Z" fill="${col}"/><path d="M${r(x - w * 0.22)} ${r(hip)} V${base} M${r(x + w * 0.22)} ${r(hip)} V${base}" stroke="${col}" stroke-width="${r(w * 0.36)}"/>`;
        s += `<path d="M${r(x - w / 2)} ${r(sh + hr * 0.3)} L${r(x - w * 0.62)} ${r(hip)} M${r(x + w / 2)} ${r(sh + hr * 0.3)} L${r(x + w * 0.62)} ${r(hip)}" stroke="${col}" stroke-width="${r(w * 0.16)}" stroke-linecap="round"/>`;
        s += `<rect x="${r(x - hr * 0.35)}" y="${r(cy + hr * 0.8)}" width="${r(hr * 0.7)}" height="${r(hr * 0.5)}" fill="${col}"/>`;
        const u = face ? T.portraitUrl(p) : ''; if (u) { const id = `l28bf${p.id}x${Math.round(x * 10)}`; s += `<clipPath id="${id}"><circle cx="${r(x)}" cy="${r(cy)}" r="${r(hr)}"/></clipPath><image href="${esc(u)}" x="${r(x - hr)}" y="${r(cy - hr)}" width="${r(2 * hr)}" height="${r(2 * hr)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`; }
        else s += `<circle cx="${r(x)}" cy="${r(cy)}" r="${r(hr)}" fill="${col}"/>`;
        return s; };
    Z.photoPeople = (T, tr, y, who, root) => { let list = tr.people.filter(p => H().safe(p) && Z.alive(p, y));
        if (who === 'lignee' && root) { const anc = new Set([root.id, ...T.ancestors(tr, root.id, 30).map(a => a.id)]), keep = new Set(anc); anc.forEach(id => { const p = tr.byId.get(id); [p?.father, p?.mother].filter(Boolean).forEach(par => Z.kids(tr, tr.byId.get(par) || {}).forEach(k => keep.add(k.id))); Z.kids(tr, p || {}).forEach(k => keep.add(k.id)); }); list = list.filter(p => keep.has(p.id)); }
        return list.sort((a, b) => a.by - b.by || a.id - b.id); };
    Z.photoSvg = (T, list, y, {title = '', back = '#d9cfbf', face = false, max = 60} = {}) => { const r = H().r, x = H().x, shown = list.slice(0, max);
        const groups = {aine: [], adulte: [], enfant: [], bebe: []}; shown.forEach(p => groups[AGE_GROUP(y - p.by)].push(p));
        const lines = []; const chunk = (arr, kind, n) => { for (let i = 0; i < arr.length; i += n) lines.push({kind, people: arr.slice(i, i + n)}); };
        chunk(groups.adulte, 'adulte', 13); chunk(groups.aine, 'aine', 10); chunk([...groups.enfant, ...groups.bebe], 'enfant', 15);
        const L = lines.length || 1, dy = L > 1 ? Math.min(24, 62 / (L - 1)) : 0, col = k => ({adulte: '#2f3b52', aine: '#4f3b2a', enfant: '#3f5a3a'}[k]);
        let s = `<rect x="10" y="12" width="277" height="160" fill="${back}"/><rect x="10" y="150" width="277" height="22" fill="#000" opacity="0.08"/><rect x="10" y="12" width="277" height="160" fill="none" stroke="#111" stroke-width="0.8"/>`;
        s += `<text x="148.5" y="9" text-anchor="middle" font-size="5" font-weight="700">${x(title)}</text>`;
        const caption = [];
        lines.forEach((ln, i) => { const base = 165 - (L - 1 - i) * dy, k = 1 - 0.07 * (L - 1 - i), n = ln.people.length, step = 262 / n;
            ln.people.forEach((p, j) => { const age = y - p.by, hBase = ln.kind === 'enfant' ? (age < 4 ? 20 + age * 3 : 30 + age * 2.6) : 66, h = Math.min(hBase * k, step * 2.4), cx = 17.5 + step * (j + 0.5);
                s += Z.silhouette(T, p, cx, base, ln.kind === 'aine' ? h * 0.8 : h, col(ln.kind), ln.kind === 'aine', face); });
            caption.push(`${L === 1 ? '' : i === 0 ? i18n('Au fond') + ' : ' : i === L - 1 ? i18n('Devant') + ' : ' : i18n('Rang {n}', {n: String(i + 1)}) + ' : '}${ln.people.map(p => i18n('{first} ({n} ans)', {first: Z.first(p) || T.name(p), n: String(y - p.by)})).join(', ')}`); });
        const cap = caption.flatMap(c => H().wrap(c, 160)); const fs = cap.length > 9 ? 2.2 : 2.7;
        s += H().lines(12, 178, cap.slice(0, Math.floor(28 / (fs * 1.3))), fs, 1.3);
        if (list.length > max) s += `<text x="285" y="207" text-anchor="end" font-size="2.6" fill="#555">${x(i18n('et {n} autres', {n: String(list.length - max)}))}</text>`;
        return H().a4(s, true); };
    async function renderPhoto(host, T) {
        css(); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '📸'}); return; }
        const safe = tr.people.filter(p => H().safe(p) && p.by), cnt = new Map(); safe.forEach(p => { for (let y = p.by; y <= (p.dy || p.by + 80); y += 1) cnt.set(y, (cnt.get(y) || 0) + 1); });
        const def = [...cnt].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] || 1900;
        const pg = Z.page(host, T, {key: 'photo-famille-imaginaire', intro: `<p class="h-l21-note">${esc(i18n('Choisis une année : toute la famille alors en vie se retrouve sur la photo, en silhouettes — les adultes debout au fond, les aînés assis, les enfants devant. Les personnes encore en vie aujourd’hui ne sont pas montrées.'))}</p>`,
            controls: `<label>${esc(i18n('L’année'))}<input type="number" name="y" min="1500" max="${yearNow()}" value="${def}" style="width:6em"></label>
                <div><span class="pk-lab">${esc(i18n('Qui'))}</span>${H().seg('who', [['tous', i18n('Toute la famille de l’arbre')], ['lignee', i18n('La famille proche d’une personne')]], 'tous')}</div>
                <label>${esc(i18n('La personne'))}<select name="root">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <label class="checkbox-line"><input type="checkbox" name="face"> ${esc(i18n('Les visages des portraits quand il y en a'))}</label>
                ${Z.colorSlot('back', i18n('Le fond'), '#d9cfbf')}`,
            draw: form => { const y = Math.max(1500, Math.min(yearNow(), Number(form.elements.y.value) || def)), who = H().segVal(form, 'who') || 'tous', root = tr.byId.get(Number(form.elements.root.value)) || st;
                form.elements.root.closest('label').hidden = who !== 'lignee';
                const list = Z.photoPeople(T, tr, y, who, root);
                if (!list.length) return {html: T.empty(i18n('Personne de la famille n’est noté en vie en {y}.', {y: String(y)}), {icon: '📸', hint: i18n('Essaie une autre année.')})};
                const ttl = i18n('La famille en {y}', {y: String(y)}), svg = Z.photoSvg(T, list, y, {title: ttl, back: Z.color(form, 'back', '#d9cfbf'), face: form.elements.face.checked});
                const by = {aine: 0, adulte: 0, enfant: 0, bebe: 0}; list.forEach(p => { by[AGE_GROUP(y - p.by)]++; });
                const html = `<p data-ph-count><b>${esc(T.pl(list.length, i18n('personne'), i18n('personnes')))}</b> — ${esc([by.aine ? i18n('{n} aînés', {n: String(by.aine)}) : '', by.adulte ? i18n('{n} adultes', {n: String(by.adulte)}) : '', by.enfant ? i18n('{n} enfants', {n: String(by.enfant)}) : '', by.bebe ? i18n('{n} bébés', {n: String(by.bebe)}) : ''].filter(Boolean).join(' · '))}</p>
                    <div class="h-l28b-sheet" data-ph-svg>${svg}</div>
                    <ol class="h-l28b-list" data-ph-list>${list.map(p => `<li><b>${esc(T.name(p))}</b> — ${esc(i18n('{n} ans', {n: String(y - p.by)}))}${p.occ ? ` <span class="h-l28b-muted">${esc(p.occ)}</span>` : ''}</li>`).join('')}</ol>`;
                return {html, svg, y, list, ttl}; }});
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4 paysage, ⤓ PDF'), run: () => { if (pg.last?.svg) H().print(pg.last.ttl, [pg.last.svg], true); }},
            layout: () => Z.layout(T, pg.last?.ttl || i18n('La photo de famille imaginaire'), pg.last?.svg, true),
            exports: [{icon: '🖼', label: i18n('Image PNG'), name: () => `photo-famille-${pg.last?.y || ''}.png`, make: async () => (pg.last?.svg ? T.svgPng(await H().inline(pg.last.svg), 2400) : null)},
                {icon: '⤓', label: i18n('Image SVG'), name: () => `photo-famille-${pg.last?.y || ''}.svg`, media: false, make: async () => (pg.last?.svg ? H().inline(pg.last.svg) : null)}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'photo-famille-imaginaire', group: 'creer', icon: '📸', title: 'La photo de famille imaginaire', desc: 'Une année, et toute la famille alors en vie pose pour la photo : en silhouettes, rangées par âge (les aînés assis, les enfants devant), avec la légende des prénoms et des âges.', render: renderPhoto});
    ext.tresorRelated['photo-famille-imaginaire'] = [[i18n('📸 Le gabarit de la photo de groupe'), () => ext.tresors.open('gabarit-photo')]];

    /* ═════════ 😀 9. La vie en 3 émojis ═════════ */
    const OCC_EMO = [[/cultiv|laboureur|agricult|fermi|m[eé]tayer|journalier|paysan|meuni|moissonn/, '🌾'], [/vigner|vigne/, '🍇'], [/berg[eè]r|p[aâ]tre|[eé]leveu/, '🐑'], [/forgeron|mar[eé]chal|serruri|taillandier/, '⚒️'],
        [/menuisi|charpenti|[eé]b[eé]niste|sabotier|tonneli|charron/, '🪚'], [/ma[cç]on|tailleur de pierre|carri/, '🧱'], [/tailleu|couturi|tisserand|ling[eè]re|modiste|fileu|brodeu/, '🧵'], [/cordonni|bottier/, '👞'],
        [/institut|professeur|ma[iî]tre d.[eé]cole|enseignant/, '📚'], [/m[eé]decin|infirmi|sage-femme|pharmaci/, '🩺'], [/p[eê]cheur|marin|matelot|navigat/, '⚓'], [/chemin de fer|cheminot|m[eé]canicien/, '🚂'],
        [/mineur/, '⛏️'], [/soldat|militaire|gendarme|officier/, '🎖️'], [/boulang|p[aâ]tissi/, '🥖'], [/commer|[eé]picier|marchand|n[eé]gociant/, '🛒'], [/cuisini/, '🍳'], [/domestique|servante|bonne|valet/, '🧹'],
        [/notaire|clerc|greffier|employ[eé]|comptable|secr[eé]taire/, '✒️'], [/ouvri|usine|manoeuvre|man[œo]uvre/, '🏭'], [/facteur|postier|poste/, '✉️'], [/jardini|horticult/, '🌻'], [/m[eé]nag[eè]re|sans profession|au foyer/, '🏠']];
    /** les trois émojis d'une vie, chacun avec sa raison (tirés de la fiche) */
    Z.emojis = (T, tr, p) => { const c = [], o = String(p.occ || '').toLowerCase(), evs = tr.evBy?.get('p' + p.id) || [], kids = Z.kids(tr, p).length, sp = Z.spouses(tr, p), age = p.by && p.dy ? p.dy - p.by : null;
        if (o) { const m = OCC_EMO.find(([re]) => re.test(o)); c.push({e: m ? m[1] : '🛠️', why: p.occ, w: 10}); }
        if (sp.length > 1) c.push({e: '💞', why: i18n('{n} mariages', {n: String(sp.length)}), w: 8}); else if (sp.length) { const f = sp[0].f; c.push({e: '💍', why: f.my ? i18n('mariage en {x}', {x: String(f.my)}) : i18n('un mariage'), w: 6}); }
        if (kids >= 6) c.push({e: '👨‍👩‍👧‍👦', why: i18n('{n} enfants', {n: String(kids)}), w: 9}); else if (kids) c.push({e: '👶', why: kids === 1 ? i18n('un enfant') : i18n('{n} enfants', {n: String(kids)}), w: 5});
        if (age != null && age >= 90) c.push({e: '🎂', why: i18n('{n} ans', {n: String(age)}), w: 9});
        if (p.mpf) c.push({e: '🎖️', why: i18n('Mort pour la France'), w: 9});
        if (evs.some(e => ['EMIG', 'IMMI'].includes(e.tag))) c.push({e: '🚢', why: i18n('a émigré'), w: 8});
        else { const a = X.ll(tr, p.bplace), b = X.ll(tr, p.dplace); if (a && b && X.km(a, b) > 100) c.push({e: '🧳', why: i18n('{a} → {b}', {a: a.name, b: b.name}), w: 7}); }
        if (evs.some(e => ['EDUC', 'GRAD'].includes(e.tag))) c.push({e: '🎓', why: i18n('un diplôme'), w: 7});
        const bp = fold(T.place(tr, p.bplace)); if (/mer\b|port|plage|sur-mer|ile|île/.test(bp)) c.push({e: '🌊', why: T.place(tr, p.bplace), w: 4}); else if (/mont|col\b|alpe|puy/.test(bp)) c.push({e: '⛰️', why: T.place(tr, p.bplace), w: 4});
        if (p.bd) { const m = Number(p.bd.slice(5, 7)), e = [12, 1, 2].includes(m) ? '❄️' : m <= 5 ? '🌸' : m <= 8 ? '☀️' : '🍂'; c.push({e, why: i18n('naissance en {x}', {x: T.month(m)}), w: 2}); }
        if (p.by && p.by < 1800) c.push({e: '📜', why: i18n('naissance en {x}', {x: String(p.by)}), w: 1});
        c.push({e: '🌳', why: i18n('un ancêtre de l’arbre'), w: 0}, {e: '❓', why: i18n('à découvrir'), w: -1});
        const seen = new Set(); return c.sort((a, b) => b.w - a.w).filter(x => !seen.has(x.e) && seen.add(x.e)).slice(0, 3); };
    const emoSplit = s => { try { return [...new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(String(s || ''))].map(x => x.segment).filter(x => x.trim()); } catch (_) { return [...String(s || '')].filter(x => x.trim()); } };
    async function renderEmojis(host, T) {
        css(); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '😀'}); return; }
        const custom = () => Z.pref('vie-3-emojis-perso'), ro = Z.ro();
        const emo = p => { const own = custom()[p.id]; const auto = Z.emojis(T, tr, p); return own ? {list: emoSplit(own).slice(0, 3), own: true, auto} : {list: auto.map(x => x.e), own: false, auto}; };
        let game = null;
        const pg = Z.page(host, T, {key: 'vie-3-emojis', intro: `<p class="h-l21-note">${esc(i18n('Chaque vie résumée en trois émojis, choisis d’après la fiche (le métier, le mariage, les enfants, les voyages, une longue vie…). Change-les si tu veux, puis joue : qui se cache derrière ces trois émojis ?'))}</p>`,
            controls: `<label>${esc(i18n('La famille de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']], '4')}</div>
                <div><span class="pk-lab">${esc(i18n('Le mode'))}</span>${H().seg('mode', [['liste', i18n('Les cartes')], ['jeu', i18n('Le jeu « Qui est-ce ? »')]], 'liste')}</div>
                <label class="checkbox-line"><input type="checkbox" name="hide"> ${esc(i18n('À l’impression, le nom à l’envers (pour jouer)'))}</label>`,
            draw: form => { const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Number(H().segVal(form, 'gens')) || 4, mode = H().segVal(form, 'mode') || 'liste';
                const people = X.tree(T, tr, root, gens - 1).map(a => a.p).filter(H().play);
                if (!people.length) return {html: T.empty(i18n('Personne à montrer dans cette famille.'), {icon: '😀'}), people: []};
                if (mode === 'jeu') { game = {people, i: 0, score: 0, n: 0, order: people.map(p => p.id).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101))};
                    return {html: `<div data-em-game></div>`, people, after: out => playRound(out)}; }
                const html = `<div class="h-l28b-cards" data-em-list>${people.map(p => { const e = emo(p); return `<div class="h-l28b-card" data-em="${p.id}"><div class="h-l28b-emo" data-em-show>${esc(e.list.join(''))}</div><h4>${esc(T.name(p))}</h4><div class="h-l28b-muted">${esc(T.life(p))}</div>
                    <div class="h-l28b-muted" data-em-why>${e.own ? esc(i18n('Choisis à la main')) : esc(e.auto.map(x => `${x.e} ${x.why}`).join(' · '))}</div>
                    ${ro ? '' : `<label class="h-tr-noprint">${esc(i18n('Mes émojis'))}<input class="h-l28b-emo-in" data-em-in="${p.id}" data-nosave maxlength="40" value="${esc(e.own ? e.list.join('') : '')}" placeholder="${esc(e.auto.map(x => x.e).join(''))}"></label>`}</div>`; }).join('')}</div>`;
                return {html, people, after: out => out.querySelectorAll('[data-em-in]').forEach(inp => inp.addEventListener('change', () => { const all = {...custom()}, v = emoSplit(inp.value).slice(0, 3).join(''), id = inp.dataset.emIn, before = all[id];
                    if (v === (before || '')) return; // rien de changé (le même « change » revient quand on quitte la case)
                    if (v) all[id] = v; else delete all[id]; Z.setPref('vie-3-emojis-perso', all); const card = inp.closest('[data-em]'), p = tr.byId.get(Number(id)), e = emo(p);
                    card.querySelector('[data-em-show]').textContent = e.list.join(''); card.querySelector('[data-em-why]').textContent = e.own ? i18n('Choisis à la main') : e.auto.map(x => `${x.e} ${x.why}`).join(' · ');
                    if (A().undoToast) A().undoToast(i18n('Émojis de {name} changés.', {name: T.name(p)}), {undo: () => { const b = {...custom()}; if (before) b[id] = before; else delete b[id]; Z.setPref('vie-3-emojis-perso', b); pg.redraw(); }}); }))}; }});
        const playRound = out => { const box = out.querySelector('[data-em-game]'); if (!box || !game) return; const g = game;
            if (g.people.length < 2) { box.innerHTML = T.empty(i18n('Il faut au moins deux personnes pour jouer.'), {icon: '😀'}); return; }
            const p = tr.byId.get(g.order[g.i % g.order.length]), rnd = T.rng(p.id * 13 + g.i), others = g.people.filter(x => x.id !== p.id).sort(() => rnd() - 0.5).slice(0, 3), choices = [p, ...others].sort(() => rnd() - 0.5);
            box.innerHTML = `<p class="h-l28b-muted" data-em-score>${esc(i18n('{s} sur {n}', {s: String(g.score), n: String(g.n)}))}</p><div class="h-l28b-big" data-em-q>${esc(emo(p).list.join(''))}</div>
                <div class="h-l28b-choices" data-em-ch>${choices.map(c => `<button type="button" class="button secondary" data-em-pick="${c.id}">${esc(T.name(c))}</button>`).join('')}</div><p data-em-res aria-live="polite"></p>`;
            box.querySelector('[data-em-ch]').addEventListener('click', e => { const b = e.target.closest('[data-em-pick]'); if (!b || box.querySelector('[data-em-next]')) return; const ok = Number(b.dataset.emPick) === p.id; g.n++; if (ok) g.score++;
                b.classList.add(ok ? 'h-l28b-ok' : 'h-l28b-no'); box.querySelector(`[data-em-pick="${p.id}"]`).classList.add('h-l28b-ok');
                box.querySelector('[data-em-score]').textContent = i18n('{s} sur {n}', {s: String(g.score), n: String(g.n)});
                box.querySelector('[data-em-res]').innerHTML = `${esc(ok ? i18n('Bravo !') : i18n('Raté : c’était {name}.', {name: T.name(p)}))} <span class="h-l28b-muted">${esc(emo(p).auto.map(x => `${x.e} ${x.why}`).join(' · '))}</span> <button type="button" class="button" data-em-next>${esc(i18n('Suivant →'))}</button>`;
                box.querySelector('[data-em-next]').addEventListener('click', () => { g.i++; playRound(out); }); }); };
        const pages = () => { const r0 = pg.last; if (!r0?.people?.length) return []; const x = H().x, rr = H().r, hide = pg.form.elements.hide.checked, out = []; const cw = 60, ch = 64, per = 12;
            for (let i = 0; i < r0.people.length; i += per) { let s = '';
                r0.people.slice(i, i + per).forEach((p, k) => { const cx = 15 + (k % 3) * (cw + 0), cy = 16 + Math.floor(k / 3) * (ch + 4), e = emo(p).list.join(' ');
                    s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="#fffaf0" stroke="#111" stroke-width="0.4" stroke-dasharray="1.5 1"/><text x="${cx + cw / 2}" y="${rr(cy + 30)}" text-anchor="middle" font-size="12" font-family="'Noto Color Emoji','Apple Color Emoji','Segoe UI Emoji',sans-serif">${x(e)}</text>`;
                    const nm = `<text x="${cx + cw / 2}" y="${rr(cy + 46)}" text-anchor="middle" font-size="4" font-weight="700">${x(H().wrap(T.name(p), 26)[0])}</text><text x="${cx + cw / 2}" y="${rr(cy + 51.5)}" text-anchor="middle" font-size="3" fill="#555">${x(T.life(p))}</text>`;
                    s += hide ? `<g transform="rotate(180 ${cx + cw / 2} ${rr(cy + 54)})"><g transform="translate(0 ${rr(-36)})">${nm}</g></g><text x="${cx + cw / 2}" y="${rr(cy + 45)}" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Qui est-ce ?'))}</text>` : nm; });
                out.push(H().a4(`<text x="105" y="11" text-anchor="middle" font-size="5" font-weight="700">${x(i18n('La vie en 3 émojis'))}</text>${s}`)); }
            return out; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les cartes (aperçu, A4, ⤓ PDF)'), run: () => { const p = pages(); if (p.length) H().print(i18n('La vie en 3 émojis'), p); }},
            layout: () => Z.layout(T, i18n('La vie en 3 émojis'), pages()[0]),
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'vie-en-3-emojis.csv', make: () => X.csv([[i18n('Personne'), i18n('Dates'), i18n('Émojis'), i18n('Pourquoi')], ...(pg.last?.people || []).map(p => { const e = emo(p); return [T.name(p), T.life(p), e.list.join(''), e.own ? '' : e.auto.map(x => `${x.e} ${x.why}`).join(' · ')]; })])}]});
    }
    F.push({key: 'vie-3-emojis', group: 'jouer', icon: '😀', title: 'La vie en 3 émojis', desc: 'Chaque ancêtre résumé en trois émojis tirés de sa fiche (métier, mariage, enfants, voyages, longue vie…), à changer à la main ; puis le jeu : qui se cache derrière ces trois émojis ?', render: renderEmojis});

    /* ═════════ 🥇 10. Le livre des « premières » de la famille ═════════ */
    const CITIES = /^(paris|lyon|marseille|bordeaux|toulouse|lille|nantes|strasbourg|saint-etienne|rouen|nice|montpellier|rennes|reims|le havre|toulon|grenoble|dijon|angers|nimes|clermont-ferrand|limoges|tours|amiens|metz|besancon|orleans|brest|caen|mulhouse|nancy|perpignan|le mans|roubaix|tourcoing|versailles|avignon|poitiers|la rochelle|pau|bayonne|brussels|bruxelles|geneve|london|londres|new york|montreal|alger|lausanne|liege|anvers|milan|turin|rome|madrid|barcelone|berlin)\b/;
    const LAND = /cultiv|laboureur|agricult|fermi|m[eé]tayer|journalier|paysan|vigner|berger|bouvier|propri[eé]taire/;
    /** les « premières » : [{key, icon, title(p), p, y, detail}] — la première fois qu'une chose arrive dans la famille (fiches montrables) */
    Z.firsts = (T, tr, votes) => { const safe = H().safe, ok = p => safe(p), out = [], pick = (arr) => arr.filter(x => ok(x.p) && x.y).sort((a, b) => a.y - b.y || a.p.id - b.p.id)[0];
        const ev = (tags, re) => tr.events.filter(e => e.p && tags.includes(e.tag) && (!re || re.test(fold(`${e.what} ${e.label}`)))).map(e => ({p: tr.byId.get(e.p), y: e.y, e}));
        const add = (key, icon, m, f, x, detail) => { if (x) out.push({key, icon, title: T.g(x.p, m, f), p: x.p, y: x.y, detail: detail(x)}); };
        add('bac', '🎓', N('Le premier bachelier'), N('La première bachelière'), pick(ev(['EDUC', 'GRAD'], /\bbac|baccalaur/)), x => x.e.what || x.e.label);
        add('diplome', '📜', N('Le premier diplômé'), N('La première diplômée'), pick(ev(['EDUC', 'GRAD'])), x => x.e.what || x.e.label);
        const vs = (votes || []).map(v => ({p: tr.byId.get(Number(v.p)), y: Number(v.y), what: v.what}));
        add('vote', '🗳', N('Le premier à voter'), N('La première à voter'), pick(vs), x => x.what);
        add('vote-f', '🗳', N('La première femme à voter'), N('La première femme à voter'), pick(vs.filter(v => v.p?.gender === 'female')), x => x.what);
        const town = tr.events.filter(e => e.p && e.place && e.y && CITIES.test(fold(T.place(tr, e.place)))).map(e => ({p: tr.byId.get(e.p), y: e.y, e}));
        add('ville', '🏙', N('Le premier à vivre en grande ville'), N('La première à vivre en grande ville'), pick(town), x => `${x.e.label} ${T.at(T.place(tr, x.e.place))}`.trim());
        const old = tr.people.filter(p => ok(p) && p.by && X.ll(tr, p.bplace)).sort((a, b) => a.by - b.by).slice(0, 6), cradle = old.length ? X.ll(tr, old[0].bplace) : null;
        if (cradle) add('loin', '🧳', N('Le premier à partir loin'), N('La première à partir loin'), pick(tr.events.filter(e => e.p && e.y && e.place).map(e => ({p: tr.byId.get(e.p), y: e.y, e, ll: X.ll(tr, e.place)})).filter(x => x.ll && X.km(cradle, x.ll) > 150)), x => i18n('{place}, à {km} km de {from}', {place: x.ll.name, km: String(Math.round(X.km(cradle, x.ll))), from: cradle.name}));
        add('emig', '🚢', N('Le premier à émigrer'), N('La première à émigrer'), pick(ev(['EMIG', 'IMMI'])), x => `${x.e.label}${x.e.place ? ' ' + T.at(T.place(tr, x.e.place)) : ''}`);
        add('metier', '🔧', N('Le premier à quitter la terre'), N('La première à quitter la terre'), pick(tr.people.filter(p => p.occ && !LAND.test(fold(p.occ)) && [p.father, p.mother].map(id => tr.byId.get(id)).some(q => q?.occ && LAND.test(fold(q.occ)))).map(p => ({p, y: p.by}))), x => i18n('{occ}, quand ses parents travaillaient la terre', {occ: x.p.occ}));
        add('ecole', '📚', N('Le premier instituteur'), N('La première institutrice'), pick(tr.people.filter(p => /institut|professeur|enseignant/.test(fold(p.occ))).map(p => ({p, y: p.by}))), x => x.p.occ);
        add('90', '🎂', N('Le premier à fêter ses 90 ans'), N('La première à fêter ses 90 ans'), pick(tr.people.filter(p => p.by && p.dy && p.dy - p.by >= 90).map(p => ({p, y: p.by + 90}))), x => i18n('{n} ans', {n: String(x.p.dy - x.p.by)}));
        add('xxe', '🕛', N('Le premier né au XXe siècle'), N('La première née au XXe siècle'), pick(tr.people.filter(p => p.by >= 1900).map(p => ({p, y: p.by}))), x => (x.p.bplace ? T.at(T.place(tr, x.p.bplace)) : ''));
        const farM = tr.families.filter(f => f.my && f.mplace && [f.a, f.b].every(id => ok(tr.byId.get(id)))).map(f => { const m = X.ll(tr, f.mplace), bs = [f.a, f.b].map(id => X.ll(tr, tr.byId.get(id).bplace)); return {f, m, far: m && bs.every(b => b && X.km(b, m) > 30)}; }).filter(x => x.far);
        const fm = farM.sort((a, b) => a.f.my - b.f.my)[0]; if (fm) { const p = tr.byId.get(fm.f.a); out.push({key: 'mariage-loin', icon: '💌', title: i18n('Le premier mariage loin du village'), p, p2: tr.byId.get(fm.f.b), y: fm.f.my, detail: fm.m.name}); }
        add('compose', '🔗', N('Le premier prénom composé'), N('Le premier prénom composé'), pick(tr.people.filter(p => /\S-\S/.test(p.first || '')).map(p => ({p, y: p.by}))), x => x.p.first);
        return out; };
    const FIRST_HINTS = {bac: N('Note un événement « Diplôme » avec « baccalauréat ».'), vote: N('Note les votes sur la fiche (bloc « Électeur »).'), emig: N('Note un événement « Émigration ».'), ville: N('Note où chacun a vécu (événement « Résidence »).')};
    async function renderFirsts(host, T) {
        css(); const tr = await T.tree(), votes = (await Z.get(T, 'votes')).rows || [], list = Z.firsts(T, tr, votes);
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucune « première » trouvée pour l’instant'), {icon: '🥇', hint: i18n('Note des diplômes, des votes, des résidences et des métiers sur les fiches : le livre se remplira tout seul.')}); return; }
        const who = f => (f.p2 ? T.and([T.name(f.p), T.name(f.p2)]) : T.name(f.p));
        const pg = Z.page(host, T, {key: 'livre-premieres', intro: `<p class="h-l21-note">${esc(i18n('Le premier bachelier, la première à voter, le premier à vivre en ville, à partir loin, à quitter la terre… trouvés tout seuls dans l’arbre. Décoche ce que tu ne veux pas dans le livre.'))}</p>`,
            controls: `<fieldset class="h-l28b-row" style="border:0;padding:0;margin:0"><legend class="pk-lab">${esc(i18n('Dans le livre'))}</legend>${list.map(f => `<label class="checkbox-line"><input type="checkbox" name="f_${esc(f.key)}" checked> ${esc(f.icon)} ${esc(f.title)}</label>`).join('')}</fieldset>
                <label>${esc(i18n('Le titre du livre'))}<input name="title" maxlength="60" value="${esc(i18n('Le livre des premières de la famille'))}"></label>
                ${Z.colorSlot('accent', i18n('La couleur'), '#a0711c')}`,
            draw: form => { const keep = list.filter(f => form.elements['f_' + f.key]?.checked);
                const missing = ['bac', 'vote', 'emig', 'ville'].filter(k => !list.some(f => f.key === k));
                const html = `<div class="h-l28b-cards" data-fi-list>${keep.map(f => `<div class="h-l28b-card h-l28b-first" data-fi="${esc(f.key)}"><span class="h-l28b-ic" aria-hidden="true">${esc(f.icon)}</span><div><h4>${esc(f.title)}</h4>
                    <div><b>${esc(who(f))}</b> — ${esc(String(f.y))}</div>${f.detail ? `<div class="h-l28b-muted">${esc(f.detail)}</div>` : ''}<button type="button" class="link-button h-tr-noprint" data-fi-open="${f.p.id}">${esc(i18n('Voir la fiche'))}</button></div></div>`).join('')}</div>
                    ${missing.length ? `<p class="h-l21-note" data-fi-miss>${esc(i18n('Pas encore trouvé :'))} ${missing.map(k => esc(i18n(FIRST_HINTS[k]))).join(' ')}</p>` : ''}`;
                return {html, keep, after: out => out.addEventListener('click', e => { const b = e.target.closest('[data-fi-open]'); if (b) T.openPerson(Number(b.dataset.fiOpen)); })}; }});
        const pages = () => { const r0 = pg.last; if (!r0?.keep?.length) return []; const x = H().x, rr = H().r, ac = Z.color(pg.form, 'accent', '#a0711c'), ttl = pg.form.elements.title.value.trim() || i18n('Le livre des premières de la famille'), out = [];
            out.push(H().a4(`<rect x="12" y="12" width="186" height="273" fill="none" stroke="${ac}" stroke-width="1.2"/><rect x="16" y="16" width="178" height="265" fill="none" stroke="${ac}" stroke-width="0.4"/><text x="105" y="120" text-anchor="middle" font-size="60">🥇</text>${H().lines(105, 150, H().wrap(ttl, 26), 10, 1.25, 'text-anchor="middle" font-weight="700"')}<text x="105" y="200" text-anchor="middle" font-size="4.5" fill="#555">${x(i18n('Premières : {n}', {n: String(r0.keep.length)}))}</text>`));
            for (let i = 0; i < r0.keep.length; i += 2) { let s = '';
                r0.keep.slice(i, i + 2).forEach((f, k) => { const y0 = 12 + k * 140;
                    s += `<rect x="16" y="${y0}" width="178" height="132" fill="#fffaf0" stroke="${ac}" stroke-width="0.8"/><circle cx="105" cy="${y0 + 26}" r="15" fill="${ac}"/><path d="M95 ${y0 + 38} l-6 22 l8 -5 l4 8 l4 -24z M115 ${y0 + 38} l6 22 l-8 -5 l-4 8 l-4 -24z" fill="${ac}" opacity="0.7"/><text x="105" y="${y0 + 32}" text-anchor="middle" font-size="15">${x(f.icon)}</text>`;
                    s += H().lines(105, rr(y0 + 72), H().wrap(f.title, 34), 7, 1.2, 'text-anchor="middle" font-weight="700"');
                    s += `<text x="105" y="${y0 + 94}" text-anchor="middle" font-size="6">${x(H().wrap(who(f), 40)[0])}</text><text x="105" y="${y0 + 103}" text-anchor="middle" font-size="5" fill="${ac}" font-weight="700">${x(String(f.y))}</text>`;
                    if (f.detail) s += H().lines(105, rr(y0 + 113), H().wrap(f.detail, 60).slice(0, 2), 3.6, 1.3, 'text-anchor="middle" fill="#555" font-style="italic"'); });
                out.push(H().a4(s)); }
            return out; };
        const title = () => pg.form.elements.title.value.trim() || i18n('Le livre des premières de la famille');
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le livre (aperçu, A4, ⤓ PDF)'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }},
            layout: () => Z.layout(T, title(), pages()[1] || pages()[0]),
            exports: [{icon: '📄', label: i18n('Le livre en texte'), name: 'livre-des-premieres.txt', media: false, make: async () => Z.txt([title(), '', ...(pg.last?.keep || []).map(f => `${f.icon} ${f.title} : ${who(f)} (${f.y})${f.detail ? ' — ' + f.detail : ''}`)].join('\n'))},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'livre-des-premieres.png', make: async () => { const p = pages()[0]; return p ? T.svgPng(p, 2000) : null; }}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'livre-premieres', group: 'memoire', icon: '🥇', title: 'Le livre des « premières » de la famille', desc: 'Le premier bachelier, la première à voter, le premier à vivre en ville, à partir loin, à quitter la terre, à fêter ses 90 ans… trouvés dans l’arbre, en un petit livre à imprimer.', render: renderFirsts});
    ext.tresorRelated['livre-premieres'] = [[i18n('🌟 Les premières fois'), () => ext.tresors.open('premieres-fois')]];
})();
