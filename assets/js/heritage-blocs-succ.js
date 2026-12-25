/* LCNDA — ⚖️ Bloc partagé « Dossier de succession » : dans une enquête et dans une fiche, le résumé d'un dossier
 *  (le défunt, les héritiers et leur état, l'avancement en %, la prochaine échéance, l'actif net de l'inventaire).
 *  Branché sur la bibliothèque commune des blocs riches (heritage-blocs-communs.js, add()). Le bloc ne garde que le dossier choisi
 *  (son id et son n°) ; le résumé est relu à chaque ouverture (GET enquetes_plus&op=kssucc). Choisir : « ⚖️ Choisir le dossier… »,
 *  « ↶ Annuler » (H.saveC), jamais de question avant. « ↗ Ouvrir le dossier » ouvre la page des successions.
 *  En consultation (kiosque, appareil invité) : le serveur ne rend que le n°, l'avancement et la date de l'échéance ;
 *  le défunt est masqué s'il est confidentiel ; ni héritier, ni état, ni montant.
 *  Serveur : lib/blocs_succ.php. Essai : tests/test-successoral-plus4.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q}).then(r => (r && r.result !== undefined ? r.result : r));
    const btn = (attrs, html, cls = 'button small secondary') => `<button type="button" class="${cls}" ${attrs}>${html}</button>`;
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const fmtDate = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return String(iso || ''); const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)); try { return window.LCNDA_I18N?.fmtDate ? window.LCNDA_I18N.fmtDate(d, {day: 'numeric', month: 'short', year: 'numeric'}) : d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}); } catch (_) { return iso; } };
    const money = c => `${(Number(c) / 100).toLocaleString(document.documentElement.lang || 'fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2})} €`;
    const kiosk = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const ST = {a_contacter: ['⏳', 'À contacter', 'grey'], ecrit: ['✉️', SENS('Écrit', 'written-to'), 'blue'], signe: ['✍️', 'Contrat signé', 'green'], accepte: ['✓', 'A accepté', 'green'], renonce: ['✕', 'Renonce', 'red'], introuvable: ['🔎', SENS('Introuvable', 'untraceable'), 'yel']};
    const STATE = {ouvert: 'Ouvert', recherche: 'En recherche', trouves: 'Héritiers trouvés', remis: 'Remis au notaire', clos: 'Clos', archive: 'Archivé'};

    /* ═════ ce qui est lu : gardé le temps d'une ouverture de la page ═════ */
    const cache = new Map(), pending = new Map(), NEED = new Map();
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const got = (key, fn) => { const v = cache.get(key); if (v) return v.ok ? {r: v.r || {}} : {err: v.err}; NEED.set(key, fn); return {wait: key}; };
    const needOf = c => (Number(c.cid) ? [`kssucc:${Number(c.cid)}`, () => get('kssucc', {cid: Number(c.cid)})] : null);

    function bodyHtml(c, o) {
        const tools = o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn('data-ks-pick', `⚖️ ${esc(T(Number(c.cid) ? 'Changer de dossier…' : 'Choisir le dossier…'))}`, 'button small')}</div>`;
        const n = needOf(c);
        if (!n) return empty('⚖️', T('Aucun dossier choisi : le résumé d’un dossier de succession (défunt, héritiers, avancement, prochaine échéance).')) + tools;
        const g = got(n[0], n[1]);
        if (g.wait) return `<p class="muted enq-k-wait" data-ks-load="${esc(g.wait)}">⏳ ${esc(T('Chargement…'))}</p>${tools}`;
        if (g.err || g.r.none) return empty('⚠️', g.err || T('Dossier introuvable (supprimé ?).')) + tools;
        const r = g.r, pct = Math.max(0, Math.min(100, Number(r.progress) || 0));
        const who = r.deceased ? `${esc(r.deceased.n)}${r.deceased.years ? ` <small class="muted">(${esc(r.deceased.years)})</small>` : ''}` : '—';
        const heirs = r.kiosk ? `<p class="muted ks-masked">🔒 ${esc(T('{n} héritier(s) : noms et états masqués en consultation.', {n: r.heirs_n}))}</p>`
            : arr(r.heirs).length ? `<ul class="ks-heirs">${arr(r.heirs).map(h => { const s = ST[h.status] || ST.a_contacter; return `<li><span>👤 ${esc(h.n)} <small class="muted">${esc(h.share)}</small></span><span class="ui-badge is-${s[2]}">${s[0]} ${esc(T(s[1]))}</span></li>`; }).join('')}</ul>` : `<p class="muted">${esc(T('Héritiers pas encore calculés.'))}</p>`;
        const next = r.next ? `<p class="ks-next">🔔 <b>${esc(T('Prochaine échéance :'))}</b> ${esc(fmtDate(r.next.due))}${r.next.label ? ` — ${esc(r.next.label)}` : ''}</p>` : `${window.LCNDA_APP.empty(T('Aucune échéance à venir.'))}`;
        const net = !r.kiosk && r.net != null ? `<p class="ks-net">💶 ${esc(T('Actif net (inventaire) :'))} <b>${esc(money(r.net))}</b></p>` : '';
        const open = o.ro || o.plain || r.kiosk ? '' : btn(`data-ks-open="${Number(r.id)}"`, `↗ ${esc(T('Ouvrir le dossier'))}`);
        return `<div class="ks-sum"><p class="ks-head"><b>⚖️ ${esc(T('Dossier {n}', {n: r.number}))}</b>${r.title ? ` · ${esc(r.title)}` : ''} <span class="ui-badge is-grey">${esc(T(STATE[r.state] || r.state))}</span></p>
            <p>${esc(T('Défunt :'))} ${who}${r.death ? ` · † ${esc(r.death)}` : ''}</p>
            <div class="ks-prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(T('Avancement'))}"><i style="width:${pct}%"></i><span>${pct} %</span></div>
            ${heirs}${next}${net}</div>${open ? `<div class="enq-k-tools">${open}</div>` : ''}${tools}`;
    }
    const KINDS = {succdos: ['⚖️', 'Dossier de succession']};
    const LIB = [['succdos', 'Le résumé d’un dossier de succession : défunt, héritiers et leur état, avancement, prochaine échéance']];
    const BOTH = ['enquete', 'fiche'];
    function pickDialog(H, ref) {
        const dlg = H.dialog('ks-dlg', T('DOSSIER DE SUCCESSION'), `⚖️ ${T('Choisir le dossier')}`, `<p class="muted" data-ks-list>⏳ ${esc(T('Chargement…'))}</p>`);
        get('kssucclist').then(r => {
            const items = arr(r?.items), box = dlg.querySelector('[data-ks-list]'); if (!box) return;
            box.outerHTML = items.length ? `<label>${esc(T('Dossier', {ctx: 'affaire'}))}<select name="cid">${items.map(x => `<option value="${Number(x.id)}" data-n="${esc(x.number)}">${esc(x.number)} · ${esc(x.title)}</option>`).join('')}</select></label>` : `${window.LCNDA_APP.empty(T('Aucun dossier de succession.'))}`;
        }).catch(e => { const box = dlg.querySelector('[data-ks-list]'); if (box) box.textContent = e.message; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const s = ev.target.querySelector('[name=cid]'); if (!s) { dlg.close(); return; }
            const id = Number(s.value), num = s.selectedOptions[0]?.dataset.n || ''; dlg.close();
            for (const k of [...cache.keys()]) if (k === `kssucc:${id}`) cache.delete(k);
            H.saveC(ref, x => { x.cid = id; x.cn = num; }, T('Dossier {n} choisi', {n: num}));
        });
    }
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        for (const k of [...cache.keys()]) if (/^kssucc/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-ks-load]:not([data-ks-busy])').forEach(el => {
            const ref = refOf(el), key = el.dataset.ksLoad, fn = NEED.get(key); if (!ref || !fn) return; el.dataset.ksBusy = '1';
            load(key, fn).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        page.addEventListener('click', ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const ref = refOf(t); if (!ref) return; const c = H.getC(ref); if (!c || c.kind !== 'succdos') return;
            if (t.dataset.ksOpen) { ev.preventDefault(); if (kiosk()) return; return ext.successoral?.openCase ? (A().setModule?.('successoral'), setTimeout(() => ext.successoral.openCase(Number(t.dataset.ksOpen), 'dossier'), 60)) : null; }
            if (ro()) return;
            if (t.dataset.ksPick !== undefined) { ev.preventDefault(); return pickDialog(H, ref); }
        });
    }
    async function prep(list) {
        const all = []; const walk = l => arr(l).forEach(c => { if (c && c.kind === 'succdos') all.push(c); if (c && Array.isArray(c.parts)) walk(c.parts); }); walk(list);
        await Promise.all(all.map(c => { const n = needOf(c); return n ? load(n[0], n[1]) : null; }));
    }
    const reportCss = '.ks-heirs{list-style:none;padding:0;margin:3pt 0}.ks-heirs li{display:flex;justify-content:space-between;gap:6pt;border-bottom:1px solid #ddd}.ks-prog{border:1pt solid #111;height:10pt;position:relative}.ks-prog i{display:block;height:100%;background:#999}.ks-prog span{position:absolute;right:3pt;top:0;font-size:7pt}';
    const X = ext.blocsCommuns; if (!X?.add) return;
    X.add({KINDS, HOSTS: {succdos: BOTH}, GROUP: {succdos: 'relier'}, ENQ_GROUP: {succdos: 'search'}, LIB, NOPART: ['succdos'], WIDE: [],
        fresh: () => ({cid: 0, cn: ''}), skeleton: () => ({cid: 0, cn: ''}), body: (c, o) => bodyHtml(c, o), bind, prep, reportCss});
    ext.blocsSucc = {KINDS, needOf, load, cache};
})();
