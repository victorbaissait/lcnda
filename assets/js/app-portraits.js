/* LCNDA — 👤 K7 : un seul portrait (rond ou carré d'initiales, ou la photo de la fiche), partout.
 *
 * Réglage : Réglages → « Portraits et avatars » (le cadre est dessiné par app-colonne.js). La forme est LA forme des avatars
 * (genealogie-design.avatarShape) : une seule pour les portraits et les petits carrés numérotés (setShape).
 *   localStorage['genealogie-portraits'] = {mode: 'avant'|'rond'|'carre', shape: 'rond'|'arrondi'|'carre'|'penche',
 *     radius (%), init (% de la taille), bw (px), bc, cmode: 'plein'|'pale'|'unique', m, f, u, a, one (couleurs),
 *     photo, bwphoto, letters: 'deux'|'une', sosa}
 *   « Comme avant » (par défaut) : chaque endroit garde son dessin d'aujourd'hui ; UI.avatarOn() est faux.
 *
 * Le composant : UI.avatar(personne, taille, {sosa}) → HTML d'un portrait en 4 tailles (22, 34, 48, 88).
 *   personne = {id, first_name, last_name, name|title, gender ('male'|'female'|'m'|'f'|'u'), kind ('animal'),
 *               photo (adresse d'image déjà prête), initials (si déjà calculées), sosa}
 *   UI.avatarOr(personne, taille, ancienHtml) : le portrait commun si le réglage n'est pas « Comme avant », sinon l'ancien dessin.
 * Les couleurs, la forme, le bord et la taille des lettres sont des variables CSS posées sur :root (app.css, « .lc-av »).
 */
(() => {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const UI = window.LCNDA_UI = window.LCNDA_UI || {};
    const A = () => window.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const KEY = 'genealogie-portraits';
    const SIZES = [22, 34, 48, 88];
    const DEF_COLORS = {m: '#3c78d8', f: '#d9488f', u: '#8a8f99', a: '#e9a23b', one: '#0066cc'};
    const PRESETS = {
        avant: {},
        rond: {shape: 'rond', radius: 20, init: 40, bw: 0, bc: '#080808', cmode: 'plein', ...DEF_COLORS, photo: true, bwphoto: false, letters: 'deux', sosa: false},
        carre: {shape: 'carre', radius: 0, init: 32, bw: 2, bc: '#080808', cmode: 'unique', ...DEF_COLORS, photo: true, bwphoto: true, letters: 'deux', sosa: false},
    };
    const KEYS = Object.keys(PRESETS.rond);
    const HEX = /^#[0-9a-f]{6}$/i;
    const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

    /* Une seule forme pour tout : celle de « Forme des avatars » (genealogie-design.avatarShape), qui dessine aussi les petits
       carrés numérotés. Les portraits la suivent : rond, arrondi, carré, penché ; « autre » = losange, pentagone, forme à soi… (app.css) */
    const TO_AV = {rond: 'circle', arrondi: 'rounded', carre: 'square', penche: 'tilted'};
    const FROM_AV = {circle: 'rond', rounded: 'arrondi', square: 'carre', tilted: 'penche'};
    const designShape = () => { try { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); return d && typeof d.avatarShape === 'string' ? d.avatarShape : ''; } catch (_) { return ''; } };
    /** le réglage lu et vérifié (seulement des valeurs connues : il est écrit tel quel dans les styles) */
    function clean(raw) {
        const r = raw && typeof raw === 'object' ? raw : {};
        const mode = ['avant', 'rond', 'carre'].includes(r.mode) ? r.mode : 'avant';
        const base = PRESETS[mode === 'avant' ? 'rond' : mode];
        const out = {mode};
        out.shape = ['rond', 'arrondi', 'carre', 'penche', 'autre'].includes(r.shape) ? r.shape : base.shape;
        out.radius = clamp(r.radius, 0, 45, base.radius);
        out.init = clamp(r.init, 28, 60, base.init);
        out.bw = Math.round(clamp(r.bw, 0, 4, base.bw) * 2) / 2;
        out.bc = HEX.test(r.bc || '') ? r.bc.toLowerCase() : base.bc;
        out.cmode = ['plein', 'pale', 'unique'].includes(r.cmode) ? r.cmode : base.cmode;
        ['m', 'f', 'u', 'a', 'one'].forEach(k => { out[k] = HEX.test(r[k] || '') ? r[k].toLowerCase() : base[k]; });
        ['photo', 'bwphoto', 'sosa'].forEach(k => { out[k] = typeof r[k] === 'boolean' ? r[k] : base[k]; });
        out.letters = r.letters === 'une' ? 'une' : 'deux';
        return out;
    }
    function read() {
        let S; try { S = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) { S = clean(null); }
        const av = designShape(); if (av) S.shape = FROM_AV[av] || 'autre';
        return S;
    }
    function write(s) { try { localStorage.setItem(KEY, JSON.stringify(clean(s))); } catch (_) { A().toast?.('Enregistrement impossible : la place du navigateur est pleine ?', 'error'); } apply(); }
    /** choisir LA forme (portraits et petits carrés numérotés) : enregistrée tout de suite, sans « Appliquer » */
    function setShape(id) {
        id = String(id || ''); if (!id) return;
        let d = {}; try { d = JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}; } catch (_) { d = {}; }
        if (typeof d !== 'object' || Array.isArray(d)) d = {};
        d.avatarShape = id;
        try { localStorage.setItem('genealogie-design', JSON.stringify(d)); } catch (_) { A().toast?.('Enregistrement impossible : la place du navigateur est pleine ?', 'error'); return; }
        // le menu caché du formulaire de l'Apparence suit (sinon « Appliquer » remettrait l'ancienne forme)
        const sel = document.querySelector?.('#design-form select[name="avatarShape"], select[form="design-form"][name="avatarShape"]');
        if (sel) { if (![...sel.options].some(o => o.value === id)) sel.add(new Option('Ma forme', id)); sel.value = id; sel.dataset.lcCur = id; }
        if (A().applyDesign) A().applyDesign(); else document.documentElement.dataset.avatarShape = id;
        write({...read(), shape: FROM_AV[id] || 'autre'});
    }
    // une fois : qui avait déjà des portraits communs garde leur forme, qui devient LA forme
    try {
        if (!localStorage.getItem('lcnda-shape-one')) {
            const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (raw && raw.mode && raw.mode !== 'avant') { const S = clean(raw); if (TO_AV[S.shape]) { let d = {}; try { d = JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}; } catch (_) {} if (!d.avatarShape || d.avatarShape === 'tilted') { d.avatarShape = TO_AV[S.shape]; localStorage.setItem('genealogie-design', JSON.stringify(d)); } /* une forme déjà choisie (hexagone, forme à soi…) reste */ } }
            localStorage.setItem('lcnda-shape-one', '1');
        }
    } catch (_) {}

    /* ── couleurs ── */
    const hx = h => [0, 2, 4].map(i => parseInt(h.slice(1 + i, 3 + i), 16));
    const toHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
    const mix = (a, b, t) => { const x = hx(a), y = hx(b); return toHex(x.map((v, i) => v * (1 - t) + y[i] * t)); };
    /** luminance relative (WCAG) d'une couleur #rgb, #rrggbb ou rgb(…) ; null si on ne sait pas la lire */
    const lumOf = c => {
        const s = String(c || '').trim();
        let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s), v = null;
        if (m) v = hx('#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]));
        else if ((m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(s))) v = [+m[1], +m[2], +m[3]];
        if (!v) return null;
        const [r, g, b] = v.map(x => { const n = x / 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; });
        return .2126 * r + .7152 * g + .0722 * b;
    };
    const ratioOf = (a, b) => { const x = lumOf(a) + .05, y = lumOf(b) + .05; return x > y ? x / y : y / x; };
    /** LA fonction des initiales sur une couleur : noir ou blanc, celui qui contraste le plus (toujours 4,5 : 1 au moins) */
    const inkOn = bg => { const l = lumOf(bg); return l === null || (l + .05) / .05 >= 1.05 / (l + .05) ? '#000000' : '#ffffff'; };
    /** fond et lettres d'un genre, d'après le réglage (même calcul que la maquette validée) */
    function colorsOf(S, g) {
        const base = S.cmode === 'unique' ? S.one : S[g];
        if (S.cmode === 'unique' && S.bwphoto) return ['#f1f1f1', '#555555'];
        if (S.cmode === 'plein') return [base, inkOn(base)];
        // « pâle » : les lettres gardent la couleur choisie, foncée juste ce qu'il faut pour se lire
        const bg = mix(base, '#ffffff', S.cmode === 'unique' ? .9 : .84);
        let t = .12, fg = mix(base, '#000000', t);
        while (ratioOf(fg, bg) < 4.5 && t < 1) { t += .04; fg = mix(base, '#000000', Math.min(1, t)); }
        return [bg, fg];
    }
    /** les variables CSS d'un réglage (sur :root, ou sur un aperçu) */
    function varsOf(S) {
        const v = {};
        ['m', 'f', 'u', 'a'].forEach(g => { const [bg, fg] = colorsOf(S, g); v[`--lc-av-bg-${g}`] = bg; v[`--lc-av-fg-${g}`] = fg; });
        v['--lc-av-radius'] = S.shape === 'rond' ? '50%' : S.shape === 'arrondi' ? `${S.radius}%` : '0'; // « autre » : la forme est posée par app.css
        v['--lc-av-rot'] = S.shape === 'penche' ? 'rotate(-3deg)' : 'none';
        v['--lc-av-init'] = String(S.init / 100);
        v['--lc-av-bw'] = `${S.bw}px`;
        v['--lc-av-bc'] = S.bc;
        v['--lc-av-photo-filter'] = S.bwphoto ? 'grayscale(1)' : 'none';
        return v;
    }
    const styleOf = S => Object.entries(varsOf(S)).map(([k, v]) => `${k}:${v}`).join(';');
    function apply() {
        const S = read(), root = document.documentElement;
        if (S.mode === 'avant') { root.removeAttribute('data-lc-portraits'); Object.keys(varsOf(S)).forEach(k => root.style.removeProperty(k)); return S; }
        root.setAttribute('data-lc-portraits', S.mode);
        Object.entries(varsOf(S)).forEach(([k, v]) => root.style.setProperty(k, v));
        return S;
    }

    /* ── la personne ── */
    const genderOf = p => {
        if (p.kind === 'animal' || p.gender === 'a') return 'a';
        const g = String(p.gender || '').toLowerCase();
        return g === 'male' || g === 'm' || g === 'h' ? 'm' : g === 'female' || g === 'f' ? 'f' : 'u';
    };
    const letter = w => (String(w || '').match(/\p{L}|\p{N}/u) || [''])[0];
    /** deux lettres (prénom + nom) ou une seule (le nom) */
    function initialsOf(p, letters) {
        if (genderOf(p) === 'a') return '🐾';
        let first = String(p.first_name ?? p.first ?? '').trim(), last = String(p.last_name ?? p.last ?? '').trim();
        if (!first && !last) {
            if (p.initials && letters !== 'une') return String(p.initials).slice(0, 2).toLocaleUpperCase('fr-FR');
            const words = String(p.name || p.title || '').replace(/[«»"()]/g, ' ').split(/\s+/).filter(w => letter(w));
            const upper = words.findIndex(w => w.length > 1 && w === w.toLocaleUpperCase('fr-FR') && /\p{L}/u.test(w));
            if (upper > 0) { first = words.slice(0, upper).join(' '); last = words.slice(upper).join(' '); }
            else if (words.length > 1) { first = words[0]; last = words.slice(1).join(' '); }
            else last = words[0] || '';
        }
        const out = letters === 'une' ? letter(last || first) : letter(first) + letter(last);
        return (out || '?').toLocaleUpperCase('fr-FR');
    }
    const sizeOf = n => SIZES.reduce((best, s) => Math.abs(s - n) < Math.abs(best - n) ? s : best, 34);
    const safeUrl = u => { u = String(u || ''); return /^(media\/|https?:\/\/|\/|data:image\/|blob:|api\.php)/i.test(u) && !/['"()\\<>\s]/.test(u) ? u : ''; };

    /** Le portrait commun. size : 22 (dans une ligne), 34 (listes, menu de choix), 48 (arbre, vignettes), 88 (fiche). */
    function avatar(p, size = 34, opts = {}) {
        p = p || {};
        const S = opts.settings || read(), n = sizeOf(Number(size) || 34), g = genderOf(p);
        const photo = S.photo && !opts.noPhoto ? safeUrl(p.photo) : '';
        const ini = p.free ? '?' : initialsOf(p, S.letters);
        const cls = `lc-av lc-av-${n} is-${p.free ? 'u' : g}${photo ? ' has-photo' : ''}${S.letters === 'une' ? ' is-one' : ''}`;
        const style = `--av:${n}px${photo ? `;background-image:url('${esc(photo)}')` : ''}${opts.settings ? ';' + styleOf(S) : ''}`;
        const label = p.free ? '' : String(p.name || p.title || ndName(p, [p.first_name, p.last_name].filter(Boolean).join(' '))).trim();
        const av = `<span class="${cls}" style="${style}" aria-hidden="true"${label ? ` title="${esc(label)}"` : ''}>${photo ? '' : esc(ini)}</span>`;
        let sosa = 0;
        if (S.sosa && n >= 34 && g !== 'a' && !p.free && !opts.noSosa) {
            sosa = Number(opts.sosa ?? p.sosa) || 0;
            if (!sosa && p.id) { try { sosa = Number(A().sosaNumberFor?.(p.id)) || 0; } catch (_) { sosa = 0; } }
        }
        return sosa ? `<span class="lc-av-wrap lc-av-wrap-${n}">${av}<span class="lc-av-sosa" title="Sosa ${sosa}">${sosa}</span></span>` : av;
    }
    const avatarOn = () => read().mode !== 'avant';

    UI.avatar = avatar;
    UI.avatarOn = avatarOn;
    UI.avatarOr = (p, size, legacy) => (avatarOn() ? avatar(p, size) : legacy);
    UI.avatarInitials = initialsOf;
    UI.inkOn = inkOn;
    window.LCNDA_PORTRAITS = {KEY, PRESETS, TO_AV, FROM_AV, setShape, designShape, DEF_COLORS, SIZES, read, write, clean, apply, avatar, varsOf, styleOf, colorsOf, initialsOf, on: avatarOn};
    apply();
})();
