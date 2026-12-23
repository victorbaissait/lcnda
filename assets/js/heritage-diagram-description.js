/* LCNDA — ♿ La phrase qui décrit chaque diagramme (maquette VALIDÉE : docs/design/recit-et-description.html, partie 2).
 *  Une phrase calculée depuis les données du diagramme : courte (une phrase) ou détaillée (trois phrases).
 *   - colonnes, barres… : le plus haut, le plus bas, la part des trois premiers ;
 *   - courbes : du début à la fin, le plus fort changement ;
 *   - parts (camembert, anneau, carte proportionnelle…) : les 2 ou 3 plus grandes parts ;
 *   - les autres : le nombre de lignes, le plus haut et le plus bas ; une sorte peut donner la sienne (kind.describe(spec, {len}),
 *     existait déjà pour plusieurs cartes : « Le plus proche de… », « Loin de… », semis de points…) ; sinon la description que
 *     le dessin écrit lui-même (<desc> de heritage-diagrams-render.js).
 *  Jamais une personne vivante ou confidentielle, jamais « Personne #12 » : les lignes d'une personne (pid, vivante, cachée) ne sont pas
 *  nommées ; un nom de personne d'un dessin de famille non plus (seulement les nombres).
 *  Où elle sert : <title>/<desc> et role="img" aria-labelledby sur le dessin montré dans l'app (ext.diagramsInternals.drawSpec) ;
 *  les exports (SVG, PDF par l'impression, documents) ; le PNG garde la phrase dans ses informations (iTXt « Description ») ;
 *  au besoin, une ligne sous le diagramme.
 *  Réglages DANS le diagramme (spec.o.pp, comme ♿ Accessibilité de heritage-diagram-perso-plus.js qui existait déjà) :
 *   pp.alt (ma phrase, existait déjà), pp.desc === false (pas dans les exports, existait déjà), pp.dsc = {show, len: 'long', fix}
 *   (fix : la phrase gardée telle quelle quand on ne veut plus la recalculer).
 *  API : ext.diagramDescribe = {auto, text, apply, under, pngMeta, paneHtml, bind}. Textes : assets/i18n/src/recit-description.tsv.
 *  Essai : tests/test-recit-description.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const I = () => root.LCNDA_I18N;
    const T = (s, v) => (I() ? I().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const R = () => ext.diagramRender;
    const A = () => root.LCNDA_APP;
    const hasDom = typeof document !== 'undefined' && typeof document.querySelectorAll === 'function' && typeof document.createElement === 'function';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const unesc = v => String(v ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const kiosk = () => hasDom && !!(document.body?.classList?.contains('is-kiosk') || document.documentElement?.classList?.contains('base-readonly') || root.LCNDA_GUEST);
    const num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : NaN; const t = String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.'); return t === '' ? NaN : Number(t); };
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const lang = () => (I()?.getLang?.() || 'fr');
    const fmt = (n, d = 1) => { try { return Number(n).toLocaleString(lang() === 'fr' ? 'fr-FR' : lang(), {maximumFractionDigits: d}); } catch (_) { return String(Math.round(n * 10) / 10); } };
    const pc = p => (p > 0 && p < 1 ? '< 1' : fmt(Math.round(p), 0));
    const cap = x => { const t = String(x ?? ''); return t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t; };
    const ppOf = o => (o && o.pp && typeof o.pp === 'object' ? o.pp : {});
    const dscOf = o => { const d = ppOf(o).dsc; return d && typeof d === 'object' ? d : {}; };

    /* ─── familles de dessins ─── */
    const LINE = new Set(['line', 'area', 'stream', 'bump', 'slope', 'stackarea', 'controlchart', 'decompose', 'annotline', 'stripes', 'tempspiral', 'radialline', 'melody', 'n2progres']);
    const NOT_PARTS = new Set(['gauge', 'funnel']);
    const PARTS = new Set(['parliament', 'wordcloud', 'sunburst', 'proparea', 'circlepack', 'pictogram']);
    const familyOf = (kind, K) => (LINE.has(kind) ? 'line' : PARTS.has(kind) || (K?.group === 'Parts' && !NOT_PARTS.has(kind)) ? 'parts' : ['Chiffres', 'Chiffres clés'].includes(K?.group) ? 'cols' : 'generic');
    // des dessins dont les lignes sont des personnes : on ne cite jamais leurs noms, seulement les nombres
    const PEOPLE_GROUPS = new Set(['Généalogie', 'Frises', 'Couples et familles', 'ADN', 'Vie et mort', 'Lieux', 'Ma recherche', 'Art et son']);
    const PEOPLE_COLS = new Set(['name', 'who', 'person', 'child', 'couple', 'a', 'b', 'actor', 'tester']);
    const NOT_VALUE = new Set(['ref', 'id', 'pid', 'person_id', 'personId', 'sosa', 'gen', 'year', 'born', 'died', 'birth', 'death', 'month', 'lat', 'lon', 'x', 'y', 'order', 'row', 'number', 'from', 'to', 'start', 'end', 'hour', 'day', 'max', 'goal', 'target', 'previous', 'chr']);
    const PERSON_KEYS = ['pid', 'person_id', 'personId'];
    /** une ligne qu'on ne compte même pas : une personne vivante, confidentielle ou cachée */
    const secretRow = r => !r || typeof r !== 'object' || /^(1|oui|yes|true|vivant|vivante|living)$/i.test(String(r.living ?? '')) || r.hidden === 'living' || r.hidden === 'private' || r.hidden === 'confidential' || !!r.confidential || !!r.is_private || r.private === true;
    /** une ligne qu'on compte, mais dont on ne dit pas le nom (une personne de l'arbre) */
    const personRow = r => PERSON_KEYS.some(k => Number(r?.[k]) > 0) || r?.link === 'person' || (Number(r?.ref) > 0 && !r?.link); // « ref » sans lien : une fiche de l'arbre (plans, etc.)
    /** le texte visible d'un dessin (sans balises, sans ses <title>/<desc>) : on ne cite que ce qui y est déjà écrit */
    const shownText = svg => unesc(String(svg || '').replace(/<(title|desc)\b[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    const shownOf = spec => { try { return shownText(R()?.svg?.(spec, 600)); } catch (_) { return ''; } };
    const badLabel = l => !l || /personne\s*#\s*\d+|#\d+\b/i.test(l) || l.length > 80;

    /** les éléments du diagramme : [{l, v, nameable}], la série, les noms des séries */
    function itemsOf(spec, shown = null) {
        const K = R()?.KINDS?.[spec?.kind], g = K?.grids?.[0], key = g?.key || 'rows';
        const rows0 = Array.isArray(spec?.[key]) ? spec[key] : (Array.isArray(spec?.rows) ? spec.rows : []);
        const rows = rows0.filter(r => !secretRow(r));
        const cols = (g?.cols || []).filter(c => !c.when || (() => { try { return c.when(spec); } catch (_) { return true; } })());
        const labC = (cols.find(c => (!c.type || c.type === 'text') && c.k !== 'note' && c.k !== 'detail') || {k: rows[0] && ('label' in rows[0] ? 'label' : 'name' in rows[0] ? 'name' : 'word' in rows[0] ? 'word' : 'label')}).k;
        const series = g?.series ? (Array.isArray(spec.series) && spec.series.length ? spec.series : [{name: ''}]) : null;
        let valOf = null;
        if (series) valOf = (r, j = null) => (j === null ? series.reduce((s, _, k) => s + (Number.isFinite(num(r['s' + k])) ? num(r['s' + k]) : 0), 0) : num(r['s' + j]));
        else { const vc = cols.find(c => c.type === 'number' && !NOT_VALUE.has(c.k)) || (rows.some(r => Number.isFinite(num(r?.value))) ? {k: 'value'} : rows.some(r => Number.isFinite(num(r?.s0))) ? {k: 's0'} : null); if (vc) valOf = r => num(r[vc.k]); }
        const peopleish = PEOPLE_GROUPS.has(K?.group) && PEOPLE_COLS.has(labC);
        const items = rows.map(r => { const l = String(r[labC] ?? '').trim(); return {l, v: valOf ? valOf(r) : NaN, nameable: !peopleish && !personRow(r) && !badLabel(l) && (shown == null || shown.includes(l)), r}; }); // un nom absent du dessin (vivant masqué…) n'est jamais cité
        return {K, items, series, valOf, rawCount: rows0.length};
    }
    const sum = a => a.reduce((s, x) => s + (Number.isFinite(x.v) ? x.v : 0), 0);
    const titleOf = spec => String(spec?.o?.title || '').trim().slice(0, 120);

    /** la phrase calculée ; len : 'short' (une phrase) ou 'long' (trois) ; fallback : la description écrite par le dessin lui-même */
    function auto(spec, {len, fallback = '', shown} = {}) {
        if (!spec || typeof spec !== 'object') return '';
        const long = (len || dscOf(spec.o).len) === 'long';
        const {K, items, series, valOf} = itemsOf(spec, shown === undefined ? shownOf(spec) : shown), t = titleOf(spec), out = [], push = (...xs) => xs.forEach(x => out.push(cap(x)));
        // une sorte qui sait se décrire (kind.describe : existait déjà pour plusieurs cartes)
        const own = (() => { try { return typeof K?.describe === 'function' ? String(K.describe(spec, {len: long ? 'long' : 'short'}) || '').trim() : ''; } catch (_) { return ''; } })();
        const vals = items.filter(x => Number.isFinite(x.v));
        if (own && !(vals.length >= 2 && !K?.describeFirst)) { // une phrase propre au dessin quand il n'a pas de chiffres à comparer
            if (long) { push(t ? T('{kind} : « {t} ».', {kind: T(K.label || 'Diagramme'), t}) : T(K.label || 'Diagramme') + '.'); push(own); if (items.length) push(items.length === 1 ? T('Un élément.') : T('{n} éléments.', {n: fmt(items.length, 0)})); return out.join(' '); }
            return cap(own);
        }
        const fam = familyOf(spec.kind, K), named = vals.filter(x => x.nameable && x.l);
        if (vals.length >= 1 && named.length >= 1) {
            const tot = sum(vals), byV = named.slice().sort((a, b) => b.v - a.v), hi = byV[0], lo = byV[byV.length - 1];
            if (fam === 'parts' && tot > 0) {
                const p = x => pc(x.v / tot * 100), [a, b, c] = byV;
                if (long) push(t ? T('« {t} » répartit {tot} entre {n} éléments.', {t, tot: fmt(tot), n: fmt(vals.length, 0)}) : T('Ce diagramme répartit {tot} entre {n} éléments.', {tot: fmt(tot), n: fmt(vals.length, 0)}));
                if (!b) push(T('{a} forme toute la part (100 %).', {a: a.l}));
                else if (long && c) push(T('{a} vient en tête ({pa} %), devant {b} ({pb} %) et {c} ({pc} %).', {a: a.l, pa: p(a), b: b.l, pb: p(b), c: c.l, pc: p(c)}));
                else push(T('{a} est la plus grande part ({pa} %), devant {b} ({pb} %).', {a: a.l, pa: p(a), b: b.l, pb: p(b)}));
                if (long && c) { const k = vals.length - 3; if (k > 0) push(T('Les {k} autres font {r} %.', {k: fmt(k, 0), r: pc(Math.max(0, tot - sum(byV.slice(0, 3))) / tot * 100)})); }
                return out.join(' ');
            }
            if (fam === 'line' && vals.length >= 2) {
                const j = series && series.length > 1 ? 0 : null, pts = items.filter(x => x.l && x.nameable).map(x => ({l: x.l, v: j === null ? x.v : valOf(x.r, 0)})).filter(x => Number.isFinite(x.v));
                if (pts.length >= 2) {
                    const a = pts[0], b = pts[pts.length - 1], sname = String((series && series[0]?.name) || t || T('La valeur')).slice(0, 80);
                    if (long) push(t ? T('« {t} » suit {n} points, de {la} à {lb}.', {t, n: fmt(pts.length, 0), la: a.l, lb: b.l}) : T('Cette courbe suit {n} points, de {la} à {lb}.', {n: fmt(pts.length, 0), la: a.l, lb: b.l}));
                    push(T('{s} passe de {va} ({la}) à {vb} ({lb}).', {s: sname, va: fmt(a.v), la: a.l, vb: fmt(b.v), lb: b.l}));
                    if (long) { let best = null; for (let i = 1; i < pts.length; i++) { const d = pts[i].v - pts[i - 1].v; if (!best || Math.abs(d) > Math.abs(best.d)) best = {d, x: pts[i - 1].l, y: pts[i].l}; }
                        push(!best || best.d === 0 ? T('Pas de changement d’un point à l’autre.') : best.d > 0 ? T('La plus forte hausse a lieu entre {x} et {y} (+{d}).', {x: best.x, y: best.y, d: fmt(best.d)}) : T('La plus forte baisse a lieu entre {x} et {y} (−{d}).', {x: best.x, y: best.y, d: fmt(-best.d)}));
                        if (series && series.length > 1) push(T('{n} séries : {list}.', {n: series.length, list: series.slice(0, 6).map(s => String(s?.name || '').trim()).filter(Boolean).join(', ')})); }
                    return out.slice(0, long ? 3 : 1).join(' ');
                }
            }
            if (byV.length === 1) return cap(T('Un seul élément : {a} ({va}).', {a: hi.l, va: fmt(hi.v)}));
            if (fam === 'cols' || fam === 'line') {
                if (long) push(t ? T('« {t} » compte {tot} sur {n} éléments.', {t, tot: fmt(tot), n: fmt(vals.length, 0)}) : T('Ce diagramme compte {tot} sur {n} éléments.', {tot: fmt(tot), n: fmt(vals.length, 0)}));
                push(T('{a} arrive en tête ({va}), {b} en dernier ({vb}).', {a: hi.l, va: fmt(hi.v), b: lo.l, vb: fmt(lo.v)}));
                if (long) push(vals.length > 3 && tot > 0 ? T('Les trois premiers rassemblent {p} % du total.', {p: pc(sum(vals.slice().sort((a, b) => b.v - a.v).slice(0, 3)) / tot * 100)}) : T('Écart entre le plus haut et le plus bas : {d}.', {d: fmt(hi.v - lo.v)}));
                return out.join(' ');
            }
            if (long) push(t ? T('{kind} : « {t} ».', {kind: T(K?.label || 'Diagramme'), t}) : T(K?.label || 'Diagramme') + '.', T('{n} éléments.', {n: fmt(vals.length, 0)}));
            push(T('Le plus haut : {a} ({va}) ; le plus bas : {b} ({vb}).', {a: hi.l, va: fmt(hi.v), b: lo.l, vb: fmt(lo.v)}));
            return out.join(' ');
        }
        if (own) return cap(own);
        const fb = String(fallback || '').trim();
        if (fb && !/personne\s*#\s*\d+/i.test(fb)) return long && t ? `${T('{kind} : « {t} ».', {kind: T(K?.label || 'Diagramme'), t})} ${fb}` : fb;
        if (items.length) { const names = items.filter(x => x.nameable && x.l).slice(0, 5).map(x => x.l);
            if (names.length && long) return `${t ? T('{kind} : « {t} ».', {kind: T(K?.label || 'Diagramme'), t}) + ' ' : ''}${T('{n} éléments : {list}.', {n: fmt(items.length, 0), list: names.join(', ') + (items.length > names.length ? '…' : '')})}`;
            return `${t ? T('{kind} : « {t} ».', {kind: T(K?.label || 'Diagramme'), t}) + ' ' : ''}${items.length === 1 ? T('Un élément.') : T('{n} éléments.', {n: fmt(items.length, 0)})}`; }
        return t ? T('{kind} : « {t} ».', {kind: T(K?.label || 'Diagramme'), t}) : T(K?.label || 'Diagramme') + '.';
    }
    /** la phrase retenue : la mienne (pp.alt), celle gardée telle quelle (pp.dsc.fix), sinon la calculée */
    function text(spec, o = {}) {
        const pp = ppOf(spec?.o), mine = String(pp.alt || '').trim().slice(0, 800);
        if (mine) return mine;
        const fix = String(dscOf(spec?.o).fix || '').trim().slice(0, 800);
        if (fix) return fix;
        return auto(spec, o);
    }
    const rewritten = spec => !!String(ppOf(spec?.o).alt || '').trim();

    /* ─── dans le dessin : <title>, <desc>, aria-labelledby ─── */
    let seq = 0;
    const HEAD = /^<svg\b[^>]*>/;
    /** svg : le dessin ; x.exp : pour un export (la phrase seulement si « La mettre dans les exports ») */
    function apply(svg, spec, x = {}) {
        if (typeof svg !== 'string' || !HEAD.test(svg) || !spec || spec.kind === '_missing') return svg;
        const pp = ppOf(spec.o);
        if (x.exp && pp.desc === false) return svg; // « Ne pas la mettre dans les exports » : on n'ajoute rien
        const head = svg.match(HEAD)[0]; let rest = svg.slice(head.length);
        // un <title>/<desc> déjà écrit par le type de diagramme est GARDÉ tel quel (on lui donne seulement un id)
        let mT = rest.match(/^<title\b[^>]*>[\s\S]*?<\/title>/), tTag = mT ? mT[0] : ''; if (mT) rest = rest.slice(tTag.length);
        let mD = rest.match(/^<desc\b[^>]*>([\s\S]*?)<\/desc>/), dTag = mD ? mD[0] : '', old = mD ? unesc(mD[1]).trim() : ''; if (mD) rest = rest.slice(dTag.length);
        if (!mT && mD && (mT = rest.match(/^<title\b[^>]*>[\s\S]*?<\/title>/))) { tTag = mT[0]; rest = rest.slice(tTag.length); } // ordre <desc><title>
        let phrase = ''; try { phrase = text(spec, {fallback: old, shown: shownText(svg)}); } catch (e) { console.error(e); phrase = old; }
        phrase = String(phrase || '').trim();
        const K = R()?.KINDS?.[spec.kind], ttl = String(spec.o?.title || T(K?.label || 'Diagramme')).slice(0, 160), id = 'dgd' + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);
        const idOf = (tag, def) => { const m = tag.match(/^<\w+\b[^>]*\sid="([^"]+)"/); return m ? [m[1], tag] : [def, tag.replace(/^<(\w+)\b/, `<$1 id="${def}"`)]; };
        let tId = id + 't', dId = id + 'd';
        if (tTag) [tId, tTag] = idOf(tTag, tId); else tTag = `<title id="${tId}">${esc(ttl)}</title>`;
        if (dTag) { // texte du type gardé ; notre phrase ajoutée après, seulement si elle apporte quelque chose
            [dId, dTag] = idOf(dTag, dId);
            if (phrase && phrase !== old && !old.includes(phrase)) dTag = dTag.replace(/<\/desc>$/, () => `${old ? ' ' : ''}${esc(phrase)}</desc>`);
        } else dTag = `<desc id="${dId}">${esc(phrase)}</desc>`;
        let h = head.replace(/\sdata-dgd-under="[^"]*"/, '');
        if (!/\srole=/.test(h)) h = h.replace(/^<svg\b/, '<svg role="img"');
        if (!/\saria-labelledby=/.test(h)) h = h.replace(/^<svg\b/, `<svg aria-labelledby="${tId} ${dId}"`);
        if (!x.exp && dscOf(spec.o).show) h = h.replace(/^<svg\b/, '<svg data-dgd-under="1"');
        return `${h}${tTag}${dTag}${rest}`;
    }

    /* ─── ⤓ PNG : la phrase dans les informations de l'image (morceau iTXt « Description », lu par les visionneuses) ─── */
    let CRC = null;
    const crc32 = b => { if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
        let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    function pngChunk(type, data) {
        const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer); dv.setUint32(0, data.length);
        for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(data, 8);
        dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length))); return out;
    }
    /** un PNG (Uint8Array) + une phrase → le même PNG avec le morceau iTXt « Description » (UTF-8) juste après l'en-tête */
    function pngWithText(bytes, phrase, key = 'Description') {
        if (!bytes || bytes.BYTES_PER_ELEMENT !== 1 || bytes.length < 33 || bytes[1] !== 0x50 || !phrase) return bytes;
        const enc = new TextEncoder(), k = enc.encode(key), v = enc.encode(String(phrase).slice(0, 2000));
        const data = new Uint8Array(k.length + 5 + v.length); data.set(k, 0); data.set(v, k.length + 5); // mot-clé \0, non compressé (0, 0), langue vide \0, mot traduit vide \0
        const ch = pngChunk('iTXt', data), at = 33; // 8 (signature) + 25 (IHDR)
        const out = new Uint8Array(bytes.length + ch.length); out.set(bytes.subarray(0, at), 0); out.set(ch, at); out.set(bytes.subarray(at), at + ch.length); return out;
    }
    async function pngMeta(blob, spec) {
        try { if (!blob || ppOf(spec?.o).desc === false) return blob; const phrase = text(spec); if (!phrase) return blob;
            return new Blob([pngWithText(new Uint8Array(await blob.arrayBuffer()), phrase)], {type: 'image/png'}); } catch (_) { return blob; }
    }

    /* ─── sous le diagramme : une ligne, quand « Afficher la phrase sous le diagramme » est coché ─── */
    function under(svgEl) {
        if (!svgEl || svgEl.nextElementSibling?.classList?.contains('dgd-under')) return;
        const d = svgEl.querySelector?.(':scope > desc'); if (!d?.textContent) return;
        const p = document.createElement('p'); p.className = 'dgd-under'; p.setAttribute('aria-hidden', 'true'); // déjà lue par le lecteur d'écran (desc)
        p.textContent = '♿ ' + d.textContent; svgEl.after(p);
    }
    if (hasDom && typeof MutationObserver === 'function') {
        let tm = 0;
        const scan = () => { tm = 0; try { document.querySelectorAll('svg[data-dgd-under]').forEach(under); } catch (_) {} };
        try { new MutationObserver(recs => { if (tm || !recs.some(r => r.addedNodes && r.addedNodes.length)) return; tm = setTimeout(scan, 40); }).observe(document.documentElement, {childList: true, subtree: true}); } catch (_) {}
    }

    /* ─── ⚙️ Personnaliser → ♿ Accessibilité (section de heritage-diagram-perso-plus.js, qui existait déjà) ─── */
    const pcl = (ok, ko) => `<p class="dgd-pc"><b>✓ ${esc(T(ok))}</b> · <i>✗ ${esc(T(ko))}</i></p>`;
    function paneHtml(spec) {
        const pp = ppOf(spec?.o), d = dscOf(spec?.o), ro = kiosk() ? ' disabled' : '', cur = text(spec), mine = rewritten(spec);
        const chk = (attr, on, label) => `<label class="ui-toggle"><input type="checkbox" ${attr}${on ? ' checked' : ''}${ro}><i></i>${esc(T(label))}</label>`;
        return `<div class="dgd-pane" data-dgd-pane>
            <p class="dgd-phrase" data-dgd-phrase aria-live="polite"><span aria-hidden="true">♿</span> ${esc(cur)}${mine ? ` <small class="muted">${esc(T('(réécrite par toi)'))}</small>` : d.fix ? ` <small class="muted">${esc(T('(gardée telle quelle)'))}</small>` : ''}</p>
            ${pcl('accessible aux malvoyants, et légende toute prête', 'une phrase simple, à relire')}
            ${chk('data-dgd-k="show"', !!d.show, 'Afficher la phrase sous le diagramme')}
            ${chk('data-dgd-k="exp"', pp.desc !== false, 'La mettre dans les exports (texte alternatif des images, PDF)')}
            ${chk('data-dgd-k="auto"', !d.fix, 'La recalculer quand les données changent (sauf si je l’ai réécrite)')}
            <div class="dgd-len" role="radiogroup" aria-label="${esc(T('Longueur'))}"><span>${esc(T('Longueur'))}</span>
                <label><input type="radio" name="dgd-len" value="short" data-dgd-len${d.len !== 'long' ? ' checked' : ''}${ro}> ${esc(T('Courte (une phrase)'))}</label>
                <label><input type="radio" name="dgd-len" value="long" data-dgd-len${d.len === 'long' ? ' checked' : ''}${ro}> ${esc(T('Détaillée (3 phrases)'))}</label></div>
            ${pcl('courte : se lit d’un coup', 'moins de chiffres')}${pcl('détaillée : plus complète', 'plus longue à écouter')}
            <div class="dgd-edit" data-dgd-edit hidden><textarea rows="3" maxlength="800" data-dgd-text aria-label="${esc(T('Ma phrase'))}"${ro}>${esc(mine ? pp.alt : cur)}</textarea>
                <button type="button" class="button small" data-dgd-keep${ro}>✓ ${esc(T('Garder ma phrase'))}</button></div>
            <div class="dgd-acts"><button type="button" class="button small secondary" data-dgd-rewrite${ro}>✎ ${esc(T('Réécrire moi-même'))}</button>
                <button type="button" class="button small secondary" data-dgd-reset${mine || d.fix ? '' : ' disabled'}${ro}>↻ ${esc(T('Revenir à la phrase calculée'))}</button>
                <button type="button" class="button small secondary" data-dgd-copy>⧉ ${esc(T('Copier la phrase'))}</button></div></div>`;
    }
    function bind(el, api, sig) {
        if (!el || el._dgdBound) return; el._dgdBound = true; sig?.signal?.addEventListener?.('abort', () => { el._dgdBound = false; });
        const PP = () => ext.diagramPersoPlus, set = (s, path, v) => (PP()?.setPath ? PP().setPath(s, path, v) : null);
        const snap = s => JSON.stringify(ppOf(s.o)), restore = (j) => { const s = api.spec(); s.o = s.o || {}; const v = JSON.parse(j); if (Object.keys(v).length) s.o.pp = v; else delete s.o.pp; api.changed(); };
        el.addEventListener('change', e => {
            const t = e.target; if (!t.closest?.('[data-dgd-pane]') || kiosk()) return;
            const s = api.spec();
            if (t.dataset.dgdK === 'show') { set(s, 'dsc.show', t.checked || ''); return api.changed(); }
            if (t.dataset.dgdK === 'exp') { set(s, 'desc', t.checked ? '' : false); return api.changed(); }
            if (t.dataset.dgdK === 'auto') { set(s, 'dsc.fix', t.checked ? '' : auto(s)); return api.changed(); }
            if (t.hasAttribute('data-dgd-len')) { set(s, 'dsc.len', t.value === 'long' ? 'long' : ''); if (dscOf(s.o).fix) set(s, 'dsc.fix', auto(s)); return api.changed(); }
        }, sig);
        el.addEventListener('click', e => {
            const b = e.target.closest?.('button'); if (!b || !b.closest('[data-dgd-pane]')) return;
            const pane = b.closest('[data-dgd-pane]'), s = api.spec();
            if (b.hasAttribute('data-dgd-copy')) { window.LCNDA_UI?.colors?.copyText?.(text(s)).then(ok => A()?.toast?.(ok ? T('Phrase copiée.') : T('Copie impossible ici.'), ok ? undefined : 'error')); return; }
            if (kiosk()) return;
            if (b.hasAttribute('data-dgd-rewrite')) { const ed = pane.querySelector('[data-dgd-edit]'); ed.hidden = false; const ta = ed.querySelector('textarea'); ta.value = text(s); ta.focus(); return; }
            if (b.hasAttribute('data-dgd-keep')) { const v = String(pane.querySelector('[data-dgd-text]').value || '').trim().slice(0, 800), before = snap(s);
                set(s, 'alt', v); api.changed(); A()?.undoToast?.(T('Ta phrase remplace la phrase calculée.'), {undo: () => restore(before)}); return; }
            if (b.hasAttribute('data-dgd-reset')) { const before = snap(s); set(s, 'alt', ''); set(s, 'dsc.fix', ''); api.changed(); A()?.undoToast?.(T('Phrase calculée remise.'), {undo: () => restore(before)}); }
        }, sig);
    }
    // le lien avec ⚙️ Personnaliser : une entrée sans section à elle (when → faux), seulement pour écouter le panneau
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'dgd-bind', title: '', when: () => false, html: () => '', bind});

    if (hasDom && document.head && !document.getElementById('dgd-css')) { try { const st = document.createElement('style'); st.id = 'dgd-css'; st.textContent = `
.dgd-under{margin:6px 0 0;padding:6px 10px;border-left:4px solid #2f6bff;background:color-mix(in srgb,#2f6bff 9%,transparent);font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.dgd-pane{display:grid;gap:6px;min-width:0}.dgd-phrase{margin:0;padding:8px 12px;border-left:4px solid #2f6bff;background:color-mix(in srgb,#2f6bff 9%,transparent);overflow-wrap:anywhere}
.dgd-pc{margin:0;font-size:13px}.dgd-pc b{color:#1a7f43;font-weight:600}.dgd-pc i{color:#c0392b;font-style:normal}
.dgd-len{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:14px}.dgd-len label{display:inline-flex;gap:4px;align-items:center}
.dgd-edit{display:grid;gap:6px}.dgd-edit textarea{width:100%;box-sizing:border-box}.dgd-acts{display:flex;flex-wrap:wrap;gap:6px}`; document.head.appendChild(st); } catch (_) {} }

    ext.diagramDescribe = {auto, text, apply, under, pngMeta, pngWithText, paneHtml, bind, itemsOf, rewritten};
})();
