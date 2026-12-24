/**
 * 🌍 « Où chercher ? » et 🧩 « Les murs de brique » — les écrans (le moteur de pertinence est dans app-ou-chercher-core.js,
 * les données dans lib/ou_chercher.php).
 *
 * Construit sur l'existant, sans rien recopier :
 *  - les sites : la liste de « Chercher sur internet » (A().webSearchAllSites : app.js, lots « sources ouvertes », Mes sites)
 *    et les registres des lots (window.LCNDA_SOURCES_OUVERTES*, LCNDA_SO4…) lus À CHAQUE FOIS : un lot ajouté plus tard compte
 *    tout seul ; les adresses sont remplies par le même mécanisme (A().webSearchParams), le site s'ouvre dans le navigateur ;
 *  - « Gratuites seulement » : le réglage existant (LCNDA_EXT.sourcesOuvertes6.freeOnly, clé genealogie-sources-gratuites) ;
 *  - ✓ déjà cherché : un dépouillement du Journal des recherches (POST save_archive_digest, template_key « ouc:<site> ») ;
 *  - ＋ En faire une piste : une piste d'enquête (POST ou_chercher_piste) ;
 *  - Murs de brique : liste H10 (UI.listBar), statut K8, ↶ Annuler (H7), widget du tableau de bord (même moteur de widgets),
 *    une ligne par semaine dans « 🗓 Ma semaine de recherche » (lib/semaine.php).
 * Entrées : fiche (bloc « 🌍 Où chercher ? », menu ⋯ : « 🌍 Où chercher ? », « 🧱 Je bloque ici »), Recherche → Type de
 * recherche (« 🌍 Où chercher ? », « 🧩 Murs de brique »), widget « 🧩 Murs de brique ». Aucune requête sortante.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const C = () => window.LCNDA_OU_CHERCHER;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = async (action, body) => { const r = await api(action, {}, {method: 'POST', body}); return r?.result || r; };
    const plural = (n, w, pl) => (A()?.plural ? A().plural(n, w, pl) : `${n} ${n > 1 ? (pl || w + 's') : w}`);
    const i18n = (text, vars) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(text, vars) : String(text ?? '')); // 🌐 app-i18n.js
    const lsGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
    const lsJson = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (_) { return null; } };
    const badge = (t, k) => (UI().badge ? UI().badge(t, k) : `<span class="ui-badge is-${k}">${esc(t)}</span>`);
    const when = d => (d && UI().when ? UI().when(d) : esc(String(d || '').slice(0, 10)));
    const STATUS = {open: ['À chercher', ''], progress: ['En cours', 'blue'], solved: ['Résolu', 'green'], abandoned: ['Abandonné', 'grey']};
    const RESULT = {found: ['Trouvé', 'green'], none: ['Rien trouvé', 'grey'], partial: ['En partie', 'yellow'], review: ['À revoir', 'yellow']};
    const MISS = {both: 'ses deux parents', father: 'son père', mother: 'sa mère', '': 'rien (marqué à la main)'};

    /* ═════════════════════ « Gratuites seulement » : le réglage qui existe déjà ═════════════════════ */
    const FREE_KEY = () => window.LCNDA_SOURCES_OUVERTES_6?.FREE_KEY || 'genealogie-sources-gratuites';
    const freeOnly = () => (ext.sourcesOuvertes6?.freeOnly ? !!ext.sourcesOuvertes6.freeOnly() : lsGet(FREE_KEY(), '1') !== '0');
    const setFreeOnly = on => { if (ext.sourcesOuvertes6?.setFreeOnly) ext.sourcesOuvertes6.setFreeOnly(!!on); else lsSet(FREE_KEY(), on ? '1' : '0'); };

    /* ═════════════════════ le registre des sites, lu à chaque fois ═════════════════════ */
    /** les registres des lots « sources ouvertes » présents dans la page : LCNDA_SOURCES_OUVERTES, …_2 … _N, LCNDA_SO4… */
    function lots() {
        const out = [];
        Object.keys(window).forEach(name => {
            const m = name.match(/^LCNDA_(?:SOURCES_OUVERTES(?:_(\d+))?|SO(\d+))$/); if (!m) return;
            const G = window[name]; if (!G || !Array.isArray(G.SITES) || typeof G.url !== 'function') return;
            const n = Number(m[1] || m[2] || 1);
            out.push({n, G, prefix: n === 1 ? 'so_' : `so${n}_`});
        });
        return out.sort((a, b) => a.n - b.n);
    }
    /** les adresses que la personne a changées pour un lot (« ⚙️ Adresses des sites ») */
    function lotCustom(n) {
        const raw = lsJson(n === 1 ? 'genealogie-sources-ouvertes-sites' : `genealogie-sources-ouvertes-${n}-sites`) || {};
        return raw.urls && typeof raw.urls === 'object' ? {...raw.urls, cercles: raw.cercles || {}} : raw;
    }
    const groupCountry = (G, gid) => { const g = Array.isArray(G.GROUPS) ? G.GROUPS.find(x => x.id === gid || x.key === gid) : G.GROUPS?.[gid]; return g?.country || ''; };
    const META = ['icon', 'country', 'countries', 'years', 'where', 'on', 'place', 'region', 'paid', 'partlyPaid', 'note', 'rel', 'copy', 'needs', 'account', 'sensitive', 'existing'];
    /**
     * Tous les sites, au format du moteur : {key, label, group, icon, url(p), lot?, raw?, …règles}. D'abord ceux de « Chercher sur
     * internet » (mêmes clés, mêmes adresses), puis ceux des lots qui n'y sont pas ; les champs de règles des lots sont recopiés.
     */
    function allSites() {
        const map = new Map();
        (A()?.webSearchAllSites?.() || []).forEach(el => {
            if (!Array.isArray(el) || !el[0] || typeof el[3] !== 'function') return;
            const meta = el[4] && typeof el[4] === 'object' ? el[4] : {};
            map.set(String(el[0]), {key: String(el[0]), label: String(el[1] || el[0]).replace(/^\p{Extended_Pictographic}️?\s*/u, ''), group: el[2] || '', icon: meta.icon || '', url: el[3], ...meta});
        });
        const S6 = window.LCNDA_SOURCES_OUVERTES_6;
        lots().forEach(({n, G, prefix}) => {
            const custom = lotCustom(n);
            G.SITES.forEach(s => {
                if (!s || !s.key) return;
                if (Object.keys(s).some(k => /^lot\d$/.test(k) && map.has(`so${k.slice(3)}_${s[k]}`))) return; // déjà dans un autre lot
                const keys = [`${prefix}${s.key}`, s.key, s.existing, s.existing && `${prefix}${s.existing}`].filter(Boolean);
                const hit = keys.map(k => map.get(k)).find(Boolean);
                const meta = {};
                META.forEach(k => { if (s[k] !== undefined) meta[k] = s[k]; });
                if (!meta.country) { const c = groupCountry(G, s.group); if (c) meta.country = c; }
                if (s.partlyPaid) meta.paid = 'partiel'; else if (s.group === 'payant' && meta.paid === undefined) meta.paid = true; // Geneanet : gratuit, une partie payante
                if (hit) { META.forEach(k => { if (hit[k] === undefined && meta[k] !== undefined) hit[k] = meta[k]; }); hit.lot = hit.lot || G; hit.raw = hit.raw || s.key; return; }
                map.set(`${prefix}${s.key}`, {key: `${prefix}${s.key}`, label: String(s.label || s.key), group: s.group || '', lot: G, raw: s.key, ...meta,
                    url: p => G.url(s.key, p, custom)});
            });
        });
        if (S6) { (S6.PAID || []).forEach(k => { if (map.has(k)) map.get(k).paid = true; }); Object.keys(S6.PARTLY_PAID || {}).forEach(k => { if (map.has(k) && !map.get(k).paid) map.get(k).paid = 'partiel'; }); }
        // 🌍 les sites du monde et du plan (app-ou-chercher-monde.js) : FamilySearch par pays, PRDH, SHPF, noblesse… (règle, sorte, période)
        (window.LCNDA_OUC_MONDE?.SITES || []).forEach(s => { if (s?.key && typeof s.url === 'function' && !map.has(s.key)) map.set(s.key, {...s}); });
        return [...map.values()];
    }

    /** les adresses des Archives des départements de sa vie (une proposition par département) */
    function deptSites(ctx) {
        return ctx.depts.slice(0, 4).map(d => ({key: `ouc_ad_${d.code}`, icon: '🏛', label: i18n('{service} — état civil et registres paroissiaux', {service: d.service || i18n('Archives du département')}), group: 'Archives',
            url: () => d.url || `https://www.google.com/search?q=${encodeURIComponent(`${d.service || 'archives départementales ' + d.name} état civil registres paroissiaux en ligne ${d.place || ''}`.trim())}`,
            rel: {countries: ['fr'], base: 1.6, missing: ['birth', 'death', 'marriage', 'parents', 'father', 'mother'], why: c => {
                const at = d.place ? `${d.place} (${d.name})` : d.name;
                if (c.missing.has('birth')) return c.by ? i18n('Naissance inconnue : les registres de {place}, en ligne, autour de {year}', {place: at, year: c.by}) : i18n('Naissance inconnue : les registres de {place}, en ligne', {place: at});
                // P8 : l'acte qui va avec l'événement de ce département (un décès à Bourges : son acte de décès)
                const kind = ['DEAT', 'BURI', 'CREM'].includes(d.tag) ? 'death' : d.tag === 'MARR' || (!['BIRT', 'CHR', 'BAPM'].includes(d.tag) && c.tags.has('MARR')) ? 'marriage' : 'birth';
                if (c.missing.has('parents') || c.missing.has('father') || c.missing.has('mother')) return i18n(kind === 'death' ? 'Parents inconnus : son acte de décès à {place} donne souvent le nom de ses parents' : kind === 'marriage' ? 'Parents inconnus : son acte de mariage à {place} donne le nom de ses parents' : 'Parents inconnus : son acte de naissance à {place} donne le nom de ses parents', {place: at});
                if (c.missing.has('death')) return i18n('Décès inconnu : les registres de {place}', {place: at});
                return i18n(c.female ? 'Elle a vécu à {place} : l’état civil et les registres paroissiaux en ligne' : 'Il a vécu à {place} : l’état civil et les registres paroissiaux en ligne', {place: at});
            }}}));
    }

    /* ═════════════════════ une personne : ses données, ses propositions ═════════════════════ */
    const cache = new Map();
    async function loadPerson(pid, {detail = null, fresh = false} = {}) {
        if (!fresh && cache.has(pid)) return cache.get(pid);
        const [raw, det] = await Promise.all([api('ou_chercher_person', {id: pid}), detail ? Promise.resolve(detail) : api('person', {id: pid})]);
        const data = {raw, detail: det};
        cache.set(pid, data);
        return data;
    }
    /** les paramètres de l'adresse : le même mécanisme que « Chercher sur internet » (nom, années de vie, lieu de naissance) */
    function paramsOf(data, ctx) {
        let p = null;
        try {
            const wctx = A().webSearchContext(data.detail); if (data.tryLast) wctx.last = data.tryLast; // 🔤 une autre écriture de son nom (nameSelect) : pour chercher, jamais pour nommer
            const life = A().webSearchLifeRange ? A().webSearchLifeRange(wctx) : {from: ctx.by, to: ctx.dy};
            p = A().webSearchParams(wctx, {years: true, y1: life.from, y2: life.to, place: wctx.places?.[0]?.value || '', spouse: ''});
        } catch (_) { p = {first: ctx.first, last: ctx.last, name: ctx.name, place: ctx.places[0] || '', y1: ctx.by, y2: ctx.dy, year: ctx.by, q: `"${ctx.name}"`}; }
        const d = ctx.birthDept || ctx.depts[0] || null;
        return {...p, birthYear: p.birthYear || ctx.by || '', deathYear: p.deathYear || (ctx.deathKnown ? ctx.dy : ''), dept: d?.code || '', deptCode: d?.code || '', deptName: d?.name || '', county: d?.name || '',
            adUrl: d?.url || '', country: ctx.birthCountry ? (C().COUNTRY_NAME[ctx.birthCountry] || '') : '', port: p.place || '', insee: ''};
    }
    /** 🔤 chercher sous une autre écriture de son nom (une mauvaise lecture rangée par 🧾 « La mort vue par le fisc », un autre nom) ; rien s'il n'y en a pas */
    function nameSelect(view) {
        let names = []; try { names = A().webSearchContext(view.data.detail).names || []; } catch (_) {}
        const cur = view.data.tryLast || names[0]?.value;
        return names.length ? `<p class="ouc-last"><label>${esc(i18n('Chercher sous le nom'))} <select data-ouc-last>${names.map(n => `<option value="${esc(n.value)}"${n.value === cur ? ' selected' : ''}>${esc(n.label)}</option>`).join('')}</select></label></p>` : '';
    }
    document.addEventListener('change', e => {
        if (!e.target.matches?.('[data-ouc-last]')) return;
        const box = e.target.closest('[data-ouc-view]'), view = viewOf(e.target); if (!view?.data) return;
        view.data.tryLast = e.target.selectedIndex > 0 ? e.target.value : '';
        VIEWS.forEach(v => { if (v.data === view.data) v.redraw?.(); });
        box?.querySelector('[data-ouc-last]')?.focus();
    });
    /** les propositions rangées pour une personne */
    function suggest(data, {free = freeOnly()} = {}) {
        const ctx = C().context(data.raw);
        const S6 = window.LCNDA_SOURCES_OUVERTES_6;
        ctx.regions = S6?.regionOf ? [...new Set(ctx.depts.map(d => S6.regionOf({insee: d.code})?.key).filter(Boolean))] : [];
        const p = paramsOf(data, ctx);
        const sites = [...deptSites(ctx), ...allSites()].filter(s => {
            if (s.needs === 'adUrl' && !p.adUrl) return false;
            if (s.needs && s.needs !== 'adUrl' && !(s.needs === 'place' && p.place)) return false;
            return true;
        });
        sites.forEach(s => { try { s.href = A().safeUrl ? A().safeUrl(s.url(p)) : s.url(p); } catch (_) { s.href = ''; } try { s.host = new URL(s.href).hostname; } catch (_) { s.host = ''; } });
        const ok = sites.filter(s => s.href && /^https?:\/\//i.test(s.href));
        const r = C().rank(ok, ctx, {freeOnly: free});
        // deux propositions du même site pour la même raison : une seule
        const seen = new Set(); r.list = r.list.filter(x => { const k = `${x.site.host}|${x.reasons[0] || ''}`; if (seen.has(k)) return false; seen.add(k); return true; });
        return {ctx, p, ...r};
    }

    /* ═════════════════════ l'affichage d'une proposition ═════════════════════ */
    const PAID_BADGE = {paid: ['Payant', 'red'], partly: ['En partie payant', 'yellow'], library: ['Gratuit en bibliothèque', 'blue']};
    function rowHtml(x, {compact = false, extra = '', cls = ''} = {}) {
        const s = x.site, pb = PAID_BADGE[x.paid], prev = x.searched;
        const res = prev ? (prev.status === 'review' ? RESULT.review : RESULT[prev.result] || ['Cherché', 'grey']) : null;
        return `<li class="ouc-row${prev && prev.status !== 'review' ? ' is-done' : ''}${cls ? ' ' + cls : ''}" data-ouc-key="${esc(s.key)}">
            <span class="ouc-ico" aria-hidden="true">${esc(s.icon || (prev ? '✓' : '🌐'))}</span>
            <div class="ouc-main"><div class="ouc-name"><b>${esc(s.label)}</b>${pb ? ' ' + badge(pb[0], pb[1]) : ''}${res ? ` ${badge(res[0], res[1])} <small class="muted">${when(prev.date)}</small>` : ''}</div>
                <div class="ouc-why">${esc(x.reasons[0] || '')}</div>${!compact && x.reasons.length > 1 ? `<div class="ouc-why2">${x.reasons.slice(1).map(esc).join(' · ')}</div>` : ''}${compact ? '' : periodHtml(s)}${extra}</div>
            <div class="ouc-acts"><a class="button small${prev && prev.status !== 'review' ? ' secondary' : ''}" href="${esc(s.href)}" target="_blank" rel="noopener noreferrer" data-ouc-go title="S’ouvre dans ton navigateur, avec son nom déjà rempli">↗ Chercher</a>${prev && prev.status !== 'review' ? '' : `<button type="button" class="button small secondary" data-ouc-done title="Noter dans le Journal des recherches ce que ça a donné">✓ Déjà cherché</button>`}<button type="button" class="icon-button small" data-ouc-more title="Plus d’actions" aria-label="Plus d’actions">⋯</button></div></li>`;
    }
    /** 🗓 la période que couvre le registre et 🌐 en ligne / 🏛 sur place (règle du moteur, ou le site lui-même) */
    function periodHtml(s) {
        const r = C().ruleOf(s) || {};
        const per = Array.isArray(s.period) ? s.period : (r.from || r.to ? [r.from || 0, r.to || 0] : Array.isArray(s.years) ? s.years : null);
        const acc = s.access || '', AC = window.LCNDA_OUC_MONDE?.ACCESS?.[acc];
        if (!per && !AC) return '';
        const yNow = new Date().getFullYear();
        const pt = per ? (per[0] ? `${per[0]}–${per[1] && per[1] < yNow ? per[1] : i18n('aujourd’hui')}` : per[1] ? i18n('jusqu’en {y}', {y: per[1]}) : '') : '';
        return `<div class="ouc-meta">${pt ? `<span class="ouc-period">🗓 ${esc(pt)}</span>` : ''}${AC ? ` <span class="ouc-acc is-${esc(acc)}">${esc(AC[0])} ${esc(i18n(AC[1]))}</span>` : ''}</div>`;
    }
    function listHtml(rows, opts = {}) { return rows.length ? `<ul class="ouc-list">${rows.map(x => rowHtml(x, opts)).join('')}</ul>` : ''; }

    /* ═════════════════════ ✓ déjà cherché (Journal des recherches), ＋ piste ═════════════════════ */
    const VIEWS = new Map(); // un affichage → {pid, data, res, redraw}
    let uid = 0;
    const viewOf = el => VIEWS.get(el.closest('[data-ouc-view]')?.dataset.oucView || '');
    async function markSearched(view, x, result) {
        const ctx = view.res.ctx, pid = view.pid;
        const status = result === 'review' ? 'review' : 'done';
        let id = 0;
        try {
            const r = await post('save_archive_digest', {id: 0, archive_service: x.site.label.slice(0, 200), archive_url: x.site.href, template_key: `ouc:${x.site.key}`.slice(0, 120), record_type: 'autre', status,
                result: result === 'review' ? '' : result, city_name: ctx.places[0] || '', department: (ctx.birthDept || ctx.depts[0])?.name || '', year_text: C().lifeText(ctx),
                searched: `${ctx.name}${view.data?.tryLast ? ` (« ${view.data.tryLast} »)` : ''} — ${x.site.label}${x.reasons[0] ? ` (${x.reasons[0]})` : ''} — proposé par « Où chercher ? »`.slice(0, 900), sought_ids: [pid]});
            id = Number(r?.id || 0);
        } catch (e) { A().toast(e.message, 'error', {retry: () => markSearched(view, x, result)}); return; }
        await refreshView(view);
        const label = {found: 'Trouvé', none: 'Rien trouvé', review: 'À revoir'}[result];
        A().undoToast(i18n('✓ {result} sur {site} : noté dans le Journal des recherches', {result: i18n(label), site: x.site.label}), {undo: async () => { if (id) await post('delete_archive_digest', {id}); await refreshView(view); }});
    }
    async function makeLead(view, x) {
        const ctx = view.res.ctx;
        let r;
        // 🧺 choisir l'enquête (ou en créer une) au lieu de prendre la dernière ouverte (heritage-connexions.js ; éteint : comme avant)
        const where = ext.connexions?.leadTarget ? await ext.connexions.leadTarget(view.pid, `Où chercher ? — ${ctx.name}`) : {};
        if (where === null) return;
        try { r = await post('ou_chercher_piste', {person_id: view.pid, title: `Chercher sur ${x.site.label}`.slice(0, 200), url: x.site.href, notes: `${x.reasons.join('. ')}. — proposé par « 🌍 Où chercher ? » pour ${ctx.name}.`, ...where}); }
        catch (e) { A().toast(e.message, 'error'); return; }
        await refreshView(view);
        A().undoToast(r.link_id ? i18n('＋ Ajouté à la piste choisie : « Chercher sur {site} »', {site: x.site.label}) : i18n(r.created ? '＋ Piste ajoutée : « Chercher sur {site} » (nouvelle enquête « Où chercher ? »)' : '＋ Piste ajoutée : « Chercher sur {site} »', {site: x.site.label}), {undo: async () => {
            if (r.link_id) await post('cx_write', {op: 'item_link_remove', ids: [r.link_id]});
            if (r.item_id) await post('delete_investigation_item', {id: r.item_id});
            if (r.created && r.investigation_id) await post('delete_investigation', {id: r.investigation_id});
            await refreshView(view);
        }});
    }
    async function copyIfNeeded(x) {
        const s = x.site; if (!s.copy || !s.lot?.copyText) return;
        const t = s.lot.copyText(s.raw, x.p || {}); if (!t) return;
        try { await navigator.clipboard.writeText(t); A().toast(i18n('« {text} » est copié : colle-le dans la case de recherche du site ({key}).', {text: t, key: A().keys?.text ? A().keys.text('⌘V') : '⌘V'}), 'success'); } catch (_) {}
    }
    document.addEventListener('click', e => {
        const t = e.target; const row = t.closest?.('[data-ouc-key]'); if (!row) return;
        const view = viewOf(row); if (!view?.res) return;
        const key = row.dataset.oucKey, x = [...view.res.list, ...view.res.searched].find(r => r.site.key === key); if (!x) return;
        x.p = view.res.p;
        if (t.closest('[data-ouc-go]')) { copyIfNeeded(x); return; } // le lien s'ouvre tout seul dans le navigateur
        if (t.closest('[data-ouc-done]')) {
            e.preventDefault();
            UI().menuAt?.(t.closest('[data-ouc-done]'), [
                {icon: '✓', label: 'Trouvé', run: () => markSearched(view, x, 'found')},
                {icon: '∅', label: 'Rien trouvé', run: () => markSearched(view, x, 'none')},
                {icon: '↻', label: 'À revoir', run: () => markSearched(view, x, 'review')},
            ], {title: 'Ce que ça a donné'});
            return;
        }
        if (t.closest('[data-ouc-more]')) { e.preventDefault(); UI().menuAt?.(t.closest('[data-ouc-more]'), menuItems(view, x), {title: x.site.label}); }
    });
    function menuItems(view, x) {
        return [{icon: '↗', label: 'Chercher sur ce site', run: () => { copyIfNeeded(x); window.open(x.site.href, '_blank', 'noopener'); }},
            {icon: '✓', label: 'Trouvé', run: () => markSearched(view, x, 'found')}, {icon: '∅', label: 'Rien trouvé', run: () => markSearched(view, x, 'none')}, {icon: '↻', label: 'À revoir', run: () => markSearched(view, x, 'review')},
            '-', {icon: '＋', label: 'En faire une piste', run: () => makeLead(view, x)},
            {icon: '📋', label: 'Copier l’adresse', run: async () => { try { await navigator.clipboard.writeText(x.site.href); A().toast('Adresse copiée.', 'success'); } catch (_) {} }}];
    }
    // K14 : clic droit sur une proposition = son menu ⋯
    document.addEventListener('contextmenu', e => {
        const row = e.target.closest?.('.ouc-row[data-ouc-key]'); if (!row || e.shiftKey || !UI().contextMenu) return;
        const view = viewOf(row); const x = view?.res && [...view.res.list, ...view.res.searched].find(r => r.site.key === row.dataset.oucKey); if (!x) return;
        x.p = view.res.p; e.preventDefault(); e.stopPropagation(); UI().contextMenu(e, menuItems(view, x), {title: x.site.label});
    }, true);
    async function refreshView(view) {
        const last = view.data?.tryLast || '';
        try { view.data = await loadPerson(view.pid, {fresh: true, detail: view.data?.detail}); if (last) view.data.tryLast = last; } catch (_) {}
        view.redraw?.();
    }

    /* ═════════════════════ 1. Le bloc de la fiche ═════════════════════ */
    const BLOCK_N = 5, SHORT_N = 5;
    const SO = () => window.LCNDA_OUC_SORTES;
    const sortName = (s, long = false) => `${s.icon} ${i18n(long ? s.label : s.short)}`;
    /** les raccourcis de la fiche (maquette, écran 5) : « 🎖 Tout le militaire (8) », la sorte de son profil d'abord */
    function shortcutsHtml(res, pid) {
        if (!SO()) return '';
        const all = SO().shortcuts(res.ctx, res.list), top = all.slice(0, SHORT_N), rest = all.slice(SHORT_N);
        if (!top.length) return '';
        return `<div class="ouc-shortcuts" role="group" aria-label="${esc(i18n('Ouvrir la page filtrée sur une sorte de source'))}">${top.map(s => `<button type="button" class="ouc-chip${s.profile ? ' is-profile' : ''}" data-ouc-short="${esc(s.id)}" data-ouc-pid="${pid}">${esc(s.profile ? `${s.icon} ${i18n(SHORT_ALL[s.id] || s.short)}` : sortName(s))} <small>${s.n}</small></button>`).join('')}${rest.length ? `<button type="button" class="ouc-chip is-more" data-ouc-short-more="${pid}" title="${esc(i18n('Les autres sortes'))}" aria-label="${esc(i18n('Les autres sortes'))}">⋯</button>` : ''}</div>`;
    }
    /** 🧭 le plan de recherche dans le bloc de la fiche (app-ou-chercher-monde.js) : ses 3 premières étapes — ce qui manque, et où ça a
     *  le plus de chances d'être ; le plan entier (et « 🗓 Dans ma semaine ») sur la page */
    const PLAN_BLOCK_N = 3;
    function topTipHtml(res, pid) {
        const all = window.LCNDA_OUC_MONDE?.tips?.(res.ctx) || [], ts = all.slice(0, PLAN_BLOCK_N); if (!ts.length) return '';
        return `<div class="ouc-toptip ouc-blockplan" data-ouc-blockplan><p>🧭 <b>${esc(i18n('Ton plan de recherche'))}</b></p><ol>${ts.map(t => `<li><b>${esc(t.icon)} ${esc(t.title)}</b>${t.period ? ` <span class="ouc-period">🗓 ${esc(t.period)}</span>` : ''} — ${esc(t.why)}</li>`).join('')}</ol>
            <button type="button" class="link-button" data-ouc-page="${pid}">${esc(all.length > ts.length ? i18n('Tout le plan ({n} étapes) ↗', {n: all.length}) : i18n('Ton plan de recherche ↗'))}</button></div>`;
    }
    /** le libellé d'un raccourci de profil : « Tout le militaire » */
    const SHORT_ALL = {militaire: 'Tout le militaire', marins: 'Tout pour un marin', emigration: 'Tout sur l’émigration', metiers: 'Tout sur son métier', notaires: 'Tout chez les notaires'};
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks.ou_chercher = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || !C()) return '';
        return A().card(index, '🌍 Où chercher ?', '', `<div class="ouc-block" data-ouc-block="${Number(p.id)}">${UI().spinner ? UI().spinner('Je cherche les bons sites…') : '…'}</div>`, 'span-12',
            `<button type="button" class="button small secondary" data-ouc-page="${Number(p.id)}" title="Toutes les propositions, et celles déjà cherchées">Tout voir ↗</button>`);
    };
    ext.afterPerson = ext.afterPerson || [];
    ext.afterPerson.push(async detail => {
        const box = document.querySelector(`#workspace [data-ouc-block="${Number(detail?.person?.id) || 0}"]`); if (!box) return;
        const pid = Number(detail.person.id);
        const id = `b${++uid}`; box.dataset.oucView = id;
        const view = {pid, data: null, res: null};
        VIEWS.set(id, view);
        view.redraw = () => {
            if (!box.isConnected) { VIEWS.delete(id); return; }
            view.res = suggest(view.data);
            const top = view.res.list.slice(0, BLOCK_N);
            const n = view.res.list.length, done = view.res.searched.length;
            box.innerHTML = `<p class="ouc-intro">${i18n('Les sites les plus utiles pour {name}, d’après ses lieux, ses dates et ce qui manque. Chaque site s’ouvre dans ton navigateur, son nom déjà rempli.', {name: esc(view.res.ctx.name)})}</p>
                ${nameSelect(view)}${shortcutsHtml(view.res, pid)}${topTipHtml(view.res, pid)}${freeToggle()}${top.length ? listHtml(top, {compact: true}) : A().empty('Aucun site à proposer pour cette fiche.', {icon: '🌍', hint: 'Ajoute un lieu ou une date : les propositions s’affinent.'})}
                <p class="ouc-foot">${n > BLOCK_N ? `<button type="button" class="link-button" data-ouc-page="${pid}">${i18n('Voir les {n} autres propositions ↓', {n: n - BLOCK_N})}</button>` : ''}${done ? ` <span class="muted">· ✓ ${plural(done, 'site déjà cherché', 'sites déjà cherchés')}</span>` : ''}${view.res.hidden ? ` <span class="muted">· ${plural(view.res.hidden, 'site payant caché', 'sites payants cachés')}</span>` : ''}</p>`;
        };
        // le bloc grandit une fois rempli : si on est plus bas dans la fiche (adresse #personnes/1/documents…), rien ne bouge à l'écran
        const keep = fn => {
            const sc = (() => { for (let el = box.parentElement; el; el = el.parentElement) { const o = getComputedStyle(el).overflowY; if (/(auto|scroll)/.test(o) && el.scrollHeight > el.clientHeight) return el; } return document.scrollingElement; })();
            const above = !window.LCNDA_SHEET_LAZY?.steady?.(box) && box.getBoundingClientRect().bottom <= (sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top) + 1;
            const h0 = box.offsetHeight; fn();
            if (above) sc.scrollTop += box.offsetHeight - h0;
        };
        try { view.data = await loadPerson(pid, {detail, fresh: true}); keep(() => view.redraw()); }
        catch (e) { box.innerHTML = UI().notice ? UI().notice('error', e.message) : esc(e.message); }
    });
    const freeToggle = () => `<label class="ui-toggle ouc-free" title="Cache les sites payants (le même réglage que dans « Archives en ligne »)"><input type="checkbox" data-ouc-free ${freeOnly() ? 'checked' : ''}><i></i>Gratuites seulement</label>`;
    document.addEventListener('change', e => {
        if (!e.target.matches?.('[data-ouc-free]')) return;
        setFreeOnly(e.target.checked);
        VIEWS.forEach((v, k) => { if (v.redraw && v.data) v.redraw(); else VIEWS.delete(k); });
    });
    // un raccourci de la fiche : la page, filtrée sur cette sorte (sans toucher au choix retenu)
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-ouc-short]');
        if (b) { e.preventDefault(); openPerson(Number(b.dataset.oucPid) || 0, 'ou_chercher', {cats: [b.dataset.oucShort]}); return; }
        const m = e.target.closest?.('[data-ouc-short-more]'); if (!m) return;
        e.preventDefault();
        const pid = Number(m.dataset.oucShortMore), view = viewOf(m); if (!view?.res || !SO()) return;
        UI().menuAt?.(m, SO().shortcuts(view.res.ctx, view.res.list).slice(SHORT_N).map(s => ({icon: s.icon, label: `${i18n(s.short)} (${s.n})`, run: () => openPerson(pid, 'ou_chercher', {cats: [s.id]})})), {title: i18n('Les autres sortes')});
    });

    /* ═════════════════════ 2. La page (Recherche → 🌍 Où chercher ?) ═════════════════════ */
    const S = () => A().state;
    /** opts.cats : ouvrir la page filtrée sur ces sortes (raccourci de la fiche ; le choix retenu n'est pas écrasé) */
    function openPerson(pid, kind = 'ou_chercher', opts = {}) {
        const st = S(); if (pid) st.oucPerson = Number(pid);
        st.researchKind = kind;
        st.oucFrom = opts.cats?.length ? {pid: Number(pid) || 0, cats: opts.cats.map(String)} : null;
        if (kind === 'murs' && pid) st.oucOpenWall = Number(pid); // la page des murs l'ouvre une fois dessinée
        A().persistUiState?.();
        A().setModule('recherche');
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-ouc-page]'); if (!b) return;
        e.preventDefault(); openPerson(Number(b.dataset.oucPage) || 0);
    });
    const LB_KEY = 'recherche:ou_chercher';
    /** l'état des filtres : celui retenu par la barre H10 (pour toutes les personnes) */
    function savedFilters() {
        const s = UI().listBarState?.(LB_KEY) || {};
        const f = s.f || {};
        return {q: String(s.q || ''), cats: Array.isArray(f.cats) ? f.cats.map(String) : [], country: String(f.country || 'ses'), fr: !!f.fr, sort: String(s.sort || 'useful')};
    }
    /** les écartés d'une sorte, en mots (écran 3a) */
    const PROFILE_ASK = {marins: ['sailor', '⚓ Il était marin ? Le dire sur sa fiche'], militaire: ['soldier', '🎖 Il était soldat ? Le dire sur sa fiche'], emigration: ['emigrant', '🚢 Il a émigré ? Le dire sur sa fiche'], metiers: ['', '💼 Son métier ? Le dire sur sa fiche']};
    async function page(token, kind) {
        if (kind === 'murs') return wallsPage(token);
        const ws = document.getElementById('workspace'); const st = S();
        const pid = Number(st.oucPerson || st.currentPersonId || 0);
        const id = `p${++uid}`;
        ws.innerHTML = `<section class="page ouc-page" data-ouc-view="${id}" data-cadres-kinds="cards">${UI().pageHeader({where: 'Recherche', icon: '🌍', title: 'Où chercher ?',
            help: 'Pour une personne, les sites à consulter, les plus utiles d’abord : d’après ses lieux, son époque, son métier ou sa vie (soldat, marin, émigré…) et ce qui manque. Chaque site s’ouvre dans ton navigateur avec son nom déjà rempli ; note ensuite ce que ça a donné.',
            actions: ['<button type="button" class="button secondary" data-ouc-to-walls>🧱 Je bloque ici</button>']})}
            <div class="ouc-who"><span class="pk-lab">Pour qui ?</span>${A().pickerField ? A().pickerField({name: 'ouc_person', kind: 'person', value: pid || null}) : ''}</div>
            <div data-ouc-body>${pid ? (UI().spinner ? UI().spinner('Je cherche les bons sites…') : '…') : A().emptyState({icon: '🌍', text: 'Choisis une personne', hint: 'Ses lieux, ses dates et ce qui manque décident des sites proposés.'})}</div></section>`;
        ws.querySelector('[data-ouc-to-walls]').addEventListener('click', () => openPerson(0, 'murs'));
        ws.querySelector('.ouc-who').addEventListener('picker-change', e => { const v = Number(e.detail?.value) || 0; if (v) { st.oucPerson = v; view.fromFiche = null; view.f = savedFilters(); A().persistUiState?.(); load(v); } });
        const body = ws.querySelector('[data-ouc-body]');
        const from = st.oucFrom && (!st.oucFrom.pid || st.oucFrom.pid === pid) ? st.oucFrom : null;
        st.oucFrom = null;
        const view = {pid, data: null, res: null, tab: 'todo', shown: 15, rare: false, fromFiche: from ? {cats: from.cats} : null, f: savedFilters()};
        if (view.fromFiche) view.f = {...view.f, cats: view.fromFiche.cats};
        VIEWS.set(id, view);
        const filtersActive = f => !!(f.cats.length || (f.country && f.country !== 'ses') || f.fr || f.q);
        view.redraw = () => {
            if (!body.isConnected) { VIEWS.delete(id); return; }
            const res = view.res = suggest(view.data);
            const ctx = res.ctx, f = view.f, So = SO();
            const facts = [ctx.by ? `${C().lifeText(ctx)}` : '', ...[...ctx.countries.keys()].map(c => i18n(C().COUNTRY_NAME[c] || c)), ...ctx.depts.map(d => d.name), ...[...ctx.profiles].filter(k => C().PROFILES[k]).map(k => `${C().PROFILES[k][0]} ${i18n(C().PROFILES[k][1])}`), ...[...ctx.missing].map(m => `❓ ${i18n(C().MISSING[m])}`)].filter(Boolean);
            const outRows = res.out.map(o => ({...o, site: o.site}));
            const tabRows = {todo: res.list, done: res.searched, out: outRows};
            const keepF = rows => (So ? So.applyFilters(rows, f) : rows);
            const shownBy = {todo: keepF(res.list), done: keepF(res.searched), out: keepF(outRows)};
            const active = filtersActive(f);
            const TAB_L = {todo: [i18n('Proposés ({n})', {n: tabRows.todo.length}), i18n('Proposés ({n} sur {m})', {n: shownBy.todo.length, m: tabRows.todo.length}), i18n('Proposés ({n})', {n: shownBy.todo.length})],
                done: [i18n('✓ Déjà cherchés ({n})', {n: tabRows.done.length}), i18n('✓ Déjà cherchés ({n} sur {m})', {n: shownBy.done.length, m: tabRows.done.length}), i18n('✓ Déjà cherchés ({n})', {n: shownBy.done.length})],
                out: [i18n('Écartés ({n})', {n: tabRows.out.length}), i18n('Écartés ({n} sur {m})', {n: shownBy.out.length, m: tabRows.out.length}), i18n('Écartés ({n})', {n: shownBy.out.length})]};
            const tabs = ['todo', 'done', 'out'].map(k => [k, TAB_L[k][active ? 1 : 0], TAB_L[k][2]]);
            const n = So ? So.counts(tabRows[view.tab], f) : {};
            // la barre H10 : 🔍 Chercher · Filtrer ▾ (Sorte · Pays · Prix · Langue) · Trier
            const countries = [...ctx.countries.keys()];
            const nCountry = c => (So ? So.applyFilters(tabRows[view.tab], {...f, country: c}).length : 0);
            const bar = UI().listBar({key: LB_KEY, remember: view.fromFiche ? false : 'given', search: {placeholder: i18n('Chercher un site… (ex. Gallica, matricule)'), value: f.q},
                filters: [
                    {id: 'cats', label: i18n('Sorte de source'), type: 'check', options: (So?.SORTS || []).map(s => [s.id, sortName(s, true), sortName(s), n[s.id] || 0]), value: f.cats},
                    {id: 'country', label: i18n('Pays'), type: 'radio', dflt: 'ses', value: f.country, options: [['ses', countries.length ? i18n('Ses pays : {list}', {list: countries.map(c => i18n(C().COUNTRY_NAME[c] || c)).join(', ')}) : i18n('Ses pays'), '', shownBy[view.tab].length],
                        ...countries.map(c => [c, i18n('Un seul : {country}', {country: i18n(C().COUNTRY_NAME[c] || c)}), i18n('Pays : {country}', {country: i18n(C().COUNTRY_NAME[c] || c)}), nCountry(c)]),
                        ['monde', i18n('Sites du monde entier seulement (FamilySearch, Geneanet…)'), i18n('🌍 Monde entier'), nCountry('monde')]]},
                    {id: 'free', label: i18n('Prix'), type: 'check', text: res.hidden ? i18n('Gratuites seulement · {n}', {n: plural(res.hidden, 'payant caché', 'payants cachés')}) : i18n('Gratuites seulement'), chipLabel: i18n('💶 Gratuites seulement'), value: freeOnly()},
                    {id: 'fr', label: i18n('Langue'), type: 'check', text: i18n('En français seulement'), chipLabel: i18n('🇫🇷 En français'), value: f.fr},
                ],
                sort: {options: [['useful', i18n('Les plus utiles')], ['az', i18n('A → Z')], ['free', i18n('Gratuits d’abord')]], value: f.sort},
                onChange: state => {
                    const ff = state.filters;
                    if (!!ff.free !== freeOnly()) setFreeOnly(!!ff.free);
                    view.f = {q: state.q, cats: (ff.cats || []).map(String), country: String(ff.country || 'ses'), fr: !!ff.fr, sort: state.sort || 'useful'};
                    view.shown = 15; view.redraw();
                }});
            bar.classList.add('ouc-listbar');
            const rows = So ? So.sortRows(shownBy[view.tab], f.sort) : shownBy[view.tab];
            // la rangée de pastilles toujours visibles (même état que « Filtrer ▾ »), ordre fixe, une sorte à 0 en pointillé à la fin
            const sorts = So ? So.SORTS.filter(s => !s.rare || view.rare || f.cats.includes(s.id)) : [];
            const chip = s => `<button type="button" class="ouc-chip${f.cats.includes(s.id) ? ' is-on' : ''}${n[s.id] ? '' : ' is-zero'}" data-ouc-sort="${esc(s.id)}" aria-pressed="${f.cats.includes(s.id)}" title="${esc(sortName(s, true))}">${esc(sortName(s))} <small>${n[s.id] || 0}</small></button>`;
            const rareN = So ? So.SORTS.filter(s => s.rare && !sorts.includes(s)).length : 0;
            const chipsHtml = So ? `<div class="ouc-sorts" role="group" aria-label="${esc(i18n('Sorte de source'))}"><span class="ouc-sorts-lab">${esc(i18n('Sorte'))}</span>${[...sorts.filter(s => n[s.id]), ...sorts.filter(s => !n[s.id])].map(chip).join('')}${rareN ? `<button type="button" class="ouc-chip is-more" data-ouc-rare aria-expanded="false">＋${rareN} ▾</button>` : view.rare ? `<button type="button" class="ouc-chip is-more" data-ouc-rare aria-expanded="true">−</button>` : ''}</div>` : '';
            const fromHtml = view.fromFiche ? `<p class="ouc-from"><span class="ui-badge is-blue">${esc(i18n('🔗 depuis sa fiche'))}</span> ${esc(i18n('Ce filtre vient de sa fiche : ton choix habituel n’est pas changé.'))} <button type="button" class="link-button" data-ouc-from-off>${esc(i18n('Revenir à mon choix'))}</button></p>` : '';
            const catsLine = x => (So ? `<div class="ouc-cats">${So.catsOf(x.site).map(c => `<span>${esc(sortName(So.SORT[c] || So.OTHER))}</span>`).join('')}</div>` : '');
            let list;
            if (view.tab === 'out') list = rows.length ? outHtml(rows) : emptyHtml();
            else if (rows.length) {
                // 🗂 un cadre par site (réglage « Un cadre par personne », genealogie-cadres : oui au départ)
                const carded = !!UI().framesOn?.();
                list = `<ul class="ouc-list${carded ? ' is-cards' : ''}">${rows.slice(0, view.shown).map(x => rowHtml(x, {extra: catsLine(x), cls: carded ? 'ui-item-card' : ''})).join('')}</ul>` + (rows.length > view.shown ? `<button type="button" class="ui-more" data-ouc-more-rows>${rows.length - view.shown === 1 ? i18n('Voir le suivant ↓') : i18n('Voir les {n} suivants ↓', {n: Math.min(15, rows.length - view.shown)})}</button>` : '');
            } else list = emptyHtml();
            function outHtml(l) {
                return (So ? So.outGroups(l) : [{label: '', rows: l}]).map(g => `<section class="ouc-outg"><h4>${esc(i18n(g.label))} · ${g.rows.length}</h4><ul class="ouc-out">${g.rows.slice(0, 200).map(o => `<li><b>${esc(o.site.label)}</b> <span class="muted">— ${esc(o.why)}</span>${So ? ` ${So.catsOf(o.site).map(c => `<small class="ouc-cat">${esc((So.SORT[c] || So.OTHER).icon)}</small>`).join('')}` : ''}${g.id === 'low' && o.site.href ? ` <a class="link-button" href="${esc(o.site.href)}" target="_blank" rel="noopener noreferrer">${esc(i18n('↗ Chercher quand même'))}</a>` : ''}</li>`).join('')}</ul></section>`).join('');
            }
            function emptyHtml() {
                if (view.tab === 'done') return A().empty('Rien n’a encore été noté pour cette personne.', {icon: '✓', hint: 'Après une recherche, « ✓ Déjà cherché » la note dans le Journal des recherches.'});
                if (view.tab === 'out' && !active) return A().empty('Aucun site écarté.', {icon: '🌍'});
                if (!active || !So) return A().empty('Aucun site à proposer.', {icon: '🌍', hint: res.hidden ? i18n('{n} : décoche « Gratuites seulement ».', {n: plural(res.hidden, 'site payant est caché', 'sites payants sont cachés')}) : 'Ajoute un lieu ou une date sur la fiche.'});
                const sel = f.cats.map(c => So.SORT[c]).filter(Boolean), selTxt = sel.map(s => sortName(s, true)).join(' · ') || i18n('de ces filtres');
                const icon = sel[0]?.icon || '🔍';
                const everywhere = [...res.list, ...res.searched, ...outRows];
                const inRegistry = So.applyFilters(everywhere, f).length;
                const actions = [];
                let text = '', hint = '';
                if (view.tab === 'todo' && f.country && f.country !== 'ses' && !inRegistry) {
                    // 3b : aucun site connu de cette sorte dans ce pays
                    const other = {...f, country: 'ses'}, nOk = So.applyFilters(res.list, other).length, nOut = So.applyFilters(outRows, other).length;
                    text = i18n('Aucun site {sorts} pour ce pays ({country}) parmi les {n} sites que l’app connaît', {sorts: selTxt, country: i18n(C().COUNTRY_NAME[f.country] || (f.country === 'monde' ? 'Monde entier' : f.country)), n: everywhere.length + res.hidden});
                    hint = i18n('Pour ses autres pays : {ok} proposés ; {out} écartés.', {ok: nOk, out: nOut});
                    actions.push(`<button type="button" class="button small" data-ouc-country="ses">${esc(i18n('Ses autres pays ({n})', {n: nOk}))}</button>`);
                    if (nOut) actions.push(`<button type="button" class="button small secondary" data-ouc-see-out data-ouc-country-out="ses">${esc(i18n('Voir les {n} sites écartés', {n: nOut}))}</button>`);
                    actions.push(`<button type="button" class="button small secondary" data-ouc-add-site>${esc(i18n('＋ Ajouter un site à moi'))}</button>`);
                } else if (view.tab === 'todo') {
                    // 3a : tous les sites de cette sorte sont écartés pour lui : pourquoi, et quoi faire
                    const outs = So.applyFilters(outRows, f);
                    text = i18n('Aucun site {sorts} pour {name} ({life})', {sorts: selTxt, name: ctx.name, life: C().lifeText(ctx) || '?'});
                    if (outs.length) {
                        hint = `${esc(i18n('Les {n} sites de cette sorte sont écartés :', {n: outs.length}))}<ul class="ouc-why-list">${So.outGroups(outs).map(g => `<li><b>${g.rows.length}</b> · ${esc(i18n(g.label))} <span class="muted">(${esc(g.rows[0].why)})</span></li>`).join('')}</ul>`;
                        actions.push(`<button type="button" class="button small" data-ouc-see-out>${esc(i18n('Voir les {n} sites écartés', {n: outs.length}))}</button>`);
                    } else if (!inRegistry) hint = esc(i18n('Aucun site de cette sorte parmi ceux que l’app connaît.'));
                    sel.forEach(s => { const ask = PROFILE_ASK[s.id]; if (ask && !(ask[0] && ctx.profiles.has(ask[0]))) actions.push(`<button type="button" class="button small secondary" data-ouc-open-person="${view.pid}">${esc(i18n(ask[1]))}</button>`); });
                    sel.forEach(s => actions.push(`<button type="button" class="button small secondary" data-ouc-sort-off="${esc(s.id)}">${esc(i18n('Enlever {sort}', {sort: sortName(s)}))}</button>`));
                    if (!sel.length) actions.push(`<button type="button" class="button small secondary" data-ouc-clear>${esc(i18n('Tout effacer'))}</button>`);
                    return `<div class="ouc-empty" role="status"><div class="ouc-empty-ico" aria-hidden="true">${esc(icon)}</div><p><b>${esc(text)}</b></p>${hint ? `<div class="muted">${hint}</div>` : ''}<p class="ouc-empty-act">${actions.join('')}</p></div>`;
                } else {
                    text = i18n('Aucun site écarté avec ces filtres.');
                    actions.push(`<button type="button" class="button small secondary" data-ouc-clear>${esc(i18n('Tout effacer'))}</button>`);
                }
                return `<div class="ouc-empty" role="status"><div class="ouc-empty-ico" aria-hidden="true">${esc(icon)}</div><p><b>${esc(text)}</b></p>${hint ? `<p class="muted">${esc(hint)}</p>` : ''}<p class="ouc-empty-act">${actions.join('')}</p></div>`;
            }
            body.innerHTML = `<div class="ouc-facts" aria-label="Ce qui compte pour choisir">${facts.map(x => `<span class="ouc-fact">${esc(x)}</span>`).join('')}</div>${nameSelect(view)}
                <div data-ouc-bar-slot></div>${chipsHtml}${fromHtml}
                <div class="ouc-bar"><div class="ui-filters" role="tablist">${tabs.map(([k, l, short]) => `<button type="button" role="tab" aria-selected="${view.tab === k}" class="${view.tab === k ? 'is-active' : ''}" data-ouc-tab="${k}"><span class="ouc-tab-long">${esc(l)}</span><span class="ouc-tab-short">${esc(short)}</span></button>`).join('')}</div>
                <button type="button" class="button small secondary" data-ouc-open-person="${view.pid}">↗ Fiche</button><button type="button" class="button small secondary" data-ouc-wall-toggle>${view.data.raw.wall?.manual ? '🧱 Ne plus bloquer ici' : '🧱 Je bloque ici'}</button></div>
                ${list}
                ${view.tab === 'todo' && res.hidden && !f.cats.length ? `<p class="ui-hint">${i18n('{n} par « Gratuites seulement ».', {n: plural(res.hidden, 'site payant caché', 'sites payants cachés')})}</p>` : ''}
                ${view.data.raw.leads?.length ? `<details class="ouc-leads"><summary>📌 ${plural(view.data.raw.leads.length, 'piste d’enquête', 'pistes d’enquête')}</summary><ul>${view.data.raw.leads.slice(0, 20).map(l => `<li>${esc(l.title)} <small class="muted">· ${esc(l.investigation)}</small> <button type="button" class="link-button" data-ouc-inv="${l.investigation_id}">↗ Ouvrir</button></li>`).join('')}</ul></details>` : ''}`;
            body.querySelector('[data-ouc-bar-slot]').replaceWith(bar);
            view.bar = bar;
            ext.ouChercher?.afterRedraw?.forEach(fn => { try { fn(view, body); } catch (_) {} });
        };
        const setCats = cats => { view.f = {...view.f, cats}; if (view.fromFiche || !view.bar) { view.shown = 15; view.redraw(); } else view.bar.setFilter('cats', cats); };
        body.addEventListener('click', async e => {
            const tb = e.target.closest('[data-ouc-tab]'); if (tb) { view.tab = tb.dataset.oucTab; view.shown = 15; view.redraw(); return; }
            const so = e.target.closest('[data-ouc-sort]'); if (so) { const k = so.dataset.oucSort, c = view.f.cats; setCats(c.includes(k) ? c.filter(x => x !== k) : [...c, k]); return; }
            if (e.target.closest('[data-ouc-rare]')) { view.rare = !view.rare; view.redraw(); return; }
            const off = e.target.closest('[data-ouc-sort-off]'); if (off) { setCats(view.f.cats.filter(x => x !== off.dataset.oucSortOff)); return; }
            if (e.target.closest('[data-ouc-from-off]')) { view.fromFiche = null; view.f = savedFilters(); view.redraw(); return; }
            if (e.target.closest('[data-ouc-clear]')) { if (view.bar && !view.fromFiche) view.bar.clear(true); else { view.f = {...view.f, cats: [], country: 'ses', fr: false, q: ''}; view.redraw(); } return; }
            const cty = e.target.closest('[data-ouc-country], [data-ouc-country-out]');
            if (cty) { const v = cty.dataset.oucCountry || cty.dataset.oucCountryOut; if (cty.hasAttribute('data-ouc-see-out')) view.tab = 'out'; view.f = {...view.f, country: v}; if (view.bar && !view.fromFiche) view.bar.setFilter('country', v); else view.redraw(); return; }
            if (e.target.closest('[data-ouc-see-out]')) { view.tab = 'out'; view.shown = 15; view.redraw(); return; }
            if (e.target.closest('[data-ouc-add-site]')) { Object.assign(S(), {module: S().module, maintenanceTab: 'design_sheets'}); await A().setModule('maintenance'); setTimeout(() => document.querySelector('#web-search-config')?.scrollIntoView({block: 'start'}), 300); return; }
            if (e.target.closest('[data-ouc-more-rows]')) { view.shown += 15; view.redraw(); return; }
            const op = e.target.closest('[data-ouc-open-person]'); if (op) { S().currentPersonId = view.pid; A().setModule('personnes'); return; }
            const inv = e.target.closest('[data-ouc-inv]'); if (inv) { Object.assign(S(), {currentInvestigationId: Number(inv.dataset.oucInv), enquetesTab: 'enquetes'}); A().setModule('enquetes'); return; }
            if (e.target.closest('[data-ouc-wall-toggle]')) { await toggleManual(view.pid, view.data.raw.person?.name || '', !view.data.raw.wall?.manual); await refreshView(view); }
        });
        async function load(p) {
            view.pid = p; body.innerHTML = UI().spinner ? UI().spinner('Je cherche les bons sites…') : '…';
            try { view.data = await loadPerson(p, {fresh: true}); } catch (e) { body.innerHTML = UI().notice ? UI().notice('error', e.message) : esc(e.message); return; }
            if (token !== S().workspaceToken) return;
            view.redraw();
        }
        if (pid) await load(pid);
    }

    /* ═════════════════════ 3. Les murs de brique ═════════════════════ */
    async function wallSave(pid, body) { return post('mur_save', {person_id: pid, ...body}); }
    async function toggleManual(pid, name, on) {
        let r; try { r = await wallSave(pid, {manual: on ? 1 : 0}); } catch (e) { A().toast(e.message, 'error'); return null; }
        A().undoToast(i18n(on ? '🧱 {name} : ajoutée aux murs de brique' : '🧱 {name} : ne bloque plus ici', {name: name || i18n('Cette personne')}), {undo: async () => { await post('mur_restore', {person_id: pid, prev: r.prev}); refreshWalls(); }});
        refreshWalls(); return r;
    }
    async function setStatus(pid, name, status, after) {
        let r; try { r = await wallSave(pid, {status}); } catch (e) { A().toast(e.message, 'error'); return; }
        const undo = async () => { await post('mur_restore', {person_id: pid, prev: r.prev}); await after?.(); refreshWalls(); };
        if (status === 'solved') A().undoToast(i18n('🎉 Bravo ! Le mur de {name} est tombé : une génération de plus à découvrir.', {name}), {undo, icon: '🎉'});
        else A().undoToast(`🧩 ${name} : ${STATUS[status][0].toLowerCase()}`, {undo});
        await after?.(); refreshWalls();
    }
    const wallsState = {data: null};
    async function loadWalls() { wallsState.data = await api('murs_de_brique'); congratulate(wallsState.data); return wallsState.data; }
    /** un mur tombé tout seul (ses parents sont maintenant dans la base) : félicitations, une seule fois */
    function congratulate(d) {
        (d?.newly_solved || []).forEach(w => A().undoToast?.(i18n('🎉 Bravo ! Le mur de {name} est tombé : ses parents sont maintenant dans ta base.', {name: w.name}), {icon: '🎉'}));
    }
    function refreshWalls() {
        if (S()?.module === 'recherche' && S().researchKind === 'murs' && document.querySelector('#workspace .ouc-walls')) wallsPaint?.();
        document.querySelectorAll('[data-ouc-walls-widget]').forEach(el => paintWidget(el));
    }
    const avatar = w => (UI().avatarOn?.() && UI().avatar ? UI().avatar({id: w.person_id, first_name: w.first_name, last_name: w.last_name, gender: w.gender, kind: w.kind}, 34)
        : `<span class="ouc-av is-${w.gender === 'female' ? 'f' : w.gender === 'male' ? 'm' : 'u'}" aria-hidden="true">${esc(((w.first_name || '?')[0] + (w.last_name || '')[0] || '').toUpperCase())}</span>`);
    const lifeOf = w => [w.birth ? `° ${w.birth.year || '?'}${w.birth.place ? ' ' + w.birth.place.split(',')[0] : ''}` : '', w.death ? `† ${w.death.year || '?'}${w.death.place ? ' ' + w.death.place.split(',')[0] : ''}` : ''].filter(Boolean).join(' · ');
    const statusBadge = w => (STATUS[w.status]?.[1] ? badge(STATUS[w.status][0], STATUS[w.status][1]) : '');
    let wallsPaint = null;
    async function wallsPage(token) {
        const ws = document.getElementById('workspace');
        ws.innerHTML = `<section class="page ouc-walls">${UI().pageHeader({where: 'Recherche', icon: '🧱', titleHtml: `${esc(i18n('Je bloque ici'))} <small class="ouc-aka">${esc(i18n('(murs de brique)'))}</small>`, title: 'Je bloque ici',
            help: 'Les ancêtres où tu bloques : un parent ou les deux manquent, ou tu l’as marqué « 🧱 Je bloque ici ». Pour chacun : ce qui a déjà été cherché, les sites à essayer, les indices de ta base.',
            primary: '<button type="button" class="button" data-ouc-wall-add>＋ Ajouter un mur…</button>', actions: ['<button type="button" class="button secondary" data-ouc-to-where>🌍 Où chercher ?</button>']})}
            <div data-ouc-wall-bar></div><div data-ouc-wall-list>${UI().spinner ? UI().spinner('Je cherche les murs…') : '…'}</div><div data-ouc-wall-more></div></section>`;
        ws.querySelector('[data-ouc-to-where]').addEventListener('click', () => openPerson(0, 'ou_chercher'));
        ws.querySelector('[data-ouc-wall-add]').addEventListener('click', async () => {
            const it = await (window.LCNDA_PICKER || A()).openPicker?.({kind: 'person', title: 'Sur qui bloques-tu ?'});
            if (!it || !Number(it.id)) return;
            await toggleManual(Number(it.id), it.title || '', true);
        });
        let d;
        try { d = await loadWalls(); } catch (e) { ws.querySelector('[data-ouc-wall-list]').innerHTML = UI().notice ? UI().notice('error', e.message) : esc(e.message); return; }
        if (token !== S().workspaceToken) return;
        let shown = 40;
        const gens = [...new Set(d.items.map(w => w.generation).filter(Boolean))].sort((a, b) => a - b);
        const bar = UI().listBar({key: 'recherche:murs', search: {placeholder: 'Chercher un nom… (ex. Martin, Naves)'},
            filters: [{id: 'status', label: 'Statut', type: 'check', options: Object.entries(STATUS).map(([k, v]) => [k, v[0], v[0], d.counts[k] || 0]), value: ['open', 'progress']},
                {id: 'miss', label: 'Ce qui manque', type: 'check', options: [['both', 'Les deux parents', 'Deux parents', d.counts.both || 0], ['father', 'Le père', 'Père', d.counts.father || 0], ['mother', 'La mère', 'Mère', d.counts.mother || 0]]},
                {id: 'manual', label: 'Marqués à la main', chipLabel: '🧱 À la main', type: 'check'},
                {id: 'gen', label: 'Génération', type: 'radio', options: [['', 'Toutes'], ...gens.map(g => [String(g), i18n('Génération {n}', {n: g})])], dflt: ''}],
            view: {dflt: 'list', what: 'fiches'},
            sort: {options: [['gen', 'Génération, puis Sosa'], ['az', 'A → Z'], ['za', 'Z → A'], ['recent', 'Plus récents']], value: 'gen'},
            onChange: () => { shown = 40; paint(); }});
        ws.querySelector('[data-ouc-wall-bar]').appendChild(bar);
        const list = ws.querySelector('[data-ouc-wall-list]'), more = ws.querySelector('[data-ouc-wall-more]');
        const fold = s => C().fold(s);
        function rows() {
            const st = bar.state, f = st.filters, q = fold(st.q);
            let l = (wallsState.data?.items || []).filter(w => (!q || fold(`${w.name} ${w.birth?.place || ''} ${w.death?.place || ''} ${w.note}`).includes(q))
                && (!f.status?.length || f.status.includes(w.status)) && (!f.miss?.length || f.miss.includes(w.missing)) && (!f.manual || w.manual) && (!f.gen || String(w.generation) === f.gen));
            if (st.sort === 'az' || st.sort === 'za' || st.sort === 'recent') l = UI().sortItems(l, st.sort, {name: w => `${w.last_name} ${w.first_name}`, date: w => w.updated_at});
            return l;
        }
        function paint() {
            const st = bar.state, l = rows(), part = l.slice(0, shown);
            bar.setCount(l.length, 'mur');
            const cards = st.view === 'cards';
            const items = part.map(w => {
                const l1 = [w.sosa ? `Sosa ${w.sosa}` : 'Hors lignée', w.generation ? `génération ${w.generation}` : '', lifeOf(w)].filter(Boolean).join(' · ');
                const l2 = `Manque : ${MISS[w.missing] ?? '—'}${w.searched ? ` · 🔍 ${plural(w.searched, 'recherche')}` : ''}${w.leads ? ` · 📌 ${plural(w.leads, 'piste')}` : ''}${w.note ? ` · ✎ ${w.note.slice(0, 60)}` : ''}`;
                return {thumb: avatar(w), name: w.name, open: `data-ouc-wall="${w.person_id}"`, openLabel: 'Ouvrir', attrs: `data-ouc-wall-row="${w.person_id}"`,
                    lines: cards ? [l1, l2] : [{html: `${statusBadge(w)}${w.manual ? ' ' + badge('🧱 À la main', 'grey') : ''} ${esc(l1)}`}, l2],
                    badges: cards ? [w.sosa ? {text: `Sosa ${w.sosa}`, kind: 'sosa'} : '', STATUS[w.status]?.[1] ? {text: STATUS[w.status][0], kind: STATUS[w.status][1]} : '', w.manual ? {text: '🧱 À la main', kind: 'grey'} : ''].filter(Boolean) : [],
                    when: w.updated_at || '', whenLabel: 'Modifié', actions: `<button type="button" class="button small secondary" data-ouc-wall="${w.person_id}">Ouvrir</button>`};
            });
            list.innerHTML = l.length ? UI().itemsHtml(st.view, items) : (wallsState.data.items.length
                ? A().emptyState({icon: '🔍', text: 'Aucun mur ne correspond', hint: 'Retire un filtre ou change la recherche.'})
                : A().emptyState({icon: '🎉', text: 'Aucun mur de brique', hint: 'Tous tes ancêtres connus ont leurs deux parents. Si tu bloques quelque part, marque-le « 🧱 Je bloque ici ».', action: {label: '＋ Ajouter un mur…', attrs: 'data-empty-click="[data-ouc-wall-add]"'}}));
            more.innerHTML = '';
            if (l.length > shown && UI().moreButton) more.appendChild(UI().moreButton({remaining: l.length - shown, step: 40, onClick: () => { shown += 40; paint(); }}));
        }
        wallsPaint = async () => { try { await loadWalls(); } catch (_) {} paint(); };
        list.addEventListener('click', e => { const b = e.target.closest('[data-ouc-wall]'); if (b) { e.preventDefault(); openWall(Number(b.dataset.oucWall)); } });
        paint();
        if (S().oucOpenWall) { const w = S().oucOpenWall; S().oucOpenWall = 0; openWall(w); }
    }
    // K14 : clic droit sur une ligne de mur
    document.addEventListener('contextmenu', e => {
        const row = e.target.closest?.('[data-ouc-wall-row]'); if (!row || e.shiftKey || !UI().contextMenu) return;
        const pid = Number(row.dataset.oucWallRow), w = wallsState.data?.items.find(x => x.person_id === pid); if (!w) return;
        e.preventDefault(); e.stopPropagation();
        UI().contextMenu(e, [{icon: '↗', label: 'Ouvrir', run: () => openWall(pid)}, {icon: '🌍', label: 'Où chercher ?', run: () => openPerson(pid)},
            ...Object.entries(STATUS).filter(([k]) => k !== w.status).map(([k, v]) => ({icon: k === 'solved' ? '🎉' : '🧩', label: v[0], run: () => setStatus(pid, w.name, k)})),
            ...(w.manual ? ['-', {icon: '🧱', label: 'Ne plus bloquer ici', run: () => toggleManual(pid, w.name, false)}] : [])], {title: w.name});
    }, true);

    /** la fenêtre d'un mur : déjà cherché · pistes proposées · indices · note et statut */
    async function openWall(pid) {
        if (!pid) return;
        if (!ext.openDialog) return;
        const dlg = ext.openDialog({eyebrow: i18n('🧱 JE BLOQUE ICI (MUR DE BRIQUE)'), title: i18n('Je bloque ici'), wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="ouc-wall" data-ouc-wall-box>${UI().spinner ? UI().spinner('Je rassemble ce que tu sais…') : '…'}</div>`});
        const box = dlg?.querySelector('[data-ouc-wall-box]'); if (!box) return;
        let data, det, wall;
        const id = `w${++uid}`; box.dataset.oucView = id;
        const view = {pid, data: null, res: null};
        VIEWS.set(id, view);
        const load = async () => {
            [data, det] = await Promise.all([loadPerson(pid, {fresh: true}), api('mur_de_brique', {id: pid})]);
            view.data = data;
            if (!wallsState.data) { try { await loadWalls(); } catch (_) {} }
            wall = wallsState.data?.items.find(w => w.person_id === pid) || {person_id: pid, name: data.raw.person.name, status: data.raw.wall?.status || 'open', note: data.raw.wall?.note || '', manual: !!data.raw.wall?.manual, missing: ''};
        };
        view.redraw = () => {
            if (!box.isConnected) { VIEWS.delete(id); return; }
            const res = view.res = suggest(view.data);
            const h = dlg.querySelector('.modal-head h2'); if (h) h.textContent = i18n('Je bloque ici : {name}', {name: data.raw.person.name});
            const todo = res.list.slice(0, 6);
            const journal = det.journal || [], leads = det.leads || [], hints = det.hints || [];
            const hint = x => `<li class="ouc-hint is-${esc(x.sort)}"><span aria-hidden="true">${{homonym: '👥', witness: '✍', census: '🏠', dna: '🧬'}[x.sort] || '•'}</span> ${x.person_id ? `<button type="button" class="table-link" data-ouc-open-p="${x.person_id}">${esc(x.name)}</button>` : `<b>${esc(x.name)}</b>`} <span class="muted">— ${esc(x.text)}</span></li>`;
            box.innerHTML = `<div class="ouc-wall-head">${avatar({...wall, first_name: data.raw.person.first, last_name: data.raw.person.last, gender: data.raw.person.gender})}<div><b>${esc(data.raw.person.name)}</b>
                <div class="muted">${esc([wall.sosa ? `Sosa ${wall.sosa}` : '', wall.generation ? `génération ${wall.generation}` : '', C().lifeText(res.ctx), wall.missing ? `manque ${MISS[wall.missing]}` : ''].filter(Boolean).join(' · '))}</div></div>
                <div class="segmented ouc-status" role="radiogroup" aria-label="${i18n('Statut')}">${Object.entries(STATUS).map(([k, v]) => `<button type="button" class="${wall.status === k ? 'is-active' : ''}" data-ouc-st="${k}" aria-pressed="${wall.status === k}">${k === 'solved' ? '🎉 ' : ''}${esc(v[0])}</button>`).join('')}</div></div>
                <div class="ouc-wall-grid">
                  <section><h4>🔍 Déjà cherché <small>${journal.length + leads.length + (det.courriers || []).length}</small></h4>
                    ${journal.length || leads.length || det.courriers?.length ? `<ul class="ouc-mini">${journal.slice(0, 12).map(j => `<li>${j.result && RESULT[j.result] ? badge(RESULT[j.result][0], RESULT[j.result][1]) + ' ' : ''}${esc(j.title)} <small class="muted">${when(j.date)}</small></li>`).join('')}
                      ${(det.courriers || []).map(c => `<li>✉️ ${esc(c.objet)} — ${esc(c.destinataire)} <small class="muted">${esc(c.statut)}</small></li>`).join('')}
                      ${leads.map(l => `<li>📌 ${esc(l.title)} <small class="muted">· ${esc(i18n({to_explore_priority: 'à explorer en priorité', to_explore: 'à explorer', promising: 'prometteuse', explored: 'explorée', closed: 'fermée'}[l.status] || l.status))}</small> <button type="button" class="link-button" data-ouc-inv="${l.investigation_id}">↗</button></li>`).join('')}</ul>`
                      : A().empty('Rien de noté pour l’instant.', {icon: '🔍'})}
                    ${det.hypotheses?.length ? `<p class="muted">🤔 ${plural(det.hypotheses.length, 'hypothèse')} : ${det.hypotheses.slice(0, 3).map(x => esc(x.title)).join(' · ')}</p>` : ''}</section>
                  <section><h4>🌍 À essayer <small>${res.list.length}</small></h4>${todo.length ? listHtml(todo, {compact: true}) : A().empty('Tous les sites proposés ont été cherchés.', {icon: '✓'})}
                    ${res.list.length > todo.length ? `<button type="button" class="link-button" data-ouc-page="${pid}">${i18n('Voir les {n} autres ↗', {n: res.list.length - todo.length})}</button>` : ''}</section>
                  <section><h4>💡 Indices dans ta base <small>${hints.length}</small></h4>${hints.length ? `<ul class="ouc-mini">${hints.slice(0, 12).map(hint).join('')}</ul>` : A().empty('Pas d’homonyme, de témoin ni de voisin repéré.', {icon: '💡'})}</section>
                  <section><h4>✎ ${i18n('Note')}</h4><textarea class="ouc-note" data-ouc-note rows="4" maxlength="4000" placeholder="Ce que tu sais, ce que tu soupçonnes, où tu as déjà regardé…">${esc(wall.note || '')}</textarea><p class="ui-hint" data-ouc-note-hint>Gardée toute seule.</p>
                    <label class="ui-toggle"><input type="checkbox" data-ouc-manual ${wall.manual ? 'checked' : ''}><i></i>🧱 Je bloque ici (marqué à la main)</label></section>
                </div>`;
            try { ext.ouChercher?.plus?.mountWall?.(view, box); } catch (e) { console.error(e); } // 🇳🇱🇧🇪 Open Archives dans la fenêtre du mur (heritage-ou-chercher-plus.js)
        };
        try { await load(); view.redraw(); } catch (e) { box.innerHTML = UI().notice ? UI().notice('error', e.message) : esc(e.message); return; }
        let noteT = 0;
        box.addEventListener('input', e => {
            if (!e.target.matches('[data-ouc-note]')) return;
            clearTimeout(noteT); const v = e.target.value;
            noteT = setTimeout(async () => { try { const r = await wallSave(pid, {note: v}); wall.note = v; const hnt = box.querySelector('[data-ouc-note-hint]'); if (hnt) { hnt.textContent = '✓ Enregistré'; hnt.classList.add('is-ok'); } const w = wallsState.data?.items.find(x => x.person_id === pid); if (w) w.note = v; void r; } catch (err) { A().toast(err.message, 'error'); } }, 600);
        });
        box.addEventListener('change', async e => {
            if (!e.target.matches('[data-ouc-manual]')) return;
            await toggleManual(pid, data.raw.person.name, e.target.checked); wall.manual = e.target.checked;
        });
        box.addEventListener('click', async e => {
            const st = e.target.closest('[data-ouc-st]');
            if (st && st.dataset.oucSt !== wall.status) { await setStatus(pid, data.raw.person.name, st.dataset.oucSt, async () => { await load(); view.redraw(); }); return; }
            const op = e.target.closest('[data-ouc-open-p]'); if (op) { dlg.close(); S().currentPersonId = Number(op.dataset.oucOpenP); A().setModule('personnes'); return; }
            const inv = e.target.closest('[data-ouc-inv]'); if (inv) { dlg.close(); Object.assign(S(), {currentInvestigationId: Number(inv.dataset.oucInv), enquetesTab: 'enquetes'}); A().setModule('enquetes'); return; }
            if (e.target.closest('[data-ouc-page]')) dlg.close();
        });
    }

    /* ═════════════════════ 4. Le widget « 🧩 Murs de brique » (même moteur de widgets) ═════════════════════ */
    ext.dashboard = ext.dashboard || {};
    function widgetBody(d, limit) {
        if (!d) return A().empty('Les murs de brique n’ont pas pu être lus.', {icon: '⛔'});
        const open = d.items.filter(w => w.status === 'open' || w.status === 'progress');
        const c = d.counts || {};
        const pills = [c.open ? badge(i18n('{n} à chercher', {n: c.open}), 'yellow') : '', c.progress ? badge(i18n('{n} en cours', {n: c.progress}), 'blue') : '', c.solved ? badge('🎉 ' + plural(c.solved, 'résolu', 'résolus'), 'green') : ''].join(' ');
        if (!open.length) return `${pills ? `<div class="ouc-w-counts">${pills}</div>` : ''}${A().empty(c.solved ? 'Tous tes murs sont tombés, bravo !' : 'Aucun mur de brique : tes ancêtres connus ont leurs parents.', {icon: '🎉'})}`;
        return `<div class="ouc-w-counts">${pills}</div><ul class="ouc-w-list">${open.slice(0, limit).map(w => `<li><button type="button" class="ouc-w-row" data-ouc-wall-open="${w.person_id}">${avatar(w)}<span><b>${esc(w.name)}</b><small class="muted">${esc([w.sosa ? `Sosa ${w.sosa}` : '', `manque ${MISS[w.missing] ?? ''}`].filter(Boolean).join(' · '))}</small></span>${statusBadge(w)}</button></li>`).join('')}</ul>
            ${open.length > limit ? `<button type="button" class="link-button" data-ouc-walls-all>${i18n('Voir les {n} autres ↓', {n: open.length - limit})}</button>` : ''}`;
    }
    function paintWidget(el) {
        api('murs_de_brique').then(d => { wallsState.data = d; el.innerHTML = widgetBody(d, Number(el.dataset.limit) || 5); }).catch(() => {});
    }
    ext.dashboard.brick_walls = {
        load: () => api('murs_de_brique').then(d => { wallsState.data = d; congratulate(d); return d; }).catch(() => null),
        render: (index, widget, span, data) => {
            const limit = Math.max(1, Math.min(40, Number(widget?.limit) || 5));
            const n = data ? data.items.filter(w => w.status === 'open' || w.status === 'progress').length : '';
            return A().card(index, i18n('🧱 Je bloque ici (murs de brique)'), n, `<div data-ouc-walls-widget data-limit="${limit}">${widgetBody(data, limit)}</div>`, span,
                '<button type="button" class="button small secondary" data-ouc-walls-all title="Tous les murs de brique (Recherche)">Tout voir ↗</button>');
        },
    };
    document.addEventListener('click', e => {
        const o = e.target.closest?.('[data-ouc-wall-open]'); if (o) { e.preventDefault(); openWall(Number(o.dataset.oucWallOpen)); return; }
        if (e.target.closest?.('[data-ouc-walls-all]')) { e.preventDefault(); openPerson(0, 'murs'); }
    });

    /* ═════════════════════ 5. La fiche : menu ⋯ (🌍 Où chercher ?, 🧱 Je bloque ici) ═════════════════════ */
    // le menu ⋯ de la fiche (app-sections.js lit ext.personMoreItems : une fonction → une ligne ou null)
    ext.personMoreItems = ext.personMoreItems || [];
    const humanOf = detail => { const p = detail?.person; return p?.id && p.kind !== 'animal' ? p : null; };
    ext.personMoreItems.push(detail => { const p = humanOf(detail); return p ? {key: 'ou-chercher', icon: '🌍', label: 'Où chercher ?', run: () => openPerson(Number(p.id))} : null; });
    // et ses raccourcis (les 3 premiers du bloc, écran 5b) quand le bloc les a déjà calculés
    [0, 1, 2].forEach(i => ext.personMoreItems.push(detail => {
        const p = humanOf(detail); if (!p || !SO()) return null;
        const v = [...VIEWS.values()].find(x => x.pid === Number(p.id) && x.res && !x.bar); if (!v) return null;
        const s = SO().shortcuts(v.res.ctx, v.res.list)[i]; if (!s) return null;
        return {key: `ou-chercher-${i + 1}`, name: `Où chercher ? › raccourci n° ${i + 1}`, icon: '🌍', label: `› ${s.icon} ${i18n(s.short)} (${s.n})`, run: () => openPerson(Number(p.id), 'ou_chercher', {cats: [s.id]})};
    }));
    ext.personMoreItems.push(detail => {
        const p = humanOf(detail); if (!p) return null;
        const manual = !!(cache.get(Number(p.id))?.raw?.wall?.manual);
        return {key: 'mur', name: 'Je bloque ici (mur de brique)', icon: '🧱', label: manual ? 'Ne plus bloquer ici' : 'Je bloque ici (mur de brique)', run: async () => {
            let on = !manual; try { on = !(await loadPerson(Number(p.id), {fresh: true, detail})).raw.wall?.manual; } catch (_) {}
            await toggleManual(Number(p.id), A().personName?.(p) || p.first_name || '', on); cache.delete(Number(p.id)); }};
    });

    ext.ouChercher = {...(ext.ouChercher || {}), afterRedraw: ext.ouChercher?.afterRedraw || [], page, openPerson, openWall, allSites, suggest, loadPerson, lots, freeOnly, setFreeOnly, widgetBody, loadWalls};
})();
