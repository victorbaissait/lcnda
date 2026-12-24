/* LCNDA — 🏛 « Quel bureau pour quelle commune ? » : l’écran (chargé à la demande). Calculs : app-bureaux-core.js ; serveur :
 * lib/bureaux.php ; essai : tests/test-bureaux.js. La liste officielle des inventaires (ri-*.json.gz) ne fait que proposer :
 * rien n’est écrit sans un clic. */
(() => {
    'use strict';
    const B = window.LCNDA_BUREAUX_CORE; if (!B) return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, {ctx: 'archives', ...v}) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const plural = (n, a, b) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, a, b) : `${n} ${n < 2 ? a : b}`);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const res = r => (r && r.result !== undefined ? r.result : r);
    const get = (action, q) => A().api(action, q || {}).then(res);
    const post = (action, body) => A().api(action, {}, {method: 'POST', body}).then(res);
    const kiosk = () => document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const dialog = o => (ext.openDialog || A().openDialog)(o);
    const btn = (attrs, html, cls = 'button small secondary') => `<button type="button" class="${cls}" ${attrs}>${html}</button>`;
    const empty = (t, icon) => (A().empty ? A().empty(t, {icon}) : `<p>${esc(t)}</p>`);
    const KEY = 'genealogie-bureaux', SHOW = [['years', 'Les années'], ['cote', 'Cote'], ['service', 'Service d’archives'], ['address', 'Salle de lecture'], ['towns', 'Les communes'], ['note', 'Note']];
    const conf = () => { let o = {}; try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) {} return {hide: arr(o.hide), color: ['bureau', 'sorte', 'un'].includes(o.color) ? o.color : 'bureau'}; };
    const setConf = fn => { const c = conf(); fn(c); try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {} };
    const rootId = () => Number(A().state?.rootPersonId || A().state?.settings?.rootPersonId) || 0;
    let D = {offices: [], communes: [], places: {}, people: [], ancestors: 0}, IX = B.index(D);
    const views = new Set(); // les écrans à redessiner
    async function load() { D = await get('bur_list', {root: rootId()}); IX = B.index(D); return D; }
    async function refresh() { await load(); views.forEach(v => (v.el.isConnected ? v.draw() : views.delete(v))); await ext.refreshView?.(); }
    /** écrire, avec ↶ Annuler et ↷ Rétablir */
    async function write(body, msg) {
        let r = await post('bur_write', body); await refresh();
        undoToast(msg, {undo: async () => { await post('bur_write', {op: 'revert', before: r.before, made: r.made}); await refresh(); }, redo: async () => { r = await post('bur_write', body); await refresh(); }});
        return r;
    }
    const nameAll = o => (o.alias ? T('{alias} ({name})', {alias: o.alias, name: o.name}) : o.name);
    const years = (a, b) => (a && b ? T('de {a} à {b}', {a: String(a), b: String(b)}) : a ? T('depuis {a}', {a: String(a)}) : b ? T('jusqu’en {b}', {b: String(b)}) : '');
    const placeByName = name => Object.values(D.places || {}).find(p => B.bare(p.name) === B.bare(name));
    const placeOf = name => { const p = placeByName(name); return p ? {name: p.name, ins: B.okIns(p.ins) ? p.ins : '', dep: p.dep || B.depOf(p.ins), lat: p.lat, lon: p.lon} : {name: String(name || '').trim(), ins: '', dep: '', lat: null, lon: null}; };
    const townList = () => `<datalist id="bur-towns">${[...new Set([...Object.values(D.places || {}).map(p => p.name), ...D.communes.map(c => c.commune)])].filter(Boolean).slice(0, 3000).map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>`;

    /* ═════════ la liste officielle propose ═════════ */
    let INV = null;
    async function inventory() {
        if (INV) return INV;
        const gz = async name => { const r = await fetch(`assets/data/${name}.json.gz?v=1`); if (!r.ok) throw new Error(T('La liste des inventaires n’est pas là. Mets l’app à jour, elle reviendra.')); const b = new Uint8Array(await r.arrayBuffer());
            return b[0] !== 0x1f || b[1] !== 0x8b ? JSON.parse(new TextDecoder().decode(b)) : JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); };
        if (!window.LCNDA_INVENTAIRES) await window.LCNDA_LAZY?.load('regardeLa');
        const com = await gz('ri-communes'), data = await gz('ri-inventaires'); INV = window.LCNDA_INVENTAIRES.make(data, com); return INV;
    }
    /** les bureaux que la liste nomme pour le département de cette commune */
    async function proposals(kind, place, year) {
        const X = await inventory(); let p = place;
        const known = p.ins ? X.at(p.ins) : X.towns(p.name, 1, p.dep || '')[0];
        if (known && B.bare(known.name) === B.bare(p.name)) p = {...p, ins: known.ins, dep: known.dep, lat: p.lat ?? known.lat, lon: p.lon ?? known.lon, seat: known.seat, seatName: known.seatName};
        if (!p.dep) return {dep: '', list: []};
        const towns = []; for (const ins of X.ix.keys()) if (B.depOf(ins) === p.dep) towns.push(X.at(ins));
        const rows = X.search({dep: p.dep, k: B.KINDS[kind].inv, limit: 3000}).rows;
        const nope = new Set(X.deps.map(d => B.fold(X.depName(d))));
        const cat = B.catalogue(kind, rows, towns, n => nope.has(B.fold(n)));
        return {dep: p.dep, place: p, list: B.propose(kind, cat, {ins: p.ins, name: p.name, lat: p.lat, lon: p.lon, year, seat: p.seat, seatName: p.seatName}, {limit: 6})};
    }
    const WHY = {ici: 'porte le nom de la commune', canton: 'chef-lieu du canton', arr: 'chef-lieu d’arrondissement', km: ''};
    async function proposeDialog(kind, place, year) {
        const dg = dialog({eyebrow: T('LA LISTE OFFICIELLE'), title: `📚 ${T('Les bureaux nommés pour {c}', {c: place.name})}`, submitLabel: T('Fermer'), onSubmit: () => true, body: `<div class="bur-pad" data-bur-prop>${UI().spinner ? UI().spinner(T('Lecture de la liste…')) : '…'}</div>`});
        const box = dg.querySelector('[data-bur-prop]');
        let R; try { R = await proposals(kind, place, year); } catch (e) { box.textContent = e.message; return; }
        box.innerHTML = `<p>${esc(T('Ces noms sont écrits dans les titres des inventaires du département. La liste ne dit pas quelles communes chaque bureau couvrait : confirme seulement ce que tu as vérifié.'))}</p>
            ${R.list.length ? `<ul class="bur-li">${R.list.map((o, i) => `<li><div><b>${esc(o.name)}</b> <small>${esc([o.why === 'km' ? T('à {n} km', {n: o.km}) : T(WHY[o.why]), years(o.from, o.to), o.dated ? '' : T('pas pour cette année')].filter(Boolean).join(' · '))}</small><small>${esc(o.rows.slice(0, 2).map(r => [r.cote, r.title].filter(Boolean).join(' : ')).join(' — '))}</small></div>${btn(`data-bur-take="${i}"`, esc(T('C’est lui')), 'button small')}</li>`).join('')}</ul>` : empty(R.dep ? T('La liste ne nomme aucun bureau proche pour ce département.') : T('Je ne sais pas dans quel département est cette commune : ajoute-le sur la fiche du lieu.'), '📚')}`;
        box.addEventListener('click', async e => {
            const t = e.target.closest('[data-bur-take]'); if (!t || kiosk()) return; const o = R.list[Number(t.dataset.burTake)];
            officeDialog({kind, name: o.name, dep: R.dep, ins: o.ins, lat: o.lat, lon: o.lon, cote: o.rows[0]?.cote || ''}, R.place, 'liste'); dg.close();
        });
    }

    /* ═════════ un bureau : ses champs ; une commune : son bureau ═════════ */
    const F = [['name', 'Le bureau'], ['alias', 'Nom d’usage'], ['cote', 'Cote'], ['service', 'Service d’archives'], ['address', 'Salle de lecture (adresse)'], ['url', 'Lien'], ['note', 'Note']];
    function officeDialog(o = {}, town = null, source = 'moi') {
        if (kiosk()) return toast(T('Mode consultation : rien ne peut être modifié.'), 'error');
        const kind = o.kind || 'enr', same = D.offices.find(x => x.kind === kind && B.fold(x.name) === B.fold(o.name || '') && (!o.dep || !x.dep || x.dep === o.dep));
        const v = {...o, ...(same || {})}, list = D.offices.filter(x => x.kind === kind);
        dialog({eyebrow: T(B.KINDS[kind].one).toUpperCase(), title: `${B.KINDS[kind].ico} ${town ? T('Le bureau de {c}', {c: town.name}) : v.id ? T('Modifier le bureau') : T('Ajouter un bureau')}`, submitLabel: T('Enregistrer'),
            body: `<div class="bur-pad bur-form">${!v.id && !o.name && list.length && town ? `<label>${esc(T('Un bureau déjà écrit'))}<select name="old"><option value="">${esc(T('non, un nouveau'))}</option>${list.map(x => `<option value="${x.id}">${esc(nameAll(x))}</option>`).join('')}</select></label>` : ''}
                ${F.map(([k, l]) => `<label>${esc(T(l))}<input name="${k}" maxlength="${k === 'note' ? 1000 : k === 'url' ? 500 : 240}" value="${esc(v[k] || '')}" autocomplete="off"></label>`).join('')}
                <div class="bur-two"><label>${esc(T('Depuis'))}<input name="y1" inputmode="numeric" maxlength="4" value="${esc((town ? '' : v.y1) || '')}"></label><label>${esc(T('Jusqu’en'))}<input name="y2" inputmode="numeric" maxlength="4" value="${esc((town ? '' : v.y2) || '')}"></label></div>
                <label>${esc(T('Sa couleur sur la carte'))}<input type="color" name="color" value="${esc(B.colorOf(v))}"></label>
                <p class="bur-pc">${esc(T(B.KINDS[kind].how))} <a href="${esc(B.KINDS[kind].url)}" target="_blank" rel="noopener noreferrer">${esc(T(B.KINDS[kind].law))} ↗</a>${B.KINDS[kind].puis ? `. ${esc(T(B.KINDS[kind].puis))}` : ''}</p></div>`,
            onSubmit: async form => {
                const f = n => String(form.elements[n]?.value || '').trim(), oldId = Number(f('old')) || 0;
                let id = oldId || Number(v.id) || 0;
                if (!oldId) {
                    if (!f('name')) { toast(T('Écris le nom du bureau.'), 'error'); return false; }
                    const office = {id, kind, dep: v.dep || town?.dep || '', ins: v.ins || '', lat: v.lat, lon: v.lon, y1: town ? v.y1 : f('y1'), y2: town ? v.y2 : f('y2'), color: f('color') === B.colorOf({id}) ? v.color || '' : f('color')}; F.forEach(([k]) => { office[k] = f(k); });
                    if (!town) { await write({op: 'save', office}, T('Bureau enregistré.')); return true; }
                    const r = await post('bur_write', {op: 'save', office}); id = id || r.made.offices[0];
                    const link = {op: 'link', links: [{bureau_id: id, commune: town.name, ins: town.ins, dep: town.dep, lat: town.lat, lon: town.lon, y1: f('y1'), y2: f('y2'), source}]}, l = await post('bur_write', link);
                    await refresh();
                    let made = {offices: r.made.offices, communes: l.made.communes}; const before = r.before;
                    undoToast(T('Bureau de {c} enregistré.', {c: town.name}), {undo: async () => { await post('bur_write', {op: 'revert', before, made}); await refresh(); },
                        redo: async () => { const a = await post('bur_write', {op: 'save', office: {...office, id: made.offices.length ? 0 : id}}), nid = a.made.offices[0] || id, b = await post('bur_write', {op: 'link', links: [{...link.links[0], bureau_id: nid}]}); made = {offices: a.made.offices, communes: b.made.communes}; await refresh(); }});
                    return true;
                }
                await write({op: 'link', links: [{bureau_id: id, commune: town.name, ins: town.ins, dep: town.dep, lat: town.lat, lon: town.lon, y1: f('y1'), y2: f('y2'), source}]}, T('Bureau de {c} enregistré.', {c: town.name}));
                return true;
            }});
    }
    function copyDialog(officeId) {
        const o = D.offices.find(x => Number(x.id) === officeId), from = D.communes.filter(c => Number(c.bureau_id) === officeId); if (!o) return;
        dialog({eyebrow: T('RECOPIER'), title: `⧉ ${T('À une commune voisine')}`, submitLabel: T('Ajouter'),
            body: `<div class="bur-pad bur-form"><p>${esc(T('Le même bureau ({n}) pour d’autres communes : une par ligne.', {n: nameAll(o)}))}</p><label>${esc(T('Les communes'))}<textarea name="towns" rows="5"></textarea></label></div>`,
            onSubmit: async form => {
                const names = String(form.elements.towns.value).split(/[\n;]+/).map(s => s.trim()).filter(Boolean).slice(0, 200); if (!names.length) { toast(T('Écris au moins une commune.'), 'error'); return false; }
                const spans = from.length ? [...new Map(from.map(c => [`${c.y1}-${c.y2}`, c])).values()].slice(0, 1) : [{y1: 0, y2: 0}];
                await write({op: 'link', links: names.flatMap(n => { const p = placeOf(n); return spans.map(s => ({bureau_id: officeId, commune: p.name, ins: p.ins, dep: p.dep || o.dep, lat: p.lat, lon: p.lon, y1: s.y1, y2: s.y2, source: 'voisine'})); })}, T('Bureau recopié à {n}.', {n: plural(names.length, 'commune', 'communes')}));
                return true;
            }});
    }

    /* ═════════ une commune, une année : la réponse ═════════ */
    function answer(kind, place, y, ro) {
        const r = B.find(IX, kind, place, y), K = B.KINDS[kind];
        const one = x => `<li><b>${esc(nameAll(x.office))}</b> <small>${esc([years(...B.spanOf(x)), x.office.cote, x.office.address, T(B.SOURCES[x.link.source] || '')].filter(Boolean).join(' · '))}</small>${ro ? '' : `<span class="bur-acts">${btn(`data-bur-edit="${x.office.id}"`, `✎`)}${btn(`data-bur-unlink="${x.link.id}"`, `✕ ${esc(T('Retirer'))}`)}</span>`}</li>`;
        /* plusieurs bureaux à des dates différentes : dire quand la limite a changé (le dernier « Jusqu’en » suivi d’un autre bureau) */
        const cut = new Set(r.all.map(x => x.office.id)).size > 1 ? r.all.map(x => Number(B.spanOf(x)[1]) || 0).filter(Boolean).sort((a, b) => a - b)[0] : 0;
        return `<article class="bur-card"><h4>${K.ico} ${esc(T(K.name))}</h4>${r.state === 'ok' ? `<ul class="bur-li">${r.list.map(one).join('')}</ul>`
            : r.state === 'many' ? `<p>⚠ ${esc(T('Plusieurs bureaux vont avec cette année : à toi de vérifier.'))}</p><ul class="bur-li">${r.list.map(one).join('')}</ul>`
            : r.state === 'other' ? `<p>${esc(T('Écrit pour d’autres années :'))}</p><ul class="bur-li">${r.all.map(one).join('')}</ul>`
            : `<p>${esc(T('Bureau pas encore écrit. Demande-le à la salle de lecture, ou regarde la liste officielle.'))}</p>`}
            ${cut && r.state === 'ok' ? `<p class="bur-pc">${esc(T('La limite a changé après {f}. L’app choisit d’après l’année de la mort.', {f: String(cut)}))}</p>` : ''}
            ${ro ? '' : `<p class="bur-acts">${btn(`data-bur-write="${kind}" data-bur-town="${esc(place.name)}"`, `＋ ${esc(T('Écrire son bureau'))}`)}${btn(`data-bur-propose="${kind}" data-bur-town="${esc(place.name)}" data-bur-year="${y || ''}"`, `📚 ${esc(T('La liste propose'))}`)}</p>`}</article>`;
    }

    /* ═════════ ses ancêtres, bureau par bureau ═════════ */
    function byOffice(kind, people, ro) {
        const places = {}; for (const [id, p] of Object.entries(D.places || {})) places[id] = {...p, dep: p.dep || B.depOf(p.ins)};
        const g = B.group(IX, kind, people, places), who = l => l.map(p => `<button type="button" class="table-link" data-bur-person="${p.id}">${esc(p.name)}</button>${p.y ? ` (${p.y})` : ''}${p.many ? ' ⚠' : ''}`).join(', ');
        if (!g.n) return empty(T('Aucun ancêtre avec une commune de décès pour l’instant.'), '👤');
        const todo = g.offices.length, miss = g.missing.length;
        return `<p><b>${esc(todo + miss < 2 ? T('Une seule visite suffit.') : todo ? T('Commence par {b} : {n} d’un coup.', {b: nameAll(g.offices[0].office), n: plural(g.offices[0].people.length, 'ancêtre', 'ancêtres')}) : T('Écris d’abord les bureaux de ces communes.'))}</b></p>
            <ul class="bur-li">${g.offices.map(x => `<li><div><b>${esc(T('Bureau de {b}', {b: nameAll(x.office)}))} · ${esc(plural(x.people.length, 'ancêtre', 'ancêtres'))}</b><small>${who(x.people)}</small></div></li>`).join('')}
            ${g.missing.map(x => `<li><div><b>${esc(T('Bureau à trouver : {c}', {c: x.place.name}))}</b><small>${who(x.people)}</small></div>${ro ? '' : `<span class="bur-acts">${btn(`data-bur-write="${kind}" data-bur-town="${esc(x.place.name)}"`, '＋')}${btn(`data-bur-propose="${kind}" data-bur-town="${esc(x.place.name)}" data-bur-year="${x.people[0].y || ''}"`, '📚')}</span>`}</li>`).join('')}</ul>`;
    }

    /* ═════════ la carte ═════════ */
    function mapSvg(kind) {
        const off = new Map(D.offices.map(o => [Number(o.id), o])), mode = conf().color;
        const pts = D.communes.filter(c => c.kind === kind && off.has(Number(c.bureau_id))).map(c => { const p = placeByName(c.commune); return {c, o: off.get(Number(c.bureau_id)), lat: Number(c.lat ?? p?.lat), lon: Number(c.lon ?? p?.lon)}; }).filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon) && (x.lat || x.lon));
        const seats = D.offices.filter(o => o.kind === kind && o.lat != null && o.lon != null).map(o => ({o, lat: Number(o.lat), lon: Number(o.lon)}));
        const all = [...pts, ...seats]; if (!all.length) return empty(T('La carte se dessine quand tes communes ont une position (fiche du lieu).'), '🗺');
        const k = Math.cos(all[0].lat * Math.PI / 180), xs = all.map(p => p.lon * k), ys = all.map(p => -p.lat);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), span = Math.max(x1 - x0, y1 - y0, .05), W = 600, H = 400, s = Math.min((W - 160) / span, (H - 60) / span);
        const X = p => 80 + (p.lon * k - x0) * s + ((W - 160) - (x1 - x0) * s) / 2, Y = p => 30 + (-p.lat - y0) * s + ((H - 60) - (y1 - y0) * s) / 2;
        const used = [...new Map(all.map(p => [p.o.id, p.o])).values()];
        return `<svg class="bur-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Carte des bureaux'))}">${pts.map(p => { const seat = seats.find(q => q.o.id === p.o.id); return seat ? `<line x1="${X(p)}" y1="${Y(p)}" x2="${X(seat)}" y2="${Y(seat)}" stroke="${B.colorOf(p.o, mode)}" stroke-width="1.5"/>` : ''; }).join('')}
            ${seats.map(p => `<rect x="${X(p) - 7}" y="${Y(p) - 7}" width="14" height="14" fill="${B.colorOf(p.o, mode)}" stroke="currentColor" stroke-width="2"><title>${esc(nameAll(p.o))}</title></rect>`).join('')}
            ${pts.map(p => `<circle cx="${X(p)}" cy="${Y(p)}" r="5" fill="${B.colorOf(p.o, mode)}"><title>${esc(`${p.c.commune} : ${nameAll(p.o)}`)}</title></circle><text x="${X(p) + 8}" y="${Y(p) + 4}">${esc(p.c.commune)}</text>`).join('')}</svg>
            <p class="bur-leg">${used.map(o => `<span><i style="--c:${B.colorOf(o, mode)}"></i>${esc(nameAll(o))}</span>`).join('')}</p>`;
    }

    /* ═════════ le tableur ═════════ */
    const matrix = () => B.toRows(D, {t: s => T(s)});
    function exportList() { UI().exportRows?.({title: T('Quel bureau pour quelle commune ?'), name: 'bureaux', rows: matrix}); }
    function importFile() {
        if (kiosk()) return;
        const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.txt,.xlsx,text/csv';
        i.addEventListener('change', async () => {
            const f = i.files?.[0]; if (!f) return;
            try {
                const S = window.LCNDA_SHEET; let m;
                if (/\.xlsx$/i.test(f.name)) { const wb = await S.fromXlsx(new Uint8Array(await f.arrayBuffer())); const sh = wb.sheets[0]; m = sheetRows(sh); }
                else { const p = S.parseCSV(await f.text()); m = Array.isArray(p) ? p : p.rows; }
                const r = B.fromRows(m, {t: s => T(s)});
                if (!r.items.length) return toast(T('Aucune ligne lisible : il faut au moins une colonne « Bureau ».'), 'error');
                dialog({eyebrow: T('IMPORTER'), title: `⤒ ${T('Ta liste de bureaux')}`, submitLabel: T('Ajouter'), body: `<div class="bur-pad"><p>${esc(T('{n} à ajouter.', {n: plural(r.items.length, 'ligne', 'lignes')}))} ${r.bad.length ? esc(T('Lignes laissées de côté : {l}.', {l: r.bad.map(b => b.line).slice(0, 30).join(', ')})) : ''}</p></div>`,
                    onSubmit: async () => { await write({op: 'import', items: r.items}, T('Liste importée.')); return true; }});
            } catch (e) { toast(e.message, 'error'); }
        });
        i.click();
    }
    /** une feuille lue d’un .xlsx → des lignes de texte */
    function sheetRows(sh) {
        if (Array.isArray(sh?.rows) && Array.isArray(sh.rows[0])) return sh.rows;
        const m = []; for (const [ref, c] of Object.entries(sh?.cells || {})) { const x = /^([A-Z]+)(\d+)$/.exec(ref); if (!x) continue; let col = 0; for (const ch of x[1]) col = col * 26 + ch.charCodeAt(0) - 64; (m[Number(x[2]) - 1] ||= [])[col - 1] = c?.v ?? c?.value ?? c?.f ?? ''; }
        return Array.from(m, r => Array.from(r || [], v => String(v ?? '')));
    }

    /* ═════════ l’écran entier (Listes, ou une fenêtre) ═════════ */
    async function mount(el, start = {}) {
        el.innerHTML = UI().spinner ? UI().spinner(T('Chargement…')) : '';
        try { await load(); } catch (e) { el.innerHTML = UI().notice ? UI().notice('error', e.message) : esc(e.message); return; }
        const st = {town: start.town || '', year: start.year || '', kind: start.kind || 'enr'};
        const view = {el, draw() {
            const ro = kiosk(), c = conf(), hide = new Set(c.hide), offs = D.offices.filter(o => o.kind === st.kind);
            const towns = o => [...new Set(D.communes.filter(x => Number(x.bureau_id) === Number(o.id)).map(x => x.commune + (x.y1 || x.y2 ? ` (${years(x.y1, x.y2)})` : '')))].join(', ');
            el.innerHTML = `<div class="bur">
                <section class="bur-box"><h3>${esc(T('Une commune, une année'))}</h3><div class="bur-two"><label>${esc(T('Commune'))}<input data-bur-q="town" list="bur-towns" value="${esc(st.town)}" autocomplete="off"></label><label>${esc(T('Année de la mort'))}<input data-bur-q="year" inputmode="numeric" maxlength="4" value="${esc(st.year)}"></label></div>${townList()}
                    <div class="bur-grid">${st.town.trim() ? B.ORDER.map(k => answer(k, placeOf(st.town), B.year(st.year), ro)).join('') : `<p class="bur-pc">${esc(T('Écris une commune : son bureau de l’enregistrement, sa justice de paix, ses hypothèques et son recrutement.'))}</p>`}</div></section>
                <div class="bur-kinds" role="group" aria-label="${esc(T('La sorte de bureau'))}">${B.ORDER.map(k => `<button type="button" class="button small${st.kind === k ? '' : ' secondary'}" data-bur-kind="${k}" aria-pressed="${st.kind === k}">${B.KINDS[k].ico} ${esc(T(B.KINDS[k].name))}</button>`).join('')}</div>
                <section class="bur-box"><h3>${esc(D.ancestors ? T('Tes ancêtres, bureau par bureau') : T('Les personnes décédées, bureau par bureau'))}</h3>${byOffice(st.kind, D.people, ro)}</section>
                <section class="bur-box"><h3>${esc(T('Tes bureaux'))}</h3>${ro ? '' : `<p class="bur-acts">${btn('data-bur-new', `＋ ${esc(T('Un bureau'))}`, 'button small')}${btn('data-bur-import', `⤒ ${esc(T('Importer'))}`)}${btn('data-bur-export', `⤓ ${esc(T('Exporter'))}`)}</p>`}
                    ${offs.length ? `<ul class="bur-li">${offs.map(o => `<li><div><b><i class="bur-dot" style="--c:${B.colorOf(o, c.color)}"></i>${esc(nameAll(o))}</b><small>${esc([hide.has('years') ? '' : years(o.y1, o.y2), ...['cote', 'service', 'address'].map(k => (hide.has(k) ? '' : o[k])), hide.has('note') ? '' : o.note].filter(Boolean).join(' · '))}</small>${hide.has('towns') || !towns(o) ? '' : `<small>${esc(towns(o))}</small>`}${o.url ? `<small><a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(T('Lien'))} ↗</a></small>` : ''}</div>${ro ? '' : `<span class="bur-acts">${btn(`data-bur-edit="${o.id}"`, '✎')}${btn(`data-bur-copy="${o.id}"`, `⧉ ${esc(T('Recopier'))}`)}${btn(`data-bur-del="${o.id}"`, '🗑')}</span>`}</li>`).join('')}</ul>` : empty(T('Aucun bureau écrit pour cette sorte.'), B.KINDS[st.kind].ico)}
                    <details class="bur-set"><summary>⚙️ ${esc(T('Réglages'))}</summary><p><b>${esc(T('Ce que la liste montre'))}</b></p>${SHOW.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-bur-show="${k}"${hide.has(k) ? '' : ' checked'}> ${esc(T(l))}</label>`).join('')}
                        <label>${esc(T('Les couleurs de la carte'))}<select data-bur-color>${[['bureau', 'Une par bureau'], ['sorte', 'Une par sorte'], ['un', 'Toutes bleues']].map(([k, l]) => `<option value="${k}"${c.color === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>${btn('data-bur-reset', `↺ ${esc(T('Remettre comme au départ'))}`)}</details></section>
                <section class="bur-box"><h3>${esc(T('Carte des bureaux'))}</h3>${mapSvg(st.kind)}</section></div>`;
        }};
        views.add(view); view.draw();
        if (el._bur) el.removeEventListener('click', el._bur[0]), el.removeEventListener('change', el._bur[1]);
        const click = async e => {
            const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
            try {
                if (d.burKind) { st.kind = d.burKind; return view.draw(); }
                if (d.burPerson) return A().openPersonById?.(Number(d.burPerson));
                if (d.burPropose) return proposeDialog(d.burPropose, placeOf(d.burTown), B.year(d.burYear));
                if (d.burWrite) return officeDialog({kind: d.burWrite}, placeOf(d.burTown));
                if (d.burEdit) return officeDialog(D.offices.find(o => String(o.id) === d.burEdit));
                if (d.burCopy) return copyDialog(Number(d.burCopy));
                if (d.burUnlink) return await write({op: 'unlink', id: Number(d.burUnlink)}, T('Commune retirée de ce bureau.'));
                if (d.burDel) return await write({op: 'delete', id: Number(d.burDel)}, T('Bureau supprimé.'));
                if (d.burNew !== undefined) return officeDialog({kind: st.kind});
                if (d.burImport !== undefined) return importFile();
                if (d.burExport !== undefined) return exportList();
                if (d.burReset !== undefined) { setConf(c => { c.hide = []; c.color = 'bureau'; }); return view.draw(); }
            } catch (err) { toast(err.message, 'error'); }
        };
        const change = e => {
            const t = e.target, d = t.dataset;
            if (d.burQ) { st[d.burQ] = t.value; setTimeout(view.draw, 0); } // après la sortie du champ : redessiner pendant qu’on le quitte casse la page
            else if (d.burShow) { setConf(c => { c.hide = t.checked ? c.hide.filter(k => k !== d.burShow) : [...c.hide, d.burShow]; }); view.draw(); el.querySelector('.bur-set').open = true; }
            else if (d.burColor !== undefined) { setConf(c => { c.color = t.value; }); view.draw(); el.querySelector('.bur-set').open = true; }
        };
        el._bur = [click, change]; el.addEventListener('click', click); el.addEventListener('change', change);
    }
    function open(start = {}) {
        const dg = dialog({eyebrow: T('LES ARCHIVES'), title: `🏛 ${T('Quel bureau pour quelle commune ?')}`, wide: true, submitLabel: T('Fermer'), onSubmit: () => true, body: '<div class="bur-pad" data-bur-host></div>'});
        mount(dg.querySelector('[data-bur-host]'), start); return dg;
    }
    ext.bureauxUi = {mount, open, load, proposals, data: () => D, find: (kind, town, y) => B.find(IX, kind, placeOf(town), y), answer: (kind, town, y) => answer(kind, placeOf(town), y, true)};
})();
