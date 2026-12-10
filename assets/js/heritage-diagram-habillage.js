/* LCNDA — 🎀 L'habillage des cartes de Graphiques → Diagrammes (maquette validée : « Loin de… », scratchpad maquette-carte-distance.html) :
 *  réglages communs, à mettre sur n'importe quelle carte (ext.mapHabillage.enable(sorte, fournisseur)) :
 *   🔍 Loupe       — un encart grossi sur le point le plus haut du classement (ou sur un point choisi d'un clic), relié par deux traits
 *                    au carré qu'il grossit ; il montre ce qu'il y a autour, avec les noms (et le cercle du rayon, pour « Loin de… ») ;
 *   🏆 Les 5 plus… — le classement des N plus (les coins les plus loin pour « Loin de… », les plus grands chiffres ailleurs),
 *                    numérotés sur la carte, avec le nom du lieu ; ＋ des points ajoutés d'un clic (📌) ;
 *   💬 Phrase-chiffre — une phrase écrite toute seule (« 59 % de la zone est à moins de 1 km… ») ;
 *   🖼 Mode affiche — titre, sous-titre, sources (avec ↗) et échelle, sur un fond sombre ou clair, prêt pour PNG, SVG et PDF.
 *  Un clic sur la carte (aperçu de l'éditeur) : « 📌 Ce lieu », « 🔍 Mettre la loupe ici », « ＋ Ajouter au classement »
 *  (en mode consultation ou sur un appareil invité du wifi : seulement regarder). Tout est gardé dans spec.o (hb…) comme les
 *  autres réglages du diagramme. Activé sur « Carte à symboles proportionnels » (bubblemap) et « Carte en points » (dotmap),
 *  et sur « Loin de… » (heritage-diagram-loin-de.js). Rien en ligne. Essai : tests/test-carte-loin-de.js.
 *  Le crédit du fond (« Fond : IGN… ») reste hors de la loupe.
 *  API : LCNDA_EXT.mapHabillage = {options, decorate, enable, bind, register, kiosk, wrapText, fmt}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const DR = ext.diagramRender, GC = ext.diagramCartes; if (!DR?.KINDS || !GC) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10, r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1}), fmt = n => NF.format(Number(n) || 0);
    const num = v => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : DR.num(v));
    const textW = (s, f) => (DR.textW ? DR.textW(s, f) : String(s ?? '').length * f * .55);
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', halo = ''} = {}) =>
        `<text x="${r1(x)}" y="${r1(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${fill}"${halo ? ` stroke="${halo}" stroke-width="${r2(size / 4)}" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`;
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const on = (s, k, def = false) => (s?.o?.[k] === undefined || s?.o?.[k] === '' ? def : !!s.o[k]);
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList.contains('base-readonly'));
    let seq = 0;

    /** des lignes coupées à la largeur */
    function wrapText(s, maxW, size) { const out = []; let cur = ''; String(s ?? '').split(/\s+/).filter(Boolean).forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && textW(t, size) > maxW) { out.push(cur); cur = wd; } else cur = t; }); if (cur) out.push(cur); return out; }

    /* ═════════ Les réglages (cfg.defs : ce qui est allumé au départ ; cfg.steps : les seuils en km de la phrase) ═════════ */
    function options(cfg = {}) {
        const d = cfg.defs || {}, w = k => s => on(s, k, !!d[k]);
        return [
            C('hbHead', '', 'html', {html: () => `<p class="hb-opt-h">🎀 ${esc(i18n('Habillage'))}</p>`}),
            C('hbLoupe', cfg.loupeLabel || 'Loupe sur le point le plus haut du classement', 'check', {def: !!d.hbLoupe}),
            C('hbZoom', 'Grossissement de la loupe', 'range', {min: 2, max: 8, step: .5, def: 3, when: w('hbLoupe')}),
            C('hbLoupeAt', '', 'html', {html: s => (Array.isArray(s.o?.hbLoupeAt) && on(s, 'hbLoupe', !!d.hbLoupe) ? `<button type="button" class="button small secondary" data-hb-reset="loupe">↺ ${esc(i18n('Loupe sur le premier du classement'))}</button>` : '')}),
            C('hbTop', cfg.topLabel || 'Classement « les 5 plus… »', 'check', {def: !!d.hbTop}),
            C('hbTopN', 'Combien dans le classement', 'range', {min: 3, max: 10, step: 1, def: 5, when: w('hbTop')}),
            C('hbPins', '', 'html', {html: s => { const P = pinsOf(s); return P.length ? `<div class="hb-pins"><span>📌 ${esc(i18n('Ajoutés au classement'))}</span>${P.map((p, i) => `<button type="button" class="button small secondary" data-hb-unpin="${i}" title="${esc(i18n('Retirer'))}">${esc(p[2] || `${fmt(p[1])}, ${fmt(p[0])}`)} ✕</button>`).join('')}</div>` : ''; }}),
            C('hbPhrase', 'Phrase-chiffre automatique', 'check', {def: !!d.hbPhrase}),
            ...(cfg.steps ? [C('hbSteps', 'Seuils de la phrase (séparés par des virgules)', 'text', {def: cfg.steps, when: w('hbPhrase')})] : []),
            C('hbPoster', 'Mode affiche (titre, sous-titre, sources, échelle)', 'check', {def: !!d.hbPoster}),
            C('hbTitle', 'Titre de l’affiche (vide = automatique)', 'text', {when: w('hbPoster')}),
            C('hbSub', 'Sous-titre de l’affiche (vide = automatique)', 'text', {when: w('hbPoster')}),
            C('hbDark', 'Affiche sombre', 'check', {def: d.hbDark !== false, when: w('hbPoster')}),
        ];
    }
    const pinsOf = s => (Array.isArray(s?.o?.hbPins) ? s.o.hbPins : []).filter(p => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))).slice(0, 10).map(p => [Number(p[0]), Number(p[1]), String(p[2] ?? '').slice(0, 80)]);

    /* ═════════ Le dessin : la carte (res) + loupe, classement, phrase, affiche ═════════
     * a = {spec, fs, res: {h, svg, geo:{pr, w, h}}, items: [{x, y, v, name, lon, lat}] (déjà triés, le plus haut d'abord),
     *      fmtV(v), rankTitle, phrase, near(lon, lat) → [{x, y, name, v}], radius(lon, lat, v) → px (cercle), target: {x, y, v, name, lon, lat} ?,
     *      scale: {h, svg(x, y, w, dark)}, title, sub, sources: [{label, url}], defs, valueAt(lon, lat) → {v, text, name, near} } */
    function decorate(a) {
        const {spec, fs, res} = a, o = spec.o || {}, d = a.defs || {}, G = res.geo, w = G.w, mh = G.h;
        const LOUPE = on(spec, 'hbLoupe', !!d.hbLoupe), TOP = on(spec, 'hbTop', !!d.hbTop), PHR = on(spec, 'hbPhrase', !!d.hbPhrase), POST = on(spec, 'hbPoster', !!d.hbPoster);
        const dark = POST && on(spec, 'hbDark', d.hbDark !== false), ink = dark ? '#eeeeee' : '#1d1d1f', soft = dark ? '#aab0c0' : '#555555', bg = dark ? '#0d0f14' : '#fbfaf6';
        const id = 'hb' + (++seq).toString(36), wide = w >= 560;
        const N = Math.round(clamp(num(o.hbTopN) || 5, 3, 10));
        const ranked = (a.items || []).slice(0, N).map((it, i) => ({...it, rank: String(i + 1)}));
        const pins = pinsOf(spec).map((p, i) => { const [x, y] = G.pr.p(p[0], p[1]); const v = a.valueAt ? a.valueAt(p[0], p[1]) : null; return {x, y, lon: p[0], lat: p[1], v: v?.v, name: p[2] || v?.name || '', rank: '📌', pin: i}; }).filter(p => Number.isFinite(p.x));
        let head = '', hh = 0;
        if (POST) {
            const tSize = clamp(fs * 1.6, 14, 28), sSize = clamp(fs * .95, 10, 15);
            const tl = wrapText(String(o.hbTitle || '').trim() || a.title || '', w - 20, tSize), sl = wrapText(String(o.hbSub || '').trim() || a.sub || '', w - 20, sSize);
            hh = 12; tl.forEach(l => { head += `<g class="hb-title">${T(10, hh + tSize * .6, l, {size: tSize, weight: 800, fill: ink})}</g>`; hh += tSize * 1.2; });
            sl.forEach(l => { head += T(10, hh + sSize * .6, l, {size: sSize, fill: soft}); hh += sSize * 1.3; }); hh += 8;
        }
        let over = '', below = '', bh = 0;
        // 🏆 les numéros sur la carte
        if (TOP) [...ranked, ...pins].forEach(it => { if (!Number.isFinite(it.x)) return; const r = clamp(fs * .62, 6, 11);
            over += `<g class="hb-mark" data-hb-rank="${esc(it.rank)}"><circle cx="${r1(it.x)}" cy="${r1(it.y)}" r="${r2(r)}" fill="#ffffff" stroke="#000000" stroke-width="1.4"/>${T(it.x, it.y + .5, it.pin !== undefined ? '+' : it.rank, {anchor: 'middle', size: r * 1.15, weight: 800, fill: '#000000'})}${a.fmtV && it.v !== undefined ? `<title>${esc(`${it.name} : ${a.fmtV(it.v)}`)}</title>` : ''}</g>`; });
        // 🔍 la loupe
        const tg = Array.isArray(o.hbLoupeAt) && Number.isFinite(Number(o.hbLoupeAt[0])) ? (() => { const lon = Number(o.hbLoupeAt[0]), lat = Number(o.hbLoupeAt[1]), [x, y] = G.pr.p(lon, lat), v = a.valueAt ? a.valueAt(lon, lat) : null; return Number.isFinite(x) ? {x, y, lon, lat, v: v?.v, name: v?.name || ''} : null; })() : (a.target || ranked[0] || null);
        if (LOUPE && tg && Number.isFinite(tg.x)) {
            const rad = a.radius ? a.radius(tg) : 0, L = wide ? Math.round(Math.min(w * .34, mh * .55)) : Math.round(Math.min(w * .8, 300));
            // le grossissement choisi, mais jamais au point de perdre le cercle (et le plus proche, dessus) hors de l'encart
            const Z = Math.min(clamp(num(o.hbZoom) || 3, 2, 8), rad > 0 ? Math.max(1.2, L / (rad * 2.5)) : 99), S = L / Z;
            const cx = clamp(tg.x - S / 2, 0, Math.max(0, w - S)), cy = clamp(tg.y - S / 2, 0, Math.max(0, mh - S));
            const lx = wide ? w - L - 8 : (w - L) / 2, ly = wide ? 8 : mh + bh + fs * .8, k = L / S, X = x => lx + (x - cx) * k, Y = y => ly + (y - cy) * k;
            let lz = `<g class="hb-loupe" data-hb-loupe="${r2(tg.lon)},${r2(tg.lat)}">`;
            lz += `<rect x="${r1(cx)}" y="${r1(cy)}" width="${r1(S)}" height="${r1(S)}" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-dasharray="4 3"/><rect x="${r1(cx)}" y="${r1(cy)}" width="${r1(S)}" height="${r1(S)}" fill="none" stroke="#000000" stroke-width=".6"/>`;
            // deux traits : du carré grossi aux coins de l'encart
            const cs = [[cx, cy, lx, ly], [cx + S, cy, lx + L, ly], [cx, cy + S, lx, ly + L], [cx + S, cy + S, lx + L, ly + L]].sort((p, q) => Math.hypot(p[0] - p[2], p[1] - p[3]) - Math.hypot(q[0] - q[2], q[1] - q[3])).slice(0, 2);
            lz += cs.map(c => `<line class="hb-link" x1="${r1(c[0])}" y1="${r1(c[1])}" x2="${r1(c[2])}" y2="${r1(c[3])}" stroke="#ffffff" stroke-width="1.6"/><line x1="${r1(c[0])}" y1="${r1(c[1])}" x2="${r1(c[2])}" y2="${r1(c[3])}" stroke="#000000" stroke-width=".6"/>`).join('');
            lz += `<rect x="${r1(lx - 2)}" y="${r1(ly - 2)}" width="${r1(L + 4)}" height="${r1(L + 4)}" fill="#000000"/><svg x="${r1(lx)}" y="${r1(ly)}" width="${r1(L)}" height="${r1(L)}" viewBox="${r1(cx)} ${r1(cy)} ${r1(S)} ${r1(S)}" overflow="hidden"><use href="#${id}"/></svg>`;
            lz += `<svg x="${r1(lx)}" y="${r1(ly)}" width="${r1(L)}" height="${r1(L)}" overflow="hidden">`;
            if (rad > 0) lz += `<circle class="hb-radius" cx="${r1(X(tg.x) - lx)}" cy="${r1(Y(tg.y) - ly)}" r="${r1(rad * k)}" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="6 5"/>`;
            const near = a.near ? a.near(tg).filter(n => Number.isFinite(n.x)).slice(0, 6) : [];
            near.forEach(n => { const nx = X(n.x) - lx, ny = Y(n.y) - ly; if (nx < -2 || ny < -2 || nx > L + 2 || ny > L + 2) return; lz += `<g class="hb-near"><circle cx="${r1(nx)}" cy="${r1(ny)}" r="3.2" fill="#ffffff" stroke="#000000" stroke-width="1"/>${T(clamp(nx + 6, 2, L - 4), ny - 8, n.name, {size: clamp(fs * .75, 9, 13), weight: 700, fill: '#ffffff', halo: 'rgba(0,0,0,.85)', anchor: nx > L * .6 ? 'end' : 'start'})}</g>`; });
            lz += `${T(X(tg.x) - lx, Y(tg.y) - ly + 1, '★', {anchor: 'middle', size: clamp(fs * 1.3, 12, 20), fill: '#ffffff', halo: 'rgba(0,0,0,.85)'})}</svg>`;
            lz += `<rect x="${r1(lx)}" y="${r1(ly)}" width="${r1(L)}" height="${r1(L)}" fill="none" stroke="#000000" stroke-width="2"/>`;
            // le gros chiffre sous la loupe
            if (a.fmtV && tg.v !== undefined && tg.v !== null) { const bs = clamp(fs * 2, 16, 30), ny = ly + L + bs * .75; lz += `<g class="hb-big">${T(lx, ny, a.fmtV(tg.v), {size: bs, weight: 800, fill: '#ffffff', halo: 'rgba(0,0,0,.85)'})}${tg.name ? T(lx, ny + bs * .85, tg.name, {size: clamp(fs * .9, 10, 14), weight: 600, fill: '#ffffff', halo: 'rgba(0,0,0,.85)'}) : ''}</g>`; if (!wide) bh += bs * 1.9; }
            lz += '</g>';
            over += lz; if (!wide) bh += L + fs * 1.2;
        }
        // 🏆 le classement (sur la carte s'il y a la place, sinon dessous)
        if (TOP && (ranked.length || pins.length)) {
            const list = [...ranked, ...pins], s = clamp(fs * .85, 9, 13), lh = s * 1.45, bw = wide ? Math.min(w * .42, 300) : w, bH = s * 1.6 + list.length * lh + 6;
            const bx = wide ? 8 : 0, by = wide ? mh - bH - 22 : mh + bh + fs * .6;
            let g = `<g class="hb-top" data-hb-top="${list.length}"><rect x="${r1(bx)}" y="${r1(by)}" width="${r1(bw)}" height="${r1(bH)}" fill="${wide ? 'rgba(13,15,20,.78)' : dark ? '#1a1d24' : '#ffffff'}" stroke="#000000" stroke-width="1.5"/>`;
            const tc = wide || dark ? '#ffffff' : '#1d1d1f', sc = wide || dark ? '#aab0c0' : '#555555';
            g += T(bx + 8, by + s * .95, String(a.rankTitle || i18n('Les {n} plus', {n: String(N)})).toUpperCase(), {size: s * .82, weight: 700, fill: sc});
            list.forEach((it, i) => { const y = by + s * 1.6 + i * lh + lh / 2, val = a.fmtV && it.v !== undefined && it.v !== null ? a.fmtV(it.v) : '', vw = textW(val, s) + 10;
                const room = bw - 34 - vw, nm = (() => { let t = String(it.name || '—'); while (t.length > 3 && textW(t, s) > room) t = t.slice(0, -2); return t === String(it.name || '—') ? t : t + '…'; })();
                g += `<g data-hb-row="${esc(it.rank)}">${T(bx + 8, y, it.rank, {size: s, weight: 800, fill: '#ffb347'})}${T(bx + 28, y, nm, {size: s, fill: tc})}${T(bx + bw - 8, y, val, {size: s, weight: 700, fill: tc, anchor: 'end'})}</g>`; });
            g += '</g>';
            if (wide) over += g; else { below += g; bh += bH + fs * .8; }
        }
        // l'ensemble : la carte (avec son id pour la loupe), puis ce qui est posé dessus
        const resBelow = res.h - mh;
        // le crédit du fond (« Fond : IGN… », en bas à droite de la carte) : hors du groupe que la loupe grossit
        let credit = ''; const mapSvg = String(res.svg).replace(new RegExp(`<text x="${r1(w - 4)}" y="${r1(mh - 4)}"[^>]*>[^<]*</text>`, 'g'), m => { credit += m; return ''; });
        let body = `<g id="${id}">${mapSvg}</g>${credit}${over}`;
        let y = Math.max(mh + bh, res.h) + (bh ? fs * .4 : 0);
        if (PHR && a.phrase) { const s = clamp(fs * 1.05, 11, 16); wrapText(a.phrase, w - 4, s).forEach((l, i) => { below += `<g class="hb-phrase">${T(0, y + s * .9 + i * s * 1.3, l, {size: s, weight: 600, fill: POST ? ink : 'currentColor'})}</g>`; }); y += wrapText(a.phrase, w - 4, s).length * s * 1.3 + s * .6; }
        if (a.scale) { below += a.scale.svg(0, y + 4, w, dark); y += a.scale.h + 8; }
        if (POST && a.sources?.length) { const s = clamp(fs * .72, 8, 12); let t = `<g class="hb-sources">${T(0, y + s, i18n('Sources :'), {size: s, weight: 700, fill: soft})}`; y += s * 1.5;
            a.sources.forEach(x => { const L0 = wrapText(x.label + (x.url ? ' ↗' : ''), w - 14, s), tx = L0.map((l, i) => T(10, y + s * .6 + i * s * 1.3, l, {size: s, fill: soft})).join('');
                t += x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><title>↗ ${esc(x.url)}</title>${tx}</a>` : tx; y += L0.length * s * 1.3; });
            below += t + '</g>'; y += s * .6; }
        if (resBelow > 1 && POST) body = `<rect y="${r1(mh)}" width="${r1(w)}" height="${r1(resBelow)}" fill="#ffffff"/>` + body;
        let svg = `<g transform="translate(0 ${r1(hh)})">${body}${below}</g>`;
        const H = hh + y + 4;
        if (POST) svg = `<g class="hb-poster" data-hb-dark="${dark ? 1 : 0}"><rect x="-8" y="-8" width="${r1(w + 16)}" height="${r1(H + 16)}" fill="${bg}"/>${head}${svg}</g>`;
        return {h: H, svg, mapY: hh};
    }

    /* ═════════ Les clics sur la carte (aperçu) : 📌 Ce lieu · 🔍 Mettre la loupe ici · ＋ Ajouter au classement ═════════ */
    const REG = new Map(); // uid de la carte → {pr, w, h, info(lon, lat) → {title, lines}}
    const register = (uid, entry) => { REG.set(uid, entry); if (REG.size > 60) REG.delete(REG.keys().next().value); };
    function bind(prev, api) {
        prev._hbApi = api;
        // les boutons des réglages (↺ loupe, retirer un point) : la même fenêtre
        const dlg = prev.closest('dialog, .h-dg-dlg') || prev.parentElement;
        if (dlg && !dlg._hbOpts) { dlg._hbOpts = true; dlg.addEventListener('click', e => { const b = e.target.closest?.('[data-hb-reset], [data-hb-unpin]'); if (!b || kiosk()) return; const ap = prev._hbApi; if (!ap) return; e.preventDefault();
            if (b.dataset.hbReset) ap.set({hbLoupeAt: ''}); else { const P = pinsOf(ap.spec()); P.splice(Number(b.dataset.hbUnpin), 1); ap.set({hbPins: P}); } }); }
        if (prev._hbBound) return; prev._hbBound = true;
        let down = null;
        prev.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; }, true);
        prev.addEventListener('click', e => {
            if (e.target.closest?.('.hb-pop')) return;
            const was = down; down = null; if (was && Math.hypot(e.clientX - was[0], e.clientY - was[1]) > 4) return;
            const mapEl = e.target.closest?.('[data-geo-map]'); if (!mapEl || e.target.closest('a,button,[role="button"],.cq-miss,[data-cq-place]')) return;
            const G = REG.get(mapEl.getAttribute('data-geo-map')), hit = mapEl.querySelector('[data-geo-hit]'); if (!G || !hit) return;
            const r = hit.getBoundingClientRect(); if (!r.width) return;
            const x = (e.clientX - r.left) / r.width * G.w, y = (e.clientY - r.top) / r.height * G.h, [lon, lat] = G.pr.inv(x, y); if (!Number.isFinite(lon)) return;
            popup(prev, e, lon, lat, G);
        });
    }
    function popup(prev, e, lon, lat, G) {
        prev.querySelector('.hb-pop')?.remove();
        const info = (() => { try { return G.info ? G.info(lon, lat) : null; } catch (err) { console.error(err); return null; } })() || {title: '', lines: []};
        const ro = kiosk(), why = esc(i18n('Mode consultation : on regarde seulement.'));
        const pop = document.createElement('div'); pop.className = 'hb-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', i18n('Ce lieu'));
        pop.innerHTML = `<p class="hb-pop-t">📌 ${esc(i18n('Ce lieu'))}${info.title ? ` : <b>${esc(info.title)}</b>` : ''}</p>${(info.lines || []).map(l => `<p class="hb-pop-l">${esc(l)}</p>`).join('')}<p class="hb-pop-l muted">${esc(`${fmt(Math.round(lat * 1e4) / 1e4)}° ${lat < 0 ? 'S' : 'N'} · ${fmt(Math.round(lon * 1e4) / 1e4)}° ${lon < 0 ? i18n('O') : 'E'}`)}</p>
            <div class="hb-pop-b"><button type="button" class="button small" data-hb-act="loupe"${ro ? ` disabled title="${why}"` : ''}>🔍 ${esc(i18n('Mettre la loupe ici'))}</button><button type="button" class="button small secondary" data-hb-act="pin"${ro ? ` disabled title="${why}"` : ''}>＋ ${esc(i18n('Ajouter au classement'))}</button><button type="button" class="button small secondary" data-hb-act="close" aria-label="${esc(i18n('Fermer'))}">×</button></div>`;
        const pr = prev.getBoundingClientRect(); prev.style.position = prev.style.position || 'relative';
        pop.style.left = `${Math.round(clamp(e.clientX - pr.left + 8, 4, Math.max(4, pr.width - 250)))}px`; pop.style.top = `${Math.round(Math.max(4, e.clientY - pr.top + prev.scrollTop + 8))}px`;
        prev.appendChild(pop);
        pop.addEventListener('click', ev => { const b = ev.target.closest('[data-hb-act]'); if (!b) return; ev.stopPropagation(); const act = b.dataset.hbAct, ap = prev._hbApi; pop.remove(); if (act === 'close' || !ap || kiosk()) return;
            const at = [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];
            if (act === 'loupe') ap.set({hbLoupeAt: at, hbLoupe: true});
            if (act === 'pin') { const P = pinsOf(ap.spec()); if (P.length < 10) P.push([...at, String(info.title || '').slice(0, 80)]); ap.set({hbPins: P, hbTop: true}); } });
        pop.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); pop.remove(); } });
        pop.querySelector('button')?.focus?.();
    }

    /* ═════════ L'habillage sur une sorte de carte déjà là (bubblemap, dotmap…) : items(spec) → [{lon, lat, v, name}] ═════════ */
    function enable(key, prov) {
        const K = DR.KINDS[key]; if (!K || K._hb) return false; K._hb = true;
        const cfg = {topLabel: prov.topLabel || 'Classement « les 5 plus grands »', loupeLabel: 'Loupe sur le plus grand (ou un point choisi d’un clic)', defs: {}};
        const opts = options(cfg), i = K.options.findIndex(x => x.k === 'zoneColor');
        K.options = i >= 0 ? [...K.options.slice(0, i), ...opts, ...K.options.slice(i)] : [...K.options, ...opts];
        const render0 = K.render;
        K.render = (spec, W, fs) => {
            const res = render0(spec, W, fs);
            const any = ['hbLoupe', 'hbTop', 'hbPhrase', 'hbPoster'].some(k => on(spec, k)); if (!res?.geo?.pr || !res.svg) return res;
            const G = res.geo, unit = String(spec.o?.unit || '').trim(), fmtV = v => `${fmt(v)}${unit ? ' ' + unit : ''}`;
            let items = []; try { items = prov.items(spec).filter(it => Number.isFinite(it.v)); } catch (e) { console.error(e); }
            const P = items.map(it => { const [x, y] = G.pr.p(it.lon, it.lat); return {...it, x, y}; }).filter(it => Number.isFinite(it.x) && it.x >= 0 && it.y >= 0 && it.x <= G.w && it.y <= G.h).sort((a, b) => b.v - a.v);
            const near = (lon, lat) => P.map(p => ({p, d: (p.lon - lon) ** 2 * Math.cos(lat * Math.PI / 180) ** 2 + (p.lat - lat) ** 2})).sort((a, b) => a.d - b.d);
            register(G.uid, {pr: G.pr, w: G.w, h: G.h, info: (lon, lat) => { const n = near(lon, lat)[0]?.p; return n ? {title: n.name, lines: [i18n('Le lieu le plus proche : {name} ({v})', {name: n.name, v: fmtV(n.v)})]} : {title: '', lines: []}; }});
            if (!any) return res;
            const tot = P.reduce((s, p) => s + p.v, 0), N = Math.round(clamp(num(spec.o?.hbTopN) || 5, 3, 10)), topSum = P.slice(0, N).reduce((s, p) => s + p.v, 0);
            const phrase = P.length ? i18n('Les {n} plus grands lieux font {pct} % du total ({tot}) ; le premier, {name}, en fait {pct1} %.', {n: String(Math.min(N, P.length)), pct: fmt(Math.round(topSum / tot * 1000) / 10), tot: fmtV(tot), name: P[0].name, pct1: fmt(Math.round(P[0].v / tot * 1000) / 10)}) : '';
            const out = decorate({spec, fs, res, items: P, fmtV, rankTitle: i18n('Les {n} plus grands', {n: String(N)}), phrase,
                near: tg => near(tg.lon, tg.lat).slice(1, 7).map(x => ({...x.p, name: `${x.p.name} (${fmt(x.p.v)})`})), valueAt: (lon, lat) => { const n = near(lon, lat)[0]?.p; return n ? {v: n.v, name: n.name} : null; },
                title: String(spec.o?.title || '').trim() || i18n(K.label), sub: P.length ? i18n('{n} lieux · total {tot}', {n: String(P.length), tot: fmtV(tot)}) : '',
                sources: [{label: i18n('ta généalogie (LCNDA)'), url: ''}, ...(String(spec.o?.source || '').trim() ? [{label: String(spec.o.source).trim(), url: ''}] : [])]});
            return {...res, h: out.h, svg: out.svg, geo: {...G}};
        };
        const after0 = K.afterDraw; K.afterDraw = (prev, api) => { if (after0) after0(prev, api); bind(prev, api); };
        return true;
    }

    /* ═════════ Les points qui s'ajoutent : bubblemap (somme des chiffres par lieu), dotmap (un par ligne) ═════════ */
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const groupBy = (spec, valOf) => {
        const list = [GC.loaded('monde-110m'), GC.loaded('fr-departements')].filter(Boolean), g = new Map();
        (Array.isArray(spec.rows) ? spec.rows : []).slice(0, 40000).forEach(r => { const label = String(r?.label ?? '').trim(); if (!label) return; const v = valOf(r); if (!Number.isFinite(v) || v <= 0) return;
            const p = GC.placeOf(spec, label, list); if (!p) return; const k = fold(p[2] || label), e = g.get(k) || {lon: p[0], lat: p[1], name: String(p[2] || label).replace(/\s+-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/, ''), v: 0}; e.v += v; g.set(k, e); });
        return [...g.values()];
    };
    const later = () => { enable('bubblemap', {items: s => groupBy(s, r => num(r.s0))}); enable('dotmap', {items: s => groupBy(s, () => 1), topLabel: 'Classement « les 5 lieux les plus remplis »'}); };
    later(); if (typeof document !== 'undefined' && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later);

    if (typeof document !== 'undefined') {
        const css = `.hb-pop{position:absolute;z-index:30;width:min(250px,calc(100% - 8px));box-sizing:border-box;background:var(--white,#fff);color:var(--ink,#111);border:2px solid var(--ink,#111);border-radius:0;box-shadow:4px 4px 0 var(--blue,#2b59c3);padding:8px 10px;font-size:13px;line-height:1.35}
.hb-pop p{margin:0 0 4px;overflow-wrap:anywhere}.hb-pop-b{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.hb-pop .button{border-radius:0}
.hb-opt-h{margin:10px 0 2px;font-weight:800;border-top:2px solid var(--ink,#111);padding-top:6px}.hb-pins{display:flex;flex-wrap:wrap;gap:4px;align-items:center}.hb-pins .button{border-radius:0;max-width:100%;overflow:hidden;text-overflow:ellipsis}
[data-theme="dark"] .hb-pop{background:var(--card-bg,#1c1f24);color:var(--ink,#eee)}`;
        const put = () => { if (document.getElementById('hb-css') || !document.head) return; const st = document.createElement('style'); st.id = 'hb-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    ext.mapHabillage = {options, decorate, enable, bind, register, kiosk, wrapText, fmt, pinsOf, T};
})();
