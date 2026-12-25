/* LCNDA — 🖌 Carte à dessiner : 🔗 MODELEUR (29) et ⌨️ PETITS PROGRAMMES (30) de docs/design/cartes-separees-qgis.html, et 🕘 l'historique.
 *  Le calcul est dans app-carte-expressions-core.js (carteExpressions : BOXES, validateModel, runModel, parseScript, runScript) : une boîte
 *  ou une commande ne touche ni aux fichiers, ni à Internet, ni au code de l'app ; bornes de temps et de taille. Ici : les fenêtres.
 *   · deux vues du même modèle : 🔗 Dessin (boîtes à la souris ou aux flèches, prises à relier) et ☰ Liste (tout au clavier) ;
 *   · « sur plusieurs couches » : la même chaîne pour chaque calque coché ; un journal dit chaque boîte, sa durée, ce qui entre et sort ;
 *   · les suites d'outils rejouables (heritage-carte-libre-qgis2-ui.js) s'importent : fromSuite() ;
 *   · rangement : genealogie-carte-libre {modeles, programmes} sur ce poste, et spec.modeles avec la carte ; export en fichier .json ;
 *   · chaque passage est noté dans spec.calculs (modèle compris) et se rejoue depuis l'historique.
 *  Personnes vivantes ou confidentielles : jamais dans les données données au modèle (carteCalculsUi.safeData).
 *  Chargé à la demande par heritage-carte-calculs.js. Essai : tests/test-carte-calculs-3d.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, O = () => ext.carteLibreOutils, K = () => ext.carteCalculsUi, X = () => ext.carteExpressions, Q2 = () => ext.carteLibreQgis2;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = o => JSON.parse(JSON.stringify(o)), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    const LS = 'genealogie-carte-libre', MAX = 40, MAXN = 200; // MAXN = la limite du moteur
    const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (_) { return {}; } };
    const lsSet = p => { try { localStorage.setItem(LS, JSON.stringify({...lsGet(), ...p})); return true; } catch (_) { return false; } };

    /* ═════════════ le modèle (pur) ═════════════ */
    const kinOf = {couche: ['couche', 'points', 'lignes', 'zones'], points: ['points', 'couche'], lignes: ['lignes', 'couche'], zones: ['zones', 'couche']};
    const fits = (out, inp) => out === inp || (kinOf[inp] || [inp]).includes(out);
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const nextId = m => { let i = m.nodes.length + 1; while (m.nodes.some(n => n.id === `b${i}`)) i++; return `b${i}`; };
    const defaults = B => Object.fromEntries((B.params || []).filter(p => p.def !== undefined).map(p => [p.key, p.def]));
    /** ajouter une boîte ; from = [{node, port}] ou des numéros de boîtes : reliées aux premières prises qui conviennent */
    function addBox(m, box, params = {}, from = []) {
        const B = X().BOXES[box]; if (!B) throw new Error(T('Boîte inconnue : {b}', {b: box})); const node = {id: nextId(m), box, x: 20 + (m.nodes.length % 5) * 190, y: 20 + Math.floor(m.nodes.length / 5) * 130, params: {...defaults(B), ...params}, inputs: {}};
        from.forEach((f, i) => { const src = m.nodes.find(n => n.id === (f.node || f)), outs = X().BOXES[src?.box]?.outputs || [], want = f.to; const inp = want ? B.inputs.find(p => p.key === want) : B.inputs.find(p => !node.inputs[p.key] && outs.some(o => fits(o.type, p.type))) || B.inputs[i]; if (src && inp) node.inputs[inp.key] = {node: src.id, port: f.port || (outs.find(o => fits(o.type, inp.type)) || outs[0]).key}; });
        m.nodes.push(node); return node;
    }
    const inKey = (box, re) => X().BOXES[box].inputs.find(p => re.test(p.key) || re.test(p.type))?.key;
    const parKey = (box, re) => X().BOXES[box].params.find(p => re.test(p.key))?.key;
    const withPar = (box, list) => { const o = {}; list.forEach(([re, v]) => { const k = parKey(box, re); if (k !== undefined && v !== undefined) o[k] = v; }); return o; };
    const LAYER = /^(couche|calque|nom)$/;
    /** une suite d'outils rejouable → {model, left: [étapes non reprises]} */
    function fromSuite(raw) {
        const sv = Q2().validateSuite(raw), m = {v: 1, name: sv.name, nodes: []}, left = [], src = name => m.nodes.find(n => n.box === 'source' && Object.values(n.params).includes(name)) || addBox(m, 'source', withPar('source', [[LAYER, name]])); let cur = null;
        sv.steps.forEach((s, i) => {
            const need = () => (cur ||= src(''));
            if (s.k === 'source') cur = src(s.name || '');
            else if (s.k === 'filter') cur = addBox(m, 'filtre', withPar('filtre', [[/question|formule|expr/, s.keep ? s.expr : `non (${s.expr})`]]), [need().id]);
            else if (s.k === 'buffer') cur = addBox(m, 'tampon', withPar('tampon', [[/^km|rayon|dist/, s.km], [/dissou|fond|reuni/, s.dissolve !== false]]), [s.of ? src(s.of.name).id : need().id]);
            else if (s.k === 'count') { const c = need(), z = src(s.zones.name); cur = addBox(m, 'compter', {nom: 'n'}, [{node: z.id, to: inKey('compter', /zone/)}, {node: c.id, to: inKey('compter', /point|lieu|couche/)}]); }
            else if (s.k === 'join') { const c = need(), z = src(s.zones.name); cur = addBox(m, 'rattacher', withPar('rattacher', [[/champ|colonne/, s.field]]), [{node: c.id, to: inKey('rattacher', /point|lieu|couche/)}, {node: z.id, to: inKey('rattacher', /zone/)}]); }
            else left.push(i + 1);
        });
        if (cur) addBox(m, 'sortie', withPar('sortie', [[/nom|titre/, sv.name]]), [cur.id]); return {model: m, left};
    }
    /** l'exemple de la maquette : mes lieux → rayon → compter → colorer */
    function example(name) {
        const m = {v: 1, name: T('Compter autour de mes lieux'), nodes: []}, s = addBox(m, 'source', withPar('source', [[LAYER, name]])), t = addBox(m, 'tampon', withPar('tampon', [[/^km|rayon|dist/, 10]]), [s.id]), c = addBox(m, 'compter', {nom: 'n'}, [{node: t.id, to: inKey('compter', /zone/)}, {node: s.id, to: inKey('compter', /point|lieu|couche/)}]), k = addBox(m, 'classer', withPar('classer', [[/champ|colonne/, 'n']]), [c.id]); addBox(m, 'sortie', withPar('sortie', [[/nom|titre/, m.name]]), [k.id]); return m;
    }
    /** un fichier lu : modèle ou suite ; rien d'autre ne passe */
    function readModel(text) { if (String(text).length > 200000) throw new Error(T('Fichier trop gros.')); let o; try { o = JSON.parse(text); } catch (_) { throw new Error(T('Ce fichier n’est pas un modèle.')); }
        if (o && Array.isArray(o.steps)) return fromSuite(o); if (!o || o.v !== 1 || !Array.isArray(o.nodes) || !o.nodes.length) throw new Error(T('Ce fichier n’est pas un modèle.')); if (o.nodes.length > MAXN) throw new Error(T('Trop de boîtes ({n} au plus).', {n: MAXN})); return {model: clean(o), left: []}; }
    const long = v => { if (v.length > 4000) throw new Error(T('Texte trop long dans une boîte ({n} signes au plus).', {n: 4000})); return v; };
    /** garder sous un nom ; jamais un ancien effacé sans le dire */
    const keepIn = (l, keep) => { const o = (l || []).filter(x => x.name !== keep.name); if (o.length >= MAX) throw new Error(T('{n} gardés au plus : reprends le nom d’un ancien pour le remplacer.', {n: MAX})); return [...o, keep]; };
    /** seulement ce qu'on connaît : clés, boîtes, valeurs simples */
    function clean(o) {
        const ids = new Set(), nodes = o.nodes.map(n => { if (!n || typeof n.id !== 'string' || !/^[\w-]{1,20}$/.test(n.id) || ids.has(n.id) || !own(X().BOXES, String(n.box))) throw new Error(T('Boîte inconnue : {b}', {b: String(n?.box).slice(0, 40)})); ids.add(n.id); const B = X().BOXES[n.box], params = {}, inputs = {};
            for (const p of B.params || []) { const v = n.params?.[p.key]; if (['string', 'number', 'boolean'].includes(typeof v)) params[p.key] = typeof v === 'string' ? long(v) : v; else if (p.def !== undefined) params[p.key] = p.def; } for (const p of B.inputs || []) { const l = n.inputs?.[p.key]; if (l && typeof l.node === 'string' && typeof l.port === 'string') inputs[p.key] = {node: l.node.slice(0, 20), port: l.port.slice(0, 40)}; }
            return {id: n.id, box: n.box, x: K()?.clamp ? K().clamp(n.x, 0, 4000) : Number(n.x) || 0, y: K()?.clamp ? K().clamp(n.y, 0, 4000) : Number(n.y) || 0, params, inputs}; });
        return {v: 1, name: String(o.name || T('Mon modèle')).slice(0, 60), nodes};
    }
    const sourceNodes = m => m.nodes.filter(n => n.box === 'source'), sourceName = n => n.params[parKey('source', LAYER)];
    /** les étiquettes des liens : « Rayon : zones » */
    const nodeName = (m, id) => { const n = m.nodes.find(x => x.id === id); return n ? `${T(X().BOXES[n.box].label)} (${m.nodes.indexOf(n) + 1})` : '?'; };

    /* ═════════════ lancer : données, sorties → calques ═════════════ */
    const isFC = v => v?.type === 'FeatureCollection' && Array.isArray(v.features), isGrid = v => v && v.rows > 1 && v.cols > 1 && v.z;
    function outLayers(outputs, suffix = '') {
        const layers = [], says = [];
        for (const [name0, v] of Object.entries(outputs || {})) { const name = suffix ? `${name0} — ${suffix}` : name0;
            if (isFC(v)) { if (!v.features.length) { says.push(T('« {n} » est vide.', {n: name})); continue; } const k = v.features.reduce((o, f) => { o[/Point/.test(f.geometry?.type) ? 'p' : /Line/.test(f.geometry?.type) ? 'l' : 'z']++; return o; }, {p: 0, l: 0, z: 0}), cl = v.features.find(f => f.properties?.classe != null) ? 'classe' : v.features.every(f => Number.isFinite(f.properties?.n)) ? 'n' : '';
                layers.push(K().dataLayer(name, v, k.p >= k.z && k.p >= k.l ? {role: 'none', pointSize: 5, shape: 'rond', ...(cl ? {valueBy: cl} : {})} : k.l > k.z ? {role: 'line', strokeWidth: 1.6} : {role: 'land', fillOpacity: .55, strokeWidth: .8, ...(cl ? {valueBy: cl, ramp: 'acc'} : {})}, {meta: {kind: k.p ? 'points' : k.l ? 'lines' : 'polygons', fields: K().fieldsOf(v).map(f => ({key: f.key, label: f.key, type: f.num ? 'number' : 'text'}))}})); says.push(T('{n} : {k} éléments.', {n: name, k: v.features.length.toLocaleString('fr-FR')})); }
            else if (isGrid(v)) { layers.push(K().gridLayer(name, v, K().rampClasses(v, 'valeur'), {title: name})); says.push(T('{n} : une image calculée.', {n: name})); }
            else says.push(`${name} : ${typeof v === 'number' ? K().fr(v, 3) : String(v ?? '—').slice(0, 300)}`); }
        return {layers, says};
    }
    async function layersFor(tool, names) { const s = tool.spec(), layers = {}, twice = new Set(); let removed = 0; for (const L of s.layers) { const n = K().lname(L); if (!['source', 'points', 'heat', 'hex'].includes(L.type) || (names && !names.includes(n))) continue; if (own(layers, n)) { twice.add(n); continue; } const r = await K().safeData(tool, L.id); layers[n] = r.fc; removed += r.removed; } return {layers, removed, twice: [...twice]}; }
    const twiceHtml = t => (t?.length ? `<p class="cl-warn">⚠ ${esc(T('Plusieurs calques portent le même nom ({n}) : seul le premier a servi. Renomme les autres.', {n: t.join(', ')}))}</p>` : '');
    const count = o => (o && typeof o === 'object' ? Object.values(o) : [o]).filter(v => v != null && v !== '').map(v => (typeof v === 'number' ? v.toLocaleString('fr-FR') : String(v).slice(0, 60))).join(' + ');
    const logHtml = log => (log?.length ? `<details class="q3-adv" open><summary>${esc(T('Journal'))}</summary><div class="cc-scroll"><table class="cc-tab"><thead><tr><th>${esc(T('Boîte'))}</th><th>${esc(T('Entre', {ctx: 'in'}))}</th><th>${esc(T('Sort'))}</th><th>ms</th></tr></thead><tbody>${log.length > 200 ? `<tr><td colspan="4">${esc(T('{n} lignes plus anciennes ne sont pas montrées.', {n: log.length - 200}))}</td></tr>` : ''}${log.slice(-200).map(l => `<tr${l.error ? ' class="is-bad"' : ''}><td>${esc(T(X().BOXES[l.box]?.label || l.box || ''))}${l.error || l.message ? `<br><small>${esc(String(l.error || l.message))}</small>` : ''}</td><td>${esc(count(l.in))}</td><td>${esc(count(l.out))}</td><td>${Math.round(l.ms || 0)}</td></tr>`).join('')}</tbody></table></div></details>` : '');
    /** lancer un modèle, une fois ou pour chaque calque de batch → {layers, says, log, removed} */
    async function run(tool, m0, J, batch = []) {
        const V = X().validateModel(m0); if (!V.ok) throw new Error(V.errors.map(e => (e.node ? `${nodeName(m0, e.node)} : ` : '') + e.message).join(' · ')); const runs = batch.length ? batch : [null], all = {layers: [], says: [], log: [], removed: 0, twice: []};
        for (let i = 0; i < runs.length; i++) { const m = clone(m0); if (runs[i]) { const s = sourceNodes(m)[0]; if (!s) throw new Error(T('Il faut une boîte « source » pour l’appliquer à plusieurs calques.')); s.params[parKey('source', LAYER)] = runs[i]; }
            const names = sourceNodes(m).map(sourceName), D = await layersFor(tool, names), miss = names.filter(n => !own(D.layers, n)); if (miss.length) throw new Error(T('Calque introuvable sur la carte : « {n} »', {n: miss[0] || '…'}));
            const r = await X().runModel(m, {layers: D.layers, progress: p => J.progress((i + p) / runs.length), cancel: J.cancel}); if (J.cancel()) throw K().stopErr(); all.log.push(...r.log); all.removed += D.removed; all.twice = [...new Set([...all.twice, ...D.twice])]; if (!r.ok) { const e = r.log.find(l => l.error); throw Object.assign(new Error(e ? `${nodeName(m, e.node)} : ${e.error === true ? e.message : e.error}` : T('Le modèle s’est arrêté.')), {log: all.log}); }
            const o = outLayers(r.outputs, runs[i] || ''); all.layers.push(...o.layers); all.says.push(...o.says); }
        return all;
    }

    /* ═════════════ une boîte et ses réglages (la même fiche dans les deux vues) ═════════════ */
    function paramHtml(tool, n, p) {
        const v = n.params[p.key] ?? p.def ?? '', id = `cm-${n.id}-${p.key}`, at = `id="${esc(id)}" data-cm-par="${esc(p.key)}" data-cm-node="${esc(n.id)}"`, lab = `<label for="${esc(id)}">${esc(T(p.label || p.key))}`;
        if (p.kind === 'oui') return `<label class="cl-chk"><input type="checkbox" ${at}${v ? ' checked' : ''}> ${esc(T(p.label || p.key))}</label>`;
        if (p.kind === 'choix') return `${lab}<select ${at}>${(p.choices || []).map(c => { const [k, l] = Array.isArray(c) ? c : typeof c === 'object' ? [c.value ?? c.key, c.label] : [c, c]; return K().optH(k, T(l), v); }).join('')}</select></label>`;
        if (n.box === 'source' && LAYER.test(p.key)) { const L = tool.spec().layers.filter(x => ['source', 'points', 'heat', 'hex'].includes(x.type)).map(K().lname); return `${lab}<select ${at}>${[...new Set([...(v && !L.includes(v) ? [v] : []), ...(v ? [] : ['']), ...L])].map(x => K().optH(x, x || T('— choisir —'), v)).join('')}</select></label>`; }
        return `${lab}<input ${p.kind === 'nombre' ? `type="number" step="any"${p.min != null ? ` min="${p.min}"` : ''}${p.max != null ? ` max="${p.max}"` : ''}` : `type="text" maxlength="400" spellcheck="false"${p.kind === 'champ' ? ' list="cm-fields"' : ''}`} ${at} value="${esc(v)}"></label>`;
    }
    function boxForm(tool, m, n) {
        const B = X().BOXES[n.box], outs = inp => m.nodes.filter(x => x.id !== n.id).flatMap(x => (X().BOXES[x.box].outputs || []).filter(o => fits(o.type, inp.type)).map(o => [`${x.id}|${o.key}`, `${nodeName(m, x.id)}${X().BOXES[x.box].outputs.length > 1 ? ` : ${T(o.label)}` : ''}`]));
        return `${(B.inputs || []).map(p => { const l = n.inputs[p.key], cur = l ? `${l.node}|${l.port}` : ''; return `<label>← ${esc(T(p.label || p.key))}${p.optional ? ` <small>${esc(T('(facultatif)'))}</small>` : ''}<select data-cm-link="${esc(p.key)}" data-cm-node="${esc(n.id)}">${K().optH('', T('— rien —'), cur)}${outs(p).map(([k, t]) => K().optH(k, t, cur)).join('')}</select></label>`; }).join('')}${(B.params || []).map(p => paramHtml(tool, n, p)).join('')}`;
    }

    /* ═════════════ 🔗 la fenêtre du modeleur ═════════════ */
    const saved = tool => { const a = (Array.isArray(tool.spec().modeles) ? tool.spec().modeles : []).map(m => ({m, in: 'carte'})), b = (lsGet().modeles || []).filter(m => !a.some(x => x.m.name === m.name)).map(m => ({m, in: 'poste'})); return [...a, ...b].filter(x => { try { x.m = clean(x.m); return true; } catch (_) { return false; } }); };
    function openModel(tool, start = null) {
        const names = tool.spec().layers.filter(x => ['source', 'points', 'heat', 'hex'].includes(x.type)).map(K().lname), first = tool.spec().layers.find(L => L.id === tool.sel?.()); let m, view = 'dessin', sel = '', pend = null, res = null, past = [], turn = 0;
        try { m = start ? clean(start) : example(first && names.includes(K().lname(first)) ? K().lname(first) : names[names.length - 1] || ''); } catch (_) { m = {v: 1, name: T('Mon modèle'), nodes: []}; }
        const boxes = Object.entries(X().BOXES), groups = [...new Set(boxes.map(([, b]) => b.group || ''))];
        const D = O().dlg(T('🔗 Modeleur'), `<div class="clo-row"><input type="text" data-cm-name maxlength="60" aria-label="${esc(T('Nom du modèle'))}"><select data-cm-open aria-label="${esc(T('Ouvrir un modèle gardé'))}"></select><button type="button" class="cl-tb" data-cm="save">💾 ${esc(T('Garder'))}</button><button type="button" class="cl-tb" data-cm="undo" disabled>↶ ${esc(T('Annuler'))}</button></div>
            <div class="clo-row" role="group"><button type="button" class="cl-tb" data-cm-view="dessin">🔗 ${esc(T('Dessin'))}</button><button type="button" class="cl-tb" data-cm-view="liste">☰ ${esc(T('Liste (clavier)'))}</button><select data-cm-new aria-label="${esc(T('Ajouter une boîte'))}"><option value="">＋ ${esc(T('Ajouter une boîte…'))}</option>${groups.map(g => `<optgroup label="${esc(T(g || 'Boîtes'))}">${boxes.filter(([, b]) => (b.group || '') === g).map(([k, b]) => `<option value="${esc(k)}">${esc(`${b.icon || ''} ${T(b.label)}`.trim())}</option>`).join('')}</optgroup>`).join('')}</select></div>
            <div data-cm-stage></div><datalist id="cm-fields"></datalist>
            <details class="q3-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary><div><fieldset class="q3-opts"><legend>${esc(T('Rejouer sur plusieurs calques à la suite'))}</legend>${[...new Set(names)].map(n => `<label class="cl-chk"><input type="checkbox" data-cm-batch value="${esc(n)}"> ${esc(n)}</label>`).join('')}<p class="cl-mini">${esc(T('La première boîte « source » prend chaque calque coché, l’un après l’autre. Rien de coché : le modèle tel qu’il est.'))}</p></fieldset>
              <div class="clo-row"><button type="button" class="cl-tb" data-cm="export">⤓ ${esc(T('Enregistrer en fichier'))}</button><label class="cl-tb clo-pick">⤒ ${esc(T('Ouvrir un modèle ou une suite…'))}<input type="file" data-cm-file accept=".json" hidden></label></div><div class="clo-row" data-cm-suites></div></div></details>
            <div class="cc-out" data-cm-out aria-live="polite"></div><div data-cc-job></div>`, {wide: true, cls: 'cc-model', ok: T('▶ Lancer'), onOk: async el => {
            const ok = el.querySelector('[data-clo-ok]'), out = el.querySelector('[data-cm-out]'); if (res) { if (res.layers.length) K().addResult(tool, res.layers, {tool: 'modele', label: `🔗 ${m.name}`, sentence: res.says.join(' '), params: {model: clone(m), batch: res.batch}}); return true; }
            const J = K().job(el.querySelector('[data-cc-job]')), batch = [...el.querySelectorAll('[data-cm-batch]:checked')].map(x => x.value), me = turn; out.innerHTML = '';
            try { const r = {...(await run(tool, m, J, batch)), batch}; if (me !== turn) { O().msg(el, ''); return false; } res = r; out.innerHTML = `${res.says.map(s => `<p class="cc-say">${esc(s)}</p>`).join('')}${res.removed ? `<p class="cl-mini">${esc(T('{n} événement(s) de personnes vivantes ou confidentielles laissés de côté.', {n: res.removed}))}</p>` : ''}${twiceHtml(res.twice)}${logHtml(res.log)}`; ok.textContent = res.layers.length ? T('Ajouter à la carte') : T('Fermer'); O().msg(el, ''); el.dataset.ccDone = '1'; out.scrollIntoView?.({block: 'nearest'}); return false; }
            catch (e) { res = null; if (e.log) out.innerHTML = logHtml(e.log); if (e.stopped) { O().msg(el, e.message); return false; } throw e; } finally { J.done(); }
        }});
        const el = D.el, $ = s => el.querySelector(s), stage = $('[data-cm-stage]');
        const stale = () => { turn++; if (res) { res = null; delete el.dataset.ccDone; $('[data-cm-out]').innerHTML = ''; $('[data-clo-ok]').textContent = T('▶ Lancer'); } };
        const change = (fn, draw = true) => { past.push(clone(m)); past = past.slice(-50); fn(); $('[data-cm="undo"]').disabled = false; stale(); if (draw) paint(); };
        const errs = () => { try { return X().validateModel(m).errors || []; } catch (e) { return [{message: e.message}]; } };
        const mini = n => { const B = X().BOXES[n.box], p = (B.params || []).map(q => n.params[q.key]).filter(v => v !== '' && v != null && typeof v !== 'boolean'); return p.join(' · ').slice(0, 40); };
        function paint() {
            const E = errs(), bad = id => E.filter(e => e.node === id).map(e => e.message); el.querySelectorAll('[data-cm-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cmView === view))); $('[data-cm-name]').value = m.name; const focus = document.activeElement?.id;
            if (!m.nodes.length) stage.innerHTML = `<p class="cl-mini">${esc(T('Ajoute une première boîte : « source ».'))}</p>`;
            else if (view === 'liste') stage.innerHTML = `<ol class="cm-list">${m.nodes.map((n, i) => `<li><div class="cm-lh"><b>${i + 1}. ${esc(X().BOXES[n.box].icon || '')} ${esc(T(X().BOXES[n.box].label))}</b><button type="button" class="cl-ib" data-cm-up="${esc(n.id)}"${i ? '' : ' disabled'} aria-label="${esc(T('Monter'))}">↑</button><button type="button" class="cl-ib" data-cm-del="${esc(n.id)}" aria-label="${esc(T('Retirer la boîte'))}">×</button></div><div class="clo-grid">${boxForm(tool, m, n)}</div>${bad(n.id).map(t => `<p class="cl-warn">⚠ ${esc(t)}</p>`).join('')}</li>`).join('')}</ol>`;
            else { const W = Math.max(...m.nodes.map(n => n.x)) + 190, H = Math.max(...m.nodes.map(n => n.y)) + 130, S = m.nodes.find(n => n.id === sel);
                stage.innerHTML = `<div class="cm-board" tabindex="-1"><div class="cm-in" data-cm-in><svg width="${W}" height="${H}" aria-hidden="true" data-cm-svg></svg>${m.nodes.map(n => { const B = X().BOXES[n.box]; return `<div class="cm-box${n.id === sel ? ' is-on' : ''}${bad(n.id).length ? ' is-bad' : ''}" data-cm-box="${esc(n.id)}">${(B.inputs || []).map(p => `<button type="button" class="cm-port is-in" data-cm-in-port="${esc(p.key)}" data-cm-node="${esc(n.id)}" aria-label="${esc(T('Entrée {p} de {b}', {p: T(p.label || p.key), b: nodeName(m, n.id)}))}" title="${esc(T(p.label || p.key))}"></button>`).join('')}<button type="button" class="cm-t" data-cm-sel="${esc(n.id)}" id="cm-t-${esc(n.id)}" aria-pressed="${n.id === sel}">${esc(B.icon || '')} ${esc(T(B.label))}<small>${esc(mini(n))}</small></button>${(B.outputs || []).map(p => `<button type="button" class="cm-port is-out${pend?.node === n.id && pend.port === p.key ? ' is-pend' : ''}" data-cm-out-port="${esc(p.key)}" data-cm-node="${esc(n.id)}" aria-label="${esc(T('Sortie {p} de {b}', {p: T(p.label || p.key), b: nodeName(m, n.id)}))}" title="${esc(T(p.label || p.key))}"></button>`).join('')}</div>`; }).join('')}</div></div>
                    <p class="cl-mini">${esc(pend ? T('Clique maintenant l’entrée (à gauche) de la boîte à relier.') : T('Glisse une boîte pour la bouger (ou les flèches). Pour relier : clique une sortie (à droite), puis une entrée (à gauche).'))}</p>
                    ${S ? `<section class="cm-form"><div class="cm-lh"><b>${esc(nodeName(m, S.id))}</b><button type="button" class="cl-tb" data-cm-del="${esc(S.id)}">× ${esc(T('Retirer la boîte'))}</button></div><div class="clo-grid">${boxForm(tool, m, S)}</div></section>` : ''}${E.length ? `<p class="cl-warn">⚠ ${E.slice(0, 4).map(e => esc((e.node ? nodeName(m, e.node) + ' : ' : '') + e.message)).join('<br>⚠ ')}${E.length > 4 ? `<br>${esc(T('… et {n} autres', {n: E.length - 4}))}` : ''}</p>` : ''}`; place(); }
            if (focus) document.getElementById(focus)?.focus({preventScroll: true});
            $('[data-cm-open]').innerHTML = K().optH('', T('Mes modèles…'), '') + saved(tool).map((x, i) => `<option value="${i}">${esc(x.m.name)}${x.in === 'carte' ? ` (${esc(T('avec la carte'))})` : ''}</option>`).join('');
        }
        function place() { const inn = $('[data-cm-in]'); if (!inn) return; m.nodes.forEach(n => { const b = inn.querySelector(`[data-cm-box="${n.id}"]`); b.style.left = n.x + 'px'; b.style.top = n.y + 'px'; const q = [...b.querySelectorAll('.is-in')], r = [...b.querySelectorAll('.is-out')], h = b.offsetHeight; q.forEach((e, i) => { e.style.top = `${h * (i + 1) / (q.length + 1) - 11}px`; }); r.forEach((e, i) => { e.style.top = `${h * (i + 1) / (r.length + 1) - 11}px`; }); });
            const at = (id, port, dir) => { const b = inn.querySelector(`[data-cm-box="${id}"]`), n = m.nodes.find(x => x.id === id), p = b?.querySelector(dir === 'in' ? `[data-cm-in-port="${port}"]` : `[data-cm-out-port="${port}"]`); return p ? [n.x + (dir === 'in' ? 0 : b.offsetWidth), n.y + p.offsetTop + 11] : null; };
            inn.querySelector('[data-cm-svg]').innerHTML = m.nodes.flatMap(n => Object.entries(n.inputs).map(([k, l]) => { const a = at(l.node, l.port, 'out'), b = at(n.id, k, 'in'); if (!a || !b) return ''; const d = Math.max(30, Math.abs(b[0] - a[0]) / 2); return `<path d="M${a[0]},${a[1]} C${a[0] + d},${a[1]} ${b[0] - d},${b[1]} ${b[0]},${b[1]}"/>`; })).join(''); }
        const open2 = r => { past = []; m = r.model; sel = ''; pend = null; stale(); $('[data-cm="undo"]').disabled = true; paint(); if (r.left?.length) O().msg(el, T('Étape(s) non reprises (couleurs par règles) : {n}', {n: r.left.join(', ')}), true); else O().msg(el, ''); };
        const suites = [...(tool.spec().qgis2?.suites || []), ...(lsGet().suites || [])]; $('[data-cm-suites]').innerHTML = suites.length ? `<label>${esc(T('Reprendre une suite d’outils'))} <select data-cm-suite><option value="">—</option>${suites.map((s, i) => `<option value="${i}">${esc(String(s?.name || '').slice(0, 60))}</option>`).join('')}</select></label>` : '';
        el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            if (d.cmView) { view = d.cmView; paint(); } else if (d.cmDel) change(() => { m.nodes = m.nodes.filter(n => n.id !== d.cmDel); m.nodes.forEach(n => Object.keys(n.inputs).forEach(k => { if (n.inputs[k].node === d.cmDel) delete n.inputs[k]; })); sel = ''; pend = null; });
            else if (d.cmUp) change(() => { const i = m.nodes.findIndex(n => n.id === d.cmUp); if (i > 0) m.nodes.splice(i - 1, 0, ...m.nodes.splice(i, 1)); });
            else if (d.cmSel) { sel = d.cmSel; paint(); } else if (d.cmOutPort) { pend = pend?.node === d.cmNode && pend.port === d.cmOutPort ? null : {node: d.cmNode, port: d.cmOutPort}; paint(); }
            else if (d.cmInPort) { const n = m.nodes.find(x => x.id === d.cmNode); if (pend) { const p = X().BOXES[n.box].inputs.find(q => q.key === d.cmInPort), o = X().BOXES[m.nodes.find(q => q.id === pend.node).box].outputs.find(q => q.key === pend.port); if (pend.node === n.id || !fits(o.type, p.type)) { O().msg(el, T('Ces deux prises ne vont pas ensemble.'), true); return; } const l = pend; pend = null; O().msg(el, ''); change(() => { n.inputs[d.cmInPort] = l; }); } else if (n.inputs[d.cmInPort]) change(() => { delete n.inputs[d.cmInPort]; }); else O().msg(el, T('Clique d’abord une sortie (à droite d’une boîte).')); }
            else if (d.cm === 'undo') { m = past.pop() || m; b.disabled = !past.length; stale(); paint(); }
            else if (d.cm === 'export') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(m, null, 1)], {type: 'application/json'})); a.download = `${A().safeExportFilename ? A().safeExportFilename(m.name, 'modele') : 'modele'}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
            else if (d.cm === 'save') { const keep = clone(m), s = tool.spec(); try { const a = keepIn(lsGet().modeles, keep); s.modeles = keepIn(s.modeles, keep); lsSet({modeles: a}); } catch (x) { O().msg(el, x.message, true); return; } tool.set(s); paint(); O().msg(el, T('✓ Gardé, avec cette carte et sur ce poste')); } });
        el.addEventListener('change', async e => { const t = e.target, d = t.dataset, n = d.cmNode && m.nodes.find(x => x.id === d.cmNode);
            if (d.cmName !== undefined) change(() => { m.name = t.value.trim().slice(0, 60) || T('Mon modèle'); }, false);
            else if (d.cmNew !== undefined) { const k = t.value; t.value = ''; if (k) change(() => { const last = m.nodes.find(x => x.id === sel) || m.nodes[m.nodes.length - 1], nn = addBox(m, k, {}, last && X().BOXES[k].inputs?.length && X().BOXES[last.box].outputs?.length ? [last.id] : []); if (last) { nn.x = Math.min(last.x + 190, 1200); nn.y = last.y + (last.x >= 580 ? 130 : 0); if (last.x >= 580) nn.x = 20; } sel = nn.id; }); }
            else if (d.cmOpen !== undefined) { const x = saved(tool)[Number(t.value)]; if (t.value !== '' && x) open2({model: clone(x.m)}); } else if (d.cmSuite !== undefined) { if (t.value !== '') { try { open2(fromSuite(clone(suites[Number(t.value)]))); } catch (x) { O().msg(el, x.message, true); } } }
            else if (d.cmFile !== undefined) { const f = t.files?.[0]; t.value = ''; if (f) { try { if (f.size > 200000) throw new Error(T('Fichier trop gros.')); open2(readModel(await f.text())); } catch (x) { O().msg(el, x.message, true); } } }
            else if (d.cmLink !== undefined) change(() => { if (t.value) { const [a, p] = t.value.split('|'); n.inputs[d.cmLink] = {node: a, port: p}; } else delete n.inputs[d.cmLink]; });
            else if (d.cmPar !== undefined) change(() => { n.params[d.cmPar] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? (t.value === '' ? '' : Number(t.value)) : t.value; }); else if (d.cmBatch !== undefined) stale(); });
        el.addEventListener('focusin', e => { if (e.target.getAttribute?.('list') !== 'cm-fields') return; const keys = new Set(['n', 'name']); tool.spec().layers.forEach(L => K().fieldsOf(tool.dataOf(L.id) || L.data).forEach(f => keys.add(f.key))); $('#cm-fields').innerHTML = [...keys].map(k => `<option value="${esc(k)}">`).join(''); });
        // glisser une boîte ; au clavier, les flèches quand son titre a le curseur
        stage.addEventListener('pointerdown', e => { const h = e.target.closest('.cm-t'); if (!h || e.button) return; const n = m.nodes.find(x => x.id === h.dataset.cmSel), x0 = e.clientX, y0 = e.clientY, sx = n.x, sy = n.y, before = clone(m); let mv = false;
            const go = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!mv && Math.hypot(dx, dy) < 5) return; if (!mv) { mv = true; past.push(before); $('[data-cm="undo"]').disabled = false; } n.x = Math.max(0, Math.round(sx + dx)); n.y = Math.max(0, Math.round(sy + dy)); place(); }, end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (mv) { sel = n.id; paint(); } }; addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end); });
        stage.addEventListener('keydown', e => { const h = e.target.closest?.('.cm-t'), k = {ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20]}[e.key]; if (!h) return; const n = m.nodes.find(x => x.id === h.dataset.cmSel); if (k) { e.preventDefault(); change(() => { n.x = Math.max(0, n.x + k[0]); n.y = Math.max(0, n.y + k[1]); }); } else if (e.key === 'Delete') { e.preventDefault(); change(() => { m.nodes = m.nodes.filter(x => x !== n); m.nodes.forEach(x => Object.keys(x.inputs).forEach(q => { if (x.inputs[q].node === n.id) delete x.inputs[q]; })); }); } });
        if (innerWidth < 560) view = 'liste'; paint(); return {...D, model: () => clone(m)};
    }

    /* ═════════════ ⌨️ petits programmes ═════════════ */
    const SAMPLE = name => `# ${T('Un rayon de 10 km autour de mes lieux')}\nlieux = couche("${String(name).replace(/["\\]/g, '')}")\nzones = tampon(lieux, km: 10)\nsortie("${T('Autour de mes lieux')}", zones)\n`;
    function openScript(tool, start = '') {
        const names = tool.spec().layers.filter(x => ['source', 'points', 'heat', 'hex'].includes(x.type)).map(K().lname), cmds = X().commands(); let res = null;
        const list = () => { const a = (tool.spec().programmes || []).filter(p => typeof p?.text === 'string'), b = (lsGet().programmes || []).filter(p => typeof p?.text === 'string' && !a.some(q => q.name === p.name)); return [...a, ...b]; };
        const D = O().dlg(T('⌨️ Petits programmes'), `<p class="cl-mini">${esc(T('Une commande par ligne. Un programme ne peut ni lire de fichier, ni aller sur Internet, ni changer l’app : il calcule, et propose des calques.'))}</p><div class="clo-row"><input type="text" data-cp-name maxlength="60" value="${esc(T('Mon programme'))}" aria-label="${esc(T('Nom du programme'))}"><select data-cp-open aria-label="${esc(T('Ouvrir un programme gardé'))}"></select><button type="button" class="cl-tb" data-cp="save">💾 ${esc(T('Garder'))}</button></div>
            <textarea class="cp-text" data-cp-text rows="11" maxlength="20000" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="${esc(T('Le programme'))}" aria-describedby="cp-err"></textarea><p class="cl-mini" id="cp-err" data-cp-err role="status"></p>
            <details class="q3-adv"><summary>${esc(T('Les commandes ({n})', {n: cmds.length}))}</summary><div class="cc-scroll"><table class="cc-tab"><tbody>${cmds.map(c => `<tr><th scope="row"><button type="button" class="cl-tb" data-cp-ins="${esc(c.name)}">${esc(c.name)}</button></th><td><code>${esc(Array.isArray(c.args) ? c.args.map(a => (typeof a === 'object' ? a.name || a.key : a)).join(', ') : c.args || '')}</code><br>${esc(T(c.help || ''))}</td></tr>`).join('')}</tbody></table></div><p class="cl-mini">${esc(T('Calques de cette carte :'))} ${names.map(n => `<code>${esc(n)}</code>`).join(', ')}</p></details>
            <div class="cc-out" data-cc-out aria-live="polite"></div><div data-cc-job></div>`, {wide: true, ok: T('▶ Lancer'), onOk: async el => {
            const ok = el.querySelector('[data-clo-ok]'), out = el.querySelector('[data-cc-out]'), text = $('[data-cp-text]').value; if (res) { if (res.layers.length) K().addResult(tool, res.layers, {tool: 'programme', label: `⌨️ ${$('[data-cp-name]').value.trim() || T('Mon programme')}`, sentence: res.says.join(' '), params: {script: text}}); return true; }
            if (check()) throw new Error(T('Corrige d’abord la ligne indiquée.')); const J = K().job(el.querySelector('[data-cc-job]')); out.innerHTML = '';
            try { const P = await layersFor(tool, names.filter(n => text.includes(n))), r = await X().runScript(text, {layers: P.layers, progress: J.progress, cancel: J.cancel}); if (J.cancel()) throw K().stopErr(); if (!r.ok) { out.innerHTML = logHtml(r.log); throw new Error(r.error ? T('Ligne {n} : {m}', {n: r.error.line, m: r.error.message}) : T('Le programme s’est arrêté.')); }
                if ($('[data-cp-text]').value !== text) { O().msg(el, ''); return false; } // le texte a changé pendant le calcul : ce résultat n'est plus le sien
                res = outLayers(r.outputs); if (!res.says.length) res.says.push(T('Fini, mais rien à montrer : ajoute une ligne sortie("Nom", …).')); out.innerHTML = `${res.says.map(s => `<p class="cc-say">${esc(s)}</p>`).join('')}${P.removed ? `<p class="cl-mini">${esc(T('{n} événement(s) de personnes vivantes ou confidentielles laissés de côté.', {n: P.removed}))}</p>` : ''}${twiceHtml(P.twice)}${logHtml(r.log)}`; ok.textContent = res.layers.length ? T('Ajouter à la carte') : T('Fermer'); el.dataset.ccDone = '1'; O().msg(el, ''); return false;
            } catch (e) { res = null; if (e.stopped) { O().msg(el, e.message); return false; } throw e; } finally { J.done(); }
        }});
        const el = D.el, $ = s => el.querySelector(s), ta = $('[data-cp-text]'); ta.value = start || SAMPLE(names[names.length - 1] || T('Mes lieux'));
        const known = new Set([...cmds.map(c => fold(c.name)), ...(X().FUNCTIONS || []).map(f => fold(f.name))]);
        /** une commande qui n'existe pas se voit tout de suite, pas seulement au lancement */
        const strange = (n, line = 0) => { if (!n || typeof n !== 'object') return null; if (Array.isArray(n)) { for (const q of n) { const r = strange(q, line); if (r) return r; } return null; } const l = n.line || line; if (n.t === 'call' && !known.has(fold(n.name))) return {line: l, message: T('Commande inconnue : « {t} ».', {t: String(n.name).slice(0, 40)})}; for (const q of Object.values(n)) { const r = strange(q, l); if (r) return r; } return null; };
        const check = () => { const p = X().parseScript(ta.value), s = p.errors?.length ? null : strange(p.ast), e = s ? [s] : p.errors || []; $('[data-cp-err]').textContent = e.length ? '⚠ ' + T('Ligne {n} : {m}', {n: e[0].line, m: e[0].message}) : T('✓ Programme lisible'); $('[data-cp-err]').classList.toggle('is-bad', !!e.length); return e.length; };
        const fill = () => { $('[data-cp-open]').innerHTML = K().optH('', T('Mes programmes…'), '') + list().map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join(''); }; let w = 0;
        ta.addEventListener('input', () => { if (res) { res = null; delete el.dataset.ccDone; $('[data-cc-out]').innerHTML = ''; $('[data-clo-ok]').textContent = T('▶ Lancer'); } clearTimeout(w); w = setTimeout(check, 250); });
        el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.cpIns) { const s = ta.selectionStart, t = b.dataset.cpIns + '('; ta.value = ta.value.slice(0, s) + t + ')' + ta.value.slice(ta.selectionEnd); ta.focus(); ta.setSelectionRange(s + t.length, s + t.length); ta.dispatchEvent(new Event('input', {bubbles: true})); }
            if (b.dataset.cp === 'save') { const keep = {name: $('[data-cp-name]').value.trim().slice(0, 60) || T('Mon programme'), text: ta.value}, s = tool.spec(); try { if (keep.text.length > 20000) throw new Error(T('Programme trop long ({n} signes au plus).', {n: 20000})); const a = keepIn(lsGet().programmes, keep); s.programmes = keepIn(s.programmes, keep); lsSet({programmes: a}); } catch (x) { O().msg(el, x.message, true); return; } tool.set(s); fill(); O().msg(el, T('✓ Gardé, avec cette carte et sur ce poste')); } });
        $('[data-cp-open]').addEventListener('change', e => { const p = list()[Number(e.target.value)]; if (e.target.value === '' || !p) return; ta.value = p.text; $('[data-cp-name]').value = p.name; ta.dispatchEvent(new Event('input', {bubbles: true})); });
        fill(); check(); return D;
    }

    /* ═════════════ 🕘 historique des calculs ═════════════ */
    function openHistory(tool) {
        const H = (Array.isArray(tool.spec().calculs) ? tool.spec().calculs : []).slice().reverse(), par = p => Object.entries(p || {}).filter(([k, v]) => !['model', 'script', 'batch'].includes(k) && v !== '' && v != null && typeof v !== 'object').map(([k, v]) => `${k} = ${v}`).join(' · ').slice(0, 400);
        const D = O().dlg(T('🕘 Historique des calculs'), H.length ? `<ul class="cc-list cc-hist">${H.map((h, i) => `<li><span><b>${esc(h.label)}</b> <small>${esc(new Date(h.at).toLocaleString(document.documentElement.lang || 'fr', {dateStyle: 'medium', timeStyle: 'short'}))}</small><br>${esc(h.sentence)}<br><small>${esc((h.layers || []).join(', '))}</small>${par(h.params) ? `<details><summary>${esc(T('Réglages'))}</summary><small>${esc(par(h.params))}</small></details>` : ''}</span>${!tool.ro && (h.params?.model || h.params?.script) ? `<button type="button" class="cl-tb" data-ch-go="${i}">↻ ${esc(T('Rejouer', {ctx: 'calcul'}))}</button>` : ''}</li>`).join('')}</ul>${H.length >= 60 ? `<p class="cl-mini">${esc(T('Seuls les {n} derniers calculs sont gardés.', {n: 60}))}</p>` : ''}` : `<p class="cl-mini">${esc(T('Aucun calcul sur cette carte pour l’instant.'))}</p>`, {wide: true});
        D.el.addEventListener('click', e => { const b = e.target.closest('[data-ch-go]'); if (!b) return; const p = H[Number(b.dataset.chGo)].params; D.close(); if (p.model) openModel(tool, p.model); else openScript(tool, String(p.script)); }); return D;
    }
    const api = {openModel, openScript, openHistory, addBox, fromSuite, example, readModel, clean, run, outLayers, fits};
    ext.carteModele = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
