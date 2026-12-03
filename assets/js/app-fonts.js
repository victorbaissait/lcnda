/* LCNDA — 🔤 La liste commune des polices (une seule, pour tout l'app) :
 *  celles des réglages d'apparence (app.js, fontFamilyOptions), plus les deux polices EMBARQUÉES dans l'app (Accessibilité :
 *  Atkinson Hyperlegible « Très lisible » et OpenDyslexic, assets/fonts/, licence SIL OFL). Rien n'est téléchargé d'Internet.
 *  Utilisée par : 🎨 Design de ce trésor (heritage-tresors-design.js), le Studio d'animation (police du film, ✎ chaque élément),
 *  ⚙️ Personnaliser d'un diagramme (🔤 Textes autour du dessin : légende, groupes, note, source).
 * API : window.LCNDA_FONTS = {
 *   LIST : [[clé, nom, pile CSS]] (la 1re : '' = « celle de l'app / comme au-dessus ») ;
 *   stack(clé) → pile CSS ('' si inconnue ; « local:Nom » = une police de l'ordinateur, choisie par « Autre police… ») ;
 *   label(clé) ; clean(nom) ; options(valeur, {first?: nom de la ligne '' (null : pas de ligne ''), extra?: [[clé, nom]]}) → <option>… ;
 *   ready(clés | piles) → Promise : les polices embarquées demandées sont chargées (avant de dessiner dans un canevas) ;
 *   embedSvg(svg) → Promise<svg> : si le SVG emploie une police embarquée, elle y est mise (@font-face en data:), pour qu'une image
 *     faite de ce SVG (PNG, export, vidéo) la garde — une image SVG ne voit pas les polices de la page }.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = s => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s) : String(s ?? ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const LIST = [
        ['', 'Celle de l’app', ''],
        ['system', 'Police système', 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'],
        ['georgia', 'Georgia', 'Georgia,"Times New Roman",serif'],
        ['garamond', 'Garamond', 'Garamond,"EB Garamond",Georgia,serif'],
        ['palatino', 'Palatino', '"Palatino Linotype",Palatino,"Book Antiqua",serif'],
        ['times', 'Times New Roman', '"Times New Roman",Times,serif'],
        ['didot', 'Didot', 'Didot,"Bodoni MT","Times New Roman",serif'],
        ['arial', 'Arial', 'Arial,Helvetica,sans-serif'],
        ['helvetica', 'Helvetica', 'Helvetica,Arial,sans-serif'],
        ['verdana', 'Verdana', 'Verdana,Geneva,Arial,sans-serif'],
        ['trebuchet', 'Trebuchet MS', '"Trebuchet MS",Arial,sans-serif'],
        ['tahoma', 'Tahoma', 'Tahoma,Verdana,sans-serif'],
        ['courier', 'Machine à écrire', '"Courier New",Courier,monospace'],
        ['script', 'Manuscrite', '"Brush Script MT","Segoe Script","Apple Chancery",cursive'],
        ['comicsans', 'Comic Sans MS', '"Comic Sans MS","Comic Sans","Comic Neue",sans-serif'],
        ['legible', 'Très lisible', '"Atkinson Hyperlegible",Verdana,Tahoma,"DejaVu Sans",sans-serif'],
        ['dys', 'OpenDyslexic', 'OpenDyslexic,"Comic Sans MS",Verdana,sans-serif'],
    ];
    /** les polices embarquées : famille → fichiers (graisse, chemin depuis la racine de l'app) */
    const EMBED = {
        'Atkinson Hyperlegible': [[400, 'assets/fonts/atkinson-hyperlegible/atkinson-hyperlegible-latin-400-normal.woff2'], [700, 'assets/fonts/atkinson-hyperlegible/atkinson-hyperlegible-latin-700-normal.woff2']],
        OpenDyslexic: [[400, 'assets/fonts/opendyslexic/opendyslexic-latin-400-normal.woff2'], [700, 'assets/fonts/opendyslexic/opendyslexic-latin-700-normal.woff2']],
    };
    const clean = f => String(f || '').replace(/["'<>\\;{}\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const stack = k => { k = String(k || ''); if (!k) return ''; if (k.startsWith('local:')) { const n = clean(k.slice(6)); return n ? `"${n}",system-ui,sans-serif` : ''; } return (LIST.find(x => x[0] === k) || [])[2] || ''; };
    const label = k => (k && String(k).startsWith('local:') ? String(k).slice(6) : i18n((LIST.find(x => x[0] === k) || LIST[0])[1]));
    /** les <option> d'un menu de polices (chaque nom écrit dans sa police) */
    function options(value, {first = 'Celle de l’app', extra = []} = {}) {
        value = String(value ?? '');
        const rows = [...(first === null ? [] : [['', first, '']]), ...LIST.slice(1), ...extra.filter(e => !LIST.some(x => x[0] === e[0])).map(([k, l]) => [k, l, ''])];
        if (value.startsWith('local:') && clean(value.slice(6))) rows.push([value, value.slice(6), stack(value)]);
        return rows.map(([k, l, st]) => `<option value="${esc(k)}"${value === k ? ' selected' : ''}${st ? ` style="font-family:${esc(st)}"` : ''}>${esc(k.startsWith('local:') ? l : i18n(l))}</option>`).join('');
    }
    // les @font-face des polices embarquées, dans la page (comme access.css, qui n'est chargé que si l'Accessibilité sert)
    if (root.document?.head && !root.document.getElementById('lcnda-fonts-css')) {
        const st = root.document.createElement('style'); st.id = 'lcnda-fonts-css';
        st.textContent = Object.entries(EMBED).flatMap(([fam, files]) => files.map(([w, u]) => `@font-face{font-family:"${fam}";font-style:normal;font-weight:${w};font-display:swap;src:url("${u}") format("woff2")}`)).join('\n');
        root.document.head.appendChild(st);
    }
    const famsIn = s => Object.keys(EMBED).filter(f => String(s || '').includes(f));
    const loaded = new Map();
    /** les polices embarquées employées par ces clés (ou piles CSS, ou SVG) : chargées avant de dessiner dans un canevas */
    async function ready(list) {
        if (!root.document?.fonts?.load) return;
        const txt = (Array.isArray(list) ? list : [list]).map(k => stack(k) || String(k || '')).join(' ');
        await Promise.all(famsIn(txt).flatMap(f => EMBED[f].map(([w]) => { const key = f + w; if (!loaded.has(key)) loaded.set(key, root.document.fonts.load(`${w} 32px "${f}"`, 'Aa').catch(() => [])); return loaded.get(key); })));
    }
    const dataCache = new Map();
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const b64 = buf => { const b = new Uint8Array(buf); let o = ''; for (let i = 0; i < b.length; i += 3) { const n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); o += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '='); } return o; };
    const dataUrl = u => { if (!dataCache.has(u)) dataCache.set(u, (async () => { try { const r = await fetch(u); if (r.ok === false) return ''; return 'data:font/woff2;base64,' + b64(await r.arrayBuffer()); } catch (_) { return ''; } })()); return dataCache.get(u); };
    /** le SVG avec ses polices embarquées dedans (une image SVG ne voit pas les polices de la page) */
    async function embedSvg(svg) {
        svg = String(svg || ''); const fams = famsIn(svg); if (!fams.length || /data-lcnda-fonts/.test(svg) || typeof fetch !== 'function') return svg;
        const css = (await Promise.all(fams.flatMap(f => EMBED[f].map(async ([w, u]) => { const d = await dataUrl(u); return d.startsWith('data:') ? `@font-face{font-family:"${f}";font-style:normal;font-weight:${w};src:url(${d}) format("woff2")}` : ''; })))).join('');
        return css ? svg.replace(/<svg\b[^>]*>/, m => `${m}<style data-lcnda-fonts="1">${css}</style>`) : svg;
    }
    const api = {LIST, EMBED, stack, label, clean, options, ready, embedSvg};
    root.LCNDA_FONTS = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
