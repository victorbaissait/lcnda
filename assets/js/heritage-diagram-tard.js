/* LCNDA — 📊 Diagrammes chargés à la demande, et dessins faits de morceaux.
 *
 * 1) Une sorte de diagramme en deux fichiers :
 *   · un petit, dans index.php : son nom, son aide, ses tableaux, ses réglages et son exemple (la galerie en a besoin tout de suite) ;
 *   · un gros (le dessin), demandé à LCNDA_LAZY la première fois qu'on la montre. Tant qu'il n'est pas là : « Chargement du dessin… »,
 *     puis le dessin se remplace tout seul (attribut data-geo-wait, comme un fond de carte qui arrive : l'export et le Dessin vectoriel l'attendent aussi).
 *   ext.diagramTard = {
 *     declare(groupe, {clé: {icon, label, group, help, grids, options, sample, apps, pieces, …}}) : le petit fichier (au démarrage) ;
 *        apps = [['tree', '🌳 Mes ancêtres'], …] : « Partir des données » (les fonctions arrivent avec le gros fichier) ;
 *     fill(groupe, {clé: {render, from?, resolve?, afterDraw?, …}}) : le gros fichier ; from(spec, clé) → Promise<spec> pour les apps ;
 *     look(groupe, sorte, {valeur: {label, render}}) : un autre habillage d'une sorte qui existe déjà (o.look = valeur ; sans o.look, rien ne change) ;
 *     fillLook(groupe, sorte, {valeur: render}) : le dessin de cet habillage (gros fichier) ; lookDef(spec) : l'habillage choisi, s'il y en a un ;
 *        un habillage « vu d'en haut » donne aussi haut: {…} et bleed: true (heritage-diagram-haut.js) ;
 *     attendre(spec, W, h, promesse, message) : ce que rend une sorte qui attend une image ou des données ;
 *     ready(spec ou clé) → Promise<bool> ; wants(spec) → bool ; pc(…), idOf(…)
 *   }
 * 2) Un dessin fait de morceaux : pc('ville:limoges', 'Limoges', '<path…/>') → <g data-pc="ville:limoges" data-pn="Limoges">…</g>.
 *   « 🎨 Refaire le dessin » (heritage-diagram-refaire.js) s'en sert pour déplacer, recolorer, réécrire, cacher ou remplacer chaque morceau ;
 *   le Dessin vectoriel en fait un groupe nommé. Clé = rôle[:qui] : stable quand les chiffres changent (un nom, jamais un numéro de rang).
 * Essai : tests/test-diagrammes-refaire.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS || ext.diagramTard) return;
    const K = R.KINDS;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const hasDom = typeof document !== 'undefined' && typeof document.querySelectorAll === 'function';
    const kindGroup = new Map(), looks = new Map(), done = new Set(), waiting = new Map(), failed = new Set();
    let seq = 0;

    /* ═════════ Les morceaux ═════════ */
    const keyOf = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9:_.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'x';
    /** un morceau du dessin : sa clé (« rôle » ou « rôle:qui »), son nom lisible (déjà traduit), son dessin ; more : d'autres attributs */
    const pc = (key, name, inner, more = '') => (inner ? `<g data-pc="${esc(keyOf(key))}" data-pn="${esc(String(name ?? '').slice(0, 90))}"${more ? ' ' + more : ''}>${inner}</g>` : '');
    /** un identifiant pour les dégradés et les découpes : le même pour le même dessin, différent d'un diagramme à l'autre */
    const idOf = (spec, p = '') => { const t = JSON.stringify([spec?.kind, spec?.o, spec?.rows]); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `e${(h >>> 0).toString(36)}${p}`; };

    /* ═════════ Le chargement ═════════ */
    const lazy = () => root.LCNDA_LAZY;
    /** le groupe à charger pour ce diagramme (sa sorte ou son habillage), '' si tout est là */
    function groupFor(spec) {
        const kind = typeof spec === 'string' ? spec : spec?.kind, lk = typeof spec === 'string' ? '' : String(spec?.o?.look || '');
        const l = lk && looks.get(kind)?.get(lk); if (l && !l.render) return l.group;
        return kindGroup.has(kind) && !done.has(kind) ? kindGroup.get(kind) : '';
    }
    async function ready(spec) {
        const g = groupFor(spec); if (!g) return true;
        const ok = lazy()?.load ? await lazy().load(g) : false;
        if (ok) failed.delete(g); else failed.add(g);
        redraw(); return ok;
    }
    function redraw() {
        if (!hasDom) return; clearTimeout(redraw.t);
        redraw.t = setTimeout(() => { document.querySelectorAll('[data-geo-wait^="tard"]').forEach(el => { const tok = el.getAttribute('data-geo-wait'), w = waiting.get(tok), svg = el.closest('svg'); if (!w || w.pending || !svg?.parentNode || (groupFor(w.spec) && !failed.has(groupFor(w.spec)))) return;
            waiting.delete(tok); try { svg.outerHTML = R.svg(w.spec, w.width); } catch (e) { console.error(e); } });
            if (waiting.size > 300) [...waiting.keys()].slice(0, waiting.size - 300).forEach(k => waiting.delete(k)); }, 20);
    }
    /** ce qu'on montre en attendant */
    function wait(spec, W, fs) {
        const g = groupFor(spec), h = Math.round(full(spec) ? W / (ext.vuHaut?.ratio?.(spec) || 1.5) : W * .5), bad = failed.has(g), tok = 'tard' + (++seq);
        if (!bad) { waiting.set(tok, {spec: clone(spec), width: Math.round(full(spec) ? W : W + 32)}); ready(spec).catch(() => {}); }
        return panneau(W, h, fs, bad ? '' : tok, i18n(bad ? 'Le dessin n’a pas pu se charger : rien n’est perdu, réessaie.' : 'Chargement du dessin…'));
    }
    /** un dessin jusqu'au bord de l'image (vu d'en haut) : sa largeur est celle de l'image, sans marge */
    const full = spec => K[spec?.kind]?.bleed === true || looks.get(spec?.kind)?.get(String(spec?.o?.look || ''))?.bleed === true;
    /** un dessin qui attend autre chose que son fichier (une image, des frontières) : refait tout seul quand la promesse est tenue */
    function attendre(spec, W, h, quand, msg) {
        const tok = 'tard' + (++seq); waiting.set(tok, {spec: clone(spec), width: Math.round(full(spec) ? W : W + 32), pending: true}); if (waiting.size > 300) waiting.delete(waiting.keys().next().value);
        Promise.resolve(quand).catch(() => {}).then(() => { const w = waiting.get(tok); if (w) { w.pending = false; redraw(); } });
        return panneau(W, h, Math.max(11, W / 60), tok, msg || i18n('Chargement du dessin…'));
    }
    function panneau(W, h, fs, tok, msg) {
        return {h, legend: [], desc: msg, svg: `<g${tok ? ` data-geo-wait="${tok}"` : ''}><rect width="${Math.round(W)}" height="${h}" fill="#eef2f6"/><text x="${Math.round(W / 2)}" y="${Math.round(h / 2)}" text-anchor="middle" dominant-baseline="middle" font-size="${Math.max(11, Math.round(fs))}" fill="#556">${esc(msg)}</text></g>`};
    }

    /* ═════════ Le catalogue ═════════ */
    /** « Partir des données » d'une sorte : les choix tout de suite, le calcul avec le gros fichier */
    const appFor = (key, list) => ({title: '🌳 Des données de mon arbre', hint: 'Remplace le tableau par ce qui est pris dans ta base (tu peux ensuite tout modifier). Une fiche confidentielle n’est jamais prise, un vivant n’est jamais nommé.', done: 'Données prises dans ton arbre : tout reste modifiable.',
        get sources() { return [...list.map(([k, label]) => [k, i18n(label)]), ['ex', i18n('📋 Reprendre l’exemple')]]; },
        fill: async (spec, k) => {
            if (k === 'ex') { const s = K[key].sample(); return {...s, kind: key, o: {...(spec.o?.palette ? {palette: spec.o.palette} : {}), ...s.o}}; }
            if (!list.some(x => x[0] === k)) throw new Error(i18n('Choix inconnu.'));
            if (!await ready(key) || typeof K[key].from !== 'function') throw new Error(i18n('Le dessin n’a pas pu se charger : rien n’est perdu, réessaie.'));
            return {...await K[key].from(clone(spec) || {}, k), kind: key};
        }});
    function declare(group, defs) {
        Object.entries(defs).forEach(([key, d]) => {
            if (K[key]) { console.error(`Sorte de diagramme déjà là : ${key}`); return; }
            const {apps, ...rest} = d; kindGroup.set(key, group);
            K[key] = {vector: true, noCrit: true, ...rest, ...(apps ? {app: appFor(key, apps)} : {}), afterDraw: (prev, api) => layoutButton(prev, api), render: (spec, W, fs) => wait({...spec, kind: spec.kind || key}, W, fs)};
        });
    }
    function fill(group, impl) {
        Object.entries(impl).forEach(([key, h]) => { const k = K[key]; if (!k || kindGroup.get(key) !== group) { console.error(`Sorte de diagramme inconnue : ${key}`); return; }
            const {afterDraw, ...rest} = h; Object.assign(k, rest); if (afterDraw) k.afterDraw = (prev, api) => { try { afterDraw(prev, api); } catch (e) { console.error(e); } layoutButton(prev, api); };
            if (typeof h.render === 'function') done.add(key); });
        redraw();
    }

    /* ═════════ Un autre habillage d'une sorte qui existe déjà ═════════ */
    function look(group, kind, list) {
        const k = K[kind]; if (!k) return false;
        if (!looks.has(kind)) {
            looks.set(kind, new Map()); const before = k.render, opts = Array.isArray(k.options) ? k.options : (k.options = []);
            k.render = function (spec, W, fs) { const l = looks.get(kind).get(String(spec?.o?.look || '')); if (!l) return before.call(this, spec, W, fs); return l.render ? l.render(spec, W, fs) : wait({...spec, kind}, W, fs); };
            opts.unshift({k: 'look', label: 'Habillage', type: 'select', choices: [['', 'Comme avant']]});
        }
        const o = k.options.find(x => x.k === 'look');
        Object.entries(list).forEach(([v, d]) => { looks.get(kind).set(v, {group, label: d.label, render: null, haut: d.haut, bleed: d.bleed === true, options: d.options || [], pieces: d.pieces || {}, animParams: d.animParams || []});
            // 🎬 un réglage qui bouge, propre à cet habillage : il ne compte que lui (when), les autres habillages gardent les leurs
            if (d.animParams) k.animParams = [...(Array.isArray(k.animParams) ? k.animParams : []), ...d.animParams.map(p => ({...p, when: s => String(s?.o?.look || '') === v && (!p.when || p.when(s))}))];
            o.choices.push([v, d.label]); (d.options || []).forEach(x => { if (!k.options.some(y => y.k === x.k)) k.options.push(x); }); if (d.pieces) k.pieces = {...(k.pieces || {}), ...d.pieces}; });
        return true;
    }
    function fillLook(group, kind, list) { Object.entries(list).forEach(([v, render]) => { const l = looks.get(kind)?.get(v); if (l && l.group === group) l.render = render; }); redraw(); }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page ═════════ */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'), guest = !!(document.body?.classList?.contains?.('is-kiosk') || root.LCNDA_GUEST || document.documentElement?.classList?.contains?.('base-readonly'));
        if (!exp || guest || dlg.querySelector('[data-p7-layout], [data-tard-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.tardLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : R.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { root.LCNDA_APP?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => root.LCNDA_APP?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }

    ext.diagramTard = {attendre, declare, fill, look, fillLook, ready, wants: s => !!groupFor(s), pc, keyOf, idOf, kinds: () => [...kindGroup.keys()], lookOf: k => [...(looks.get(k)?.keys() || [])], lookDef: s => looks.get(s?.kind)?.get(String(s?.o?.look || '')) || null};
})();
