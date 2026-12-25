/* LCNDA — 📋 Le tableau des points des jeux : par personne, par branche, par cousinade. Il complète « 🏆 Le palmarès de la famille »
 * (heritage-idees36-c2.js, qui compte les victoires du joueur choisi) et se lit au même endroit, sous le palmarès.
 * Chaque partie finie d'un jeu traditionnel (app-jeu-trad.js) y est notée ; on peut aussi noter une partie jouée dehors ou sur la table.
 * Gardé sur cet ordinateur seulement (genealogie-jeux-points : LOCAL_ONLY de app.js, APP_SETTINGS_LOCAL_ONLY de lib/settings.php, ALL_SKIP de
 * heritage-studio.js) : jamais envoyé à la base, ni montré en consultation.
 *   {log: [{id, t (date), k (clé du jeu), n (son nom), e (la cousinade ou la soirée), p: [{n, ai, w, d, p}]}], ev, br: {nom: branche}, rule: {win, draw, play, own}}
 * window.LCNDA_JEUX_POINTS = {add(k, nom, joueurs) → id, remove(id), open(), fill(élément), table(données, vue, cousinade)}
 */
(function (root) {
    'use strict';
    const KEY = 'genealogie-jeux-points', MAX = 600;
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {}, ext = () => root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!root.LCNDA_GUEST;
    const RULE = {win: 3, draw: 1, play: 0, own: false};
    const clean = v => { const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; return {log: Array.isArray(o.log) ? o.log.filter(g => g && Array.isArray(g.p)).slice(-MAX) : [], ev: String(o.ev || ''), br: o.br && typeof o.br === 'object' ? o.br : {}, rule: {...RULE, ...(o.rule || {})}}; };
    const get = () => { try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { return clean({}); } };
    const set = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { A().toast?.(T('Plus de place dans ce navigateur.'), 'error'); } };

    /** les points d'un joueur dans une partie */
    const worth = (p, r) => (p.w ? Number(r.win) || 0 : p.d ? Number(r.draw) || 0 : 0) + (Number(r.play) || 0) + (r.own && Number.isFinite(p.p) && p.p !== null ? p.p : 0);
    /** view : 'qui' | 'branche' | 'fete' ; ev : une cousinade ('' = toutes) → lignes rangées [{name, pts, games, wins, draws, best}] */
    function table(v, view = 'qui', ev = '') {
        const M = new Map(), none = view === 'branche' ? T('Sans branche') : view === 'fete' ? T('Sans nom') : '';
        const row = name => { const k = fold(name) || '-'; if (!M.has(k)) M.set(k, {name: name || none, pts: 0, games: 0, wins: 0, draws: 0, top: new Map(), t: 0}); return M.get(k); };
        for (const g of v.log) {
            if (ev && fold(g.e) !== fold(ev)) continue; const seen = new Set();
            for (const p of g.p) {
                if (p.ai) continue; const pts = worth(p, v.rule), r = row(view === 'fete' ? g.e || '' : view === 'branche' ? v.br[fold(p.n)] || '' : p.n);
                r.pts += pts; if (p.w) r.wins++; if (p.d) r.draws++; if (!seen.has(r)) { r.games++; seen.add(r); } r.t = Math.max(r.t, g.t || 0);
                const who = view === 'qui' ? g.n || g.k : p.n; r.top.set(who, (r.top.get(who) || 0) + (p.w ? 1 : 0) + pts / 1000);
            }
        }
        const out = [...M.values()].map(({top, ...r}) => ({...r, best: [...top].sort((a, b) => b[1] - a[1]).filter(x => x[1] > 0).map(x => x[0])[0] || ''}));
        return view === 'fete' ? out.sort((a, b) => b.t - a.t) : out.sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.name.localeCompare(b.name, 'fr'));
    }
    function add(k, n, players, e = null) {
        if (kiosk()) return ''; const v = get(), id = `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
        v.log.push({id, t: Date.now(), k: String(k || ''), n: String(n || '').slice(0, 80), e: String(e ?? v.ev).slice(0, 60), p: players.slice(0, 40).map(p => ({n: String(p.n || '').slice(0, 60), ai: p.ai ? 1 : 0, w: p.w ? 1 : 0, d: p.d ? 1 : 0, p: Number.isFinite(p.p) ? p.p : null}))}); v.log = v.log.slice(-MAX); set(v); return id;
    }
    function remove(id) { const v = get(), n = v.log.length; v.log = v.log.filter(g => g.id !== id); if (v.log.length !== n) set(v); return v.log.length !== n; }

    let view = 'qui', only = '';
    const gname = g => (g.n ? T(g.n) : g.k), day = t => (UI().when ? UI().when(new Date(t).toISOString()) : new Date(t).toLocaleDateString('fr-FR'));
    const names = v => { const m = new Map(); v.log.forEach(g => g.p.forEach(p => { if (!p.ai && p.n) m.set(fold(p.n), p.n); })); return [...m.values()].sort((a, b) => a.localeCompare(b, 'fr')); };
    const events = v => [...new Map(v.log.filter(g => g.e).map(g => [fold(g.e), g.e])).values()];
    /** écrit le tableau dans un élément (la fenêtre du palmarès) */
    function fill(host) {
        if (!host) return; if (kiosk()) { host.innerHTML = ''; return; }
        const v = get(), rows = table(v, view, only), evs = events(v), MED = ['🥇', '🥈', '🥉'], plural = A().plural || ((n, w) => `${n} ${w}${n > 1 ? 's' : ''}`);
        const seg = [['qui', 'Par personne'], ['branche', 'Par branche'], ['fete', 'Par cousinade']];
        const col = {qui: ['Joueur', 'Son meilleur jeu'], branche: ['Branche', 'Son meilleur joueur'], fete: ['Cousinade ou soirée', 'Le meilleur joueur']}[view];
        host.innerHTML = `<section class="jtp"><h3>📋 ${esc(T('Le tableau des points'))}</h3>
            <div class="jtp-top"><label>${esc(T('Ranger', {ctx: 'sort'}))}<select data-jtp-view>${seg.map(([k, t]) => `<option value="${k}"${k === view ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>
              ${evs.length ? `<label>${esc(T('Quelles parties'))}<select data-jtp-only><option value="">${esc(T('Toutes les parties'))}</option>${evs.map(e => `<option${fold(e) === fold(only) ? ' selected' : ''}>${esc(e)}</option>`).join('')}</select></label>` : ''}
              <label>${esc(T('La cousinade ou la soirée en cours'))}<input data-jtp-ev maxlength="60" value="${esc(v.ev)}" placeholder="${esc(T('Ex : Cousinade 2027'))}" autocomplete="off"></label></div>
            ${rows.length ? `<div class="data-table-wrap"><table class="data-table" data-jtp-table><thead><tr><th></th><th>${esc(T(col[0]))}</th><th>${esc(T('Points', {ctx: 'points'}))}</th><th>${esc(T('Parties', {ctx: 'games'}))}</th><th>${esc(T('Victoires'))}</th><th>${esc(T(col[1]))}</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${view === 'fete' ? '' : MED[i] || i + 1}</td><td data-i18n-off>${esc(r.name)}</td><td><b>${r.pts}</b></td><td>${r.games}</td><td>${r.wins}</td><td>${esc(view === 'qui' && r.best ? T(r.best) : r.best || '—')}</td></tr>`).join('')}</tbody></table></div>`
                : A().empty ? A().empty(T('Aucune partie notée pour l’instant. Une partie finie d’un jeu traditionnel s’ajoute ici toute seule.'), {icon: '📋'}) : ''}
            <div class="page-actions"><button type="button" class="button small secondary" data-jtp-add>＋ ${esc(T('Noter une partie'))}</button>${rows.length ? `<button type="button" class="button small secondary" data-jtp-print>🖨 ${esc(T('Imprimer…'))}</button>${ext().idees36c?.layoutBtn ? ext().idees36c.layoutBtn('data-jtp-layout') : ''}` : ''}</div>
            <details class="jt-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>
              <section class="jt-grp"><h4>${esc(T('Combien de points'))}</h4><div class="jtp-top">${[['win', 'Une victoire'], ['draw', 'Une partie nulle'], ['play', 'Une partie jouée']].map(([k, t]) => `<label>${esc(T(t))}<input type="number" min="0" max="100" step="1" data-jtp-rule="${k}" value="${esc(v.rule[k])}"></label>`).join('')}</div>${UI().toggleHtml ? UI().toggleHtml(T('Ajouter les points marqués pendant le jeu'), {checked: !!v.rule.own, attrs: 'data-jtp-rule="own"'}) : ''}</section>
              <section class="jt-grp jtp-links"><h4>${esc(T('La branche de chacun'))}</h4>${names(v).length ? `<ul>${names(v).map(n => `<li><span data-i18n-off>${esc(n)}</span><input data-jtp-br="${esc(fold(n))}" maxlength="60" value="${esc(v.br[fold(n)] || '')}" placeholder="${esc(T('Ex : branche MAZAUD'))}" aria-label="${esc(T('La branche de {name}', {name: n}))}" list="jtp-brs" autocomplete="off"></li>`).join('')}</ul><datalist id="jtp-brs">${[...new Set(Object.values(v.br))].filter(Boolean).map(b => `<option value="${esc(b)}">`).join('')}</datalist><button type="button" class="button small secondary" data-jtp-guests>🎉 ${esc(T('Reprendre les branches des invités de la cousinade'))}</button>` : `<p class="muted jf-small">${esc(T('Les joueurs s’affichent ici après leur première partie.'))}</p>`}</section>
              <section class="jt-grp"><h4>${esc(T('Les parties notées'))}</h4>${v.log.length ? `<div class="data-table-wrap"><table class="data-table"><tbody>${v.log.slice(-60).reverse().map(g => `<tr><td>${esc(day(g.t))}</td><td>${esc(gname(g))}</td><td data-i18n-off>${esc(g.p.map(p => `${p.w ? '★ ' : ''}${p.n}`).join(', '))}</td><td><button type="button" class="icon-button small danger" data-jtp-del="${esc(g.id)}" aria-label="${esc(T('Retirer cette partie'))}">🗑</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="muted jf-small">${esc(T('Aucune partie notée pour l’instant.'))}</p>`}</section></details>
            <p class="muted jf-small">🔒 ${esc(T('Sur cet ordinateur seulement. Caché en consultation, jamais envoyé ailleurs.'))}</p></section>`;
        if (host.dataset.jtp) return; host.dataset.jtp = '1';
        host.addEventListener('change', e => {
            const t = e.target, w = get();
            if (t.matches('[data-jtp-view]')) { view = t.value; fill(host); } else if (t.matches('[data-jtp-only]')) { only = t.value; fill(host); }
            else if (t.matches('[data-jtp-ev]')) { w.ev = t.value.trim().slice(0, 60); set(w); }
            else if (t.matches('[data-jtp-rule]')) { const k = t.dataset.jtpRule; w.rule[k] = k === 'own' ? t.checked : Math.max(0, Math.min(100, Math.round(Number(t.value) || 0))); set(w); keepOpen(() => fill(host)); }
            else if (t.matches('[data-jtp-br]')) { const b = t.value.trim().slice(0, 60); if (b) w.br[t.dataset.jtpBr] = b; else delete w.br[t.dataset.jtpBr]; set(w); keepOpen(() => fill(host)); }
        });
        host.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.matches('[data-jtp-add]')) return note(host);
            if (b.matches('[data-jtp-guests]')) return guests(host);
            if (b.dataset.jtpDel) { const before = get(); remove(b.dataset.jtpDel); keepOpen(() => fill(host)); A().undoToast?.(T('Partie retirée du tableau des points'), {undo: () => { set(before); if (host.isConnected) fill(host); }}); return; }
            if (b.matches('[data-jtp-print]')) return print();
            if (b.matches('[data-jtp-layout]')) return ext().idees36c?.toLayout?.(T('Le tableau des points'), svg());
        });
        /** redessine sans refermer les réglages avancés */
        function keepOpen(fn) { const o = host.querySelector('.jt-adv')?.open, s = host.closest('dialog')?.scrollTop; fn(); const d = host.querySelector('.jt-adv'); if (d && o) d.open = true; if (s != null) host.closest('dialog').scrollTop = s; }
    }
    const title = () => `${T('Le tableau des points')}${only ? ` · ${only}` : ''}`;
    function svg() { const r = table(get(), view, only), h = 100 + r.length * 40; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 ${h}" font-family="system-ui,sans-serif"><rect width="700" height="${h}" fill="#fff"/><text x="40" y="50" font-size="28" font-weight="700">${esc(title())}</text>${r.map((x, i) => `<text x="40" y="${100 + i * 40}" font-size="20">${i + 1}. ${esc(x.name)}</text><text x="660" y="${100 + i * 40}" font-size="20" font-weight="700" text-anchor="end">${x.pts}</text>`).join('')}</svg>`; }
    function print() { const r = table(get(), view, only); UI().openPrintDialog?.({title: title(), icon: '📋', key: 'jeux-points', photos: false, html: () => `<div style="font:12pt/1.5 system-ui,sans-serif;color:#000"><h1>${esc(title())}</h1><table style="width:100%;border-collapse:collapse">${[['', T('Nom'), T('Points', {ctx: 'points'}), T('Parties', {ctx: 'games'}), T('Victoires')], ...r.map((x, i) => [i + 1, x.name, x.pts, x.games, x.wins])].map((l, i) => `<tr>${l.map(c => `<${i ? 'td' : 'th'} style="border-bottom:1px solid #000;padding:2mm;text-align:left">${esc(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table></div>`}); }
    /** une partie jouée dehors, ou avec un vrai plateau */
    function note(host) {
        const v = get(), open = ext().openDialog; if (!open) return;
        open({eyebrow: T('LE TABLEAU DES POINTS'), title: T('Noter une partie'), submitLabel: T('Noter la partie'), body: `<label>${esc(T('Le jeu'))}<input name="jeu" required maxlength="80" placeholder="${esc(T('Ex : pétanque, belote, course en sac'))}" autocomplete="off"></label>
            <label>${esc(T('Les gagnants (un par ligne)'))}<textarea name="win" rows="3" required></textarea></label><label>${esc(T('Les autres joueurs (un par ligne)'))}<textarea name="lose" rows="4"></textarea></label>
            <label>${esc(T('La cousinade ou la soirée'))}<input name="ev" maxlength="60" value="${esc(v.ev)}" autocomplete="off"></label>`,
            onSubmit: form => { const f = form.elements || form, val = k => String((f[k]?.value ?? f.get?.(k)) || ''), l = k => val(k).split(/\n|,/).map(x => x.trim()).filter(Boolean), W = l('win'), O = l('lose'); if (!val('jeu').trim() || !W.length) return false; add('autre', val('jeu').trim(), [...W.map(n => ({n, w: 1})), ...O.map(n => ({n}))], val('ev').trim()); if (host.isConnected) fill(host); return true; }});
    }
    /** les branches des invités de la dernière cousinade (lecture seule) : seulement pour les joueurs du même nom */
    async function guests(host) {
        try {
            const l = (await A().api('cousinade', {op: 'list'})).items || []; if (!l.length) return A().toast?.(T('Aucune cousinade pour l’instant.'));
            const d = await A().api('cousinade', {op: 'get', id: l[0].id}), br = new Map((d.branches || []).map(b => [b.id, b.name])), v = get(); let n = 0;
            for (const who of names(v)) { const f = fold(who), g = (d.guests || []).find(x => fold(`${x.first_name || ''} ${x.last_name || ''}`) === f) || (d.guests || []).filter(x => fold(x.first_name) === f).slice(0, 2).reduce((a, x, i) => (i ? null : x), null); if (g && br.get(g.branch_id)) { v.br[f] = br.get(g.branch_id); n++; } }
            set(v); if (host.isConnected) fill(host); A().toast?.(n ? T('Branches reprises : {n}', {n: String(n)}) : T('Aucun joueur ne porte le nom d’un invité.'));
        } catch (e) { A().toast?.(e?.message || String(e), 'error'); }
    }
    const open = () => { if (ext().idees36c?.openPalmares) { const d = ext().idees36c.openPalmares(); d?.querySelector?.('[data-jtp]')?.scrollIntoView?.({block: 'start'}); return d; } };
    const API = {add, remove, open, fill, table, clean, KEY};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_JEUX_POINTS = API;
})(typeof window !== 'undefined' ? window : globalThis);
