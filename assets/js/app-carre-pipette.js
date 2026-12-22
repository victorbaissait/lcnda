/* LCNDA — 💧 Le carré « Pipette » de la barre du haut (maquette validée : docs/design/carre-pipette.html, options par défaut : 24 couleurs).
 *  Groupe « Outils », caché au départ (Réglages → Apparence → « Boutons en haut à droite »), comme tous les carrés (socle : app-carres.js).
 *  Le panneau : 💧 Prendre une couleur à l'écran (EyeDropper ; sinon le sélecteur de couleur de l'app, UI.colorField), l'aperçu,
 *  #HEX / rgb() / hsl() avec 📋 Copier, le nom proche (petite table en français, traduite), la lisibilité du texte noir ou blanc
 *  (contraste WCAG chiffré en avancé), 7 nuances plus claires / plus foncées, l'historique (LE MÊME que les récentes de la fenêtre
 *  commune des couleurs : UI.colors, app-ui.js), ⭐ Garder cette couleur, → Toutes mes couleurs.
 *  Clic droit sur une couleur : 📋 Copier le code · ⭐ Garder / Ne plus garder · ✎ Nommer · ✕ Retirer (↶ Annuler).
 *  ⚙️ Réglages avancés : taille de l'historique (12 / 24 / 48), code copié par défaut, contraste chiffré, aperçu daltonien (les filtres
 *  de simulation de Réglages → Accessibilité, app-access.js : #a11y-sim-…), ⤓ Exporter / ⤒ Importer une palette .gpl (GIMP Palette).
 *  Réglages : genealogie-pipette {n, fmt, wcag, dalto} ; genealogie-mes-couleurs [{c, name}] ; genealogie-recent-colors (app-ui.js).
 *  Mode consultation 🔒 et invités : on prend et on copie, rien n'est enregistré. Rien n'est envoyé en ligne.
 *  Essai : tests/test-carre-pipette.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const C = ext.carres; if (!C) return;
    const {T, esc, toast, pop, reg, readOnly} = C;
    const U = () => window.LCNDA_UI || {};
    const K = () => U().colors;
    const PIP = 'genealogie-pipette';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const cfg = () => { const v = lsGet(PIP, {}), o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        return {n: [12, 24, 48].includes(Number(o.n)) ? Number(o.n) : 24, fmt: ['hex', 'rgb', 'hsl'].includes(o.fmt) ? o.fmt : 'hex', wcag: !!o.wcag, dalto: !!o.dalto}; };
    const setCfg = patch => { if (readOnly()) return toast(C.RO_MSG()); try { localStorage.setItem(PIP, JSON.stringify({...cfg(), ...patch})); } catch (_) { toast(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); } };

    /* ═════ les couleurs : calculs ═════ */
    const hex6 = v => (K()?.hex6 ? (K().hex6(v) || '') : (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : '')).slice(0, 7);
    const rgb = c => { const n = parseInt(String(c).slice(1, 7), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
    const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    // une petite table de noms en français (traduits) : le plus proche est donné (« redmean », simple et assez juste à l'œil)
    const NAMES = [['#000000', 'noir'], ['#ffffff', 'blanc'], ['#808080', 'gris'], ['#c0c0c0', 'gris clair'], ['#404040', 'gris foncé'], ['#800000', 'bordeaux'],
        ['#ff0000', 'rouge'], ['#b22222', 'rouge brique'], ['#fa8072', 'saumon'], ['#ffa500', 'orange'], ['#ffd700', 'or'], ['#ffff00', 'jaune'], ['#808000', 'olive'],
        ['#008000', 'vert'], ['#2f6b3a', 'vert sapin'], ['#90ee90', 'vert clair'], ['#00ff7f', 'vert printemps'], ['#008080', 'bleu canard'], ['#40e0d0', 'turquoise'],
        ['#00ffff', 'cyan'], ['#87ceeb', 'bleu ciel'], ['#0000ff', 'bleu'], ['#4169e1', 'bleu roi'], ['#000080', 'bleu marine'], ['#800080', 'violet'], ['#e6e6fa', 'lavande'],
        ['#ff00ff', 'magenta'], ['#ffc0cb', 'rose'], ['#a52a2a', 'brun'], ['#5b3a29', 'chocolat'], ['#d2b48c', 'beige'], ['#fffdd0', 'crème'], ['#a88a4a', 'sépia'], ['#e8dcc4', 'parchemin']];
    const nearName = c => { const [r, g, b] = rgb(c); let best = '', bd = Infinity;
        for (const [x, n] of NAMES) { const [R, G, B] = rgb(x), m = (r + R) / 2, d = (2 + m / 256) * (r - R) ** 2 + 4 * (g - G) ** 2 + (2 + (255 - m) / 256) * (b - B) ** 2; if (d < bd) { bd = d; best = n; } }
        return T(best); };
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = c => { const [r, g, b] = rgb(c); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
    const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const SHADES = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
    const shade = (c, k) => hex(rgb(c).map(x => (k < 0 ? x * (1 + k) : x + (255 - x) * k)));
    const codes = c => (K()?.codes ? K().codes(c) : {hex: c.toUpperCase(), rgb: `rgb(${rgb(c).join(', ')})`, hsl: c});
    const fmtNum = n => new Intl.NumberFormat(C.locale(), {maximumFractionDigits: 1}).format(n);
    const DALTO = [['protan', 'Protanopie'], ['deutan', 'Deutéranopie'], ['tritan', 'Tritanopie'], ['achroma', 'Achromatopsie']];

    /* ═════ où marche la pipette ═════ */
    const hasEye = () => typeof window.EyeDropper === 'function';
    const isMacWin = () => /Mac|Win/i.test(navigator.userAgentData?.platform || navigator.platform || '') || /Macintosh|Windows/.test(navigator.userAgent);
    const eyeHelp = () => (!hasEye() ? T('Ce navigateur ne sait pas prendre une couleur à l’écran (Firefox, Safari, téléphone) : choisis-la avec le sélecteur ou tape son code.')
        : isMacWin() ? T('Clique sur le bouton, puis n’importe où sur l’écran : une photo, un site, un autre logiciel. Échap pour renoncer.')
            : T('Sous Linux, la pipette prend toujours une couleur dans la fenêtre de l’app ; ailleurs sur l’écran, cela dépend du système (souvent oui avec X11, souvent non avec Wayland). Échap pour renoncer.'));

    /* ═════ le panneau ═════ */
    let cur = '';
    const first = () => K()?.history?.()[0]?.c || '#055dff';
    function open(anchor) {
        const ro = readOnly(); if (!cur) cur = first();
        let view = 'main';
        const p = pop(anchor, {title: `💧 ${esc(T('Pipette'))}`, wide: true, cls: 'lc-pp', body: '<div data-pp></div>',
            foot: `${C.layoutBtn('data-pp-layout')}`});
        const root = p.body.querySelector('[data-pp]');
        // le sélecteur de couleur de l'app (repli de la pipette, et « ou choisir »)
        const field = U().colorField ? U().colorField({value: cur, compact: true}) : null;
        if (field) field.input.addEventListener('change', () => { const c = hex6(field.value); if (c) take(c); });
        const take = (c, save = true) => { c = hex6(c); if (!c) return; cur = c; if (save && !ro) U().rememberColor?.(c); draw(); };
        const histHtml = () => { const L = K()?.history?.() || [];
            return L.length ? `<div class="lc-pp-hist" role="group" aria-label="${esc(T('Historique'))}">${L.map(x => `<button type="button" data-c="${x.c}" class="${x.fav ? 'is-fav' : ''}${x.c === cur ? ' is-on' : ''}" style="--c:${x.c}" title="${esc((x.name ? x.name + ' · ' : '') + x.c.toUpperCase() + (x.fav ? ' · ⭐' : ''))}" aria-label="${esc((x.name ? x.name + ' ' : '') + x.c.toUpperCase() + (x.fav ? ' (' + T('gardée') + ')' : ''))}"></button>`).join('')}</div>`
                : `<p class="lc-cr-empty">${esc(T('Rien encore : chaque couleur prise ou copiée viendra ici.'))}</p>`; };
        const mainHtml = () => {
            const c = cur, cd = codes(c), o = cfg(), fav = (K()?.mine?.() || []).find(x => x.c === c);
            const cw = contrast(c, '#ffffff'), cb = contrast(c, '#000000'), txt = cb >= cw ? '#000000' : '#ffffff';
            return `<div class="lc-pp-row">${hasEye() ? `<button type="button" class="button lc-pp-eye" data-pp-eye>💧 ${esc(T('Prendre une couleur à l’écran'))}</button>` : `<button type="button" class="button lc-pp-eye" data-pp-pick>🎨 ${esc(T('Choisir une couleur'))}</button>`}<span class="lc-pp-field" title="${esc(T('Ou choisir une couleur'))}"></span></div>
                <p class="lc-cr-note">${esc(eyeHelp())}</p>
                ${ro ? `<p class="lc-cr-note">🔒 ${esc(T('Mode consultation : la couleur se prend et se copie, rien n’est enregistré.'))}</p>` : ''}
                <div class="lc-pp-top"><div class="lc-pp-sw" style="--c:${c};color:${txt}" aria-hidden="true">Aa</div><div class="lc-pp-codes">
                    ${['hex', 'rgb', 'hsl'].map(k => `<div class="lc-pp-code${o.fmt === k ? ' is-def' : ''}"><code>${esc(cd[k])}</code><button type="button" class="button small secondary" data-pp-copy="${k}">📋 ${esc(T('Copier'))}</button></div>`).join('')}</div></div>
                <p class="lc-pp-name">${fav?.name ? `⭐ <b>${esc(fav.name)}</b> · ` : ''}${esc(T('Proche de : {n}', {n: nearName(c)}))} · ${esc(txt === '#000000' ? T('texte noir lisible dessus') : T('texte blanc lisible dessus'))}</p>
                ${o.wcag ? `<p class="lc-pp-wcag">${esc(T('Contraste'))} : <span>${esc(T('blanc'))} ${fmtNum(cw)} : 1 ${cw >= 4.5 ? '✓' : '✗'}</span> · <span>${esc(T('noir'))} ${fmtNum(cb)} : 1 ${cb >= 4.5 ? '✓' : '✗'}</span> <small>${esc(T('(4,5 : 1 au moins pour un texte courant)'))}</small></p>` : ''}
                ${o.dalto && document.getElementById('a11y-sim-protan') ? `<h4>${esc(T('Comme la voit une personne daltonienne'))}</h4><div class="lc-pp-dalto">${dalto().map(([k, l]) => `<figure><span style="--c:${c};filter:url(#a11y-sim-${k})"></span><figcaption>${esc(T(l))}</figcaption></figure>`).join('')}</div>` : ''}
                <h4>${esc(T('Plus clair, plus foncé'))}</h4>
                <div class="lc-pp-shades">${SHADES.map(k => { const v = shade(c, k); return `<button type="button" data-c="${v}" data-pp-shade style="--c:${v}" title="${v.toUpperCase()}" aria-label="${esc(T('Nuance {c}', {c: v.toUpperCase()}))}"${k === 0 ? ' class="is-on"' : ''}></button>`; }).join('')}</div>
                <p class="lc-cr-note">${esc(T('Un clic sur une nuance la prend à son tour.'))}</p>
                <h4>${esc(T('Historique'))} <small>${esc(T('(clic droit : copier, garder, nommer, retirer)'))}</small></h4>
                <div data-pp-namehost></div>${histHtml()}
                <div class="lc-pp-row">${ro ? '' : `<button type="button" class="button small secondary" data-pp-fav>${fav ? `⭐ ${esc(T('Ne plus garder'))}` : `⭐ ${esc(T('Garder cette couleur'))}`}</button>`}
                    <button type="button" class="button small secondary" data-pp-all>→ ${esc(T('Toutes mes couleurs'))}</button>
                    ${ro ? '' : `<button type="button" class="button small secondary" data-pp-clear>${esc(T('Vider l’historique'))}</button>`}</div>
                ${advHtml()}`;
        };
        const dalto = () => { const mine = window.LCNDA_EXT?.access?.get?.()?.cb, l = [...DALTO]; const i = l.findIndex(([k]) => k === mine); if (i > 0) l.unshift(...l.splice(i, 1)); return l; };
        const radio = (name, v, cur0, label, pc) => `<label class="lc-pp-radio"><input type="radio" name="${name}" value="${v}" ${String(cur0) === String(v) ? 'checked' : ''}><span><b>${label}</b>${pc ? `<small>${esc(pc)}</small>` : ''}</span></label>`;
        const advHtml = () => { const o = cfg();
            return `<details class="lc-pp-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                ${ro ? '' : `<fieldset><legend>${esc(T('Combien de couleurs garder ?'))}</legend>
                    ${radio('lc-pp-n', 12, o.n, esc(T('12 (comme avant)')), T('✓ la liste reste courte · ✗ les anciennes partent vite'))}
                    ${radio('lc-pp-n', 24, o.n, '24', T('✓ de la place, deux lignes · ✗ —'))}
                    ${radio('lc-pp-n', 48, o.n, '48', T('✓ on ne perd presque rien · ✗ longue à parcourir'))}
                    <small class="lc-cr-note">${esc(T('⭐ Mes couleurs ne comptent pas : elles ne partent jamais.'))}</small></fieldset>
                <fieldset><legend>${esc(T('Le code copié par défaut'))}</legend>
                    ${radio('lc-pp-fmt', 'hex', o.fmt, '#HEX', T('✓ le plus courant (sites, logiciels de dessin) · ✗ peu parlant'))}
                    ${radio('lc-pp-fmt', 'rgb', o.fmt, 'rgb()', T('✓ rouge, vert, bleu en clair · ✗ plus long'))}
                    ${radio('lc-pp-fmt', 'hsl', o.fmt, 'hsl()', T('✓ teinte, saturation, lumière : facile à ajuster · ✗ moins connu'))}</fieldset>
                <label class="checkbox-line"><input type="checkbox" data-pp-wcag ${o.wcag ? 'checked' : ''}><span>${esc(T('Montrer le contraste chiffré (règles WCAG)'))}<br><small class="muted">${esc(T('✓ dit si un texte se lit bien sur cette couleur · ✗ des chiffres en plus'))}</small></span></label>
                <label class="checkbox-line"><input type="checkbox" data-pp-dalto ${o.dalto ? 'checked' : ''}><span>${esc(T('Voir la couleur comme une personne daltonienne'))}<br><small class="muted">${esc(T('✓ les simulations de Réglages → Accessibilité · ✗ quatre petites pastilles en plus'))}</small></span></label>`}
                <div class="lc-pp-row"><button type="button" class="button small secondary" data-pp-export>⤓ ${esc(T('Exporter mes couleurs (.gpl)'))}</button>${ro ? '' : `<button type="button" class="button small secondary" data-pp-import>⤒ ${esc(T('Importer une palette .gpl'))}</button>`}</div>
                <small class="lc-cr-note">${esc(T('La palette .gpl se lit dans GIMP, Inkscape et Krita.'))}</small></details>`; };
        const allHtml = () => { const L = K()?.history?.() || [];
            return `<div class="lc-pp-row"><button type="button" class="button small secondary" data-pp-back>← ${esc(T('Retour'))}</button></div><div data-pp-namehost></div>
                ${L.length ? `<ul class="lc-pp-list">${L.map(x => `<li><button type="button" class="lc-pp-li" data-c="${x.c}" title="${esc(T('Prendre cette couleur'))}"><span class="lc-pp-dot" style="--c:${x.c}"></span><b>${x.fav ? '⭐ ' : ''}${esc(x.name || (x.fav ? T('(sans nom)') : T('récente')))}</b><code>${esc(codes(x.c)[cfg().fmt])}</code></button><button type="button" class="button small secondary" data-pp-more="${x.c}" aria-label="${esc(T('Actions de la couleur {c}', {c: x.c.toUpperCase()}))}">⋯</button></li>`).join('')}</ul>`
                    : `<p class="lc-cr-empty">${esc(T('Rien encore : chaque couleur prise ou copiée viendra ici.'))}</p>`}`; };
        const draw = () => {
            if (!root.isConnected) return;
            const fieldWas = field && field.parentNode; if (fieldWas) field.remove();
            const open0 = root.querySelector('.lc-pp-adv')?.open;
            root.innerHTML = view === 'all' ? allHtml() : mainHtml();
            if (open0) { const d = root.querySelector('.lc-pp-adv'); if (d) d.open = true; }
            const slot = root.querySelector('.lc-pp-field'); if (slot && field) { slot.appendChild(field); if (hex6(field.value) !== cur) field.value = cur; }
            p.place?.();
        };
        const nameHost = () => root.querySelector('[data-pp-namehost]');
        const menuAt = (c, at) => K()?.inlineMenu(p.el, K().menuItems(c, {host: nameHost(), done: draw}), at);
        const onColors = () => { if (!p.el.isConnected) { document.removeEventListener('lcnda:colors', onColors); return; } if (!root.querySelector('.ui-cname')) draw(); };
        document.addEventListener('lcnda:colors', onColors);
        root.addEventListener('contextmenu', e => { const b = e.target.closest('[data-c]'); if (!b) return; e.preventDefault(); const r = b.getBoundingClientRect(); menuAt(b.dataset.c, e.clientX || e.clientY ? {x: e.clientX, y: e.clientY} : {x: r.left + r.width / 2, y: r.bottom}); });
        root.addEventListener('change', e => {
            const t = e.target;
            if (t.name === 'lc-pp-n') { setCfg({n: Number(t.value)}); const l = lsGet(K()?.KEYS?.recent || 'genealogie-recent-colors', []); if (Array.isArray(l) && l.length > Number(t.value)) { try { localStorage.setItem(K().KEYS.recent, JSON.stringify(l.slice(0, Number(t.value)))); } catch (_) {} } draw(); }
            else if (t.name === 'lc-pp-fmt') { setCfg({fmt: t.value}); draw(); }
            else if (t.matches('[data-pp-wcag]')) { setCfg({wcag: t.checked}); draw(); }
            else if (t.matches('[data-pp-dalto]')) { setCfg({dalto: t.checked}); draw(); }
        });
        root.addEventListener('click', async e => {
            const t = e.target;
            if (t.closest('[data-pp-eye]')) { try { const r = await new window.EyeDropper().open(); if (r?.sRGBHex) take(r.sRGBHex.startsWith('#') ? r.sRGBHex : hex((r.sRGBHex.match(/\d+/g) || []).slice(0, 3).map(Number))); } catch (err) { /* Échap : rien ; pipette refusée par le système : le sélecteur de l'app */ if (err?.name !== 'AbortError') { toast(T('La pipette ne marche pas ici : choisis la couleur avec le sélecteur.'), 'error'); field?.querySelector('.ui-color-btn')?.click(); } } return; }
            if (t.closest('[data-pp-pick]')) { field?.querySelector('.ui-color-btn')?.click(); return; }
            const cp = t.closest('[data-pp-copy]'); if (cp) { const txt = codes(cur)[cp.dataset.ppCopy]; const ok = await (K()?.copyText ? K().copyText(txt) : Promise.resolve(false));
                if (ok && !ro) U().rememberColor?.(cur);
                const b = root.querySelector(`[data-pp-copy="${cp.dataset.ppCopy}"]`) || cp; b.textContent = ok ? `✓ ${T('Copié')}` : T('Copie impossible ici'); setTimeout(() => { if (b.isConnected) b.textContent = `📋 ${T('Copier')}`; }, 1200); return; }
            if (t.closest('[data-pp-shade]')) { take(t.closest('[data-c]').dataset.c); return; }
            const more = t.closest('[data-pp-more]'); if (more) { const r = more.getBoundingClientRect(); menuAt(more.dataset.ppMore, {x: r.left, y: r.bottom}); return; }
            const sw = t.closest('[data-c]'); if (sw && root.contains(sw)) { cur = sw.dataset.c; if (view === 'all') view = 'main'; draw(); return; }
            if (t.closest('[data-pp-fav]')) { K()?.keep(cur); return; }
            if (t.closest('[data-pp-all]')) { view = 'all'; draw(); return; }
            if (t.closest('[data-pp-back]')) { view = 'main'; draw(); return; }
            if (t.closest('[data-pp-clear]')) { K()?.clear(); return; }
            if (t.closest('[data-pp-export]')) { exportGpl(); return; }
            if (t.closest('[data-pp-import]')) { importGpl(); return; }
        });
        p.el.addEventListener('click', e => { if (e.target.closest('[data-pp-layout]')) toLayout(); });
        draw();
    }

    /* ═════ 📐 l'atelier de mise en page : la palette en dessin ═════ */
    function toLayout() {
        const L = K()?.history?.() || []; if (!L.length) return toast(T('Rien encore : chaque couleur prise ou copiée viendra ici.'));
        const n = Math.min(L.length, 48), cols = 8, rows = Math.ceil(n / cols), s = 40;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * s} ${rows * s}">${L.slice(0, n).map((x, i) => `<rect x="${(i % cols) * s + 2}" y="${Math.floor(i / cols) * s + 2}" width="${s - 4}" height="${s - 4}" fill="${x.c}" stroke="#111" stroke-width="2"/>`).join('')}</svg>`;
        C.toLayout(T('Mes couleurs'), svg, L.slice(0, n).filter(x => x.name).map(x => `${x.name} · ${x.c.toUpperCase()}`).slice(0, 12));
    }

    /* ═════ ⤓ ⤒ la palette .gpl (GIMP Palette : texte) ═════ */
    const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    function gplText(list) {
        return ['GIMP Palette', 'Name: LCNDA', 'Columns: 8', '#', ...list.map(x => { const [r, g, b] = rgb(x.c); return `${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${cleanName(x.name) || x.c.toUpperCase()}`; })].join('\n') + '\n';
    }
    /** lecture stricte : « GIMP Palette » d'abord ; puis Name:, Columns:, # commentaires, lignes vides, ou « R G B nom » (0 à 255) ; sinon refus */
    function parseGpl(text) {
        const lines = String(text).replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
        if ((lines[0] || '').trim() !== 'GIMP Palette') throw new Error(T('Ce n’est pas une palette GIMP : la première ligne doit être « GIMP Palette ».'));
        const out = [];
        for (let i = 1; i < lines.length; i++) {
            const l = lines[i];
            if (!l.trim() || /^\s*#/.test(l) || /^Name:/.test(l) || /^Columns:\s*\d{0,3}\s*$/.test(l)) continue;
            const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s+(.*))?$/.exec(l);
            if (!m || [m[1], m[2], m[3]].some(v => Number(v) > 255)) throw new Error(T('Ligne {n} illisible : « {l} ».', {n: i + 1, l: l.slice(0, 40)}));
            const c = hex([m[1], m[2], m[3]].map(Number)), nm = cleanName(m[4]);
            if (!out.some(x => x.c === c)) out.push({c, name: /^#?[0-9a-f]{6}$/i.test(nm) || /^untitled$/i.test(nm) ? '' : nm});
            if (out.length > 500) throw new Error(T('Trop de couleurs (500 au plus).'));
        }
        if (!out.length) throw new Error(T('Aucune couleur dans ce fichier.'));
        return out;
    }
    function exportGpl() {
        const L = K()?.history?.() || []; if (!L.length) return toast(T('Rien encore : chaque couleur prise ou copiée viendra ici.'));
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([gplText(L)], {type: 'text/plain;charset=utf-8'})); a.download = 'mes-couleurs.gpl';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
        toast(T('Couleurs exportées : {n} (⭐ d’abord).', {n: L.length}), 'success');
    }
    function importGpl() {
        if (readOnly()) return toast(C.RO_MSG());
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.gpl,text/plain'; inp.hidden = true; document.body.appendChild(inp);
        inp.addEventListener('change', async () => {
            const f = inp.files?.[0]; inp.remove(); if (!f) return;
            if (f.size > 512 * 1024) return toast(T('Fichier trop gros pour une palette.'), 'error');
            let list; try { list = parseGpl(await f.text()); } catch (e) { return toast(e.message, 'error'); }
            let before = null; try { before = localStorage.getItem(K().KEYS.mine); } catch (_) {}
            const mine = K().mine(), have = new Map(mine.map(x => [x.c, x])); let added = 0;
            list.forEach(x => { const o = have.get(x.c); if (o) { if (!o.name && x.name) o.name = x.name; } else { mine.push(x); have.set(x.c, x); added++; } });
            K().setMine(mine);
            C.undoToast(T('Ajoutées à ⭐ Mes couleurs : {n}', {n: added}), () => { try { before == null ? localStorage.removeItem(K().KEYS.mine) : localStorage.setItem(K().KEYS.mine, before); } catch (_) {} K().changed(); }, '🎨');
        }, {once: true});
        inp.click();
    }

    reg({id: 'pipette', icon: '💧', label: 'Pipette', tip: 'Pipette : prendre une couleur n’importe où, copier son code, garder mes couleurs', group: 'Outils', pop: true,
        go: a => open(a)});
    ext.pipette = {parseGpl, gplText, nearName, contrast, shade, open};
})();
