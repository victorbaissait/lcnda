/* LCNDA — 🎤 Présentation (façon Keynote) : ajouts v5a, dans le menu « 🧰 Plus ▾ » de la barre du haut (heritage-keynote.js
 * donne l'éditeur ouvert : ext.keynoteCurrent.v5a, et la lecture appelle ext.keynoteV5a.player).
 *  112 🔗 liens : un objet de la diapositive mène à une autre (n°, suivante, précédente, première, dernière, ↩ retour) ;
 *  113 ⏱ répéter : lecture avec chronomètre par diapositive et total ; les temps gardés (et, si on veut, en durées) ;
 *  114 🗂 table lumineuse : toutes les diapositives d'un coup, glisser (ou ◀ ▶) pour réordonner ;
 *  115 💬 commentaires : sur une diapositive (ou un objet), faits / pas faits, auteur, date ;
 *  116 🔎 rechercher / remplacer dans toutes les diapositives (textes, formes, tableaux, et si on veut notes et sous-titres) ;
 *  117 🎙 voix off : enregistrée au micro (rangée dans les médias de cet ordinateur) ou prise dans les sons, lue à la diapositive ;
 *  118 💭 sous-titres : un texte montré en bas pendant la lecture, export .vtt (temps : durées ou répétition) ;
 *  119 ▦ QR code : une adresse http(s) de 200 octets au plus devient une image posée sur la diapositive (ext.qr) ;
 *  120 🌐 export HTML autonome : une seule page, images en data:, aucune dépendance ni script venu d'ailleurs ;
 *  121 ❓ quiz : une question à choix, la réponse révélée au clic.
 * Rien n'est changé en consultation (kiosque, invités). Chaque geste a son « ↶ Annuler ».
 * Réglages perso : clé « genealogie-presentation-v5a ». Serveur : lib/slideshows_v5a.php. Essai : tests/test-outils-v5a.js
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return root.LCNDA_I18N ? root.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const KEY = 'genealogie-presentation-v5a';
    const pref = () => { try { const o = JSON.parse(root.localStorage?.getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { root.localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d = 0) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? n : d; };
    const mediaUrl = f => `media/${encodeURIComponent(f)}`;
    const fileOk = f => typeof f === 'string' && /^[A-Za-z0-9._%\-/]{1,240}$/.test(f) && !f.includes('..');
    const HTML_MAX = 80 * 1024 * 1024, VOICE_MAX = 30 * 1024 * 1024, REC_MAX_S = 600;
    const TARGETS = [['#next', '➡ La suivante'], ['#prev', '⬅ La précédente'], ['#back', '↩ Retour (là d’où l’on vient)'], ['#first', '⏮ La première'], ['#last', '⏭ La dernière']];
    let uidN = 0; const uid = p => p + Date.now().toString(36) + (++uidN).toString(36) + Math.random().toString(36).slice(2, 5);

    /* ═════ calculs purs (essayés sans navigateur) ═════ */
    const fmt = s => { s = Math.max(0, Math.round(num(s))); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(x).padStart(2, '0')}`; };
    const vttTime = s => { const ms = Math.round(Math.max(0, num(s)) * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, x = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
    /** le texte d'une réplique WebVTT : pas de balise, pas de « --> », pas de ligne vide */
    const vttText = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/--/g, '—').split(/\r?\n/).map(l => l.trim()).filter(Boolean).join('\n');
    /** les sous-titres : une réplique par diapositive qui en a un (diapositives sautées comptées à 0 s) ; temps = répétition si demandé */
    function buildVtt(slides, {rehearsal = false} = {}) {
        let t = 0, n = 0; const out = ['WEBVTT', ''];
        (slides || []).forEach(s => { if (s.skip) return; const d = Math.max(.5, rehearsal && num(s.v5a?.rt) > 0 ? num(s.v5a.rt) : num(s.dur, 5)); const txt = vttText(s.v5a?.sub);
            if (txt) { n++; out.push(String(n), `${vttTime(t)} --> ${vttTime(t + d)}`, txt, ''); } t += d; });
        return out.join('\n');
    }
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const reEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    /** l'expression de la recherche (texte simple, jamais une expression écrite par la personne) */
    function findRe(find, {cs = false, word = false} = {}) {
        const f = String(find ?? ''); if (!f || f.length > 200) return null;
        const body = reEsc(f);
        return new RegExp(word ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body, cs ? 'gu' : 'giu');
    }
    const countIn = (text, re) => (re ? (String(text ?? '').match(re) || []).length : 0);
    const replaceIn = (text, re, rep) => (re ? String(text ?? '').replace(re, () => String(rep ?? '')) : String(text ?? ''));
    /** une adresse que le QR code accepte : http(s), 200 octets au plus */
    const urlOk = u => { const s = String(u ?? '').trim(); if (!/^https?:\/\/[^\s<>"'`]{3,}$/i.test(s)) return false; const n = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : s.length; return n <= 200; };
    const linkOf = (s, oid) => (s?.v5a?.links || []).find(l => l.obj === oid) || null;
    /** où mène un lien : l'index de la diapositive, ou null ; « back » se résout dans la lecture */
    function resolveTarget(to, slides, curIdx) {
        const n = (slides || []).length; if (!n) return null;
        if (to === '#next') return Math.min(n - 1, curIdx + 1);
        if (to === '#prev') return Math.max(0, curIdx - 1);
        if (to === '#first') return 0;
        if (to === '#last') return n - 1;
        if (to === '#back') return 'back';
        const i = slides.findIndex(s => s.id === to); return i >= 0 ? i : null;
    }
    const plainOf = h => String(h ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<\/(p|div|li)>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    /** le titre d'une diapositive : son premier texte (sinon « Diapositive n ») */
    function slideTitle(s, i) {
        const o = (s?.objs || []).find(x => x.t === 'text' && x.role === 'title' && plainOf(x.html)) || (s?.objs || []).find(x => x.t === 'text' && plainOf(x.html)) || (s?.objs || []).find(x => x.t === 'shape' && x.text);
        const t = o ? (o.t === 'text' ? plainOf(o.html) : String(o.text)) : '';
        return t ? t.slice(0, 70) : i18n('Diapositive {n}', {n: i + 1});
    }
    const objLabel = o => { const t = o.t === 'text' ? plainOf(o.html) : o.t === 'shape' ? String(o.text || '') : ''; const kind = {text: 'Texte', image: 'Image', shape: 'Forme', table: 'Tableau', chart: 'Graphique', person: 'Généalogie', video: 'Vidéo', audio: 'Son'}[o.t] || o.t;
        return `${i18n(kind)}${o.name ? ` « ${o.name} »` : t ? ` « ${t.slice(0, 40)}${t.length > 40 ? '…' : ''} »` : ''}`; };
    /** déplacer un élément d'une liste (table lumineuse) */
    const moveItem = (list, from, to) => { const a = list.slice(); if (from < 0 || from >= a.length) return a; const [x] = a.splice(from, 1); a.splice(clamp(to, 0, a.length), 0, x); return a; };

    /** 🌐 120 la page HTML autonome : rien d'extérieur (CSP), données en JSON (« < » échappé), script écrit ici, sans innerHTML */
    function standaloneHtml({title = '', lang = 'fr', W = 1920, H = 1080, slides = [], labels = {}} = {}) {
        const L = {prev: '‹', next: '›', back: '↩', subs: 'CC', notes: '📝', hint: '← → : diapositives · C : sous-titres', answer: 'Voir la réponse', ...labels};
        const data = JSON.stringify({W, H, L, slides}).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        const css = `*{box-sizing:border-box}html,body{margin:0;height:100%;background:#111;color:#f2f2f2;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Arial,sans-serif}
#v{position:fixed;inset:0 0 56px 0;display:flex;align-items:center;justify-content:center}#st{position:relative;width:min(100vw,calc((100vh - 56px)*${W}/${H}));aspect-ratio:${W}/${H};max-height:calc(100vh - 56px)}
#st img.sl{display:block;width:100%;height:100%;object-fit:contain;background:#000}.ln{position:absolute;cursor:pointer;outline:2px dashed transparent}.ln:hover,.ln:focus{outline-color:#5ec2ff}
#sub{position:absolute;left:5%;right:5%;bottom:4%;text-align:center;font-size:clamp(14px,2.4vw,30px);background:rgba(0,0,0,.72);color:#fff;padding:.3em .6em;white-space:pre-wrap}
#qz{position:absolute;right:3%;top:3%;max-width:46%;background:#fff;color:#111;border:2px solid #000;box-shadow:4px 4px 0 #055dff;padding:12px}#qz button{display:block;width:100%;margin:6px 0 0;text-align:left;font:inherit;padding:6px 8px;border:2px solid #000;background:#f4f4f4;cursor:pointer}
#qz button.ok{background:#c8f0cf}#qz button.no{background:#f7c9c9}#qz .why{margin-top:6px;font-style:italic}
#bar{position:fixed;left:0;right:0;bottom:0;height:56px;display:flex;gap:8px;align-items:center;padding:0 12px;background:#000;border-top:2px solid #333;overflow-x:auto}
#bar button{font:inherit;min-width:44px;height:40px;border:2px solid #fff;background:#111;color:#fff;cursor:pointer}#bar .sp{flex:1}#n{white-space:nowrap}#nt{position:fixed;left:12px;right:12px;bottom:64px;max-height:30vh;overflow:auto;background:#fff;color:#111;border:2px solid #000;padding:12px;white-space:pre-wrap}
@media (max-width:480px){#qz{left:3%;right:3%;max-width:none;top:auto;bottom:18%}#hint{display:none}}`;
        const js = `(function(){"use strict";var D=JSON.parse(document.getElementById("lc-data").textContent),S=D.slides,L=D.L,i=0,hist=[],subs=true,au=null,shown=false;
var st=document.getElementById("st"),n=document.getElementById("n");function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e;}
function go(k,push){if(k<0||k>=S.length)return;if(push){hist.push(i);if(hist.length>200)hist.shift();}i=k;draw();}
function follow(to){if(to==="#next")return go(i+1,true);if(to==="#prev")return go(i-1,true);if(to==="#first")return go(0,true);if(to==="#last")return go(S.length-1,true);if(to==="#back"){if(hist.length){i=hist.pop();draw();}return;}if(typeof to==="number")go(to,true);}
function draw(){var s=S[i];while(st.firstChild)st.removeChild(st.firstChild);var im=el("img","sl");im.alt=s.title||"";im.src=s.img;st.appendChild(im);
(s.links||[]).forEach(function(l){var a=el("button","ln");a.type="button";a.title=l.label||"";a.setAttribute("aria-label",l.label||"");a.style.cssText="left:"+l.x+"%;top:"+l.y+"%;width:"+l.w+"%;height:"+l.h+"%;background:transparent;border:0;padding:0";a.addEventListener("click",function(e){e.stopPropagation();follow(l.to);});st.appendChild(a);});
if(s.sub&&subs){st.appendChild(el("div",null,s.sub)).id="sub";}
if(s.quiz){var q=el("div");q.id="qz";q.appendChild(el("b",null,s.quiz.q));s.quiz.choices.forEach(function(c,k){var b=el("button",null,c);b.type="button";b.addEventListener("click",function(e){e.stopPropagation();q.querySelectorAll("button").forEach(function(x,j){x.className=j===s.quiz.ans?"ok":(x===b?"no":"");});if(s.quiz.why&&!q.querySelector(".why"))q.appendChild(el("div","why",s.quiz.why));});q.appendChild(b);});st.appendChild(q);}
n.textContent=(i+1)+" / "+S.length;document.title=(s.title?s.title+" — ":"")+${JSON.stringify(String(title)).replace(/</g, '\\u003c')};var nt=document.getElementById("nt");if(nt){nt.textContent=s.notes||"";nt.hidden=!shown||!s.notes;}
if(au){au.pause();au=null;}if(s.voice){au=new Audio(s.voice);au.play().catch(function(){});}}
document.getElementById("p").addEventListener("click",function(){go(i-1);});document.getElementById("x").addEventListener("click",function(){go(i+1);});
document.getElementById("b").addEventListener("click",function(){follow("#back");});document.getElementById("c").addEventListener("click",function(){subs=!subs;draw();});
var nb=document.getElementById("nb");if(nb)nb.addEventListener("click",function(){shown=!shown;draw();});
st.addEventListener("click",function(){go(i+1);});
document.addEventListener("keydown",function(e){var k=e.key;if(k==="ArrowRight"||k===" "||k==="PageDown"){go(i+1);e.preventDefault();}else if(k==="ArrowLeft"||k==="PageUp"){go(i-1);e.preventDefault();}else if(k==="Home")go(0);else if(k==="End")go(S.length-1);else if(k==="c"||k==="C"){subs=!subs;draw();}});
draw();})();`;
        const hasNotes = slides.some(s => s.notes);
        return `<!doctype html>\n<html lang="${esc(lang)}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n`
            + `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">\n<meta name="referrer" content="no-referrer">\n`
            + `<title>${esc(title)}</title>\n<style>${css}</style>\n</head>\n<body>\n<div id="v"><div id="st"></div></div>\n${hasNotes ? '<div id="nt" hidden></div>\n' : ''}`
            + `<div id="bar"><button type="button" id="p" aria-label="${esc(L.prev)}">${esc(L.prev)}</button><span id="n"></span><button type="button" id="x" aria-label="${esc(L.next)}">${esc(L.next)}</button><button type="button" id="b" title="${esc(L.back)}">↩</button><button type="button" id="c" title="${esc(L.subs)}">CC</button>${hasNotes ? `<button type="button" id="nb" title="${esc(L.notes)}">📝</button>` : ''}<span class="sp"></span><span id="hint">${esc(L.hint)}</span></div>\n`
            + `<script type="application/json" id="lc-data">${data}</script>\n<script>${js}</script>\n</body>\n</html>\n`;
    }

    /* ═════ ce qui suit a besoin du navigateur ═════ */
    const CSS = `.kn5-dd .kn-ddl{min-width:250px}.kn5-dd .kn-ddl button{display:flex;gap:6px;align-items:center;width:100%;text-align:left}
.kn5-box{border:2px solid var(--ink,#080808);box-shadow:4px 4px 0 var(--blue,#055dff);border-radius:0;padding:12px;background:var(--panel,#fff);color:var(--ink,#080808)}
.kn5-f{display:grid;gap:4px;margin:0 0 10px}.kn5-f>span{font-weight:600;font-size:13px}.kn5-f input,.kn5-f select,.kn5-f textarea{width:100%;min-width:0;box-sizing:border-box;border:2px solid var(--ink,#080808);border-radius:0;padding:6px 8px;font:inherit;background:var(--surface,#fff);color:inherit}
.kn5-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.kn5-row>*{min-width:0}.kn5-list{display:grid;gap:8px;margin:0;padding:0;list-style:none;max-height:46vh;overflow:auto}
.kn5-list li{border:2px solid var(--ink,#080808);padding:8px 10px;border-radius:0;display:grid;gap:4px;min-width:0;overflow-wrap:anywhere}.kn5-list li.is-done{opacity:.6}.kn5-list li.is-done .kn5-ct{text-decoration:line-through}
.kn5-muted{color:var(--muted,#6d6d6d);font-size:12.5px}.kn5-warn{border-left:4px solid #c77700;padding:6px 10px;background:rgba(199,119,0,.08)}
.kn5-lt{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;max-height:62vh;overflow:auto;padding:4px 8px 8px 4px}
.kn5-tile{border:2px solid var(--ink,#080808);border-radius:0;background:var(--panel,#fff);box-shadow:3px 3px 0 var(--blue,#055dff);padding:6px;display:grid;gap:4px;cursor:grab;min-width:0}
.kn5-tile.is-drag{opacity:.45}.kn5-tile.is-over{outline:3px dashed var(--blue,#055dff);outline-offset:2px}.kn5-tile.is-skip .kn5-th{opacity:.45}
.kn5-th{position:relative;overflow:hidden;background:#000;width:100%;aspect-ratio:16/9}.kn5-th>div{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.kn5-tl{display:flex;gap:4px;align-items:center;font-size:12px;min-width:0}.kn5-tl b{flex:0 0 auto}.kn5-tl span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kn5-tl button{min-width:30px}
.kn5-qr{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start}.kn5-qr .kn5-qrimg{width:160px;height:160px;border:2px solid var(--ink,#080808);background:#fff;display:flex;align-items:center;justify-content:center}.kn5-qr .kn5-qrimg svg{width:150px;height:150px}
.kn5-rh{position:absolute;left:12px;top:12px;z-index:30;background:rgba(0,0,0,.78);color:#fff;border:2px solid #fff;padding:8px 12px;font:600 16px/1.3 system-ui,sans-serif;font-variant-numeric:tabular-nums;pointer-events:none}
.kn5-sub{position:absolute;left:6%;right:6%;bottom:5%;z-index:25;text-align:center;font:600 clamp(14px,2.6vw,34px)/1.3 system-ui,sans-serif;padding:.3em .7em;white-space:pre-wrap;pointer-events:none}
.kn5-quiz{position:absolute;right:3%;top:4%;z-index:26;max-width:44%;background:#fff;color:#111;border:2px solid #000;box-shadow:5px 5px 0 #055dff;padding:12px;font:16px/1.35 system-ui,sans-serif}
.kn5-quiz button{display:block;width:100%;margin:6px 0 0;text-align:left;font:inherit;padding:6px 10px;border:2px solid #000;border-radius:0;background:#f4f4f4;color:#111;cursor:pointer}.kn5-quiz button.is-ok{background:#c8f0cf}.kn5-quiz button.is-no{background:#f7c9c9}.kn5-quiz .kn5-why{margin-top:8px;font-style:italic}
.kn-player-layer [data-kn5-link]{cursor:pointer}.kn-player-layer [data-kn5-link]:hover{outline:3px dashed #5ec2ff;outline-offset:2px}
.kn5-tbl{width:100%;border-collapse:collapse;font-size:13px}.kn5-tbl th,.kn5-tbl td{border:1px solid var(--line,#cfcfd4);padding:4px 6px;text-align:left}.kn5-tbl td.n{text-align:right;font-variant-numeric:tabular-nums}
.kn5-hits{max-height:28vh;overflow:auto;font-size:12.5px;margin:0;padding-left:18px}.kn5-hits mark{background:#ffe08a;color:#111}
@media (max-width:480px){.kn5-lt{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}.kn5-quiz{left:3%;right:3%;max-width:none;top:auto;bottom:16%}}
[data-theme="dark"] .kn5-box,[data-theme="dark"] .kn5-tile{border-color:#e6e6e6;background:#1f2228;color:#eee}[data-theme="dark"] .kn5-f input,[data-theme="dark"] .kn5-f select,[data-theme="dark"] .kn5-f textarea,[data-theme="dark"] .kn5-list li{border-color:#e6e6e6;background:#15171b;color:#eee}`;
    const addCss = () => { if (!root.document || document.getElementById('kn5-css')) return; const st = document.createElement('style'); st.id = 'kn5-css'; st.textContent = CSS; document.head.appendChild(st); };
    const roNow = () => !!(root.document && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST));
    const guard = () => { if (roNow()) { toast(i18n('Mode consultation : la présentation ne peut pas être changée.'), 'error'); return false; } return true; };
    const dialog = o => ext.openDialog({eyebrow: i18n('PRÉSENTATION'), ...o});
    const field = (label, html) => `<label class="kn5-f"><span>${esc(i18n(label))}</span>${html}</label>`;
    const V5 = s => { s.v5a = s.v5a && typeof s.v5a === 'object' ? s.v5a : {}; return s.v5a; };
    /** changer la présentation avec un « ↶ Annuler » exact (les diapositives d'avant reviennent) */
    function change(ctl, label, fn) {
        if (!guard()) return false;
        const before = JSON.stringify(ctl.show.slides), cur0 = ctl.cur;
        const r = fn(ctl.show); if (r === false) return false;
        ctl.v5a.commit(); ctl.v5a.paintAll(); paintBadge(ctl);
        const after = JSON.stringify(ctl.show.slides);
        A().undoToast?.(label, {undo: () => { ctl.show.slides = JSON.parse(before); ctl.v5a.commit(); ctl.v5a.goSlide(cur0); ctl.v5a.paintAll(); paintBadge(ctl); },
            redo: () => { ctl.show.slides = JSON.parse(after); ctl.v5a.commit(); ctl.v5a.paintAll(); paintBadge(ctl); }});
        return true;
    }
    const curSlide = ctl => ctl.show.slides[ctl.cur];
    const thumb = (show, s, w) => { const I = ext.keynoteInternals; const W = num(show.w, 1920), H = num(show.h, 1080), k = w / W; return `<div class="kn5-th" style="aspect-ratio:${W}/${H}"><div style="width:${W}px;height:${H}px;transform:scale(${k})">${I?.renderBuilt ? I.renderBuilt(show, s, 'thumb', 'end') : ''}</div></div>`; };

    /* ── la barre : « 🧰 Plus ▾ » ── */
    const ITEMS = [['link', '🔗', 'Lien vers une autre diapositive…'], ['rehearse', '⏱', 'Répéter avec un chronomètre'], ['light', '🗂', 'Table lumineuse (réordonner)…'], ['comments', '💬', 'Commentaires…'],
        ['find', '🔎', 'Rechercher / remplacer…'], ['voice', '🎙', 'Voix off de la diapositive…'], ['subs', '💭', 'Sous-titres…'], ['qr', '▦', 'QR code…'], ['html', '🌐', 'Page HTML autonome…'], ['quiz', '❓', 'Quiz sur la diapositive…']];
    function opened(ctl) {
        addCss();
        const dlg = ctl.dlg, top = dlg?.querySelector('.kn-top'); if (!top || top.querySelector('[data-kn5-dd]')) return;
        const span = document.createElement('span'); span.className = 'kn-grp'; span.dataset.tbg = 'kn-v5a'; span.dataset.tbgLabel = i18n('Plus (liens, répétition, quiz…)');
        span.innerHTML = `<details class="kn-dd kn5-dd" data-kn5-dd data-tb-label="${esc(i18n('🧰 Plus'))}"><summary class="kn-tb" title="${esc(i18n('Liens, répétition, table lumineuse, commentaires, voix off, sous-titres, QR code, page HTML, quiz'))}"><b>🧰</b><span class="kn-tbl">${esc(i18n('Plus'))}</span><span class="kn5-badge" data-kn5-badge></span></summary>`
            + `<div class="kn-ddl">${ITEMS.map(([k, ic, l]) => `<button type="button" data-kn5="${k}">${ic} ${esc(i18n(l))}</button>`).join('')}</div></details>`;
        (top.querySelector('.kn-spacer') || top.lastChild).before(span);
        span.addEventListener('click', e => { const b = e.target.closest('[data-kn5]'); if (!b) return; e.preventDefault(); span.querySelector('details').open = false; run(ctl, b.dataset.kn5); });
        paintBadge(ctl);
    }
    function paintBadge(ctl) { const b = ctl.dlg?.querySelector('[data-kn5-badge]'); if (!b) return; const n = ctl.show.slides.reduce((a, s) => a + (s.v5a?.comments || []).filter(c => !c.done).length, 0); b.textContent = n ? ` 💬${n}` : ''; }
    function run(ctl, k) {
        const fn = {link: linkDialog, rehearse: rehearse, light: lightTable, comments: commentsDialog, find: findDialog, voice: voiceDialog, subs: subsDialog, qr: qrDialog, html: htmlDialog, quiz: quizDialog}[k];
        ctl.v5a.stopEdit(); return fn ? fn(ctl) : null;
    }

    /* ── 112 🔗 liens ── */
    function targetOptions(show, sel) {
        return `<option value="">${esc(i18n('— aucun lien —'))}</option>${TARGETS.map(([v, l]) => `<option value="${v}"${sel === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}<optgroup label="${esc(i18n('Une diapositive'))}">${show.slides.map((s, i) => `<option value="${esc(s.id)}"${sel === s.id ? ' selected' : ''}>${i + 1}. ${esc(slideTitle(s, i))}</option>`).join('')}</optgroup>`;
    }
    function linkDialog(ctl) {
        const s = curSlide(ctl); if (!s) return;
        const objs = (s.objs || []).filter(o => o.t !== 'link'); const selIds = ctl.v5a.sel();
        const rows = objs.map(o => `<div class="kn5-row"><span style="flex:1 1 160px">${esc(objLabel(o))}${selIds.includes(o.id) ? ` <b>(${esc(i18n('choisi'))})</b>` : ''}</span><select data-kn5-lk="${esc(o.id)}" style="flex:1 1 200px" aria-label="${esc(i18n('Où mène cet objet'))}">${targetOptions(ctl.show, linkOf(s, o.id)?.to || '')}</select></div>`).join('');
        dialog({title: i18n('🔗 Liens entre diapositives'), wide: true, submitLabel: i18n('Enregistrer les liens'),
            body: `<p class="kn5-muted">${esc(i18n('Pendant la lecture, un clic sur l’objet mène à la diapositive choisie. « ↩ Retour » ramène là d’où l’on vient (après un lien).'))}</p>`
                + (objs.length ? `<div class="kn5-box">${rows}</div>` : `<p class="kn5-warn">${esc(i18n('Cette diapositive n’a pas encore d’objet : ajoute un texte ou une forme, ou un bouton « ↩ Retour » ci-dessous.'))}</p>`)
                + `<div class="kn5-row" style="margin-top:10px"><button type="button" class="button small secondary" data-kn5-addback>${esc(i18n('＋ Bouton « ↩ Retour »'))}</button><button type="button" class="button small secondary" data-kn5-addmenu>${esc(i18n('＋ Sommaire cliquable (une ligne par diapositive)'))}</button></div>`,
            onOpen: d => {
                d.querySelector('[data-kn5-addback]').addEventListener('click', () => { d.close(); change(ctl, i18n('Bouton « ↩ Retour » ajouté'), () => { const W = num(ctl.show.w, 1920), H = num(ctl.show.h, 1080), o = {id: uid('o'), t: 'text', role: 'body', x: W * .04, y: H * .86, w: W * .16, h: H * .09, size: Math.round(H * .035), html: `<div>${esc(i18n('↩ Retour'))}</div>`, name: i18n('Retour')};
                    s.objs.push(o); const v = V5(s); v.links = [...(v.links || []).filter(l => l.obj !== o.id), {obj: o.id, to: '#back'}]; }); });
                d.querySelector('[data-kn5-addmenu]').addEventListener('click', () => { d.close(); change(ctl, i18n('Sommaire cliquable ajouté'), () => { const W = num(ctl.show.w, 1920), H = num(ctl.show.h, 1080), list = ctl.show.slides.map((x, i) => [x, i]).filter(([x]) => x !== s).slice(0, 12), v = V5(s); v.links = v.links || [];
                    const lh = Math.min(H * .07, (H * .8) / Math.max(1, list.length));
                    list.forEach(([x, i], k) => { const o = {id: uid('o'), t: 'text', role: 'body', x: W * .1, y: H * .12 + k * lh, w: W * .8, h: lh * .9, size: Math.round(lh * .5), html: `<div>${esc(`${i + 1}. ${slideTitle(x, i)}`)}</div>`, name: i18n('Sommaire')}; s.objs.push(o); v.links.push({obj: o.id, to: x.id}); }); }); });
            },
            onSubmit: f => { const pick = [...f.querySelectorAll('[data-kn5-lk]')].map(x => ({obj: x.dataset.kn5Lk, to: x.value})).filter(l => l.to);
                change(ctl, i18n('Liens de la diapositive enregistrés'), () => { const v = V5(s); v.links = pick; if (!pick.length) delete v.links; }); }});
    }

    /* ── 113 ⏱ répéter ── */
    function rehearse(ctl) {
        if (!ctl.show.slides.some(s => !s.skip)) return toast(i18n('Aucune diapositive à montrer (toutes sont sautées ?).'), 'error');
        ctl.v5a.play(0, {rehearse: true, onRehearsed: times => rehearsalResult(ctl, times)});
    }
    function rehearsalResult(ctl, times) {
        const ids = Object.keys(times); if (!ids.length) return;
        const show = ctl.show, total = ids.reduce((a, k) => a + times[k], 0);
        const rows = show.slides.map((s, i) => [s, i]).filter(([s]) => times[s.id] != null).map(([s, i]) => `<tr><td>${i + 1}</td><td>${esc(slideTitle(s, i))}</td><td class="n">${fmt(times[s.id])}</td><td class="n">${s.v5a?.rt ? fmt(s.v5a.rt) : '—'}</td><td class="n">${fmt(s.dur)}</td></tr>`).join('');
        dialog({title: i18n('⏱ Répétition terminée'), wide: true, submitLabel: i18n('Enregistrer ces temps'),
            body: `<p><b>${esc(i18n('Total : {t}', {t: fmt(total)}))}</b> · ${esc(i18n('{n} diapositives vues', {n: ids.length}))}</p><div style="overflow:auto"><table class="kn5-tbl"><thead><tr><th>n°</th><th>${esc(i18n('Diapositive'))}</th><th>${esc(i18n('Cette fois'))}</th><th>${esc(i18n('La fois d’avant'))}</th><th>${esc(i18n('Durée de lecture'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`
                + `<label class="checkbox-line" style="margin-top:10px"><input type="checkbox" name="asdur"${pref().rtAsDur ? ' checked' : ''}> ${esc(i18n('Mettre aussi ces temps comme durées de lecture (diaporama automatique, vidéo, sous-titres)'))}</label>`,
            onSubmit: f => { const asDur = f.elements.asdur.checked; savePref({rtAsDur: asDur});
                change(ctl, i18n('Temps de la répétition gardés'), sh => { sh.slides.forEach(s => { if (times[s.id] == null) return; V5(s).rt = Math.round(times[s.id] * 10) / 10; if (asDur) s.dur = clamp(Math.round(times[s.id]), 1, 600); }); }); }});
    }

    /* ── 114 🗂 table lumineuse ── */
    function lightTable(ctl) {
        let dragFrom = -1;
        const paint = d => { const box = d.querySelector('[data-kn5-lt]'), show = ctl.show; box.innerHTML = show.slides.map((s, i) => `<div class="kn5-tile${s.skip ? ' is-skip' : ''}${i === ctl.cur ? ' is-cur' : ''}" draggable="true" data-kn5-t="${i}" tabindex="0" aria-label="${esc(`${i + 1}. ${slideTitle(s, i)}`)}">${thumb(show, s, 170)}
            <div class="kn5-tl"><b>${i + 1}</b><span title="${esc(slideTitle(s, i))}">${esc(slideTitle(s, i))}</span></div>
            <div class="kn5-tl"><button type="button" class="icon-button small" data-kn5-mv="-1" title="${esc(i18n('Avancer d’une place'))}" aria-label="${esc(i18n('Avancer d’une place'))}">◀</button><span class="kn5-muted">${s.v5a?.rt ? `⏱ ${fmt(s.v5a.rt)}` : `${fmt(s.dur)}`}${(s.v5a?.comments || []).length ? ` · 💬${s.v5a.comments.length}` : ''}${s.skip ? ` · ${esc(i18n('sautée'))}` : ''}</span><button type="button" class="icon-button small" data-kn5-mv="1" title="${esc(i18n('Reculer d’une place'))}" aria-label="${esc(i18n('Reculer d’une place'))}">▶</button></div></div>`).join('');
            // vignettes à la taille de la case
            box.querySelectorAll('.kn5-th').forEach(th => { const inner = th.firstElementChild; const k = th.clientWidth / num(ctl.show.w, 1920); if (k > 0) inner.style.transform = `scale(${k})`; });
            const tot = ctl.show.slides.reduce((a, s) => a + (s.skip ? 0 : num(s.v5a?.rt) || num(s.dur, 5)), 0); d.querySelector('[data-kn5-ltinfo]').textContent = i18n('{n} diapositives · environ {t}', {n: ctl.show.slides.length, t: fmt(tot)}); };
        const moveTo = (d, from, to) => { if (from === to || to < 0 || to >= ctl.show.slides.length) return; change(ctl, i18n('Diapositive déplacée ({a} → {b})', {a: from + 1, b: to + 1}), sh => { sh.slides = moveItem(sh.slides, from, to); }) && (ctl.v5a.goSlide(to), paint(d), d.querySelector(`[data-kn5-t="${to}"]`)?.focus()); };
        dialog({title: i18n('🗂 Table lumineuse'), wide: true, submitLabel: i18n('Fermer'),
            body: `<p class="kn5-muted">${esc(i18n('Glisse une diapositive pour la changer de place (ou ◀ ▶, ou les flèches du clavier). Double-clic : l’ouvrir.'))} <span data-kn5-ltinfo></span></p><div class="kn5-lt" data-kn5-lt></div>
                <div class="kn5-row" style="margin-top:10px"><button type="button" class="button small secondary" data-kn5-ltlayout>${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button></div>`,
            onOpen: d => {
                d.classList.add('kn5-ltdlg'); paint(d); const box = d.querySelector('[data-kn5-lt]');
                box.addEventListener('dragstart', e => { const t = e.target.closest('[data-kn5-t]'); if (!t || roNow()) { e.preventDefault(); return; } dragFrom = Number(t.dataset.kn5T); t.classList.add('is-drag'); try { e.dataTransfer.setData('text/plain', String(dragFrom)); e.dataTransfer.effectAllowed = 'move'; } catch (_) {} });
                box.addEventListener('dragover', e => { const t = e.target.closest('[data-kn5-t]'); if (!t || dragFrom < 0) return; e.preventDefault(); box.querySelectorAll('.is-over').forEach(x => x.classList.remove('is-over')); t.classList.add('is-over'); });
                box.addEventListener('dragend', () => { box.querySelectorAll('.is-over, .is-drag').forEach(x => x.classList.remove('is-over', 'is-drag')); dragFrom = -1; });
                box.addEventListener('drop', e => { const t = e.target.closest('[data-kn5-t]'); if (!t || dragFrom < 0) return; e.preventDefault(); const to = Number(t.dataset.kn5T), from = dragFrom; dragFrom = -1; moveTo(d, from, to); });
                box.addEventListener('click', e => { const b = e.target.closest('[data-kn5-mv]'); if (!b) return; const i = Number(b.closest('[data-kn5-t]').dataset.kn5T); moveTo(d, i, i + Number(b.dataset.kn5Mv)); });
                box.addEventListener('dblclick', e => { const t = e.target.closest('[data-kn5-t]'); if (!t) return; ctl.v5a.goSlide(Number(t.dataset.kn5T)); d.close(); });
                box.addEventListener('keydown', e => { const t = e.target.closest('[data-kn5-t]'); if (!t) return; const i = Number(t.dataset.kn5T); if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); moveTo(d, i, i - 1); } else if (e.key === 'ArrowRight' && e.altKey) { e.preventDefault(); moveTo(d, i, i + 1); } else if (e.key === 'Enter') { ctl.v5a.goSlide(i); d.close(); } });
                d.querySelector('[data-kn5-ltlayout]').addEventListener('click', () => toLayoutBoard(ctl));
            }, onSubmit: () => true});
    }
    /** 📐 la planche de la table lumineuse dans l'atelier de mise en page : une image par diapositive, son titre en dessous */
    async function toLayoutBoard(ctl) {
        const K = ext.layoutKit, I = ext.keynoteInternals; if (!K?.openEditor || !I?.slideCanvas) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const show = ctl.show, th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size), name = ctl.name || i18n('Présentation'); doc.title = name; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0), cols = 3, gap = 4, list = show.slides.slice(0, 24);
        const w = (b.w - gap * (cols - 1)) / cols, ratio = num(show.h, 1080) / num(show.w, 1920), h = w * ratio;
        pg.items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 14, html: `<p data-ps="ps-chapter">${esc(name)}</p>`, name: i18n('Titre')}));
        for (let i = 0; i < list.length; i++) { const c = await I.slideCanvas(show, list[i], Math.min(1, 480 / num(show.w, 1920))), x = b.x + (i % cols) * (w + gap), y = b.y + 18 + Math.floor(i / cols) * (h + 10);
            pg.items.push(K.shapeItem('frame', {x, y, w, h, src: c.toDataURL('image/jpeg', .85), fit: 'fit', fill: 'none', stroke: {c: '#000000', w: .3}, name: slideTitle(list[i], i)}));
            pg.items.push(K.textItem({x, y: y + h + 1, w, h: 6, html: `<p data-ps="ps-caption">${esc(`${i + 1}. ${slideTitle(list[i], i)}`)}</p>`, name: i18n('Légende')})); }
        Promise.resolve(K.openEditor({id: 0, name: String(name).slice(0, 160), doc})).catch(e => toast(e.message, 'error'));
    }

    /* ── 115 💬 commentaires ── */
    function commentsDialog(ctl) {
        const P = pref(); let all = false;
        const paint = d => { const box = d.querySelector('[data-kn5-cl]'), show = ctl.show, list = [];
            show.slides.forEach((s, i) => { if (!all && i !== ctl.cur) return; (s.v5a?.comments || []).forEach(c => list.push([s, i, c])); });
            box.innerHTML = list.length ? list.map(([s, i, c]) => `<li class="${c.done ? 'is-done' : ''}" data-kn5-c="${esc(c.id)}" data-kn5-cs="${i}"><span class="kn5-muted">${all ? `${i + 1}. ${esc(slideTitle(s, i))} · ` : ''}${c.obj ? `${esc(objLabel((s.objs || []).find(o => o.id === c.obj) || {t: 'text'}))} · ` : ''}${esc(c.by || i18n('moi'))}${c.at ? ` · ${esc(new Date(c.at).toLocaleString(root.LCNDA_I18N?.locale?.() || 'fr-FR'))}` : ''}</span><span class="kn5-ct">${esc(c.text)}</span>
                <span class="kn5-row" style="margin:0"><label class="checkbox-line"><input type="checkbox" data-kn5-cdone${c.done ? ' checked' : ''}> ${esc(i18n('Fait'))}</label>${all ? `<button type="button" class="link-button" data-kn5-cgo>${esc(i18n('Aller à la diapositive'))}</button>` : ''}<button type="button" class="link-button" data-kn5-cdel>🗑 ${esc(i18n('Supprimer'))}</button></span></li>`).join('')
                : `<li class="kn5-muted">${esc(all ? i18n('Aucun commentaire dans la présentation.') : i18n('Aucun commentaire sur cette diapositive.'))}</li>`; };
        const selObj = ctl.v5a.sel()[0] || '';
        dialog({title: i18n('💬 Commentaires'), wide: true, submitLabel: i18n('＋ Ajouter le commentaire'),
            body: `<div class="kn5-row"><label class="checkbox-line"><input type="checkbox" data-kn5-call> ${esc(i18n('Toutes les diapositives'))}</label></div><ul class="kn5-list" data-kn5-cl></ul>
                <div class="kn5-box" style="margin-top:12px">${field('Nouveau commentaire', `<textarea name="text" rows="3" maxlength="2000" placeholder="${esc(i18n('Ce qu’il faudrait revoir sur cette diapositive…'))}"></textarea>`)}
                <div class="kn5-row">${field('Ton nom (facultatif)', `<input name="by" maxlength="80" value="${esc(P.author || '')}">`)}${selObj ? `<label class="checkbox-line"><input type="checkbox" name="onobj" checked> ${esc(i18n('Sur l’objet choisi'))}</label>` : ''}</div></div>`,
            onOpen: d => { paint(d);
                d.querySelector('[data-kn5-call]').addEventListener('change', e => { all = e.target.checked; paint(d); });
                d.querySelector('[data-kn5-cl]').addEventListener('change', e => { const li = e.target.closest('[data-kn5-c]'); if (!li || !e.target.matches('[data-kn5-cdone]')) return; const s = ctl.show.slides[Number(li.dataset.kn5Cs)]; const c = s?.v5a?.comments?.find(x => x.id === li.dataset.kn5C); if (!c) return;
                    const val = e.target.checked; if (!change(ctl, val ? i18n('Commentaire marqué fait') : i18n('Commentaire à refaire'), () => { c.done = val; })) e.target.checked = !val; paint(d); });
                d.querySelector('[data-kn5-cl]').addEventListener('click', e => { const li = e.target.closest('[data-kn5-c]'); if (!li) return; const i = Number(li.dataset.kn5Cs), s = ctl.show.slides[i];
                    if (e.target.closest('[data-kn5-cgo]')) { ctl.v5a.goSlide(i); all = false; d.querySelector('[data-kn5-call]').checked = false; paint(d); return; }
                    if (e.target.closest('[data-kn5-cdel]')) { change(ctl, i18n('Commentaire supprimé'), () => { s.v5a.comments = s.v5a.comments.filter(x => x.id !== li.dataset.kn5C); if (!s.v5a.comments.length) delete s.v5a.comments; }); paint(d); } });
            },
            onSubmit: f => { const text = f.elements.text.value.trim(); if (!text) { UI().fail?.(f.elements.text, i18n('⛔ Écris le commentaire.')); return false; }
                const by = f.elements.by.value.trim().slice(0, 80); savePref({author: by}); const s = curSlide(ctl), obj = f.elements.onobj?.checked ? selObj : '';
                change(ctl, i18n('Commentaire ajouté'), () => { const v = V5(s); v.comments = [...(v.comments || []), {id: uid('c'), text: text.slice(0, 2000), by, at: new Date().toISOString().slice(0, 19) + 'Z', done: false, ...(obj ? {obj} : {})}].slice(-200); });
                f.elements.text.value = ''; paint(f.closest('dialog')); return false; }});
    }

    /* ── 116 🔎 rechercher / remplacer ── */
    /** remplacer dans le HTML d'un texte : seulement dans les morceaux de texte (les balises ne bougent pas) */
    function replaceHtml(html, re, rep) {
        if (!root.document) return html; const tpl = document.createElement('template'); tpl.innerHTML = String(html || '');
        const w = document.createTreeWalker(tpl.content, NodeFilter.SHOW_TEXT); const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
        nodes.forEach(n => { n.nodeValue = replaceIn(n.nodeValue, re, rep); });
        const out = tpl.innerHTML; return ext.keynoteInternals?.cleanHtml ? ext.keynoteInternals.cleanHtml(out) : out;
    }
    const htmlText = html => { if (!root.document) return plainOf(html); const tpl = document.createElement('template'); tpl.innerHTML = String(html || ''); return tpl.content.textContent || ''; };
    /** chaque endroit où le mot paraît : [{i, where, n, text}] */
    function scan(show, re, {notes = false, subs = false} = {}) {
        const hits = [];
        show.slides.forEach((s, i) => {
            (s.objs || []).forEach(o => {
                if (o.t === 'text' && o.html) { const t = htmlText(o.html), n = countIn(t, re); if (n) hits.push({i, where: objLabel(o), n, text: t}); }
                if (o.t === 'shape' && o.text) { const n = countIn(o.text, re); if (n) hits.push({i, where: objLabel(o), n, text: o.text}); }
                if (o.t === 'table' && Array.isArray(o.rows)) { const t = o.rows.flat().join(' · '), n = countIn(t, re); if (n) hits.push({i, where: objLabel(o), n, text: t}); }
                if (o.caption) { const n = countIn(o.caption, re); if (n) hits.push({i, where: objLabel(o), n, text: o.caption}); }
            });
            if (notes && s.notes) { const n = countIn(s.notes, re); if (n) hits.push({i, where: i18n('Notes de l’orateur'), n, text: s.notes}); }
            if (subs && s.v5a?.sub) { const n = countIn(s.v5a.sub, re); if (n) hits.push({i, where: i18n('Sous-titre'), n, text: s.v5a.sub}); }
        });
        return hits;
    }
    function replaceAll(show, re, rep, {notes = false, subs = false} = {}) {
        let n = 0;
        show.slides.forEach(s => {
            (s.objs || []).forEach(o => {
                if (o.t === 'text' && o.html && countIn(htmlText(o.html), re)) { n += countIn(htmlText(o.html), re); o.html = replaceHtml(o.html, re, rep); }
                if (o.t === 'shape' && o.text && countIn(o.text, re)) { n += countIn(o.text, re); o.text = replaceIn(o.text, re, rep).slice(0, 4000); }
                if (o.t === 'table' && Array.isArray(o.rows)) o.rows = o.rows.map(r => r.map(c => { const k = countIn(c, re); if (k) { n += k; return replaceIn(c, re, rep).slice(0, 600); } return c; }));
                if (o.caption && countIn(o.caption, re)) { n += countIn(o.caption, re); o.caption = replaceIn(o.caption, re, rep).slice(0, 300); }
            });
            if (notes && s.notes && countIn(s.notes, re)) { n += countIn(s.notes, re); s.notes = replaceIn(s.notes, re, rep); }
            if (subs && s.v5a?.sub && countIn(s.v5a.sub, re)) { n += countIn(s.v5a.sub, re); s.v5a.sub = replaceIn(s.v5a.sub, re, rep).slice(0, 2000); }
        });
        return n;
    }
    function findDialog(ctl) {
        const P = pref();
        const opts = f => ({cs: f.elements.cs.checked, word: f.elements.word.checked, notes: f.elements.notes.checked, subs: f.elements.subs.checked});
        const hl = (t, re) => { const s = String(t).slice(0, 400); let out = '', last = 0; s.replace(re, (m, ...a) => { const at = a[a.length - 2]; out += esc(s.slice(last, at)) + `<mark>${esc(m)}</mark>`; last = at + m.length; return m; }); return out + esc(s.slice(last)); };
        const paint = f => { const o = opts(f), re = findRe(f.elements.find.value, o), out = f.querySelector('[data-kn5-hits]'), info = f.querySelector('[data-kn5-hinfo]');
            if (!re) { out.innerHTML = ''; info.textContent = f.elements.find.value.length > 200 ? i18n('200 caractères au plus.') : ''; return; }
            const hits = scan(ctl.show, re, o), n = hits.reduce((a, h) => a + h.n, 0), sl = new Set(hits.map(h => h.i)).size;
            info.textContent = n ? i18n('{n} trouvés sur {s} diapositives', {n, s: sl}) : i18n('Rien trouvé.');
            out.innerHTML = hits.slice(0, 80).map(h => `<li><button type="button" class="link-button" data-kn5-hgo="${h.i}">${h.i + 1}. ${esc(slideTitle(ctl.show.slides[h.i], h.i))}</button> · ${esc(h.where)} : ${hl(h.text, new RegExp(re.source, re.flags))}</li>`).join(''); };
        dialog({title: i18n('🔍 Rechercher / remplacer'), wide: true, submitLabel: i18n('Remplacer partout'),
            body: `<div class="kn5-row">${field('Rechercher', `<input name="find" maxlength="200" autocomplete="off" value="${esc(P.find || '')}">`)}${field('Remplacer par', `<input name="rep" maxlength="400" autocomplete="off" value="${esc(P.rep || '')}">`)}</div>
                <div class="kn5-row"><label class="checkbox-line"><input type="checkbox" name="cs"${P.cs ? ' checked' : ''}> ${esc(i18n('Majuscules exactes'))}</label><label class="checkbox-line"><input type="checkbox" name="word"${P.word ? ' checked' : ''}> ${esc(i18n('Mot entier'))}</label><label class="checkbox-line"><input type="checkbox" name="notes"${P.notesToo ? ' checked' : ''}> ${esc(i18n('Aussi les notes de l’orateur'))}</label><label class="checkbox-line"><input type="checkbox" name="subs"${P.subsToo !== false ? ' checked' : ''}> ${esc(i18n('Aussi les sous-titres'))}</label></div>
                <p class="kn5-muted" data-kn5-hinfo aria-live="polite"></p><ul class="kn5-hits" data-kn5-hits></ul>`,
            onOpen: d => { const f = d.querySelector('form'); paint(f); f.addEventListener('input', () => paint(f)); f.addEventListener('change', () => paint(f)); setTimeout(() => f.elements.find.focus(), 30);
                f.querySelector('[data-kn5-hits]').addEventListener('click', e => { const b = e.target.closest('[data-kn5-hgo]'); if (b) ctl.v5a.goSlide(Number(b.dataset.kn5Hgo)); }); },
            onSubmit: f => { const o = opts(f), re = findRe(f.elements.find.value, o); if (!re) { UI().fail?.(f.elements.find, i18n('⛔ Écris ce qu’il faut chercher.')); return false; }
                savePref({find: f.elements.find.value, rep: f.elements.rep.value, cs: o.cs, word: o.word, notesToo: o.notes, subsToo: o.subs});
                const n = scan(ctl.show, re, o).reduce((x, h) => x + h.n, 0); if (!n) { toast(i18n('Rien trouvé.')); return false; }
                if (!change(ctl, i18n('{n} remplacements', {n}), sh => { replaceAll(sh, re, f.elements.rep.value, o); })) return false;
                }});
    }

    /* ── 117 🎙 voix off ── */
    async function uploadBlob(blob, filename, title) {
        const fd = new FormData(); fd.append('file', blob, filename); fd.append('kind', 'audio'); fd.append('title', String(title).slice(0, 280)); fd.append('csrf', A().state.csrf);
        const r = await fetch('api.php?action=retouch_media', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf}}), j = await r.json().catch(() => ({}));
        if (!r.ok || j.error) throw new Error(j.error || i18n('Envoi impossible.'));
        return {media_id: Number(j.result.media_id), filename: j.result.filename};
    }
    const audioDur = url => new Promise(res => { const a = new Audio(); a.preload = 'metadata'; a.onloadedmetadata = () => res(Number.isFinite(a.duration) ? a.duration : 0); a.onerror = () => res(0); a.src = url; setTimeout(() => res(0), 4000); });
    function voiceDialog(ctl) {
        const s = curSlide(ctl); if (!s) return; let rec = null, chunks = [], stream = null, t0 = 0, tick = 0;
        const stop = () => { clearInterval(tick); try { rec?.state === 'recording' && rec.stop(); } catch (_) {} stream?.getTracks().forEach(t => t.stop()); stream = null; };
        const paint = d => { const v = s.v5a?.voice, box = d.querySelector('[data-kn5-vnow]');
            box.innerHTML = v ? `<audio controls src="${esc(mediaUrl(v.filename))}" style="width:100%"></audio><div class="kn5-row"><button type="button" class="button small secondary" data-kn5-vfit>${esc(i18n('⇥ Durée de la diapositive = la voix'))}</button><button type="button" class="button small secondary danger" data-kn5-vdel>${esc(i18n('× Retirer la voix'))}</button></div>`
                : `<p class="kn5-muted">${esc(i18n('Pas encore de voix sur cette diapositive.'))}</p>`; };
        dialog({title: i18n('🎙 Voix off — diapositive {n}', {n: ctl.cur + 1}), wide: true, submitLabel: i18n('Fermer'),
            body: `<p class="kn5-muted">${esc(i18n('La voix est enregistrée sur cet ordinateur (dans tes médias) : rien ne part sur Internet. Elle se lit quand la diapositive s’affiche.'))}</p><div class="kn5-box" data-kn5-vnow></div>
                <div class="kn5-row" style="margin-top:12px"><button type="button" class="button small" data-kn5-rec>${esc(i18n('🎙 Enregistrer ma voix'))}</button><span class="kn5-muted" data-kn5-rt aria-live="polite"></span><button type="button" class="button small secondary" data-kn5-vpick>${esc(i18n('🔊 Un son des médias…'))}</button></div>`,
            onOpen: d => { paint(d);
                d.addEventListener('close', stop);
                d.addEventListener('click', async e => {
                    if (e.target.closest('[data-kn5-vdel]')) { change(ctl, i18n('Voix off retirée'), () => { delete s.v5a.voice; }); paint(d); return; }
                    if (e.target.closest('[data-kn5-vfit]')) { const dur = num(s.v5a?.voice?.dur) || await audioDur(mediaUrl(s.v5a.voice.filename)); if (dur) { change(ctl, i18n('Durée réglée sur la voix'), () => { s.dur = clamp(Math.ceil(dur + .8), 1, 600); }); } return; }
                    if (e.target.closest('[data-kn5-vpick]')) { if (!guard()) return; const P = root.LCNDA_PICKER; if (!P?.openMediaPicker) return toast(i18n('La fenêtre des médias n’est pas encore prête. Réessaie dans un instant.'), 'error');
                        const r = await P.openMediaPicker({types: ['audio'], multiple: false, eyebrow: i18n('PRÉSENTATION'), title: i18n('Une voix, un son')}); const m = Array.isArray(r) ? r[0] : r; if (!m?.filename || !fileOk(m.filename)) return;
                        const dur = await audioDur(mediaUrl(m.filename)); change(ctl, i18n('Voix off posée'), () => { V5(s).voice = {media_id: Number(m.id) || 0, filename: m.filename, dur: Math.round(dur * 10) / 10}; }); paint(d); return; }
                    const rb = e.target.closest('[data-kn5-rec]'); if (!rb) return;
                    if (rec && rec.state === 'recording') { stop(); return; }
                    if (!guard()) return;
                    if (!navigator.mediaDevices?.getUserMedia || !root.MediaRecorder) return toast(i18n('Ce navigateur ne peut pas enregistrer le micro.'), 'error');
                    try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { return toast(i18n('Le micro n’est pas accessible (autorise-le pour cette page).'), 'error'); }
                    chunks = []; try { rec = new MediaRecorder(stream); } catch (_) { stop(); rec = null; return toast(i18n('Ce navigateur ne peut pas enregistrer le micro.'), 'error'); }
                    rec.ondataavailable = ev => { if (ev.data?.size) chunks.push(ev.data); };
                    rec.onstop = async () => { rb.textContent = i18n('🎙 Enregistrer ma voix'); rb.classList.remove('danger'); const sec = (Date.now() - t0) / 1000; const blob = new Blob(chunks, {type: rec.mimeType || 'audio/webm'}); if (!blob.size) return;
                        d.querySelector('[data-kn5-rt]').textContent = i18n('J’enregistre le son dans les médias…');
                        try { const m = await uploadBlob(blob, 'voix-off.webm', i18n('Voix off — {name} — diapositive {n}', {name: ctl.name || i18n('Présentation'), n: ctl.cur + 1}));
                            change(ctl, i18n('Voix off enregistrée'), () => { V5(s).voice = {media_id: m.media_id, filename: m.filename, dur: Math.round(sec * 10) / 10}; if (sec + 1 > num(s.dur, 5)) s.dur = clamp(Math.ceil(sec + 1), 1, 600); });
                            d.querySelector('[data-kn5-rt]').textContent = ''; if (d.isConnected) paint(d); }
                        catch (er) { d.querySelector('[data-kn5-rt]').textContent = ''; toast(er.message, 'error'); } };
                    rec.start(250); t0 = Date.now(); rb.textContent = i18n('⏹ Arrêter'); rb.classList.add('danger');
                    tick = setInterval(() => { const sec = (Date.now() - t0) / 1000; d.querySelector('[data-kn5-rt]').textContent = `⏺ ${fmt(sec)}`; if (sec >= REC_MAX_S) stop(); }, 250);
                });
            }, onSubmit: () => { stop(); return true; }});
    }

    /* ── 118 💭 sous-titres ── */
    function subsDialog(ctl) {
        const P = pref();
        const rows = ctl.show.slides.map((s, i) => `<div class="kn5-f" style="margin:0 0 8px"><span>${i + 1}. ${esc(slideTitle(s, i))}${s.skip ? ` (${esc(i18n('sautée'))})` : ''}</span><textarea rows="2" maxlength="2000" data-kn5-sub="${i}">${esc(s.v5a?.sub || '')}</textarea></div>`).join('');
        const fg = UI().colorField ? UI().colorField({name: 'fg', value: hex(P.subFg, '#ffffff')}) : null, bg = UI().colorField ? UI().colorField({name: 'bg', value: hex(P.subBg, '#000000')}) : null;
        dialog({title: i18n('💭 Sous-titres'), wide: true, submitLabel: i18n('Enregistrer les sous-titres'),
            body: `<p class="kn5-muted">${esc(i18n('Le texte s’affiche en bas pendant la lecture (touche C pour les cacher). L’export .vtt suit la durée de chaque diapositive, ou les temps de la dernière répétition.'))}</p>
                <div class="kn5-row"><label class="checkbox-line"><input type="checkbox" name="on"${P.subsOn !== false ? ' checked' : ''}> ${esc(i18n('Montrer les sous-titres à la lecture'))}</label><span class="kn5-f" style="margin:0"><span>${esc(i18n('Texte'))}</span><span data-kn5-fg></span></span><span class="kn5-f" style="margin:0"><span>${esc(i18n('Fond'))}</span><span data-kn5-bg></span></span></div>
                <div style="max-height:44vh;overflow:auto;padding-right:4px">${rows}</div>
                <div class="kn5-row"><label class="checkbox-line"><input type="checkbox" name="rt"${P.vttRt ? ' checked' : ''}> ${esc(i18n('Temps de la dernière répétition'))}</label><button type="button" class="button small secondary" data-kn5-vtt>${esc(i18n('⤓ Exporter en .vtt'))}</button><button type="button" class="link-button" data-kn5-fromnotes>${esc(i18n('Reprendre les notes de l’orateur là où c’est vide'))}</button></div>`,
            onOpen: d => { if (fg) d.querySelector('[data-kn5-fg]').appendChild(fg); if (bg) d.querySelector('[data-kn5-bg]').appendChild(bg);
                d.querySelector('[data-kn5-fromnotes]').addEventListener('click', () => { d.querySelectorAll('[data-kn5-sub]').forEach(t => { const s = ctl.show.slides[Number(t.dataset.kn5Sub)]; if (!t.value.trim() && s?.notes) t.value = s.notes.slice(0, 2000); }); });
                d.querySelector('[data-kn5-vtt]').addEventListener('click', () => { const tmp = ctl.show.slides.map((s, i) => ({...s, v5a: {...(s.v5a || {}), sub: d.querySelector(`[data-kn5-sub="${i}"]`)?.value || ''}}));
                    const txt = buildVtt(tmp, {rehearsal: d.querySelector('[name=rt]').checked}); savePref({vttRt: d.querySelector('[name=rt]').checked});
                    if (!/-->/.test(txt)) return toast(i18n('Aucun sous-titre écrit pour l’instant.'), 'error');
                    download(new Blob([txt], {type: 'text/vtt'}), `${safeName(ctl.name)}.vtt`); toast(i18n('Sous-titres exportés (.vtt).'), 'success'); }); },
            onSubmit: f => { savePref({subsOn: f.elements.on.checked, subFg: hex(f.elements.fg?.value, '#ffffff'), subBg: hex(f.elements.bg?.value, '#000000')});
                const vals = [...f.querySelectorAll('[data-kn5-sub]')].map(t => [Number(t.dataset.kn5Sub), t.value.trim().slice(0, 2000)]);
                change(ctl, i18n('Sous-titres enregistrés'), sh => { vals.forEach(([i, v]) => { const s = sh.slides[i]; if (!s) return; if (v) V5(s).sub = v; else if (s.v5a) delete s.v5a.sub; }); }); }});
    }
    const safeName = n => (A().safeExportFilename ? A().safeExportFilename(n || 'presentation', 'presentation') : 'presentation');
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };

    /* ── 119 ▦ QR code ── */
    function qrCanvas(text, px = 8, quiet = 4, dark = '#000000', light = '#ffffff') {
        const q = ext.qr.encode(text), n = q.size + quiet * 2, c = document.createElement('canvas'); c.width = c.height = n * px; const g = c.getContext('2d');
        g.fillStyle = light; g.fillRect(0, 0, c.width, c.height); g.fillStyle = dark; q.modules.forEach((row, y) => row.forEach((on, x) => { if (on) g.fillRect((x + quiet) * px, (y + quiet) * px, px, px); })); return c;
    }
    function qrDialog(ctl) {
        if (!ext.qr?.encode) return toast(i18n('Le QR code n’est pas chargé.'), 'error');
        const P = pref();
        const dark = UI().colorField ? UI().colorField({name: 'dark', value: hex(P.qrDark, '#000000')}) : null;
        const prev = d => { const u = d.querySelector('[name=url]').value.trim(), box = d.querySelector('[data-kn5-qrimg]'), info = d.querySelector('[data-kn5-qrinfo]');
            if (!u) { box.innerHTML = ''; info.textContent = ''; return; }
            if (!urlOk(u)) { box.innerHTML = '⛔'; info.textContent = i18n('Seulement une adresse http:// ou https://, de 200 octets au plus.'); return; }
            try { box.innerHTML = ext.qr.svg(u, {quiet: 2, dark: hex(d.querySelector('[name=dark]')?.value, '#000000')}).svg; info.textContent = i18n('{n} octets', {n: new TextEncoder().encode(u).length}); } catch (e) { box.innerHTML = '⛔'; info.textContent = e.message; } };
        dialog({title: i18n('▦ QR code sur la diapositive'), wide: true, submitLabel: i18n('Poser le QR code'),
            body: `<div class="kn5-qr"><div class="kn5-qrimg" data-kn5-qrimg></div><div style="flex:1 1 220px;min-width:0">${field('Adresse (http ou https)', `<input name="url" maxlength="400" inputmode="url" autocomplete="off" placeholder="https://" value="${esc(P.qrUrl || '')}">`)}
                <p class="kn5-muted" data-kn5-qrinfo aria-live="polite"></p><span class="kn5-f"><span>${esc(i18n('Couleur'))}</span><span data-kn5-qrdark></span></span>${field('Légende sous le code (facultatif)', `<input name="cap" maxlength="120" value="${esc(P.qrCap || '')}">`)}
                <button type="button" class="button small secondary" data-kn5-qrlay>${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button></div></div>`,
            onOpen: d => { if (dark) d.querySelector('[data-kn5-qrdark]').appendChild(dark); prev(d); d.addEventListener('input', () => prev(d)); d.addEventListener('change', () => prev(d));
                d.querySelector('[data-kn5-qrlay]').addEventListener('click', () => { const u = d.querySelector('[name=url]').value.trim(); if (!urlOk(u)) return UI().fail?.(d.querySelector('[name=url]'), i18n('⛔ Une adresse http:// ou https://, de 200 octets au plus.')); qrToLayout(u, d.querySelector('[name=cap]').value.trim()); }); },
            onSubmit: f => { const u = f.elements.url.value.trim(); if (!urlOk(u)) { UI().fail?.(f.elements.url, i18n('⛔ Une adresse http:// ou https://, de 200 octets au plus.')); return false; }
                const col = hex(f.elements.dark?.value, '#000000'), cap = f.elements.cap.value.trim().slice(0, 120); savePref({qrUrl: u, qrDark: col, qrCap: cap});
                const src = qrCanvas(u, 8, 4, col).toDataURL('image/png'), W = num(ctl.show.w, 1920), H = num(ctl.show.h, 1080), side = Math.round(H * .3);
                change(ctl, i18n('QR code posé'), () => { const s = curSlide(ctl); s.objs.push({id: uid('o'), t: 'image', x: W - side - W * .04, y: H - side - H * .1, w: side, h: side, fit: 'contain', src, name: i18n('QR code'), caption: u.slice(0, 300)});
                    if (cap) s.objs.push({id: uid('o'), t: 'text', role: 'caption', x: W - side - W * .06, y: H - H * .1, w: side + W * .04, h: H * .07, size: Math.round(H * .026), align: 'center', html: `<div>${esc(cap)}</div>`, name: i18n('Légende du QR code')}); }); }});
    }
    function qrToLayout(url, cap) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = cap || 'QR'; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0), side = Math.min(b.w, b.h) * .6;
        pg.items.push(K.shapeItem('frame', {x: b.x + (b.w - side) / 2, y: b.y + 20, w: side, h: side, src: qrCanvas(url, 10).toDataURL('image/png'), fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('QR code')}));
        pg.items.push(K.textItem({x: b.x, y: b.y + 26 + side, w: b.w, h: 16, html: `${cap ? `<p data-ps="ps-subtitle">${esc(cap)}</p>` : ''}<p data-ps="ps-caption">${esc(url)}</p>`, name: i18n('Légende')}));
        Promise.resolve(K.openEditor({id: 0, name: String(cap || 'QR code').slice(0, 160), doc})).catch(e => toast(e.message, 'error'));
    }

    /* ── 120 🌐 page HTML autonome ── */
    /** ce qui peut paraître (serveur : lib/slideshows_v5a.php, mêmes règles que le site familial) ; s'il ne répond pas : rien n'est fabriqué */
    async function privacyOf(ids, files) {
        let r = null; try { r = await A().api('keynote_v5a_privacy', {}, {method: 'POST', body: {ids, files}}); } catch (e) { r = null; }
        if (!r || !r.ok || !Array.isArray(r.hidden) || !Array.isArray(r.refused) || !Array.isArray(r.forbidden) || !r.people || typeof r.people !== 'object') throw new Error(i18n('La vérification des personnes vivantes ou confidentielles n’a pas répondu : la page n’a pas été fabriquée.'));
        return r;
    }
    const REDACTED = '[nom retiré]';
    /** les noms complets des personnes cachées → une liste d'expressions (comme website_redact côté serveur) */
    function redactRes(names) {
        const parts = (names || []).filter(n => typeof n === 'string' && n.trim()).map(n => n.trim().split(/\s+/u).map(reEsc).join('[\\s\\-]+'));
        const out = []; for (let i = 0; i < parts.length; i += 200) out.push(new RegExp(`(?<!\\p{L})(?:${parts.slice(i, i + 200).join('|')})(?!\\p{L})`, 'giu'));
        return out;
    }
    const redactText = (t, res) => res.reduce((x, re) => replaceIn(x, re, REDACTED), String(t ?? ''));
    const redactHtml = (h, res) => { if (!res.length || !h) return h; let out = res.reduce((x, re) => replaceHtml(x, re, REDACTED), String(h));
        if (res.some(re => countIn(htmlText(out), re))) out = `<div>${esc(redactText(htmlText(out), res))}</div>`; // un nom coupé par une balise : le texte seul
        return out; };
    const blobToData = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b); });
    async function buildHtml(ctl, {notes = false, voices = true, quality = .85, maxW = 1600} = {}) {
        const I = ext.keynoteInternals; if (!I?.slideCanvas) throw new Error(i18n('La présentation n’est pas prête.'));
        const show = JSON.parse(JSON.stringify(ctl.show)); const W = num(show.w, 1920), H = num(show.h, 1080);
        // 🔒 rien pour une personne vivante, peut-être vivante ou confidentielle (vérifié par le serveur ; s'il ne répond pas : pas de page) :
        // ses fiches retirées, les autres fiches refaites sans parent, conjoint, enfant ni événement caché, les images où elle est
        // repérée retirées, son nom écrit à la main remplacé par « [nom retiré] » (textes, notes, sous-titres, quiz, titres)
        show.master = show.master && typeof show.master === 'object' ? show.master : {objs: []};
        const allObjs = [...(show.master.objs || []), ...show.slides.flatMap(s => s.objs || [])];
        const pids = [...new Set(allObjs.filter(o => o.t === 'person' && Number(o.pid)).map(o => Number(o.pid)))];
        const files = [...new Set([...allObjs.filter(o => o.filename).map(o => String(o.filename)), ...show.slides.flatMap(s => [s.bg?.filename, s.v5a?.voice?.filename]).filter(Boolean).map(String)])];
        const pr = await privacyOf(pids, files), hid = new Set(pr.hidden.map(Number)), refused = new Set(pr.refused.map(String)), res = redactRes(pr.forbidden); let masked = 0;
        allObjs.forEach(o => {
            if (o.t === 'person') { const safe = pr.people[String(Number(o.pid))]; if (!Number(o.pid) || hid.has(Number(o.pid)) || !safe) { o.hide = true; masked++; return; } o.data = {...safe, at: new Date().toISOString().slice(0, 10)}; o.name = safe.name; }
            if (o.filename && refused.has(String(o.filename))) { o.hide = true; masked++; return; }
            if (o.t === 'text' && o.html) o.html = redactHtml(o.html, res);
            if (o.t === 'shape' && o.text) o.text = redactText(o.text, res);
            if (o.t === 'table' && Array.isArray(o.rows)) o.rows = o.rows.map(r => (Array.isArray(r) ? r.map(c => redactText(c, res)) : r));
            if (o.caption) o.caption = redactText(o.caption, res);
            if (o.name && o.t !== 'person') o.name = redactText(o.name, res);
        });
        show.slides.forEach(s => { if (s.bg?.filename && refused.has(String(s.bg.filename))) { s.bg = {type: 'theme'}; masked++; }
            if (s.notes) s.notes = redactText(s.notes, res); const v = s.v5a; if (!v) return; if (v.sub) v.sub = redactText(v.sub, res);
            if (v.quiz) v.quiz = {...v.quiz, q: redactText(v.quiz.q, res), why: redactText(v.quiz.why, res), choices: Array.isArray(v.quiz.choices) ? v.quiz.choices.map(c => redactText(c, res)) : v.quiz.choices};
            if (v.voice?.filename && refused.has(String(v.voice.filename))) { delete v.voice; masked++; }
            delete v.comments; }); // les commentaires ne partent jamais
        const list = show.slides.map((s, i) => [s, i]).filter(([s]) => !s.skip), pos = new Map(list.map(([s], k) => [s.id, k])), scale = Math.min(1, maxW / W);
        const out = []; let bytes = 0, voiceBytes = 0, voiceSkipped = 0;
        for (let k = 0; k < list.length; k++) {
            const [s, i] = list[k]; const c = await I.slideCanvas(show, s, scale); const img = c.toDataURL('image/jpeg', quality); bytes += img.length;
            if (bytes > HTML_MAX) throw new Error(i18n('La page dépasserait {n} Mo : moins de diapositives, ou une qualité plus basse.', {n: Math.round(HTML_MAX / 1048576)}));
            const links = (s.v5a?.links || []).map(l => { const o = (s.objs || []).find(x => x.id === l.obj); if (!o || o.hide) return null; let to = l.to; if (!to.startsWith('#')) { if (!pos.has(to)) return null; to = pos.get(to); }
                return {x: +(o.x / W * 100).toFixed(2), y: +(o.y / H * 100).toFixed(2), w: +(o.w / W * 100).toFixed(2), h: +(o.h / H * 100).toFixed(2), to, label: objLabel(o)}; }).filter(Boolean);
            let voice = '';
            if (voices && s.v5a?.voice?.filename && fileOk(s.v5a.voice.filename)) { try { const r = await fetch(mediaUrl(s.v5a.voice.filename)); const b = r.ok ? await r.blob() : null; if (b && voiceBytes + b.size <= VOICE_MAX && /^(audio|video)\//.test(b.type || 'audio/webm')) { voice = (await blobToData(b)).replace(/^data:video\//, 'data:audio/'); voiceBytes += b.size; bytes += voice.length; } /* un son .webm est servi en « video/webm » */ else voiceSkipped++; } catch (_) { voiceSkipped++; } }
            const q = s.v5a?.quiz; out.push({title: slideTitle(s, i), img, links, sub: s.v5a?.sub || '', notes: notes ? String(s.notes || '') : '', voice, quiz: q && q.q && Array.isArray(q.choices) && q.choices.length >= 2 ? {q: String(q.q), choices: q.choices.map(String), ans: clamp(num(q.ans), 0, q.choices.length - 1), why: String(q.why || '')} : null});
        }
        const html = standaloneHtml({title: redactText(ctl.name || i18n('Présentation'), res), lang: document.documentElement.lang || 'fr', W, H, slides: out,
            labels: {prev: i18n('‹ Précédente'), next: i18n('Suivante ›'), back: i18n('↩ Retour'), subs: i18n('Sous-titres'), notes: i18n('Notes'), hint: i18n('← → : diapositives · C : sous-titres')}});
        if (html.length > HTML_MAX) throw new Error(i18n('La page dépasserait {n} Mo : moins de diapositives, ou une qualité plus basse.', {n: Math.round(HTML_MAX / 1048576)}));
        return {html, slides: out.length, masked, voiceSkipped, bytes: html.length};
    }
    function htmlDialog(ctl) {
        const P = pref();
        dialog({title: i18n('🌐 Page HTML autonome'), wide: true, submitLabel: i18n('⤓ Fabriquer la page'),
            body: `<p class="kn5-muted">${esc(i18n('Une seule page .html, qui s’ouvre d’un double-clic, sans Internet : chaque diapositive en image (dedans), les liens, les sous-titres, le quiz et, si tu veux, les voix. Aucun script venu d’ailleurs.'))}</p>
                <div class="kn5-row"><label class="checkbox-line"><input type="checkbox" name="voices"${P.htmlVoices !== false ? ' checked' : ''}> ${esc(i18n('Joindre les voix off (30 Mo au plus)'))}</label><label class="checkbox-line"><input type="checkbox" name="notes"${P.htmlNotes ? ' checked' : ''}> ${esc(i18n('Joindre les notes de l’orateur'))}</label></div>
                ${field('Qualité des images', `<select name="q"><option value="1600"${(P.htmlW || 1600) === 1600 ? ' selected' : ''}>${esc(i18n('Bonne (1600 px)'))}</option><option value="1100"${P.htmlW === 1100 ? ' selected' : ''}>${esc(i18n('Légère (1100 px)'))}</option><option value="2400"${P.htmlW === 2400 ? ' selected' : ''}>${esc(i18n('Très fine (2400 px)'))}</option></select>`)}
                <p class="kn5-muted">${esc(i18n('Rien pour une personne vivante ou confidentielle : ses fiches et les images où elle figure ne sont pas mises, son nom écrit à la main devient « [nom retiré] ». Les commentaires ne partent pas.'))}</p><p data-kn5-hout aria-live="polite"></p>`,
            onSubmit: async f => { const o = {voices: f.elements.voices.checked, notes: f.elements.notes.checked, maxW: Number(f.elements.q.value) || 1600}; savePref({htmlVoices: o.voices, htmlNotes: o.notes, htmlW: o.maxW});
                const out = f.querySelector('[data-kn5-hout]'); out.textContent = i18n('Je fabrique la page…');
                try { const r = await buildHtml(ctl, {...o, quality: o.maxW > 2000 ? .9 : .85}); download(new Blob([r.html], {type: 'text/html'}), `${safeName(ctl.name)}.html`); ext.keynoteV5a.lastHtml = r.html;
                    toast([i18n('Page prête : {n} diapositives, {s} Mo.', {n: r.slides, s: (r.bytes / 1048576).toFixed(1)}), r.masked ? i18n('{n} fiches, images ou sons pas mis (une personne vivante ou confidentielle y figure).', {n: r.masked}) : '', r.voiceSkipped ? i18n('{n} voix pas mises (trop lourdes).', {n: r.voiceSkipped}) : ''].filter(Boolean).join(' '), 'success'); }
                catch (e) { out.textContent = ''; toast(e.message, 'error'); return false; } }});
    }

    /* ── 121 ❓ quiz ── */
    function quizDialog(ctl) {
        const s = curSlide(ctl); if (!s) return; const q = s.v5a?.quiz || {q: '', choices: ['', '', ''], ans: 0, why: ''};
        const choice = (c, k) => `<div class="kn5-row" data-kn5-qc><label class="checkbox-line" title="${esc(i18n('La bonne réponse'))}"><input type="radio" name="ans" value="${k}"${q.ans === k ? ' checked' : ''}> ✓</label><input name="c${k}" maxlength="200" value="${esc(c)}" style="flex:1 1 200px;min-width:0" aria-label="${esc(i18n('Réponse {n}', {n: k + 1}))}" placeholder="${esc(i18n('Réponse {n}', {n: k + 1}))}"></div>`;
        const ch = [...q.choices]; while (ch.length < 6) ch.push('');
        dialog({title: i18n('❓ Quiz — diapositive {n}', {n: ctl.cur + 1}), wide: true, submitLabel: i18n('Enregistrer le quiz'),
            body: `<p class="kn5-muted">${esc(i18n('Pendant la lecture, la question s’affiche sur la diapositive ; un clic sur une réponse révèle la bonne.'))}</p>${field('Question', `<input name="q" maxlength="300" value="${esc(q.q)}" placeholder="${esc(i18n('En quelle année Jean MAZAUD s’est-il marié ?'))}">`)}
                <div class="kn5-box"><p class="kn5-muted" style="margin-top:0">${esc(i18n('Les réponses (2 à 6) ; coche la bonne.'))}</p>${ch.map(choice).join('')}</div>${field('Explication montrée avec la réponse (facultatif)', `<input name="why" maxlength="400" value="${esc(q.why || '')}">`)}
                ${s.v5a?.quiz ? `<button type="button" class="button small secondary danger" data-kn5-qdel>${esc(i18n('× Retirer le quiz'))}</button>` : ''}`,
            onOpen: d => { d.querySelector('[data-kn5-qdel]')?.addEventListener('click', () => { d.close(); change(ctl, i18n('Quiz retiré'), () => { delete s.v5a.quiz; }); }); },
            onSubmit: f => { const qq = f.elements.q.value.trim(); const choices = []; let ans = 0; const pick = Number(f.querySelector('[name=ans]:checked')?.value ?? -1);
                for (let k = 0; k < 6; k++) { const v = f.elements['c' + k].value.trim(); if (v) { if (k === pick) ans = choices.length; choices.push(v.slice(0, 200)); } }
                if (!qq) { UI().fail?.(f.elements.q, i18n('⛔ Écris la question.')); return false; }
                if (choices.length < 2) { UI().fail?.(f.elements.c1, i18n('⛔ Au moins deux réponses.')); return false; }
                if (pick < 0 || !f.elements['c' + pick]?.value.trim()) { UI().fail?.(f.elements.c0, i18n('⛔ Coche la bonne réponse.')); return false; }
                change(ctl, i18n('Quiz enregistré'), () => { V5(s).quiz = {q: qq.slice(0, 300), choices, ans, why: f.elements.why.value.trim().slice(0, 400)}; }); }});
    }

    /* ═════ pendant la lecture (heritage-keynote.js → openPlayer) ═════ */
    function player(ctx) {
        addCss();
        const {show, pv, opts} = ctx, P = pref(); let subsOn = P.subsOn !== false, audio = null, t0 = 0, curIdx = -1, hud = null; const back = [], times = {};
        const sub = document.createElement('div'); sub.className = 'kn5-sub'; sub.hidden = true; sub.style.color = hex(P.subFg, '#ffffff'); sub.style.background = hex(P.subBg, '#000000') + 'cc'; pv.appendChild(sub);
        if (opts.rehearse) { hud = document.createElement('div'); hud.className = 'kn5-rh'; hud.setAttribute('aria-live', 'off'); pv.appendChild(hud); }
        let start = Date.now(); const tick = hud ? setInterval(() => { hud.textContent = `⏱ ${i18n('Diapositive')} ${fmt((Date.now() - t0) / 1000)} · ${i18n('Total')} ${fmt((Date.now() - start) / 1000)}`; }, 250) : 0;
        let quiz = null;
        const stopVoice = () => { if (audio) { audio.pause(); audio = null; } };
        const close = idx => { if (idx >= 0 && opts.rehearse) { const id = show.slides[idx]?.id; if (id) times[id] = (times[id] || 0) + (Date.now() - t0) / 1000; } };
        return {
            enter(idx, layer) {
                close(curIdx); curIdx = idx; t0 = Date.now(); const s = show.slides[idx]; stopVoice(); quiz?.remove(); quiz = null;
                (s?.v5a?.links || []).forEach(l => { const el = layer?.querySelector(`[data-kn-o="${root.CSS.escape(l.obj)}"]`); if (el) { el.dataset.kn5Link = l.to; el.style.pointerEvents = 'auto'; el.title = i18n('Clic : aller à la diapositive'); } });
                sub.textContent = s?.v5a?.sub || ''; sub.hidden = !subsOn || !s?.v5a?.sub;
                if (s?.v5a?.voice?.filename && fileOk(s.v5a.voice.filename) && !opts.noVoice) { audio = new Audio(mediaUrl(s.v5a.voice.filename)); audio.play().catch(() => {}); }
                const q = s?.v5a?.quiz; if (q?.q && Array.isArray(q.choices) && q.choices.length >= 2) {
                    quiz = document.createElement('div'); quiz.className = 'kn5-quiz'; quiz.dataset.kn5Quiz = '1'; const b = document.createElement('b'); b.textContent = q.q; quiz.appendChild(b);
                    q.choices.forEach((c, k) => { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = c; bt.dataset.kn5Ch = String(k); quiz.appendChild(bt); });
                    quiz.addEventListener('click', e => { e.stopPropagation(); const bt = e.target.closest('[data-kn5-ch]'); if (!bt) return; quiz.querySelectorAll('[data-kn5-ch]').forEach(x => { const k = Number(x.dataset.kn5Ch); x.classList.toggle('is-ok', k === q.ans); x.classList.toggle('is-no', x === bt && k !== q.ans); });
                        if (q.why && !quiz.querySelector('.kn5-why')) { const w = document.createElement('div'); w.className = 'kn5-why'; w.textContent = q.why; quiz.appendChild(w); } });
                    pv.appendChild(quiz);
                }
            },
            click(e) {
                if (e.target.closest('[data-kn5-quiz]')) return true;
                const el = e.target.closest('[data-kn5-link]'); if (!el) return false;
                const to = el.dataset.kn5Link, order = ctx.order, cur = order[ctx.pos], r = resolveTarget(to, show.slides, cur);
                if (to === '#next') { ctx.next(); return true; } if (to === '#prev') { ctx.prev(); return true; }
                if (r === 'back') { if (back.length) ctx.goto(back.pop(), {trans: true}); return true; }
                if (r == null) return true;
                let p = order.indexOf(r); if (p < 0) { toast(i18n('Cette diapositive est sautée à la lecture.')); return true; }
                back.push(ctx.pos); if (back.length > 200) back.shift(); ctx.goto(p, {trans: true}); return true;
            },
            key(e) { if (e.key === 'c' || e.key === 'C') { subsOn = !subsOn; sub.hidden = !subsOn || !sub.textContent; return true; } return false; },
            exit(idx) { close(idx ?? curIdx); curIdx = -1; clearInterval(tick); stopVoice(); if (opts.rehearse && typeof opts.onRehearsed === 'function') { const tt = {...times}; setTimeout(() => opts.onRehearsed(tt), 50); } },
        };
    }

    const api5 = {opened, player, run, fmt, vttTime, vttText, buildVtt, findRe, countIn, replaceIn, urlOk, resolveTarget, slideTitle, plainOf, moveItem, standaloneHtml, buildHtml, scan, replaceAll, replaceHtml, KEY, lastHtml: ''};
    ext.keynoteV5a = api5;
    if (typeof module !== 'undefined' && module.exports) module.exports = api5;
})(typeof window !== 'undefined' ? window : globalThis);
