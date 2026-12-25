/**
 * ✨ Trésors — lot 29, groupe H « biens, fêtes, enfants ». Les aides des lots 21 (ext.L21), 26 (ext.L26) et 27 (ext.L27b : la page à
 * côté, les pages de texte A4) sont reprises telles quelles ; ce que la base donne en plus vient de lib/tresors_lot29h.php (action
 * tresor29h) et des adresses du lot 22 (tresor22, what=homes).
 * Ici : 🪙 Dots et contrats de mariage (en euros d'aujourd'hui avec le 🪙 Convertisseur d'autrefois), 🖋 Les testaments de la famille,
 * 📚 La bibliothèque de la famille, 📷 Les maisons natales à photographier (adresses, case photo, tournée), 🏘️ Le village d'origine
 * en chiffres (hier, aujourd'hui), 🎂 Le livre « 80 ans de vie », 🎤 Le discours d'anniversaire ou de départ, ❓ Le quiz sur la personne
 * fêtée, 🕵 Cherche l'intrus d'époque, 🧑‍🏫 Les métiers de la famille en fiches pour l'école.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) — la personne fêtée, souvent vivante, n'y
 * est nommée que par le prénom tapé à la main (jamais gardé, data-nosave) ; consultation : lecture seule ; réglages sous
 * « genealogie-tresors-lot29h » (réglages enregistrés) ; les livres ajoutés à la main sont sous « genealogie-tresors-lot29h-livres »
 * (à part : on y écrit des prénoms) ; couleurs : UI.colorField ; les sommes d'autrefois : 🪙 Convertisseur d'autrefois (INSEE ↗).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = () => ext.L27b, A = () => window.LCNDA_APP || {};
    if (!X) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();

    /* ═════════ Les aides communes (ext.L29h) ═════════ */
    const STYLE = `.h-l29h-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:12px;margin:0 0 14px}
.h-l29h-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l29h-card h4{margin:0 0 4px}.h-l29h-card ul{margin:6px 0;padding-left:20px}.h-l29h-card li{margin:0 0 4px}
.h-l29h-muted{color:var(--muted,#555);font-size:13px}
.h-l29h-today{color:#1d6b35;font-weight:700}
.h-l29h-sheets{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:0 0 14px}
.h-l29h-sheet{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0}
.h-l29h-sheet svg{display:block;width:100%;height:auto}
.h-l29h-wide{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-width:0;margin:0 0 14px}.h-l29h-wide svg{display:block;width:100%;height:auto}
.h-l29h-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.h-l29h-list{margin:0 0 14px;padding-left:22px;min-width:0;overflow-wrap:anywhere}.h-l29h-list li{margin:0 0 6px}
.h-l29h-nums{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:10px;margin:0 0 14px}
.h-l29h-num{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:10px;min-width:0;overflow-wrap:anywhere}
.h-l29h-num b{display:block;font-size:clamp(26px,7vw,38px);line-height:1.1;font-family:Georgia,serif}
.h-l29h-text{width:100%;min-height:14em;font:inherit;font-size:17px;line-height:1.6;box-sizing:border-box}
.h-l29h-add{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));gap:8px;align-items:end;border:2px dashed var(--ink,#111);padding:12px;margin:0 0 14px}
.h-l29h-add label{display:grid;gap:4px;min-width:0}.h-l29h-add input{min-width:0;max-width:100%}
.h-l29h-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:8px;margin:0 0 12px}
.h-l29h-choices .button{white-space:normal;min-width:0}
.h-l29h-q{font-size:clamp(18px,4.6vw,22px);font-family:Georgia,serif;margin:0 0 10px}
.h-l29h-ok{background:#d6f5d6!important;color:#111!important}.h-l29h-no{background:#ffd7d2!important;color:#111!important}
.h-l29h-scene{border:2px solid var(--ink,#111);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);margin:0 0 12px;min-width:0;background:#fff}
.h-l29h-scene svg{display:block;width:100%;height:auto}.h-l29h-scene [data-io]{cursor:pointer}
.h-l29h-done{text-decoration:line-through;color:var(--muted,#555)}
.h-l29h-src{min-width:0;overflow-wrap:anywhere}.h-l29h-src .h-l21-src{white-space:normal}
:root[data-theme="dark"] .h-l29h-today{color:#7fd99a}
:root[data-theme="dark"] .h-l29h-ok{background:#1e5b2a!important;color:#fff!important}:root[data-theme="dark"] .h-l29h-no{background:#7a2a22!important;color:#fff!important}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l29h-today{color:#7fd99a}}`;
    const css = () => { Y().css(); if (document.getElementById('h-l29h-css')) return; const st = document.createElement('style'); st.id = 'h-l29h-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const Z = ext.L29h = {css, i18n, esc, N};
    Z.kiosk = () => X.kiosk();
    Z.ro = () => X.ro() || X.kiosk();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot29h », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot29h', BOOKS_KEY = 'genealogie-tresors-lot29h-livres';
    Z.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    Z.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    Z.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l29h-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    Z.color = (form, name, def) => X.color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    Z.setup = (form, key) => {
        const saved = Z.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l29h-color]').forEach(sl => { const n = sl.dataset.l29hColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {...Z.pref(key)}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); Z.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l29h); form._l29h = setTimeout(save, 400); });
        return saved;
    };
    /** la page à côté (ext.L27b) avec les réglages de ce lot ; le « change » d'une case déjà dessinée ne redessine pas deux fois */
    const formSig = f => JSON.stringify([...f.elements].map(e => (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value)).concat([...f.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v || '')));
    Z.page = (host, T, o) => { css(); let sig = null; const draw = form => { sig = formSig(form); return o.draw(form); };
        const pg = Y().page(host, T, {...o, draw, key: ''});
        pg.form.addEventListener('change', e => { if (sig !== null && formSig(pg.form) === sig) e.stopImmediatePropagation(); }, true);
        if (o.key) Z.setup(pg.form, o.key); return pg; };
    Z.get = (T, what, q = {}) => T.api('tresor29h', {what, ...q}).catch(() => ({}));
    /** 📐 une page dessinée → l'atelier de mise en page (les textes y deviennent des blocs modifiables) */
    Z.layout = async (T, name, svg, land = false) => { if (!svg) return; const s = await H().inline(svg); return T.toLayout(name, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), land ? {w: 297, h: 210} : {}); };
    Z.sheets = (pages, cls = 'h-l29h-sheets') => `<div class="${cls}" data-l29h-sheets>${pages.map((p, i) => `<div class="h-l29h-sheet" data-l21-page="${i}">${p}</div>`).join('')}</div>`;
    Z.first = p => String(p?.first || '').trim().split(/\s+/)[0] || '';
    /** le menu des personnes : toutes celles qu'on peut montrer à l'écran (en consultation : seulement les disparus) */
    Z.local = p => !!p && !p.priv && !p.mem;
    Z.whoList = (tr, fn = () => true) => tr.people.filter(p => (Z.kiosk() ? H().safe(p) : Z.local(p)) && fn(p));
    Z.start = (T, tr, fn = () => true) => { const s = T.start(tr); if (s && fn(s) && (Z.kiosk() ? H().safe(s) : Z.local(s))) return s; const a = H().startSafe(T, tr); return a && fn(a) ? a : Z.whoList(tr, fn)[0] || null; };
    Z.whoSel = (T, tr, cur, label, fn) => `<label>${esc(label)}<select name="who">${H().personOptions(T, Z.whoList(tr, fn), cur)}</select></label>`;
    Z.who = (form, tr, def) => tr.byId.get(Number(form.elements.who?.value)) || def;
    /** le prénom de la personne fêtée : tapé à la main (jamais gardé) ; sinon son prénom si elle n'est plus de ce monde, sinon « la personne fêtée » */
    Z.nameField = () => (Z.kiosk() ? '' : `<label>${esc(i18n('Son prénom (tapé ici, jamais gardé)'))}<input name="prenom" maxlength="40" data-nosave autocomplete="off" placeholder="${esc(i18n('ex. Mamie Jeanne'))}"></label>`);
    Z.fete = (form, p) => { const t = String(form.elements.prenom?.value || '').replace(/[<>]/g, '').trim().slice(0, 40); return t || (H().safe(p) ? Z.first(p) || T0().name(p) : i18n('la personne fêtée')); };
    const T0 = () => ext.tresors.T;
    /** les proches d'une personne : [{q, kind, rel (« son père »), the (« le père »)}], seulement ceux qu'on peut montrer */
    const REL = {par: [N('son père'), N('sa mère'), N('le père'), N('la mère')], gp: [N('son grand-père'), N('sa grand-mère'), N('le grand-père'), N('la grand-mère')], sib: [N('son frère'), N('sa sœur'), N('le frère'), N('la sœur')],
        sp: [N('son mari'), N('sa femme'), N('le mari'), N('la femme')], kid: [N('son fils'), N('sa fille'), N('le fils'), N('la fille')], gk: [N('son petit-fils'), N('sa petite-fille'), N('le petit-fils'), N('la petite-fille')]};
    Z.kin = (T, tr, p) => { const out = new Map(), by = id => tr.byId.get(id), add = (q, kind) => { if (q && q.id !== p.id && H().safe(q) && !out.has(q.id)) { const w = REL[kind], f = q.gender === 'female'; out.set(q.id, {q, kind, rel: i18n(w[f ? 1 : 0]), the: i18n(w[f ? 3 : 2])}); } };
        const par = [by(p.father), by(p.mother)].filter(Boolean); par.forEach(q => add(q, 'par'));
        par.forEach(q => [by(q.father), by(q.mother)].forEach(g => add(g, 'gp')));
        if (p.father || p.mother) tr.people.filter(s => (p.father && s.father === p.father) || (p.mother && s.mother === p.mother)).forEach(s => add(s, 'sib'));
        (tr.fams.get(p.id) || []).forEach(f => add(by(f.a === p.id ? f.b : f.a), 'sp'));
        const kids = [...new Set(tr.kids.get(p.id) || [])].map(by).filter(Boolean); kids.forEach(k => add(k, 'kid'));
        kids.forEach(k => [...new Set(tr.kids.get(k.id) || [])].map(by).forEach(g => add(g, 'gk')));
        return [...out.values()]; };

    /* ── 🪙 l'argent d'autrefois → euros d'aujourd'hui (le 🪙 Convertisseur d'autrefois, comme 🏠 Héritages et successions) ── */
    const UNIT_WORD = {livre: 'livres', sou: 'sous', denier: 'deniers', ecu: 'écus', franc: 'francs', ancien: 'anciens francs', euro: '€'};
    const UNIT_LABEL = {livre: N('livres'), sou: N(SENS('sous', 'sous')), denier: N('deniers'), ecu: N('écus'), franc: N('francs'), ancien: N('anciens francs'), centime: N('centimes'), euro: '€'};
    Z.sum = g => { const n = Number(g.value_amount); if (n > 0 && g.value_unit === 'centime') return `${n / 100} francs`; if (n > 0 && UNIT_WORD[g.value_unit]) return `${n} ${UNIT_WORD[g.value_unit]}`; return String(g.value_text || '').trim(); };
    Z.euros = (g, year) => { const y = Number(year), AU = window.LCNDA_AUTREFOIS; if (!(y >= 1600 && y <= 2030) || !AU?.readSum || !AU.worth) return null;
        try { const s = AU.readSum(Z.sum(g)); if (!s?.ok) return null; const w = AU.worth(s, y); return w && Number.isFinite(w.euros) && w.euros > 0 ? w.euros : null; } catch (_) { return null; } };
    Z.euroText = e => (e != null && window.LCNDA_AUTREFOIS ? String(window.LCNDA_AUTREFOIS.euroText(e)).replace(/^\s*≈\s*/, '') : ''); // « ≈ » est déjà dans la phrase
    Z.value = g => { const n = Number(g.value_amount); return [n > 0 ? `${n.toLocaleString(window.LCNDA_I18N?.locale?.() || 'fr-FR')} ${UNIT_LABEL[g.value_unit] ? i18n(UNIT_LABEL[g.value_unit]) : g.value_unit}`.trim() : '', g.value_text].filter(Boolean).join(' · '); };
    Z.convBtn = (sum, year) => (sum ? `<button type="button" class="button small secondary" data-l29h-conv="${esc(sum)}" data-y="${esc(year || '')}">${esc(i18n('🪙 Convertisseur d’autrefois ↗'))}</button>` : '');
    Z.srcNote = () => { const E = window.LCNDA_AUTREFOIS; return `<p class="h-l21-note h-l29h-src">${esc(i18n('Euros d’aujourd’hui : une estimation, pas un prix (🪙 Convertisseur d’autrefois de l’app).'))} ${E ? H().src(E.SOURCE_URL, E.SOURCE) : ''}</p>`; };
    Z.srcLine = () => { const E = window.LCNDA_AUTREFOIS; return i18n('Euros d’aujourd’hui : une estimation, pas un prix (🪙 Convertisseur d’autrefois de l’app).') + (E ? ` ${E.SOURCE} ↗ ${E.SOURCE_URL}` : ''); };
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-l29h-conv]'); if (!b) return; ext.autrefois?.open?.({tab: 'argent', value: b.dataset.l29hConv, year: Number(b.dataset.y) || undefined}); });
    /** les personnes d'un acte qu'on peut montrer (le serveur a déjà retiré les autres ; ici, l'arbre de la page le vérifie encore) */
    Z.actOk = (a, tr) => { const people = (a.people || []).filter(p => !p.id || H().safe(tr.byId.get(p.id))); if (!people.length) return null; if ((a.people || []).some(p => p.zone === 'main' && p.id && !H().safe(tr.byId.get(p.id)))) return null; return {...a, people}; };
    Z.when = a => [a.date_text || (a.year ? String(a.year) : ''), a.place, a.notary ? i18n('notaire : {n}', {n: a.notary}) : '', a.cote ? i18n('cote {c}', {c: a.cote}) : ''].filter(Boolean).join(' · ');
    Z.emptyActs = (T, icon, title, hint) => T.empty(title, {icon, hint, ...(Z.ro() ? {} : {action: {label: i18n('📜 Héritages des ancêtres'), attrs: 'data-h-open-list="successions" data-h-edit="0"'}})});
    Z.csv = rows => X.csv(rows);
    /** un graphique en barres (A4) : [{label, sub, v, txt}] */
    Z.bars = (title, rows, ink, note) => { const x = H().x, r = H().r, max = Math.max(...rows.map(b => b.v), 1); let s = `<text x="105" y="22" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(title)}</text>`;
        rows.slice(0, 18).forEach((b, i) => { const y = 36 + i * 13.5, w = Math.max(1, 110 * b.v / max);
            s += `<text x="15" y="${r(y + 4)}" font-size="3.4" font-weight="700">${x(H().wrap(b.label, 34)[0])}</text><text x="15" y="${r(y + 8.4)}" font-size="2.8" fill="#555">${x(b.sub || '')}</text>`;
            s += `<rect x="80" y="${r(y)}" width="${r(w)}" height="7" fill="${ink}"/><text x="${r(82 + w)}" y="${r(y + 5)}" font-size="3.2">${x(b.txt)}</text>`; });
        if (note) s += H().lines(15, 285, H().wrap(note, 120).slice(0, 2), 2.8, 1.3, 'fill="#555"');
        return H().a4(s); };

    /* ═════════ 🪙 27. Dots et contrats de mariage ═════════ */
    const COUPLE_RE = /époux|epoux|épouse|epouse|futur|future|mari\b|femme|conjoint|fiancé|fiance/i;
    Z.contract = (T, a) => { const couple = a.people.filter(p => p.zone === 'main' || COUPLE_RE.test(p.role)), list = (couple.length ? couple : a.people).slice(0, 2);
        const goods = a.goods.map(g => ({...g, eur: Z.euros(g, a.year)})), eur = goods.reduce((s, g) => s + (g.eur || 0), 0);
        return {a, names: list.map(p => p.name), couple: T.and(list.map(p => p.name)), goods, eur: eur > 0 ? eur : null}; };
    Z.goodLine = (g, today) => [g.label || i18n('Un bien'), Z.value(g), g.share_text, g.to?.length ? `→ ${g.to.join(', ')}` : '', today && g.eur ? i18n('≈ {x} d’aujourd’hui', {x: Z.euroText(g.eur)}) : ''].filter(Boolean).join(' — ');
    async function renderDots(host, T) {
        css(); const tr = await T.tree(), r = await Z.get(T, 'acts', {kind: 'contrat'}), acts = (r.rows || []).map(a => Z.actOk(a, tr)).filter(Boolean).map(a => Z.contract(T, a));
        const marc = tr.events.filter(e => e.tag === 'MARC' && e.f).map(e => { const f = tr.families.find(x => x.id === e.f), a = f && tr.byId.get(f.a), b = f && tr.byId.get(f.b); return f && H().safe(a) && H().safe(b) ? {e, a, b} : null; }).filter(Boolean);
        if (!acts.length && !marc.length) { host.innerHTML = Z.emptyActs(T, '🪙', i18n('Aucun contrat de mariage noté pour l’instant'), i18n('Listes → « 📜 Héritages des ancêtres » → ＋ un acte « Contrat de mariage » : les futurs époux, puis chaque bien apporté (la dot) avec sa valeur. Il apparaîtra ici, avec son équivalent d’aujourd’hui.')); return; }
        const ink = '#7a3b10';
        const pg = Z.page(host, T, {key: 'dots-contrats', intro: `<p class="h-l21-note">${esc(i18n('Les contrats de mariage de la famille : ce que chacun apportait (la dot, le trousseau, les terres…), ce que cela valait alors, et une idée en euros d’aujourd’hui. Seuls les ancêtres disparus y sont nommés.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('sort', [['date', i18n('Par date')], ['valeur', i18n('Les plus grosses dots d’abord')]], 'date')}</div>
                <label class="checkbox-line"><input type="checkbox" name="today" checked> ${esc(i18n('En euros d’aujourd’hui'))}</label>${Z.colorSlot('ink', i18n('La couleur'), ink)}`,
            draw: form => { const today = form.elements.today.checked, col = Z.color(form, 'ink', ink), sort = H().segVal(form, 'sort') || 'date';
                const list = sort === 'valeur' ? acts.slice().sort((a, b) => (b.eur || 0) - (a.eur || 0)) : acts.slice().sort((a, b) => (a.a.year || 9999) - (b.a.year || 9999));
                const ys = acts.map(c => c.a.year).filter(Boolean), withEur = list.filter(c => c.eur);
                const chart = today && withEur.length ? Z.bars(i18n('Les dots en euros d’aujourd’hui'), withEur.map(c => ({label: c.couple, sub: c.a.year ? String(c.a.year) : '', v: c.eur, txt: Z.euroText(c.eur)})), col, Z.srcLine()) : '';
                const html = `<p data-dc-sum><b>${esc(i18n('{n} contrat(s) de mariage', {n: String(acts.length)}))}</b>${ys.length ? ` · ${esc(i18n('de {a} à {b}', {a: String(Math.min(...ys)), b: String(Math.max(...ys))}))}` : ''}</p>
                    ${chart ? `<div class="h-l29h-wide" data-dc-chart>${chart}</div>` : ''}
                    <div class="h-l29h-cards" data-dc-list>${list.map(c => `<article class="h-l29h-card" data-dc-act="${c.a.id}"><h4>💍 ${esc(c.couple)}</h4><p class="h-l29h-muted">${esc(Z.when(c.a))}</p>
                        ${c.goods.length ? `<ul>${c.goods.map(g => `<li>${esc(Z.goodLine(g, false))}${today && g.eur ? ` <span class="h-l29h-today">${esc(i18n('≈ {x} d’aujourd’hui', {x: Z.euroText(g.eur)}))}</span>` : ''}</li>`).join('')}</ul>` : `<p class="h-l29h-muted">${esc(i18n('Aucun bien noté dans cet acte.'))}</p>`}
                        ${today && c.eur ? `<p><b>${esc(i18n('En tout : ≈ {x} d’aujourd’hui', {x: Z.euroText(c.eur)}))}</b></p>` : ''}${Z.convBtn(Z.sum(c.goods.find(g => g.eur) || {}), c.a.year)}</article>`).join('')}</div>
                    ${marc.length ? `<h3>${esc(i18n('Notés dans l’arbre'))}</h3><ul class="h-l29h-list" data-dc-marc>${marc.map(m => `<li>${esc(i18n('Contrat de mariage de {a} et {b}', {a: T.name(m.a), b: T.name(m.b)}))} — ${esc([T.on(m.e.d, m.e.y), m.e.place ? T.at(T.place(tr, m.e.place)) : '', m.e.what].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : ''}
                    ${today ? Z.srcNote() : ''}`;
                return {html, list, chart, today, col}; }});
        const title = () => i18n('Dots et contrats de mariage');
        const pages = () => { const r0 = pg.last; if (!r0) return []; const blocks = [];
            r0.list.forEach(c => { blocks.push({t: 'h', s: `${c.couple}${c.a.year ? ` (${c.a.year})` : ''}`}, {t: 'src', s: Z.when(c.a)}); c.goods.forEach(g => blocks.push({t: 'a', s: '• ' + Z.goodLine(g, r0.today)})); if (r0.today && c.eur) blocks.push({t: 'q', s: i18n('En tout : ≈ {x} d’aujourd’hui', {x: Z.euroText(c.eur)})}); });
            marc.forEach(m => blocks.push({t: 'p', s: `${i18n('Contrat de mariage de {a} et {b}', {a: T.name(m.a), b: T.name(m.b)})} — ${[T.on(m.e.d, m.e.y), m.e.what].filter(Boolean).join(' · ')}`}));
            if (r0.today) blocks.push({t: 'src', s: Z.srcLine()});
            return [...(r0.chart ? [r0.chart] : []), ...Y().textPages(title(), blocks, {ink: r0.col})]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }}, layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'dots-et-contrats.csv', make: () => Z.csv([[i18n('Couple'), i18n('Date'), i18n('Bien'), i18n('Valeur'), i18n('Euros d’aujourd’hui')], ...acts.flatMap(c => c.goods.map(g => [c.couple, c.a.date_text || c.a.year || '', g.label, Z.value(g), g.eur ? Math.round(g.eur) : '']))])}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'dots-contrats', group: 'memoire', icon: '🪙', title: 'Dots et contrats de mariage', desc: 'Ce que chacun apportait au mariage (la dot, le trousseau, les terres…), sa valeur d’alors et son équivalent en euros d’aujourd’hui, avec le 🪙 Convertisseur d’autrefois.', render: renderDots});
    ext.tresorRelated['dots-contrats'] = [[i18n('💍 Le carnet des anniversaires de mariage'), () => ext.tresors.open('noces-carnet')], [i18n('🖋 Les testaments de la famille'), () => ext.tresors.open('testaments')]];

    /* ═════════ 🖋 28. Les testaments de la famille ═════════ */
    Z.will = (T, tr, a) => { const main = a.people.filter(p => p.zone === 'main'), heirs = a.people.filter(p => p.zone === 'primary'), wit = a.people.filter(p => p.zone === 'secondary');
        const who = tr.byId.get(main[0]?.id), age = who?.by && a.year ? a.year - who.by : null, before = who?.dy && a.year ? who.dy - a.year : null;
        const facts = [age != null && age > 0 ? T.g(who, 'Il l’a écrit à {n} ans.', 'Elle l’a écrit à {n} ans.', {n: String(age)}) : '', before != null && before >= 0 ? (before === 0 ? T.g(who, 'Il est mort la même année.', 'Elle est morte la même année.') : T.g(who, 'Il est mort {n} an(s) plus tard.', 'Elle est morte {n} an(s) plus tard.', {n: String(before)})) : ''].filter(Boolean);
        const goods = a.goods.map(g => ({...g, eur: Z.euros(g, a.year)}));
        return {a, main, heirs, wit, who, age, facts, goods, by: T.and(main.map(p => p.name)) || a.people[0]?.name || ''}; };
    Z.bequest = (g, today) => [g.label || i18n('Un bien'), Z.value(g), g.share_text, g.to?.length ? i18n('à {list}', {list: g.to.join(', ')}) : g.to_all !== false ? i18n('à tous ses héritiers') : '', today && g.eur ? i18n('≈ {x} d’aujourd’hui', {x: Z.euroText(g.eur)}) : ''].filter(Boolean).join(' — ');
    async function renderWills(host, T) {
        css(); const tr = await T.tree(), r = await Z.get(T, 'acts', {kind: 'testament'}), wills = (r.rows || []).map(a => Z.actOk(a, tr)).filter(Boolean).map(a => Z.will(T, tr, a));
        const evs = tr.events.filter(e => ['WILL', 'PROB'].includes(e.tag) && e.p && H().safe(tr.byId.get(e.p)));
        if (!wills.length && !evs.length) { host.innerHTML = Z.emptyActs(T, '🖋', i18n('Aucun testament noté pour l’instant'), i18n('Listes → « 📜 Héritages des ancêtres » → ＋ un acte « Testament » : qui l’a écrit, pour qui, et ce qu’il laisse. Il apparaîtra ici.')); return; }
        const ink = '#2b2f6b';
        const pg = Z.page(host, T, {key: 'testaments', intro: `<p class="h-l21-note">${esc(i18n('Les testaments de la famille, du plus ancien au plus récent : qui l’a écrit, à quel âge, pour qui, et ce qu’il laissait (avec une idée en euros d’aujourd’hui). Seuls les ancêtres disparus y sont nommés ; les notes des actes ne sont pas reprises.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('sort', [['date', i18n('Par date')], ['nom', i18n('Par nom')]], 'date')}</div>
                <label class="checkbox-line"><input type="checkbox" name="today" checked> ${esc(i18n('En euros d’aujourd’hui'))}</label><label class="checkbox-line"><input type="checkbox" name="wit"> ${esc(i18n('Les témoins'))}</label>${Z.colorSlot('ink', i18n('La couleur'), ink)}`,
            draw: form => { const today = form.elements.today.checked, wit = form.elements.wit.checked, col = Z.color(form, 'ink', ink), sort = H().segVal(form, 'sort') || 'date';
                const list = wills.slice().sort(sort === 'nom' ? (a, b) => a.by.localeCompare(b.by, 'fr') : (a, b) => (a.a.year || 9999) - (b.a.year || 9999));
                const ages = wills.map(w => w.age).filter(n => n > 0), avg = ages.length ? Math.round(ages.reduce((s, n) => s + n, 0) / ages.length) : null;
                const html = `<p data-tm-sum><b>${esc(i18n('{n} testament(s)', {n: String(wills.length)}))}</b>${avg ? ` · ${esc(i18n('écrits en moyenne à {n} ans', {n: String(avg)}))}` : ''}</p>
                    <div class="h-l29h-cards" data-tm-list>${list.map(w => `<article class="h-l29h-card" data-tm-act="${w.a.id}"><h4>🖋 ${esc(i18n('Testament de {name}', {name: w.by}))}</h4><p class="h-l29h-muted">${esc(Z.when(w.a))}</p>
                        ${w.facts.length ? `<p>${esc(w.facts.join(' '))}</p>` : ''}
                        ${w.heirs.length ? `<p><b>${esc(i18n('Pour :'))}</b> ${esc(w.heirs.map(p => p.name + (p.role ? ` (${p.role})` : '')).join(', '))}</p>` : ''}
                        ${w.goods.length ? `<ul>${w.goods.map(g => `<li>${esc(Z.bequest(g, false))}${today && g.eur ? ` <span class="h-l29h-today">${esc(i18n('≈ {x} d’aujourd’hui', {x: Z.euroText(g.eur)}))}</span>` : ''}</li>`).join('')}</ul>` : ''}
                        ${wit && w.wit.length ? `<p class="h-l29h-muted">${esc(i18n('Témoins : {list}', {list: w.wit.map(p => p.name).join(', ')}))}</p>` : ''}${Z.convBtn(Z.sum(w.goods.find(g => g.eur) || {}), w.a.year)}</article>`).join('')}</div>
                    ${evs.length ? `<h3>${esc(i18n('Notés dans l’arbre'))}</h3><ul class="h-l29h-list" data-tm-ev>${evs.map(e => `<li>${esc(`${T.name(tr.byId.get(e.p))} — ${e.label}`)} ${esc([T.on(e.d, e.y), e.place ? T.at(T.place(tr, e.place)) : '', e.what].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : ''}
                    ${today ? Z.srcNote() : ''}`;
                return {html, list, today, wit, col}; }});
        const title = () => i18n('Les testaments de la famille');
        const pages = () => { const r0 = pg.last; if (!r0) return []; const blocks = [];
            r0.list.forEach(w => { blocks.push({t: 'h', s: i18n('Testament de {name}', {name: w.by})}, {t: 'src', s: Z.when(w.a)}); if (w.facts.length) blocks.push({t: 'p', s: w.facts.join(' ')});
                if (w.heirs.length) blocks.push({t: 'a', s: `${i18n('Pour :')} ${w.heirs.map(p => p.name + (p.role ? ` (${p.role})` : '')).join(', ')}`}); w.goods.forEach(g => blocks.push({t: 'a', s: '• ' + Z.bequest(g, r0.today)}));
                if (r0.wit && w.wit.length) blocks.push({t: 'src', s: i18n('Témoins : {list}', {list: w.wit.map(p => p.name).join(', ')})}); });
            evs.forEach(e => blocks.push({t: 'p', s: `${T.name(tr.byId.get(e.p))} — ${e.label} ${[T.on(e.d, e.y), e.what].filter(Boolean).join(' · ')}`}));
            if (r0.today) blocks.push({t: 'src', s: Z.srcLine()});
            return Y().textPages(title(), blocks, {ink: r0.col}); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }}, layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'testaments.csv', make: () => Z.csv([[i18n('Testament de'), i18n('Date'), i18n('Bien'), i18n('Pour'), i18n('Valeur'), i18n('Euros d’aujourd’hui')], ...wills.flatMap(w => (w.goods.length ? w.goods : [{}]).map(g => [w.by, w.a.date_text || w.a.year || '', g.label || '', (g.to || []).join(', '), g.label ? Z.value(g) : '', g.eur ? Math.round(g.eur) : '']))])}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'testaments', group: 'memoire', icon: '🖋', title: 'Les testaments de la famille', desc: 'Qui a écrit un testament, à quel âge, pour qui, et ce qu’il laissait, avec une idée en euros d’aujourd’hui. À imprimer.', render: renderWills});
    ext.tresorRelated.testaments = [[i18n('🪙 Dots et contrats de mariage'), () => ext.tresors.open('dots-contrats')], [i18n('📜 L’inventaire après décès illustré'), () => ext.tresors.open('inventaire-illustre')]];

    /* ═════════ 📚 29. La bibliothèque de la famille ═════════ */
    const myBooks = () => { try { const l = JSON.parse(localStorage.getItem(BOOKS_KEY) || '[]'); return Array.isArray(l) ? l.filter(b => b && b.t) : []; } catch (_) { return []; } };
    const setBooks = l => { try { localStorage.setItem(BOOKS_KEY, JSON.stringify(l.slice(0, 500))); } catch (_) {} };
    const FROM = {object: N('objet de famille'), inventory: N('inventaire après décès'), act: N('héritage'), mine: N('ajouté à la main')};
    Z.shelf = (books, {wood = '#8b5a2b', title = ''} = {}) => { const x = H().x, r = H().r, pages = [], pal = ['#7a1f2b', '#1f4e7a', '#2f6b3a', '#6b4e00', '#4b2f6b', '#7a4a1f', '#2b5f5f', '#5a5a5a'];
        let s = '', row = 0, cx = 18;
        const shelfY = k => 34 + k * 58, start = () => { s = `<text x="148.5" y="20" text-anchor="middle" font-size="8" font-weight="700">${x(title)}</text>`; for (let k = 0; k < 3; k++) s += `<rect x="12" y="${shelfY(k) + 46}" width="273" height="5" fill="${wood}" stroke="#111" stroke-width="0.4"/>`; row = 0; cx = 18; };
        start();
        books.forEach((b, i) => { const t = b.title || '', w = Math.max(9, Math.min(17, 7 + t.length * 0.22)), h = 38 + ((i * 37) % 9); if (cx + w > 280) { row++; cx = 18; if (row > 2) { pages.push(H().a4(s, true)); start(); } }
            const y0 = shelfY(row) + 46 - h, col = pal[(i * 5 + t.length) % pal.length], n = Math.max(6, Math.floor((h - 6) / 1.75));
            s += `<g data-bk="${i}"><rect x="${r(cx)}" y="${r(y0)}" width="${r(w - 1)}" height="${h}" fill="${col}" stroke="#111" stroke-width="0.4"/><line x1="${r(cx)}" y1="${r(y0 + 4)}" x2="${r(cx + w - 1)}" y2="${r(y0 + 4)}" stroke="#e9d9a6" stroke-width="0.5"/>`;
            s += `<text transform="translate(${r(cx + (w - 1) / 2 + 1.1)} ${r(y0 + h - 3)}) rotate(-90)" font-size="3" fill="#fff8e0">${x(t.length > n ? t.slice(0, n - 1) + '…' : t)}</text>${b.year ? `<text x="${r(cx + (w - 1) / 2)}" y="${r(y0 + 3)}" text-anchor="middle" font-size="1.9" fill="#fff8e0">${b.year}</text>` : ''}</g>`;
            cx += w; });
        pages.push(H().a4(s, true)); return pages; };
    async function renderBooks(host, T) {
        css(); const tr = await T.tree(), r = await Z.get(T, 'books'), ro = Z.ro();
        const fromDb = (r.rows || []).filter(b => !b.who || H().safe(tr.byId.get(b.who))).map(b => ({...b, whoName: b.who ? T.name(tr.byId.get(b.who)) : ''}));
        const all = () => [...fromDb, ...(Z.kiosk() ? [] : myBooks().map(b => ({from: 'mine', title: b.t, author: b.a || '', year: Number(b.y) || null, whoName: b.w || '', detail: b.n || '', id: b.id})))];
        const pg = Z.page(host, T, {key: 'bibliotheque-famille', intro: `<p class="h-l21-note">${esc(i18n('Les livres de la famille sur une étagère : ceux des objets de famille, ceux qu’on trouve dans les inventaires après décès et les héritages, et ceux que tu ajoutes ici (le livre de cuisine de Mamie, le dictionnaire de l’école…). Les livres ajoutés restent sur cet ordinateur.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Voir'))}</span>${H().seg('view', [['etagere', i18n('L’étagère')], ['liste', i18n('La liste')]], 'etagere')}</div>
                <div><span class="pk-lab">${esc(i18n('L’ordre'))}</span>${H().seg('sort', [['annee', i18n('Par année')], ['titre', i18n('Par titre')]], 'annee')}</div>${Z.colorSlot('wood', i18n('Le bois de l’étagère'), '#8b5a2b')}`,
            draw: form => { const wood = Z.color(form, 'wood', '#8b5a2b'), view = H().segVal(form, 'view') || 'etagere', sort = H().segVal(form, 'sort') || 'annee';
                const books = all().sort(sort === 'titre' ? (a, b) => a.title.localeCompare(b.title, 'fr') : (a, b) => (a.year || 9999) - (b.year || 9999));
                const add = ro ? '' : `<div class="h-l29h-add h-tr-noprint" data-bk-add><label>${esc(i18n('Titre du livre'))}<input data-bk="t" maxlength="120"></label><label>${esc(i18n('Auteur'))}<input data-bk="a" maxlength="80"></label>
                    <label>${esc(i18n('Année'))}<input data-bk="y" inputmode="numeric" maxlength="4"></label><label>${esc(i18n('À qui il était'))}<input data-bk="w" maxlength="60"></label><label>${esc(i18n('Un mot'))}<input data-bk="n" maxlength="160"></label>
                    <button type="button" class="button" data-bk-save>${esc(i18n('＋ Ajouter ce livre'))}</button></div>`;
                const line = b => [b.author, b.year, b.whoName ? i18n('à {who}', {who: b.whoName}) : '', i18n(FROM[b.from] || FROM.mine), b.detail].filter(Boolean).join(' · ');
                if (!books.length) return {html: `${T.empty(i18n('Aucun livre pour l’instant'), {icon: '📚', hint: i18n('Ajoute un livre ci-dessous, ou un objet de famille « livre » (Listes → Objets de famille), ou un inventaire après décès avec ses livres.')})}${add}`, books, wood, pages: []};
                const pages = Z.shelf(books, {wood, title: i18n('La bibliothèque de la famille')});
                const html = `<p data-bk-sum><b>${esc(i18n('{n} livre(s)', {n: String(books.length)}))}</b></p>${view === 'etagere' ? `<div class="h-l29h-wide" data-bk-shelf>${pages[0]}</div>${pages.length > 1 ? `<p class="h-l29h-muted">${esc(i18n('Et {n} étagère(s) de plus à l’impression.', {n: String(pages.length - 1)}))}</p>` : ''}` : ''}
                    <ol class="h-l29h-list" data-bk-list>${books.map(b => `<li><b>${esc(b.title)}</b> <span class="h-l29h-muted">${esc(line(b))}</span>${b.from === 'mine' && !ro ? ` <button type="button" class="button small secondary" data-bk-del="${esc(b.id)}" aria-label="${esc(i18n('Retirer ce livre'))}">🗑</button>` : ''}</li>`).join('')}</ol>${add}`;
                return {html, books, pages, line, after: out => {
                    out.querySelector('[data-bk-save]')?.addEventListener('click', () => { const v = k => String(out.querySelector(`[data-bk="${k}"]`)?.value || '').trim(); if (!v('t')) { window.LCNDA_UI?.fail?.(out.querySelector('[data-bk="t"]'), i18n('Écris le titre du livre.')); return; }
                        const l = myBooks(); l.push({id: 'b' + Date.now().toString(36), t: v('t').slice(0, 120), a: v('a').slice(0, 80), y: (v('y').match(/\d{3,4}/) || [''])[0], w: v('w').slice(0, 60), n: v('n').slice(0, 160)}); setBooks(l); pg.redraw(); T.toast(i18n('Livre ajouté.'), 'success'); });
                    out.querySelectorAll('[data-bk-del]').forEach(b => b.addEventListener('click', () => { const l = myBooks(), i = l.findIndex(x => x.id === b.dataset.bkDel); if (i < 0) return; const [gone] = l.splice(i, 1); setBooks(l); pg.redraw();
                        const msg = i18n('« {title} » retiré.', {title: gone.t}); if (A().undoToast) A().undoToast(msg, {undo: () => { const m = myBooks(); m.splice(i, 0, gone); setBooks(m); pg.redraw(); }}); else T.toast(msg); })); }}; }});
        const title = () => i18n('La bibliothèque de la famille');
        const pages = () => { const r0 = pg.last; if (!r0?.books?.length) return []; return [...r0.pages, ...Y().textPages(title(), r0.books.map(b => ({t: 'a', s: `• ${b.title} — ${r0.line(b)}`})))]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }}, layout: () => Z.layout(T, title(), pg.last?.pages?.[0], true),
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'bibliotheque-de-la-famille.csv', make: () => Z.csv([[i18n('Titre du livre'), i18n('Auteur'), i18n('Année'), i18n('À qui il était'), i18n('D’où il vient')], ...(pg.last?.books || []).map(b => [b.title, b.author || '', b.year || '', b.whoName, i18n(FROM[b.from] || FROM.mine)])])}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'bibliotheque-famille', group: 'memoire', icon: '📚', title: 'La bibliothèque de la famille', desc: 'Les livres de la famille sur une étagère dessinée : objets de famille, livres des inventaires et des héritages, et ceux que tu ajoutes. À imprimer.', render: renderBooks});
    ext.tresorRelated['bibliotheque-famille'] = [[i18n('📜 L’inventaire après décès illustré'), () => ext.tresors.open('inventaire-illustre')]];

    /* ═════════ 📷 30. Les maisons natales à photographier ═════════ */
    /** les maisons natales de la lignée : [{pl, lat, lng, houses: [{p, gen, addr}]}], dans l'ordre d'une tournée (le plus proche d'abord) */
    Z.birthStops = (T, tr, root, gens, homes) => { const byPid = new Map(); (homes || []).forEach(h => { if (!byPid.has(h.pid)) byPid.set(h.pid, []); byPid.get(h.pid).push(h); });
        const addr = p => { const l = byPid.get(p.id) || []; return (l.find(h => h.tag === 'BIRT' && h.address) || l.find(h => h.address && h.year && p.by && h.year >= p.by && h.year <= p.by + 6 && (!p.bplace || h.place_id === p.bplace)) || {}).address || ''; };
        const stops = new Map(); [{id: root.id, gen: 0}, ...T.ancestors(tr, root.id, gens)].forEach(a => { const p = tr.byId.get(a.id); if (!H().safe(p) || !p.bplace) return;
            const pl = tr.places[p.bplace]; if (!stops.has(p.bplace)) stops.set(p.bplace, {id: p.bplace, name: pl?.name || '', lat: pl?.lat, lng: pl?.lng, houses: []}); stops.get(p.bplace).houses.push({p, gen: a.gen, addr: addr(p)}); });
        const all = [...stops.values()], geo = all.filter(s => Number.isFinite(s.lat) && Number.isFinite(s.lng)), rest = all.filter(s => !geo.includes(s)), out = [];
        let cur = geo.slice().sort((a, b) => Math.min(...a.houses.map(h => h.gen)) - Math.min(...b.houses.map(h => h.gen)))[0];
        while (cur) { const prev = out[out.length - 1]; out.push({...cur, km: prev ? Math.round(X.km(prev, cur)) : 0}); geo.splice(geo.indexOf(cur), 1); cur = geo.slice().sort((a, b) => X.km(out[out.length - 1], a) - X.km(out[out.length - 1], b))[0]; }
        rest.forEach(s => out.push({...s, km: null})); return out; };
    async function renderBirthHouses(host, T) {
        css(); const tr = await T.tree(), st = Z.start(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '📷'}); return; }
        const homes = (await T.api('tresor22', {what: 'homes'}).catch(() => ({}))).rows || [], ro = Z.ro();
        const doneSet = () => new Set((Z.pref('maisons-natales').done || []).map(Number));
        const pg = Z.page(host, T, {key: 'maisons-natales', intro: `<p class="h-l21-note">${esc(i18n('Les maisons où sont nés les ancêtres, à aller photographier : le village, l’adresse quand elle est notée, et une tournée qui va du plus proche au plus proche. Coche chaque maison photographiée ; la feuille imprimée a une case pour coller la photo.'))}</p>`,
            controls: `${Z.whoSel(T, tr, st.id, i18n('Les ancêtres de'))}<div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['3', '3'], ['4', '4'], ['5', '5'], ['6', '6']], '4')}</div>
                <label class="checkbox-line"><input type="checkbox" name="todo"> ${esc(i18n('Seulement celles qui restent à photographier'))}</label>`,
            draw: form => { const root = Z.who(form, tr, st), gens = Number(H().segVal(form, 'gens')) || 4, done = doneSet(), todo = form.elements.todo.checked;
                const stops = Z.birthStops(T, tr, root, gens, homes).map(s => ({...s, houses: s.houses.filter(h => !todo || !done.has(h.p.id))})).filter(s => s.houses.length);
                if (!stops.length) return {html: T.empty(i18n('Aucun lieu de naissance connu pour ces ancêtres.'), {icon: '📷'}), stops};
                const n = stops.reduce((s, x) => s + x.houses.length, 0), nd = stops.reduce((s, x) => s + x.houses.filter(h => done.has(h.p.id)).length, 0), km = stops.reduce((s, x) => s + (x.km || 0), 0);
                const map = H().mapSvg(stops.map(s => ({lat: s.lat, lng: s.lng, label: s.name})), {lines: true});
                const born = h => [T.g(h.p, 'né {when}', 'née {when}', {when: T.on(h.p.bd, h.p.by)}), h.addr || i18n('adresse inconnue : cherche dans les recensements')].filter(Boolean).join(' · ');
                const html = `<p data-mn-sum><b>${esc(i18n('{n} maison(s) dans {v} village(s)', {n: String(n), v: String(stops.length)}))}</b> · ${esc(i18n('{d} photographiée(s)', {d: String(nd)}))}${km ? ` · ${esc(i18n('environ {km} km de tournée', {km: String(km)}))}` : ''}</p>
                    ${map ? `<div class="h-l29h-wide" data-mn-map>${map}</div>` : ''}
                    <ol class="h-l29h-list" data-mn-list>${stops.map(s => `<li><b>${esc(s.name || i18n('Lieu sans nom'))}</b>${s.km ? ` <span class="h-l29h-muted">(${esc(i18n('{km} km depuis l’étape d’avant', {km: String(s.km)}))})</span>` : s.km == null ? ` <span class="h-l29h-muted">(${esc(i18n('sans coordonnées'))})</span>` : ''}
                        <ul>${s.houses.map(h => `<li><label class="checkbox-line"><input type="checkbox" data-mn-done="${h.p.id}" ${done.has(h.p.id) ? 'checked' : ''} ${ro ? 'disabled' : ''}> <span class="${done.has(h.p.id) ? 'h-l29h-done' : ''}">${esc(T.name(h.p))}</span></label> <span class="h-l29h-muted">${esc(born(h))}</span></li>`).join('')}</ul></li>`).join('')}</ol>`;
                return {html, stops, map, born, after: out => out.querySelectorAll('[data-mn-done]').forEach(c => c.addEventListener('change', () => { if (ro) return; const d = doneSet(), id = Number(c.dataset.mnDone); if (c.checked) d.add(id); else d.delete(id); Z.setPref('maisons-natales', {...Z.pref('maisons-natales'), done: [...d]}); pg.redraw(); }))}; }});
        const title = () => i18n('Les maisons natales à photographier');
        const pages = () => { const r0 = pg.last; if (!r0?.stops?.length) return []; const x = H().x, r = H().r, out = []; let s = `<text x="105" y="20" text-anchor="middle" font-size="7.5" font-weight="700">${x(title())}</text>`;
            if (r0.map) s += `<svg x="15" y="28" width="180" height="114" viewBox="0 0 600 380">${r0.map.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}</svg>`;
            let y = r0.map ? 152 : 34; r0.stops.forEach((st0, i) => { if (y > 280) return; s += `<text x="15" y="${r(y)}" font-size="3.8">${x(`${i + 1}. ${st0.name}${st0.km ? ` (+ ${st0.km} km)` : ''} — ${st0.houses.map(h => T.name(h.p)).join(', ')}`.slice(0, 110))}</text>`; y += 6; });
            out.push(H().a4(s)); s = ''; let k = 0;
            r0.stops.forEach((st0, i) => st0.houses.forEach(h => { const col = k % 2, row = Math.floor(k / 2) % 3, x0 = 12 + col * 96, y0 = 14 + row * 92;
                s += `<rect x="${x0}" y="${y0}" width="90" height="86" fill="#fff" stroke="#111" stroke-width="0.5"/><rect x="${x0 + 5}" y="${y0 + 5}" width="80" height="48" fill="#f4f1ea" stroke="#777" stroke-width="0.4" stroke-dasharray="2 1.4"/><text x="${x0 + 45}" y="${y0 + 31}" text-anchor="middle" font-size="3.6" fill="#777">${x(i18n('Colle la photo ici'))}</text>`;
                s += `<text x="${x0 + 5}" y="${y0 + 59}" font-size="4" font-weight="700">${x(H().wrap(`${i + 1}. ${T.name(h.p)}`, 40)[0])}</text>` + H().lines(x0 + 5, y0 + 64.5, H().wrap(`${st0.name} — ${r0.born(h)}`, 50).slice(0, 3), 3, 1.3, 'fill="#333"');
                s += `<text x="${x0 + 5}" y="${y0 + 82}" font-size="3.2">${x(i18n('☐ Photographiée le …………………'))}</text>`;
                k++; if (k % 6 === 0) { out.push(H().a4(s)); s = ''; } }));
            if (s) out.push(H().a4(s)); return out; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }}, layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'maisons-natales.csv', make: () => Z.csv([[i18n('Étape'), i18n('Village'), 'km', i18n('Personne'), i18n('Année'), i18n('Adresse'), 'lat', 'lng'], ...(pg.last?.stops || []).flatMap((s, i) => s.houses.map(h => [i + 1, s.name, s.km ?? '', T.name(h.p), h.p.by || '', h.addr, s.lat ?? '', s.lng ?? '']))])}],
            media: Z.ro() ? null : true});
    }
    F.push({key: 'maisons-natales', group: 'lieux', icon: '📷', title: 'Les maisons natales à photographier', desc: 'Les maisons où sont nés les ancêtres : villages, adresses, une tournée du plus proche au plus proche, une case pour coller chaque photo et cocher celles déjà faites.', render: renderBirthHouses});
    ext.tresorRelated['maisons-natales'] = [[i18n('📸 Refaire une vieille photo aujourd’hui'), () => ext.tresors.open('refaire-photo')], [i18n('🏡 Les maisons dans le temps'), () => ext.tresors.open('maisons')]];

    /* ═════════ 🏘️ 31. Le village d'origine en chiffres ═════════ */
    Z.villages = (T, tr) => { const m = new Map(); tr.people.filter(p => H().safe(p) && p.bplace).forEach(p => m.set(p.bplace, (m.get(p.bplace) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({id, n, name: T.place(tr, id)})).filter(v => v.name); };
    Z.villageFamily = (T, tr, ids) => { const ok = H().safe, born = tr.people.filter(p => ok(p) && ids.has(p.bplace)), dead = tr.people.filter(p => ok(p) && ids.has(p.dplace));
        const wed = tr.families.filter(f => ids.has(f.mplace) && ok(tr.byId.get(f.a)) && ok(tr.byId.get(f.b))), ys = [...born.map(p => p.by), ...dead.map(p => p.dy), ...wed.map(f => f.my)].filter(Boolean);
        const top = l => { const c = new Map(); l.filter(Boolean).forEach(v => c.set(v, (c.get(v) || 0) + 1)); return [...c].sort((a, b) => b[1] - a[1]).slice(0, 3); };
        return {born: born.length, dead: dead.length, wed: wed.length, people: new Set([...born, ...dead].map(p => p.id)).size, y1: ys.length ? Math.min(...ys) : null, y2: ys.length ? Math.max(...ys) : null,
            names: top([...born, ...dead].map(p => String(p.last || '').toUpperCase())), jobs: top([...born, ...dead].map(p => p.occ))}; };
    async function renderVillage(host, T) {
        css(); const tr = await T.tree(), vs = Z.villages(T, tr);
        if (!vs.length) { host.innerHTML = T.empty(i18n('Aucun village de naissance connu chez les ancêtres disparus.'), {icon: '🏘️'}); return; }
        const memo = new Map(), get = id => { if (!memo.has(id)) memo.set(id, Z.get(T, 'village', {place_id: id})); return memo.get(id); }, ink0 = '#1f4e7a';
        const pg = Z.page(host, T, {key: 'village-chiffres', intro: `<p class="h-l21-note">${esc(i18n('Le village d’où vient la famille, en chiffres : sa population d’hier et d’aujourd’hui (notée dans la 🏘️ Fiche d’un village, avec sa source), et ce que l’arbre y compte — naissances, mariages, décès, noms et métiers. Une affiche à imprimer.'))}</p>`,
            controls: `<label>${esc(i18n('Le village'))}<select name="place">${vs.slice(0, 40).map(v => `<option value="${v.id}">${esc(v.name)} (${v.n})</option>`).join('')}</select></label>${Z.colorSlot('ink', i18n('La couleur'), ink0)}`,
            draw: async form => { const id = Number(form.elements.place.value) || vs[0].id, v = await get(id), ink = Z.color(form, 'ink', ink0), ids = new Set((v.place_ids?.length ? v.place_ids : [id]).map(Number));
                const name = v.name || T.place(tr, id), fam = Z.villageFamily(T, tr, ids), pops = v.populations || [], first = pops[0], last = pops[pops.length - 1], now = v.current || (last && last[0] >= yearNow() - 15 ? last[1] : 0);
                const peak = pops.slice().sort((a, b) => b[1] - a[1])[0], ch = first && now ? Math.round((now - first[1]) / first[1] * 100) : null;
                const nums = [[i18n('Hier'), first ? String(first[1]) : '?', first ? i18n('habitants en {y}', {y: String(first[0])}) : i18n('population d’autrefois : à noter')],
                    [i18n('Le plus peuplé'), peak ? String(peak[1]) : '?', peak ? i18n('habitants en {y}', {y: String(peak[0])}) : ''],
                    [i18n('Aujourd’hui'), now ? String(now) : '?', now ? (ch != null ? i18n('habitants ({c} % depuis {y})', {c: (ch > 0 ? '+' : '') + ch, y: String(first[0])}) : i18n('habitants')) : i18n('population d’aujourd’hui : à noter')],
                    [i18n('Naissances dans l’arbre'), String(fam.born), fam.y1 ? i18n('de {a} à {b}', {a: String(fam.y1), b: String(fam.y2)}) : ''], [i18n('Mariages dans l’arbre'), String(fam.wed), ''], [i18n('Décès dans l’arbre'), String(fam.dead), '']];
                const extra = [fam.names.length ? i18n('Les noms de la famille ici : {list}', {list: fam.names.map(([n, c]) => `${n} (${c})`).join(', ')}) : '', fam.jobs.length ? i18n('Les métiers : {list}', {list: fam.jobs.map(([n, c]) => `${n} (${c})`).join(', ')}) : '', fam.y1 && fam.y2 > fam.y1 ? i18n('La famille y est restée au moins {n} ans.', {n: String(fam.y2 - fam.y1)}) : ''].filter(Boolean);
                const src = [v.population_source ? i18n('Populations : {src}', {src: v.population_source}) : '', v.insee ? `INSEE ↗ https://www.insee.fr/fr/statistiques/1405599?geo=COM-${v.insee}` : ''].filter(Boolean);
                const x = H().x, r = H().r; let s = `<rect x="8" y="8" width="194" height="281" fill="none" stroke="${ink}" stroke-width="1.2"/><text x="105" y="28" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}">${x(i18n('{v} en chiffres', {v: name}))}</text><text x="105" y="36" text-anchor="middle" font-size="4" fill="#555">${x(v.county || '')}</text>`;
                nums.forEach(([l, n, sub], i) => { const cx = 15 + (i % 3) * 61, cy = 46 + Math.floor(i / 3) * 44; s += `<rect x="${cx}" y="${cy}" width="57" height="38" fill="#fff" stroke="${ink}" stroke-width="0.6"/><text x="${cx + 28.5}" y="${cy + 8}" text-anchor="middle" font-size="3.6" font-weight="700">${x(l)}</text><text x="${cx + 28.5}" y="${cy + 22}" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}">${x(n)}</text>${H().lines(r(cx + 28.5), r(cy + 29), H().wrap(sub, 28).slice(0, 2), 2.8, 1.25, 'text-anchor="middle" fill="#555"')}`; });
                if (pops.length > 1) { const pl = pops.slice(-24), mx = Math.max(...pl.map(p => p[1])), bw = 170 / pl.length; s += `<text x="20" y="150" font-size="4" font-weight="700">${x(i18n('La population au fil des recensements'))}</text>`;
                    pl.forEach(([yy, n], i) => { const h = 70 * n / mx, bx = 20 + i * bw; s += `<rect x="${r(bx)}" y="${r(228 - h)}" width="${r(bw * 0.8)}" height="${r(h)}" fill="${ink}"/><text transform="translate(${r(bx + bw * 0.55)} ${r(232)}) rotate(-60)" text-anchor="end" font-size="2.4">${yy}</text>`; }); }
                s += H().lines(20, 252, extra.flatMap(t => H().wrap(t, 88)).slice(0, 5), 3.4, 1.35) + H().lines(20, 280, src.flatMap(t => H().wrap(t, 110)).slice(0, 2), 2.5, 1.3, 'fill="#555"');
                const poster = H().a4(s);
                const html = `<div class="h-l29h-nums" data-vc-nums>${nums.map(([l, n, sub]) => `<div class="h-l29h-num"><span>${esc(l)}</span><b>${esc(n)}</b><small class="h-l29h-muted">${esc(sub)}</small></div>`).join('')}</div>
                    ${extra.length ? `<ul class="h-l29h-list" data-vc-extra>${extra.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
                    ${!pops.length ? `<p class="h-l21-note" data-vc-nopop>${esc(i18n('Aucune population notée pour ce village : ouvre sa 🏘️ Fiche d’un village et note les recensements (avec leur source).'))}</p>` : ''}
                    <div class="h-l29h-row h-tr-noprint">${v.key ? `<button type="button" class="button small secondary" data-vc-open="${esc(v.key)}">${esc(i18n('🏘️ Ouvrir la fiche du village'))}</button>` : ''}${v.insee ? H().src(`https://www.insee.fr/fr/statistiques/1405599?geo=COM-${v.insee}`, i18n('Le village aujourd’hui (INSEE)')) : ''}${v.population_source ? ` <span class="h-l29h-muted">${esc(i18n('Populations : {src}', {src: v.population_source}))}</span>` : ''}</div>
                    ${Z.sheets([poster])}`;
                return {html, poster, name, after: out => out.querySelector('[data-vc-open]')?.addEventListener('click', e => { const st = A().state; if (!st) return; st.hVillage = e.currentTarget.dataset.vcOpen; st.listType = 'villages'; A().setModule?.('listes'); })}; }});
        const title = () => i18n('{v} en chiffres', {v: pg.last?.name || ''});
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (pg.last?.poster) H().print(title(), [pg.last.poster]); }}, layout: () => Z.layout(T, title(), pg.last?.poster),
            exports: [{icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'village-en-chiffres.png', make: async () => (pg.last?.poster ? T.svgPng(pg.last.poster, 2000) : null)}], media: Z.ro() ? null : true});
    }
    F.push({key: 'village-chiffres', group: 'lieux', icon: '🏘️', title: 'Le village d’origine en chiffres', desc: 'Hier et aujourd’hui : la population du village (avec sa source), et ce que l’arbre y compte — naissances, mariages, décès, noms, métiers. Une affiche à imprimer.', render: renderVillage});
    ext.tresorRelated['village-chiffres'] = [[i18n('🔢 Notre famille en chiffres'), () => ext.tresors.open('famille-chiffres')], [i18n('🧭 Le carnet d’explorateur du village d’origine'), () => ext.tresors.open('carnet-explorateur')]];

    /* ═════════ 🕵 Les objets et leur date d'apparition (l'intrus d'époque, le livre « 80 ans », le discours) ═════════
       des dates « vers » : l'apparition dans la vie de tous les jours en France, arrondie (ordre de grandeur, pas une date d'invention) */
    const OBJ = [['🕯️', N('la bougie'), 0, 'm'], ['🕰️', N('l’horloge'), 0, 'm'], ['🧺', N('le panier'), 0, 'b'], ['🪣', N('le seau'), 0, 'b'], ['🐓', N('la poule'), 0, 'r'], ['🐴', N('le cheval'), 0, 'r'], ['🐄', N('la vache'), 0, 'r'],
        ['🪑', N('la chaise'), 0, 'm'], ['🍞', N('le pain'), 0, 'm'], ['🫖', N('la théière'), 0, 'm'], ['🧵', N('le fil à coudre'), 0, 'm'], ['🧹', N('le balai'), 0, 'b'], ['🛞', N('la roue de charrette'), 0, 'r'], ['🌾', N('la gerbe de blé'), 0, 'r'], ['⛲', N('la fontaine'), 0, 'r'], ['🏮', N('la lanterne'), 0, 'b'],
        ['📷', N('l’appareil photo'), 1890, 'b'], ['🚲', N('la bicyclette'), 1880, 'r'], ['💡', N('l’ampoule électrique'), 1900, 'm'], ['☎️', N('le téléphone'), 1910, 'm'], ['🚗', N('l’automobile'), 1905, 'r'], ['🏍️', N('la moto'), 1910, 'r'], ['✈️', N('l’avion'), 1910, 'r'],
        ['🧸', N('l’ours en peluche'), 1905, 'm'], ['⌚', N('la montre-bracelet'), 1915, 'b'], ['🚜', N('le tracteur'), 1925, 'r'], ['🚦', N('le feu tricolore'), 1925, 'r'], ['📻', N('la radio'), 1925, 'm'], ['🚌', N('l’autobus'), 1910, 'r'], ['🔦', N('la lampe de poche'), 1910, 'b'],
        ['🚁', N('l’hélicoptère'), 1950, 'r'], ['📺', N('la télévision'), 1955, 'm'], ['🎸', N('la guitare électrique'), 1955, 'm'], ['🛹', N('la planche à roulettes'), 1975, 'r'], ['🛰️', N('le satellite'), 1960, 'r'], ['🎮', N('la console de jeux'), 1980, 'm'], ['📼', N('la cassette vidéo'), 1980, 'm'],
        ['🖥️', N('l’ordinateur'), 1985, 'm'], ['💿', N('le disque compact'), 1985, 'm'], ['💻', N('l’ordinateur portable'), 1995, 'm'], ['📱', N('le téléphone portable'), 2005, 'b'], ['🎧', N('le casque audio sans fil'), 2010, 'b'], ['🛴', N('la trottinette électrique'), 2017, 'r']];
    Z.OBJ = OBJ.map(([e, l, y, w]) => ({e, l, y, w}));
    Z.news = (y1, y2) => Z.OBJ.filter(o => o.y >= y1 && o.y <= y2);

    /* ═════════ 🎂 32. Le livre « 80 ans de vie » ═════════ */
    const JT_CATS = 'invention,découverte,société,hiver,épidémie,crise,monde'; // ni religion, ni politique
    const POLITICS = /élection|président|ministre|parti |député|sénat|religio|pape|église|concordat|laïcit/i;
    Z.decadeFacts = (T, tr, p, kin, y1, y2) => { const out = [], name = q => T.name(q.q);
        kin.forEach(k => { const q = k.q; if (q.by && q.by >= y1 && q.by <= y2 && q.by > (p.by || 0)) out.push({y: q.by, s: i18n('Naissance de {name} ({rel})', {name: name(k), rel: k.rel})});
            if (q.dy && q.dy >= y1 && q.dy <= y2 && q.dy >= (p.by || 0)) out.push({y: q.dy, s: i18n('Décès de {name} ({rel})', {name: name(k), rel: k.rel})}); });
        (tr.fams.get(p.id) || []).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (f.my >= y1 && f.my <= y2) out.push({y: f.my, s: H().safe(o) ? i18n('Mariage avec {name}', {name: T.name(o)}) : i18n('Mariage')}); });
        return out.sort((a, b) => a.y - b.y); };
    async function renderEighty(host, T) {
        css(); const tr = await T.tree(), hasBy = p => !!p.by, st = Z.start(T, tr, hasBy);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut une personne avec une année de naissance.'), {icon: '🎂'}); return; }
        const world = new Map(), getWorld = (p, a, b) => { const k = `${p.id}:${a}:${b}`; if (!world.has(k)) world.set(k, T.api('world_around', {id: p.id, from: a, to: b, level: 1, cats: JT_CATS}).then(r => (r?.events || []).filter(e => !POLITICS.test(`${e.title} ${e.desc}`))).catch(() => [])); return world.get(k); };
        const ink0 = '#8a1c3b';
        const pg = Z.page(host, T, {key: 'livre-80-ans', intro: `<p class="h-l21-note">${esc(i18n('Un livre pour un grand anniversaire : une page par tranche de dix ans, avec ce qui arrivait dans la famille, en France et dans le monde (chaque fait a sa source ↗), les nouveautés de ces années-là, et des lignes pour les souvenirs des invités. La personne fêtée n’y est nommée que par le prénom que tu tapes.'))}</p>`,
            controls: `${Z.whoSel(T, tr, st.id, i18n('Pour qui'), hasBy)}${Z.nameField()}<div><span class="pk-lab">${esc(i18n('L’âge fêté'))}</span>${H().seg('age', [['60', '60'], ['70', '70'], ['80', '80'], ['90', '90'], ['100', '100']], '80')}</div>
                <label class="checkbox-line"><input type="checkbox" name="world" checked> ${esc(i18n('En France et dans le monde'))}</label><label class="checkbox-line"><input type="checkbox" name="lines" checked> ${esc(i18n('Des lignes pour les souvenirs'))}</label>${Z.colorSlot('ink', i18n('La couleur'), ink0)}`,
            draw: async form => { const p = Z.who(form, tr, st), age = Number(H().segVal(form, 'age')) || 80, who = Z.fete(form, p), ink = Z.color(form, 'ink', ink0), withW = form.elements.world.checked, lines = form.elements.lines.checked;
                if (!p.by) return {html: T.empty(i18n('Il faut une personne avec une année de naissance.'), {icon: '🎂'}), pages: []};
                const y0 = p.by, y9 = y0 + age, kin = Z.kin(T, tr, p), w = withW ? await getWorld(p, y0, Math.min(y9, yearNow())) : [], x = H().x, srcs = [];
                let c = `<rect x="10" y="10" width="190" height="277" fill="#fffaf3" stroke="${ink}" stroke-width="1.6"/><rect x="15" y="15" width="180" height="267" fill="none" stroke="${ink}" stroke-width="0.5"/>`;
                c += `<text x="105" y="120" text-anchor="middle" font-size="62" font-weight="800" fill="${ink}">${age}</text><text x="105" y="140" text-anchor="middle" font-size="12" font-weight="700">${x(i18n('ans de vie'))}</text>`;
                c += H().lines(105, 168, H().wrap(who, 22).slice(0, 2), 11, 1.15, `text-anchor="middle" font-style="italic" fill="${ink}"`) + `<text x="105" y="200" text-anchor="middle" font-size="6">${y0} – ${y9}</text>`;
                const pages = [H().a4(c)], decades = [];
                for (let a = 0; a < age; a += 10) { const ya = y0 + a, yb = Math.min(y0 + a + 9, y9 - 1), blocks = [], fam = Z.decadeFacts(T, tr, p, kin, ya, yb);
                    if (a === 0) fam.unshift({y: y0, s: i18n('Naissance de {name}', {name: who})});
                    blocks.push({t: 'h', s: i18n('Dans la famille')}); (fam.length ? fam : [{y: '', s: i18n('Rien de noté dans l’arbre pour ces années : à raconter !')}]).forEach(f => blocks.push({t: 'a', s: `${f.y ? f.y + ' — ' : ''}${f.s}`}));
                    const ww = w.filter(e => e.from >= ya && e.from <= yb).slice(0, 3); if (ww.length) { blocks.push({t: 'h', s: i18n('En France et dans le monde')}); ww.forEach(e => { blocks.push({t: 'a', s: `${e.from} — ${e.title}`}); srcs.push(e); }); }
                    const nw = Z.news(ya, yb); if (nw.length) blocks.push({t: 'h', s: i18n('Les nouveautés de ces années-là')}, {t: 'a', s: nw.map(o => `${o.e} ${i18n(o.l)} (${i18n('vers {y}', {y: String(o.y)})})`).join(' · ')});
                    if (lines) { blocks.push({t: 'h', s: i18n('Un souvenir de ces années-là')}); for (let k = 0; k < 4; k++) blocks.push({t: 'p', s: '…………………………………………………………………………………………'}); }
                    if (ww.length) blocks.push({t: 'src', s: i18n('Source : {list}', {list: ww.map(e => `${e.src || ''}${e.url ? ' ↗ ' + e.url : ''}`).filter(s => s.trim()).join(' ; ') || i18n('Le monde autour (données livrées avec l’app)')})});
                    const head = i18n('De {a} à {b} ans', {a: String(a), b: String(Math.min(a + 9, age - 1))});
                    decades.push({head, ya, yb, fam, ww, nw}); pages.push(...Y().textPages(head, blocks, {ink, sub: `${ya} – ${yb}`})); }
                const html = `<p data-l8-sum><b>${esc(i18n('{n} pages', {n: String(pages.length)}))}</b> · ${esc(`${y0} – ${y9}`)}</p>
                    <ol class="h-l29h-list" data-l8-list>${decades.map(d => `<li><b>${esc(d.head)}</b> <span class="h-l29h-muted">(${d.ya} – ${d.yb})</span> — ${esc([...d.fam.map(f => f.s), ...d.ww.map(e => e.title)].slice(0, 4).join(' · ') || i18n('Rien de noté dans l’arbre pour ces années : à raconter !'))}${d.ww.filter(e => e.url).slice(0, 2).map(e => ' ' + H().src(e.url, e.src || i18n('source'))).join('')}</li>`).join('')}</ol>${Z.sheets(pages.slice(0, 3))}`;
                return {html, pages, who, age}; }});
        const title = () => i18n('{n} ans de vie', {n: String(pg.last?.age || 80)});
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (pg.last?.pages?.length) H().print(title(), pg.last.pages); }}, layout: () => Z.layout(T, title(), pg.last?.pages?.[0]),
            exports: [{icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'livre-anniversaire.png', make: async () => (pg.last?.pages?.[0] ? T.svgPng(pg.last.pages[0], 2000) : null)}], media: Z.ro() ? null : true});
    }
    F.push({key: 'livre-80-ans', group: 'creer', icon: '🎂', title: 'Le livre « 80 ans de vie »', desc: 'Pour un grand anniversaire : une page par tranche de dix ans, la famille, la France et le monde (sourcés ↗), les nouveautés de l’époque et des lignes pour les souvenirs des invités.', render: renderEighty});
    ext.tresorRelated['livre-80-ans'] = [[i18n('🎉 Les anniversaires ronds à venir'), () => ext.tresors.open('anniversaires-ronds')], [i18n('🎤 Le discours d’anniversaire ou de départ'), () => ext.tresors.open('discours-fete')]];

    /* ═════════ 🎤 33. Le discours d'anniversaire ou de départ ═════════ */
    Z.speech = (T, tr, p, {occ = 'anniv', tone = 'tendre', who = '', age = '', years = '', job = ''} = {}) => {
        const out = [], anc = T.ancestors(tr, p.id, 3).map(a => ({q: tr.byId.get(a.id), gen: a.gen})).filter(a => H().safe(a.q));
        out.push(T.g(p, 'Cher {name},', 'Chère {name},', {name: who}));
        out.push(occ === 'retraite' ? i18n('Nous sommes réunis pour fêter ton départ à la retraite{after}.', {after: years ? i18n(', après {n} ans de travail', {n: years}) + (job ? i18n(' comme {job}', {job}) : '') : ''})
            : occ === 'depart' ? i18n('Nous sommes réunis pour te dire au revoir, avant ton départ.') : age ? i18n('Nous sommes réunis pour fêter tes {n} ans.', {n: age}) : i18n('Nous sommes réunis pour fêter ton anniversaire.'));
        const vil = [...new Set(anc.map(a => T.place(tr, a.q.bplace)).filter(Boolean))].slice(0, 3);
        if (vil.length) out.push(i18n('Ta famille vient de {list} : des gens solides, qui savaient travailler et se serrer les coudes.', {list: T.and(vil)}));
        const j = anc.find(a => a.q.occ); if (j) out.push(i18n('{name}, {rel}, était {occ} : un peu de son courage est arrivé jusqu’à toi.', {name: T.name(j.q), rel: j.gen === 1 ? T.g(j.q, 'ton père', 'ta mère') : j.gen === 2 ? T.g(j.q, 'ton grand-père', 'ta grand-mère') : T.g(j.q, 'ton arrière-grand-père', 'ton arrière-grand-mère'), occ: j.q.occ}));
        if (p.by) { const nw = Z.OBJ.filter(o => o.y && o.y <= p.by && o.y >= p.by - 25).sort((a, b) => a.y - b.y).pop(); out.push(nw ? i18n('Quand tu es arrivé(e), en {y}, {obj} était encore une nouveauté dans les maisons.', {y: String(p.by), obj: i18n(nw.l)}) : i18n('Depuis ton arrivée, en {y}, le monde a bien changé ; toi, tu as gardé l’essentiel.', {y: String(p.by)})); }
        out.push(i18n('[Ici, un souvenir à toi : une histoire drôle ou tendre que tout le monde connaît.]'));
        if (tone === 'drole') out.push(occ === 'retraite' ? i18n('Désormais, le réveil ne sonnera plus que pour les bonnes nouvelles.') : occ === 'depart' ? i18n('Promets-nous de donner des nouvelles plus souvent que les cartes postales d’autrefois.') : i18n('On ne dira pas combien de bougies il a fallu : les pompiers sont prévenus.'));
        else out.push(occ === 'retraite' ? i18n('Tu as bien mérité ce temps pour toi, pour ceux que tu aimes et pour tout ce que tu as encore envie de faire.') : occ === 'depart' ? i18n('Où que tu ailles, tu emportes un peu de nous, et tu laisses beaucoup de toi ici.') : i18n('Merci pour tout ce que tu nous donnes, depuis tant d’années.'));
        out.push(occ === 'retraite' ? i18n('Bonne retraite, {name} ! Levons nos verres.', {name: who}) : occ === 'depart' ? i18n('Bon vent, {name} ! Tu vas nous manquer.', {name: who}) : i18n('Joyeux anniversaire, {name} ! Levons nos verres.', {name: who}));
        return out.join('\n\n'); };
    async function renderSpeech(host, T) {
        css(); const tr = await T.tree(), st = Z.start(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins une personne dans l’arbre.'), {icon: '🎤'}); return; }
        let speaking = false; const ro = Z.kiosk();
        const pg = Z.page(host, T, {key: 'discours-fete', intro: `<p class="h-l21-note">${esc(i18n('Un discours tout prêt pour un anniversaire, un départ à la retraite ou un au revoir, avec les racines de la famille (seuls les ancêtres disparus y sont nommés). Le texte se modifie ; la voix de l’ordinateur peut le lire pour t’entraîner.'))}</p>`,
            controls: `${Z.whoSel(T, tr, st.id, i18n('Pour qui'))}${Z.nameField()}<div><span class="pk-lab">${esc(i18n('L’occasion'))}</span>${H().seg('occ', [['anniv', i18n('Un anniversaire')], ['retraite', i18n('Un départ à la retraite')], ['depart', i18n('Un au revoir')]], 'anniv')}</div>
                <div><span class="pk-lab">${esc(i18n('Le ton'))}</span>${H().seg('tone', [['tendre', i18n('Tendre')], ['drole', i18n('Drôle')]], 'tendre')}</div>
                ${ro ? '' : `<label>${esc(i18n('L’âge fêté'))}<input name="age" type="number" min="1" max="120" data-nosave></label><label>${esc(i18n('Années de travail'))}<input name="years" type="number" min="1" max="70" data-nosave></label><label>${esc(i18n('Le métier'))}<input name="job" maxlength="60" data-nosave></label>`}`,
            draw: form => { if (speaking) { T.hush(); speaking = false; } const p = Z.who(form, tr, st), who = Z.fete(form, p), occ = H().segVal(form, 'occ') || 'anniv', tone = H().segVal(form, 'tone') || 'tendre';
                const v = k => String(form.elements[k]?.value || '').replace(/[<>]/g, '').trim().slice(0, 60), age = v('age') || (p.by && !p.dy && occ === 'anniv' ? String(yearNow() - p.by) : '');
                const text = Z.speech(T, tr, p, {occ, tone, who, age, years: v('years'), job: v('job')});
                return {text, who, html: `<textarea class="h-l29h-text" data-ds-text aria-label="${esc(i18n('Le texte du discours'))}">${esc(text)}</textarea><p class="h-l29h-muted" data-ds-est></p>
                    <div class="h-l29h-row h-tr-noprint"><button type="button" class="button secondary" data-ds-say>${esc(i18n('🔊 Lire à voix haute'))}</button><button type="button" class="button secondary" data-ds-stop>⏹</button><button type="button" class="button secondary" data-ds-reset>${esc(i18n('↺ Le texte de départ'))}</button></div>`,
                    after: out => { const ta = out.querySelector('[data-ds-text]'), est = () => { const n = ta.value.trim().split(/\s+/).filter(Boolean).length; out.querySelector('[data-ds-est]').textContent = i18n('{n} mots · environ {m} min à lire', {n: String(n), m: String(Math.max(1, Math.round(n / 130)))}); };
                        ta.addEventListener('input', est); est(); out.querySelector('[data-ds-reset]').addEventListener('click', () => { ta.value = text; est(); });
                        out.querySelector('[data-ds-stop]').addEventListener('click', () => { T.hush(); speaking = false; });
                        out.querySelector('[data-ds-say]').addEventListener('click', async () => { if (!window.speechSynthesis) { T.toast(i18n('Ce navigateur ne sait pas lire à voix haute.'), 'error'); return; } T.hush(); speaking = true; await T.say(ta.value.replace(/\[[^\]]*\]/g, ''), {rate: 0.95}); speaking = false; }); }}; }});
        const obs = new MutationObserver(() => { if (!host.isConnected) { if (speaking) T.hush(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
        const cur = () => host.querySelector('[data-ds-text]')?.value || pg.last?.text || '';
        const title = () => i18n('Le discours');
        const pages = () => Y().textPages(title(), cur().split(/\n\s*\n/).filter(s => s.trim()).map(s => ({t: 'big', s: s.trim()})));
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => H().print(title(), pages())}, layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📄', label: i18n('Le texte (fichier texte)'), name: 'discours.txt', media: false, make: async () => Y().txt(cur())}]});
    }
    F.push({key: 'discours-fete', group: 'creer', icon: '🎤', title: 'Le discours d’anniversaire ou de départ', desc: 'Un discours tout prêt, tendre ou drôle, pour un anniversaire, un départ à la retraite ou un au revoir, avec les racines de la famille. À modifier, à faire lire par l’ordinateur, à imprimer en gros.', render: renderSpeech});
    ext.tresorRelated['discours-fete'] = [[i18n('🥂 Le discours de mariage'), () => ext.tresors.open('discours-mariage')], [i18n('⏱ La famille racontée en une minute'), () => ext.tresors.open('famille-minute')]];

    /* ═════════ ❓ 34. Le quiz sur la personne fêtée ═════════ */
    /** les questions : [{q, a, opts}] (4 réponses, la bonne mélangée), seulement sur des ancêtres et des proches disparus */
    Z.quiz = (T, tr, p, who, seed) => { const rng = T.rng(seed), shuf = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
        const safe = tr.people.filter(H().safe), places = [...new Set(safe.map(q => T.place(tr, q.bplace)).filter(Boolean))], occs = [...new Set(safe.map(q => q.occ).filter(Boolean))], lasts = [...new Set(safe.map(q => String(q.last || '').toUpperCase()).filter(Boolean))];
        const opts = (a, pool, more = []) => { const o = shuf([...new Set([...pool, ...more].filter(v => v && v !== a))]).slice(0, 3); return o.length >= 2 ? shuf([a, ...o]) : null; };
        const kin = Z.kin(T, tr, p).filter(k => ['par', 'gp', 'sib'].includes(k.kind)), out = [], push = (q, a, o) => { if (o) out.push({q, a, opts: o}); };
        kin.forEach(k => { const q = k.q, rel = i18n('{rel} de {name}', {rel: k.the, name: who});
            if (q.bplace) push(i18n('Dans quel village est né(e) {who} ?', {who: `${T.name(q)} (${rel})`}), T.place(tr, q.bplace), opts(T.place(tr, q.bplace), places));
            if (q.occ) push(i18n('Quel métier faisait {who} ?', {who: `${T.name(q)} (${rel})`}), q.occ, opts(q.occ, occs, [i18n('meunier'), i18n('instituteur'), i18n('couturière'), i18n('forgeron'), i18n('boulanger')]));
            if (q.by) push(i18n('En quelle année est né(e) {who} ?', {who: `${T.name(q)} (${rel})`}), String(q.by), opts(String(q.by), [3, -4, 7, -9, 12].map(d => String(q.by + d))));
            if (q.gender === 'female' && q.last) push(i18n('Quel était le nom de jeune fille de {rel} ?', {rel}), String(q.last).toUpperCase(), opts(String(q.last).toUpperCase(), lasts));
            const kids = [...new Set(tr.kids.get(q.id) || [])].length; if (kids > 1 && k.kind !== 'sib') push(i18n('Combien d’enfants a eu {who} ?', {who: `${T.name(q)} (${rel})`}), String(kids), opts(String(kids), [kids - 1, kids + 1, kids + 2, kids + 3].filter(n => n > 0).map(String))); });
        return shuf(out); };
    async function renderQuiz(host, T) {
        css(); const tr = await T.tree(), st = Z.start(T, tr);
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins une personne dans l’arbre.'), {icon: '❓'}); return; }
        let seed = 1; const ro = Z.kiosk();
        const pg = Z.page(host, T, {key: 'quiz-fete', intro: `<p class="h-l21-note">${esc(i18n('Un quiz pour la fête : des questions sur la famille de la personne fêtée (ses parents, ses grands-parents, leurs villages et leurs métiers), à jouer à l’écran ou à imprimer avec les réponses. Tu peux ajouter tes propres questions. Seuls les disparus y sont nommés.'))}</p>`,
            controls: `${Z.whoSel(T, tr, st.id, i18n('Pour qui'))}${Z.nameField()}<div><span class="pk-lab">${esc(i18n('Questions'))}</span>${H().seg('n', [['5', '5'], ['10', '10'], ['15', '15']], '10')}</div>
                ${ro ? '' : `<label style="flex:1 1 100%">${esc(i18n('Tes questions (une par ligne : la question ? la réponse)'))}<textarea name="mine" rows="3" maxlength="1500" data-nosave placeholder="${esc(i18n('Quel est son plat préféré ? le gratin'))}"></textarea></label>`}
                <button type="button" class="button secondary" data-qz-shuffle>${esc(i18n('🔀 Autres questions'))}</button>`,
            draw: form => { const p = Z.who(form, tr, st), who = Z.fete(form, p), n = Number(H().segVal(form, 'n')) || 10;
                const mine = String(form.elements.mine?.value || '').split('\n').map(l => l.match(/^(.+\?)\s*(.+)$/)).filter(Boolean).map(m => ({q: m[1].trim().slice(0, 200), a: m[2].trim().slice(0, 80), opts: null}));
                const qs = [...mine, ...Z.quiz(T, tr, p, who, seed)].slice(0, n);
                if (!qs.length) return {html: T.empty(i18n('Pas assez de choses dans l’arbre sur sa famille : ajoute tes propres questions.'), {icon: '❓'}), qs, who};
                let i = 0, score = 0, answered = false;
                const html = `<div class="h-l28-game h-l21-panel" data-qz-game><p class="h-l29h-muted" data-qz-score></p><p class="h-l29h-q" data-qz-q></p><div class="h-l29h-choices" data-qz-choices></div><p data-qz-said></p>
                    <div class="h-l29h-row"><button type="button" class="button secondary" data-qz-show>${esc(i18n('👁 La réponse'))}</button><button type="button" class="button" data-qz-next>${esc(i18n('Question suivante ▶'))}</button></div></div>`;
                const after = out => { const box = out.querySelector('[data-qz-game]'), $ = s => box.querySelector(s);
                    const show = () => { const q = qs[i]; answered = false; $('[data-qz-score]').textContent = i18n('Question {i} sur {n} · score : {s}', {i: String(i + 1), n: String(qs.length), s: String(score)}); $('[data-qz-q]').textContent = q.q; $('[data-qz-said]').textContent = '';
                        $('[data-qz-choices]').innerHTML = q.opts ? q.opts.map((o, k) => `<button type="button" class="button secondary" data-qz-pick="${k}">${esc(`${'ABCD'[k]}. ${o}`)}</button>`).join('') : ''; };
                    box.addEventListener('click', e => { const b = e.target.closest('[data-qz-pick]'), q = qs[i];
                        if (b && !answered) { answered = true; const ok = q.opts[Number(b.dataset.qzPick)] === q.a; if (ok) score++; b.classList.add(ok ? 'h-l29h-ok' : 'h-l29h-no'); box.querySelectorAll('[data-qz-pick]').forEach(x => { if (q.opts[Number(x.dataset.qzPick)] === q.a) x.classList.add('h-l29h-ok'); });
                            $('[data-qz-said]').textContent = ok ? i18n('Bravo !') : i18n('La bonne réponse : {a}', {a: q.a}); $('[data-qz-score]').textContent = i18n('Question {i} sur {n} · score : {s}', {i: String(i + 1), n: String(qs.length), s: String(score)}); }
                        if (e.target.closest('[data-qz-show]')) $('[data-qz-said]').textContent = i18n('La bonne réponse : {a}', {a: q.a});
                        if (e.target.closest('[data-qz-next]')) { if (i < qs.length - 1) { i++; show(); } else { $('[data-qz-q]').textContent = i18n('Fini ! Score : {s} sur {n}', {s: String(score), n: String(qs.length)}); $('[data-qz-choices]').innerHTML = ''; } } });
                    show(); };
                return {html, after, qs, who}; }});
        pg.form.querySelector('[data-qz-shuffle]').addEventListener('click', () => { seed++; pg.redraw(); });
        const title = () => i18n('Le quiz de {name}', {name: pg.last?.who || ''});
        const pages = () => { const qs = pg.last?.qs || []; if (!qs.length) return []; const blocks = [];
            qs.forEach((q, k) => { blocks.push({t: 'q', s: `${k + 1}. ${q.q}`}); blocks.push({t: 'a', s: q.opts ? q.opts.map((o, j) => `☐ ${'ABCD'[j]}. ${o}`).join('    ') : '……………………………………………'}); });
            blocks.push({t: 'h', s: i18n('Les réponses')}, {t: 'src', s: qs.map((q, k) => `${k + 1}. ${q.opts ? 'ABCD'[q.opts.indexOf(q.a)] + ' — ' : ''}${q.a}`).join('   ')});
            return Y().textPages(title(), blocks); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p); }}, layout: () => Z.layout(T, title(), pages()[0]),
            exports: [{icon: '📄', label: i18n('Le texte (fichier texte)'), name: 'quiz.txt', media: false, make: async () => Y().txt((pg.last?.qs || []).map((q, k) => `${k + 1}. ${q.q}\n${q.opts ? q.opts.map((o, j) => `   ${'ABCD'[j]}. ${o}`).join('\n') + '\n' : ''}   → ${q.a}`).join('\n\n'))}]});
    }
    F.push({key: 'quiz-fete', group: 'jouer', icon: '❓', title: 'Le quiz sur la personne fêtée', desc: 'Des questions sur la famille de la personne fêtée — parents, grands-parents, villages, métiers — à jouer à l’écran ou à imprimer avec les réponses, et tes propres questions en plus.', render: renderQuiz});
    ext.tresorRelated['quiz-fete'] = [[i18n('📺 Le quiz du repas'), () => ext.tresors.open('quiz-tv')]];

    /* ═════════ 🕵 35. Cherche l'intrus d'époque ═════════ */
    const SLOTS = {rue: [[40, 150], [75, 160], [115, 152], [150, 165], [190, 150], [230, 160], [262, 150], [60, 118], [140, 118], [215, 118], [100, 60], [200, 55]], maison: [[45, 150], [85, 165], [125, 150], [165, 168], [205, 150], [250, 165], [60, 110], [130, 108], [235, 108], [95, 70], [175, 66], [255, 70]]};
    Z.scene = (kind, items, {found = new Set(), solution = false, title = '', sub = ''} = {}) => { const x = H().x;
        let s = kind === 'rue' ? `<rect width="297" height="210" fill="#cfe6f7"/><rect y="128" width="297" height="82" fill="#d9c9a3"/><rect y="172" width="297" height="38" fill="#b8a77f"/>${[[20, 70, 60], [95, 60, 70], [180, 75, 55], [245, 62, 45]].map(([hx, hy, hw]) => `<rect x="${hx}" y="${hy}" width="${hw}" height="${128 - hy}" fill="#efe3c8" stroke="#6b5a3a" stroke-width="0.6"/><path d="M${hx - 4} ${hy} L${hx + hw / 2} ${hy - 22} L${hx + hw + 4} ${hy} Z" fill="#a0522d" stroke="#6b3a1a" stroke-width="0.6"/><rect x="${hx + hw / 2 - 6}" y="106" width="12" height="22" fill="#6b4a2a"/>`).join('')}`
            : `<rect width="297" height="210" fill="#f1e6cf"/><rect y="132" width="297" height="78" fill="#a9825a"/><rect x="118" y="24" width="60" height="44" fill="#cfe6f7" stroke="#6b4a2a" stroke-width="2"/><line x1="148" y1="24" x2="148" y2="68" stroke="#6b4a2a" stroke-width="1.5"/><rect x="20" y="96" width="70" height="40" fill="#8b5a2b" stroke="#5a3a1a" stroke-width="0.8"/><rect x="190" y="110" width="90" height="8" fill="#8b5a2b"/>`;
        items.forEach((it, i) => { const [cx, cy] = it.at; s += `<g data-io="${i}"><circle cx="${cx}" cy="${cy}" r="13" fill="transparent"/><text x="${cx}" y="${cy + 7}" text-anchor="middle" font-size="20">${it.e}</text>${(solution || found.has(i)) && it.bad ? `<circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#d01d1d" stroke-width="1.6"/>` : ''}</g>`; });
        if (title) s += `<rect x="0" y="0" width="297" height="16" fill="#fff" opacity="0.85"/><text x="148.5" y="11" text-anchor="middle" font-size="7" font-weight="700">${x(title)}</text>`;
        if (sub) s += `<rect x="0" y="198" width="297" height="12" fill="#fff" opacity="0.85"/><text x="148.5" y="206" text-anchor="middle" font-size="4">${x(sub)}</text>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 297 210" width="297mm" height="210mm" font-family="Georgia,'Times New Roman',serif">${s}</svg>`; };
    Z.intruders = (year, kind, n, seed) => { const rng = ext.tresors.T.rng(seed), shuf = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, fits = o => o.w === 'b' || o.w === (kind === 'rue' ? 'r' : 'm');
        const bad = shuf(Z.OBJ.filter(o => fits(o) && o.y > year)).slice(0, n), good = shuf(Z.OBJ.filter(o => fits(o) && o.y <= year)).slice(0, SLOTS[kind].length - bad.length);
        return shuf([...bad.map(o => ({...o, bad: true})), ...good.map(o => ({...o, bad: false}))]).map((o, i) => ({...o, at: SLOTS[kind][i]})); };
    async function renderIntrus(host, T) {
        css(); const tr = await T.tree(), people = tr.people.filter(p => H().safe(p) && p.by), st = H().startSafe(T, tr), def = people.includes(st) ? st : people[0];
        let seed = 1;
        const pg = Z.page(host, T, {key: 'intrus-epoque', intro: `<p class="h-l21-note">${esc(i18n('Une scène d’autrefois, l’année des 20 ans d’un ancêtre (ou l’année de ton choix) : des objets qui n’existaient pas encore s’y sont glissés. Touche les intrus ! Les dates sont celles où l’objet est arrivé dans la vie de tous les jours, à peu près.'))}</p>`,
            controls: `${people.length ? `<label>${esc(i18n('L’ancêtre'))}<select name="who"><option value="0">${esc(i18n('(une année au choix)'))}</option>${H().personOptions(T, people, def?.id)}</select></label>` : ''}
                <label>${esc(i18n('L’année'))}<input name="year" type="number" min="1850" max="2015" value="${def?.by ? Math.min(2015, Math.max(1850, def.by + 20)) : 1900}"></label>
                <div><span class="pk-lab">${esc(i18n('La scène'))}</span>${H().seg('scene', [['rue', i18n('Dans la rue')], ['maison', i18n('À la maison')]], 'rue')}</div>
                <div><span class="pk-lab">${esc(i18n('Intrus'))}</span>${H().seg('n', [['3', '3'], ['5', '5']], '3')}</div><button type="button" class="button secondary" data-io-shuffle>${esc(i18n('🔀 Une autre scène'))}</button>`,
            draw: form => { const who = tr.byId.get(Number(form.elements.who?.value)), yEl = form.elements.year;
                if (who?.by && form._who !== who.id) { yEl.value = String(Math.min(2015, Math.max(1850, who.by + 20))); } form._who = who?.id || 0;
                const year = Math.min(2015, Math.max(1850, Number(yEl.value) || 1900)), kind = H().segVal(form, 'scene') || 'rue', n = Number(H().segVal(form, 'n')) || 3, items = Z.intruders(year, kind, n, seed + year), bad = items.filter(i => i.bad).length;
                if (!bad) return {html: T.empty(i18n('Pas d’intrus possible pour cette année : choisis une année plus ancienne.'), {icon: '🕵'}), items};
                const head = who ? i18n('{name} a 20 ans : nous sommes en {y}', {name: T.name(who), y: String(year)}) : i18n('Nous sommes en {y}', {y: String(year)}), found = new Set();
                const sub = i18n('Trouve les {n} objets qui n’existaient pas encore !', {n: String(bad)});
                const html = `<p class="h-l29h-q" data-io-head>${esc(head)}</p><p data-io-score>${esc(i18n('Intrus trouvés : {f} sur {n}', {f: '0', n: String(bad)}))}</p><div class="h-l29h-scene" data-io-scene>${Z.scene(kind, items)}</div><p data-io-said aria-live="polite"></p>
                    <div class="h-l29h-row h-tr-noprint"><button type="button" class="button secondary" data-io-sol>${esc(i18n('👁 La solution'))}</button></div><ul class="h-l29h-list" data-io-sol-list hidden>${items.filter(i => i.bad).map(i => `<li>${i.e} ${esc(i18n(i.l))} — ${esc(i18n('vers {y}', {y: String(i.y)}))}</li>`).join('')}</ul>`;
                return {html, items, kind, year, head, sub, after: out => { const box = out.querySelector('[data-io-scene]'), said = out.querySelector('[data-io-said]');
                    const paint = sol => { box.innerHTML = Z.scene(kind, items, {found, solution: sol}); };
                    box.addEventListener('click', e => { const g = e.target.closest('[data-io]'); if (!g) return; const it = items[Number(g.dataset.io)];
                        if (it.bad) { found.add(Number(g.dataset.io)); paint(false); said.textContent = i18n('Bien vu ! {obj} : pas avant {y} environ.', {obj: i18n(it.l), y: String(it.y)}); out.querySelector('[data-io-score]').textContent = found.size >= bad ? i18n('Bravo, tous les intrus sont trouvés !') : i18n('Intrus trouvés : {f} sur {n}', {f: String(found.size), n: String(bad)}); }
                        else said.textContent = i18n('Non : {obj} existait déjà en {y}.', {obj: i18n(it.l), y: String(year)}); });
                    out.querySelector('[data-io-sol]').addEventListener('click', () => { paint(true); out.querySelector('[data-io-sol-list]').hidden = false; }); }}; }});
        pg.form.querySelector('[data-io-shuffle]').addEventListener('click', () => { seed++; pg.redraw(); });
        const title = () => i18n('Cherche l’intrus d’époque');
        const pages = () => { const r0 = pg.last; if (!r0?.items?.some(i => i.bad)) return []; return [Z.scene(r0.kind, r0.items, {title: r0.head, sub: r0.sub}), Z.scene(r0.kind, r0.items, {solution: true, title: i18n('La solution'), sub: r0.items.filter(i => i.bad).map(i => `${i18n(i.l)} (${i18n('vers {y}', {y: String(i.y)})})`).join(' · ')})]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { const p = pages(); if (p.length) H().print(title(), p, true); }}, layout: () => Z.layout(T, title(), pages()[0], true),
            exports: [{icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'intrus-d-epoque.png', make: async () => { const p = pages()[0]; return p ? T.svgPng(p, 2400) : null; }}], media: Z.ro() ? null : true});
    }
    F.push({key: 'intrus-epoque', group: 'jouer', icon: '🕵', title: 'Cherche l’intrus d’époque', desc: 'Une scène dessinée de l’année des 20 ans d’un ancêtre, où se cachent des objets qui n’existaient pas encore (la télévision en 1910, le téléphone portable en 1950…). À jouer à l’écran ou à imprimer avec la solution.', render: renderIntrus});
    ext.tresorRelated['intrus-epoque'] = [[i18n('🧰 Ton métier en 1850'), () => ext.tresors.open('metier-1850')]];

    /* ═════════ 🧑‍🏫 36. Les métiers de la famille en fiches pour l'école ═════════ */
    Z.jobs = (T, tr, people, M) => { const B = ext.L21tb, idx = B && M ? B.tradeIndex(M) : [], out = new Map();
        people.forEach(p => { if (!p.occ) return; const t = idx.length ? B.classify(idx, p.occ) : null, k = t ? t.key : H().fold(p.occ); if (!out.has(k)) out.set(k, {t, name: t ? t.name : p.occ, who: []}); out.get(k).who.push(p); });
        return [...out.values()].sort((a, b) => b.who.length - a.who.length || a.name.localeCompare(b.name, 'fr')); };
    async function renderJobSheets(host, T) {
        css(); const tr = await T.tree(), st = H().startSafe(T, tr), M = await (ext.L21t?.data?.('metiers-anciens.json') || Promise.resolve(null)).catch(() => null);
        if (!st || !tr.people.some(p => H().safe(p) && p.occ)) { host.innerHTML = T.empty(i18n('Aucun métier noté sur les fiches des ancêtres disparus.'), {icon: '🧑‍🏫'}); return; }
        const ink0 = '#2f6b3a', dom = k => { const d = M?.domains?.[k]; return d ? `${d.icon} ${i18n(d.label)}` : ''; };
        const pg = Z.page(host, T, {key: 'metiers-ecole', intro: `<p class="h-l21-note">${esc(i18n('Une fiche par métier de la famille, pour un exposé ou la classe : ce que faisait ce métier, ses outils, qui l’a exercé dans la famille, où et quand, des questions à se poser et une case pour dessiner. Les définitions viennent du dictionnaire des métiers anciens de l’app (sources ↗).'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Quels ancêtres'))}</span>${H().seg('set', [['lignee', i18n('La lignée')], ['tous', i18n('Toute la famille')]], 'lignee')}</div>
                <label class="checkbox-line"><input type="checkbox" name="ask" checked> ${esc(i18n('Des questions pour la classe'))}</label><label class="checkbox-line"><input type="checkbox" name="draw" checked> ${esc(i18n('Une case pour dessiner'))}</label>${Z.colorSlot('ink', i18n('La couleur'), ink0)}`,
            draw: form => { const set = H().segVal(form, 'set') || 'lignee', ink = Z.color(form, 'ink', ink0), ask = form.elements.ask.checked, drawBox = form.elements.draw.checked;
                const people = (set === 'tous' ? tr.people : [st, ...T.ancestors(tr, st.id, 12).map(a => tr.byId.get(a.id))]).filter(p => H().safe(p) && p.occ), jobs = Z.jobs(T, tr, people, M);
                if (!jobs.length) return {html: T.empty(i18n('Aucun métier noté chez ces ancêtres : essaie « Toute la famille ».'), {icon: '🧑‍🏫'}), jobs, pages: []};
                const x = H().x, r = H().r, QS = [i18n('Quels outils utilisait-on pour ce métier ?'), i18n('Ce métier existe-t-il encore aujourd’hui ? Sous quel nom ?'), i18n('Combien d’heures par jour travaillait-on, à ton avis ?')];
                const whoLine = p => [T.name(p), T.life(p), p.bplace ? T.place(tr, p.bplace) : ''].filter(Boolean).join(' · ');
                const pages = jobs.map(j => { const t = j.t; let s = `<rect x="10" y="10" width="190" height="277" fill="none" stroke="${ink}" stroke-width="1.4"/><rect x="10" y="10" width="190" height="26" fill="${ink}"/><text x="105" y="28" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${x(j.name.toUpperCase())}</text>`, y = 46;
                    if (t && dom(t.domain)) { s += `<text x="18" y="${y}" font-size="4" fill="${ink}" font-weight="700">${x(dom(t.domain))}</text>`; y += 8; }
                    s += `<text x="18" y="${y}" font-size="5" font-weight="700">${x(i18n('Ce qu’il faisait'))}</text>`; y += 6; const dl = H().wrap(t?.desc || i18n('À toi de le découvrir : demande à la famille ou cherche dans un dictionnaire.'), 78).slice(0, 5); s += H().lines(18, y, dl, 4, 1.35); y += dl.length * 5.4 + 5;
                    if (t?.tools?.length) { s += `<text x="18" y="${y}" font-size="5" font-weight="700">${x(i18n('Ses outils'))}</text>`; y += 6; const tl = H().wrap(t.tools.join(', '), 78).slice(0, 3); s += H().lines(18, y, tl, 4, 1.35); y += tl.length * 5.4 + 5; }
                    s += `<text x="18" y="${y}" font-size="5" font-weight="700">${x(i18n('Dans notre famille'))}</text>`; y += 6; j.who.slice(0, 6).forEach(p => { s += `<text x="18" y="${r(y)}" font-size="4">${x('• ' + whoLine(p))}</text>`; y += 5.4; }); y += 4;
                    if (ask) { s += `<text x="18" y="${y}" font-size="5" font-weight="700">${x(i18n('Questions pour la classe'))}</text>`; y += 6; QS.forEach((q, i) => { s += `<text x="18" y="${r(y)}" font-size="4">${x(`${i + 1}. ${q}`)}</text>`; y += 5.4; }); y += 4; }
                    if (drawBox && y < 240) s += `<rect x="18" y="${r(y)}" width="174" height="${r(272 - y)}" fill="none" stroke="#777" stroke-width="0.4" stroke-dasharray="2 1.4"/><text x="105" y="${r(y + 7)}" text-anchor="middle" font-size="3.6" fill="#777">${x(i18n('Dessine ce métier ici'))}</text>`;
                    s += `<text x="105" y="283" text-anchor="middle" font-size="2.6" fill="#555">${x(i18n('Définition : le dictionnaire des métiers anciens de l’app (Littré, Wiktionnaire, Wikipédia)'))}</text>`;
                    return H().a4(s); });
                const html = `<p data-me-sum><b>${esc(i18n('{n} fiche(s) métier', {n: String(jobs.length)}))}</b></p><ul class="h-l29h-list" data-me-list>${jobs.map(j => `<li><b lang="fr">${esc(j.name)}</b>${j.t ? ` <span class="h-l29h-muted" lang="fr">${esc(j.t.desc)}</span>` : ''} — ${esc(j.who.slice(0, 4).map(p => T.name(p)).join(', '))}</li>`).join('')}</ul>
                    ${M?.sources ? `<p class="h-l21-note h-l29h-src">${M.sources.slice(0, 3).map(([l, u]) => H().src(u, l)).join(' ')}</p>` : ''}${Z.sheets(pages.slice(0, 4))}`;
                return {html, jobs, pages}; }});
        const title = () => i18n('Les métiers de la famille');
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (pg.last?.pages?.length) H().print(title(), pg.last.pages); }}, layout: () => Z.layout(T, title(), pg.last?.pages?.[0]),
            exports: [{icon: '🖼', label: i18n('Image PNG (page 1)'), name: 'metiers-pour-l-ecole.png', make: async () => (pg.last?.pages?.[0] ? T.svgPng(pg.last.pages[0], 2000) : null)}], media: Z.ro() ? null : true});
    }
    F.push({key: 'metiers-ecole', group: 'memoire', icon: '🧑‍🏫', title: 'Les métiers de la famille en fiches pour l’école', desc: 'Une fiche par métier de la famille : ce qu’il faisait, ses outils, qui l’a exercé, des questions pour la classe et une case pour dessiner. À imprimer.', render: renderJobSheets});
    ext.tresorRelated['metiers-ecole'] = [[i18n('🎒 L’exposé pour l’école'), () => ext.tresors.open('expose-ecole')], [i18n('🕰️ Les métiers disparus de la famille'), () => ext.tresors.open('metiers-disparus')]];
})();
