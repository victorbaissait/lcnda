/* LCNDA — 🔗 « Lien web / vidéo » dans les 🧺 Paniers : la logique sans écran (maquette validée docs/design/paniers-videos-liens.html).
 * Utilisé par assets/js/app-paniers-liens.js ; essayé seul par tests/test-paniers-liens.js (node).
 *  - reconnaître la plateforme d'une adresse, SANS réseau : YouTube, PeerTube (toute instance : /w/… ou /videos/watch/…), Vimeo, Dailymotion,
 *    INA, Gallica, un site d'archives, un autre site ;
 *  - le moment repris de l'adresse (t= · start= · #t=) ; « 03:12 », « 1:02:10 », « 3m12s », « 192 » → des secondes ;
 *  - l'adresse qui ouvre la vidéo à ce moment (la logique de urlAt de heritage-periodicals.js, plus PeerTube) ;
 *  - les champs du formulaire « Coller un lien » (les 5 intégrés : on les cache ou on les range, on ne les supprime pas ; les siens :
 *    texte, texte long, nombre, date, liste de choix, oui/non, lien, personne) ;
 *  - les colonnes de l'export (plateforme, lien, moments, champs à soi), sans formule glissée dans un tableur (« = + - @ » → « ' »).
 */
(function (root, factory) {
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (root) { root.LCNDA_EXT = root.LCNDA_EXT || {}; root.LCNDA_EXT.paniersLiensCore = m; }
})(typeof window !== 'undefined' ? window : null, () => {
    'use strict';
    const TT = (s, v) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));

    /* ═════ les plateformes ═════ */
    const PLATFORMS = [['youtube', '▶️', 'YouTube'], ['peertube', '🎞', 'PeerTube'], ['vimeo', '🎬', 'Vimeo'], ['dailymotion', '📺', 'Dailymotion'], ['ina', '📼', 'INA'],
        ['gallica', '📚', 'Gallica'], ['archives', '🏛', 'Archives'], ['web', '🔗', 'Page web']];
    const pOf = k => PLATFORMS.find(p => p[0] === k) || PLATFORMS[PLATFORMS.length - 1];
    const VIDEO = new Set(['youtube', 'peertube', 'vimeo', 'dailymotion', 'ina']);
    /** une adresse http(s), rien d'autre (ni javascript:, ni data:, ni file:) */
    function safeUrl(u) {
        const s = String(u ?? '').trim();
        if (!/^https?:\/\/[^\s<>"]+$/i.test(s) || s.length > 2000) return '';
        try { const x = new URL(s); return /^https?:$/.test(x.protocol) && x.hostname ? s : ''; } catch (_) { return ''; }
    }
    function platformOf(url) {
        let u; try { u = new URL(url); } catch (_) { return 'web'; }
        const h = u.hostname.toLowerCase().replace(/^www\./, ''), p = u.pathname;
        if (/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(h) || h === 'youtu.be') return 'youtube';
        if (/(^|\.)vimeo\.com$/.test(h)) return 'vimeo';
        if (/(^|\.)dailymotion\.com$/.test(h) || h === 'dai.ly') return 'dailymotion';
        if (/^\/(w|videos\/watch|videos\/embed)\/[\w-]+/.test(p)) return 'peertube';
        if (/(^|\.)ina\.fr$/.test(h)) return 'ina';
        if (/(^|\.)gallica\.bnf\.fr$/.test(h)) return 'gallica';
        if (/archive/.test(h)) return 'archives';
        return 'web';
    }

    /* ═════ les moments ═════ */
    /** « 03:12 », « 1:02:10 », « 3m12s », « 1h02m », « 192 », « 192s », « 52'34 » → secondes (ou null) */
    function parseTime(v) {
        const s = String(v ?? '').trim().toLowerCase();
        if (!s) return null;
        let m;
        if ((m = s.match(/^(\d{1,6})s?$/))) return Number(m[1]);
        if ((m = s.match(/^(?:(\d{1,3})h)?\s*(?:(\d{1,4})m(?:in)?)?\s*(?:(\d{1,5})s)?$/)) && (m[1] || m[2] || m[3])) return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
        if ((m = s.match(/^(\d{1,3})\s*[:'’]\s*(\d{1,2})(?:\s*[:'’]\s*(\d{1,2}))?$/))) {
            if (m[3] !== undefined) return Number(m[2]) < 60 && Number(m[3]) < 60 ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
            return Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null;
        }
        return null;
    }
    /** 192 → « 03:12 » ; 3730 → « 1:02:10 » */
    function fmtTime(sec) {
        const s = Math.max(0, Math.floor(Number(sec) || 0)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0');
        return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${String(m).padStart(2, '0')}:${x}`;
    }
    /** le moment écrit dans l'adresse : ?t=192 · ?t=3m12s · ?start=192 · #t=192 · #t=3m12s */
    function momentOf(url) {
        let u; try { u = new URL(url); } catch (_) { return null; }
        const q = u.searchParams.get('t') ?? u.searchParams.get('start') ?? u.searchParams.get('time_continue');
        if (q != null && q !== '') { const s = parseTime(q); if (s != null) return s; }
        const h = u.hash.replace(/^#/, ''), m = h.match(/(?:^|&)(?:t|start)=([^&]+)/);
        if (m) { let v = m[1]; try { v = decodeURIComponent(v); } catch (_) { /* un « % » seul : tel quel */ } const s = parseTime(v); if (s != null) return s; }
        return null;
    }
    /** l'adresse qui ouvre la vidéo à ce moment (sec null : l'adresse telle quelle) ; jamais autre chose que http(s) */
    function urlAt(url, sec, platform = null) {
        const ok = safeUrl(url); if (!ok) return '';
        if (sec == null || !Number.isFinite(Number(sec))) return ok;
        const n = Math.max(0, Math.floor(Number(sec))), p = platform || platformOf(ok);
        try {
            const u = new URL(ok);
            if (p === 'youtube') { u.searchParams.delete('start'); u.searchParams.set('t', `${n}s`); return u.href; }
            if (p === 'vimeo') { u.searchParams.delete('t'); u.hash = `t=${n}s`; return u.href; }
            if (p === 'dailymotion') { u.searchParams.set('start', String(n)); return u.href; }
            if (p === 'peertube') { u.searchParams.delete('t'); u.searchParams.set('start', String(n)); return u.href; }
            u.hash = `t=${n}`; return u.href; // INA, les autres : le « fragment de média » (#t=), ignoré sans dommage s'il n'est pas compris
        } catch (_) { return ok; }
    }
    /** l'adresse sans son moment (pour la ranger une seule fois ; le moment va dans la liste des moments) */
    function stripMoment(url) {
        const ok = safeUrl(url); if (!ok) return '';
        try { const u = new URL(ok); ['t', 'start', 'time_continue'].forEach(k => u.searchParams.delete(k)); if (/(^|&)(t|start)=/.test(u.hash.replace(/^#/, ''))) u.hash = ''; return u.href; } catch (_) { return ok; }
    }
    /** une adresse collée → {ok, url, platform, icon, label, sec, video} */
    function detect(raw) {
        const url = safeUrl(raw);
        if (!url) return {ok: false, url: '', platform: '', icon: '', label: '', sec: null, video: false};
        const p = platformOf(url), P = pOf(p);
        return {ok: true, url, platform: p, icon: P[1], label: P[2], sec: momentOf(url), video: VIDEO.has(p)};
    }
    const MAX_MOMENTS = 100;
    /** les moments propres : [{s, t}] triés, 100 au plus, du texte court */
    const cleanMoments = list => (Array.isArray(list) ? list : []).map(m => ({s: Math.max(0, Math.min(359999, Math.floor(Number(m?.s) || 0))), t: String(m?.t ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300)}))
        .filter(m => Number.isFinite(m.s)).sort((a, b) => a.s - b.s).slice(0, MAX_MOMENTS);
    const momentsText = list => cleanMoments(list).map(m => `${fmtTime(m.s)}${m.t ? ' ' + m.t : ''}`).join(' · ');

    /* ═════ les champs du formulaire « Coller un lien » ═════ */
    const BUILTIN = [['url', 'Adresse'], ['title', 'Titre'], ['moments', 'Moments'], ['basket', 'Panier'], ['links', 'Lier à']];
    const TYPES = [['text', 'Aa', 'Texte'], ['longtext', '¶', 'Texte long'], ['number', '123', 'Nombre'], ['date', '📅', 'Date'], ['select', '☰', 'Liste de choix'], ['bool', '☐', 'Oui / non'], ['url', '🔗', 'Lien'], ['person', '👤', 'Personne']];
    const MAX_FIELDS = 30;
    const keyOf = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30) || 'champ';
    /** la liste des champs (réglage) → propre : les 5 intégrés toujours là (dans l'ordre choisi), les siens (30 au plus), des clés uniques */
    function normFields(raw) {
        const list = Array.isArray(raw) ? raw : [], out = [], seen = new Set();
        list.forEach(f => {
            if (!f || typeof f !== 'object') return;
            const b = BUILTIN.find(x => x[0] === f.key);
            if (b) { if (seen.has(b[0])) return; seen.add(b[0]); out.push({key: b[0], label: String(f.label || '').trim().slice(0, 60) || b[1], builtin: true, on: f.on !== false || b[0] === 'url'}); return; }
            if (out.filter(x => !x.builtin).length >= MAX_FIELDS) return;
            const type = TYPES.some(t => t[0] === f.type) ? f.type : 'text';
            let key = /^c_[a-z0-9_]{1,30}$/.test(String(f.key || '')) ? f.key : `c_${keyOf(f.label)}`;
            while (seen.has(key)) key = `${key.slice(0, 28)}_${seen.size}`;
            seen.add(key);
            const label = String(f.label || '').trim().slice(0, 60) || TT('Champ');
            const fld = {key, label, type, builtin: false, on: f.on !== false};
            if (type === 'select') fld.choices = [...new Set((Array.isArray(f.choices) ? f.choices : String(f.choices || '').split(/\n|;/)).map(c => String(c).trim().slice(0, 60)).filter(Boolean))].slice(0, 40);
            out.push(fld);
        });
        // un intégré oublié revient à sa place de départ
        BUILTIN.forEach((b, i) => { if (!seen.has(b[0])) out.splice(Math.min(i, out.length), 0, {key: b[0], label: b[1], builtin: true, on: true}); });
        return out;
    }
    /** une valeur saisie → propre selon son type (rien d'exécutable : du texte, un nombre, oui/non, une adresse http(s), une personne {id, title}) */
    function cleanValue(f, v) {
        if (v == null || v === '') return null;
        if (f.type === 'bool') return !!v;
        if (f.type === 'number') { const n = Number(String(v).replace(',', '.').replace(/\s/g, '')); return Number.isFinite(n) ? n : null; }
        if (f.type === 'url') return safeUrl(v) || null;
        if (f.type === 'person') { if (typeof v === 'object') { const id = Math.max(0, Number(v.id || v.pid) || 0), t = String(v.title || v.pname || '').trim().slice(0, 200); return id || t ? {id, title: t} : null; } const t = String(v).trim().slice(0, 200); return t ? {id: 0, title: t} : null; }
        if (f.type === 'select') { const s = String(v).trim().slice(0, 60); return (f.choices || []).includes(s) ? s : s || null; }
        return String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, f.type === 'longtext' ? 4000 : 500) || null;
    }
    /** une valeur → du texte (carte, export) */
    function valueText(f, v, T = TT) {
        if (v == null || v === '') return '';
        if (f.type === 'bool') return v ? T('Oui') : T('Non');
        if (f.type === 'number') return String(v).replace('.', ',');
        if (f.type === 'person') return String(v?.title || '');
        return String(v);
    }
    const customs = fields => normFields(fields).filter(f => !f.builtin);

    /* ═════ l'export ═════ */
    /** une case de tableur sans formule : « =… », « +… », « -… », « @… » deviennent du texte (un nombre négatif reste un nombre) */
    const formulaSafe = v => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) && !/^[-+]?\d+(?:[.,\s\u00a0\u202f]\d+)*(?:[eE][-+]?\d+)?$/.test(v) ? `'${v}` : v);
    /** les colonnes en plus pour un panier qui a des liens : Plateforme, Moments, puis les champs à soi qui ont une valeur quelque part */
    function exportCols(items, fields, T = TT) {
        const web = (items || []).filter(it => it?.kind === 'web');
        if (!web.length) return {head: [], row: () => []};
        const cs = customs(fields).filter(f => web.some(it => it.data?.fields?.[f.key] != null && it.data.fields[f.key] !== ''));
        return {head: [T('Plateforme'), T('Moments'), ...cs.map(f => f.label)],
            row: it => (it?.kind !== 'web' ? ['', '', ...cs.map(() => '')] : [T(pOf(it.data?.platform)[2]), momentsText(it.data?.moments), ...cs.map(f => valueText(f, it.data?.fields?.[f.key], T))])};
    }
    /** l'ordre de « ▶ Regarder à la suite » : ceux pas encore vus d'abord, puis les autres, chacun dans l'ordre du panier */
    function queue(items) {
        const web = (items || []).filter(it => it?.kind === 'web' && safeUrl(it.data?.url || it.value)).sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0) || (Number(a.id) || 0) - (Number(b.id) || 0));
        return [...web.filter(it => !it.data?.seen), ...web.filter(it => it.data?.seen)];
    }

    return {PLATFORMS, pOf, VIDEO, safeUrl, platformOf, parseTime, fmtTime, momentOf, urlAt, stripMoment, detect, MAX_MOMENTS, cleanMoments, momentsText,
        BUILTIN, TYPES, MAX_FIELDS, keyOf, normFields, cleanValue, valueText, customs, formulaSafe, exportCols, queue};
});
