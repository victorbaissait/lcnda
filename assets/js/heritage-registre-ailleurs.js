/* LCNDA — 📚 Les noms d'un registre (« Tout un registre »), là où l'on est déjà : la page d'un recueil et la page d'un dépouillement.
 * Une boîte « Les noms de cette page » : toucher un nom allume sa zone sur la photo (la bonne prise s'ouvre s'il y en a plusieurs) et le montre
 * agrandi ; sa fiche s'il en a une ; « Vérifier, corriger » ouvre la ligne dans « Tout un registre ». Dans la table d'un dépouillement, chaque
 * personne porte son état (✓ juste, ✎ corrigée, ? à revoir, · lecture douteuse).
 * Chargé à la demande (LCNDA_LAZY « registreAilleurs ») par heritage-recueils.js et heritage-depouillements.js, seulement s'il y a un registre.
 * Serveur : rgt_page, rgt_digest (lib/registre_entier.php). Style : assets/css/registre-entier.css. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const ETAT = {ok: ['✓', 'juste'], fix: ['✎', 'corrigée'], doute: ['?', 'à revoir']}, etat = n => ETAT[n.etat] || (n.sure !== 'sure' ? ['·', 'lecture douteuse'] : ['', '']);
    const S = {cle: '', sel: 0, detail: false}; // le nom choisi reste allumé quand la page se redessine (une autre prise, par exemple)
    let veille = null;

    /** la zone (en %) en points de la photo : [h, x0,y0 … x3,y3] → {h, q} */
    const points = (z, W, H) => ({h: z[0] / 100 * H, q: z.slice(1).map((v, i) => v / 100 * (i % 2 ? H : W))});
    function tour(z) { const {h, q} = z, a = Math.atan2(q[7] - q[1], q[6] - q[0]), dx = -Math.sin(a) * h, dy = Math.cos(a) * h, u = Math.cos(a) * h * .35, v = Math.sin(a) * h * .35, P = [[q[0] - u, q[1] - v], [q[2], q[3]], [q[4], q[5]], [q[6] + u, q[7] + v]]; return [...P.map(p => [p[0] - dx, p[1] - dy]), ...P.reverse().map(p => [p[0] + dx, p[1] + dy])]; }
    /** le cadre allumé, posé par-dessus la photo affichée (elle garde ses clics) */
    function allume(img, zone) {
        img?.parentNode?.querySelectorAll('.rgt-calque').forEach(e => e.remove()); veille?.disconnect(); veille = null; if (!img || !zone) return;
        const pose = () => {
            const W = img.naturalWidth, H = img.naturalHeight; if (!W || !img.isConnected || !img.clientWidth) return; let s = img.parentNode.querySelector('.rgt-calque');
            if (!s) { s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'rgt-calque'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<polygon></polygon>'; img.parentNode.classList.add('rgt-fig'); img.parentNode.appendChild(s); }
            const k = Math.min(img.clientWidth / W, img.clientHeight / H), w = W * k, h = H * k, r = img.getBoundingClientRect(), p = img.parentNode.getBoundingClientRect(); s.setAttribute('viewBox', `0 0 ${W} ${H}`);
            Object.assign(s.style, {width: w + 'px', height: h + 'px', left: r.left - p.left + (r.width - w) / 2 + 'px', top: r.top - p.top + (r.height - h) / 2 + 'px'}); s.firstChild.setAttribute('points', tour(points(zone, W, H)).map(e => e.map(v => v.toFixed(1)).join()).join(' ')); s.firstChild.setAttribute('stroke-width', String(3 / k));
        };
        if (img.complete && img.naturalWidth) pose(); img.addEventListener('load', pose); veille = new ResizeObserver(pose); veille.observe(img);
    }
    /** le nom, redressé et agrandi */
    function bande(c, img, zone) {
        const fais = () => { if (!c.isConnected) return; const W = img?.naturalWidth, H = img?.naturalHeight; c.hidden = !zone || !W; if (c.hidden) return; const d = Math.min(2, devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight, x = c.getContext('2d'), {h, q} = points(zone, W, H), a = Math.atan2(q[7] - q[1], q[6] - q[0]), l = Math.hypot(q[6] - q[0], q[7] - q[1]) + h * 1.4, k = Math.min(cw / l, ch / (h * 2.5)); if (!cw) return; c.width = cw * d; c.height = ch * d; x.fillStyle = getComputedStyle(c).backgroundColor; x.fillRect(0, 0, c.width, c.height); x.setTransform(k * d, 0, 0, k * d, cw * d / 2, ch * d / 2); x.rotate(-a); x.translate(-(q[0] + q[6]) / 2, -(q[1] + q[7]) / 2); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0); };
        if (!zone || !img || (img.complete && img.naturalWidth)) fais(); else img.addEventListener('load', fais, {once: true});
    }

    /** la boîte ; o = {cle, noms, source, registre, media: la photo montrée, img: () => son image, change: media → montrer cette photo} */
    function boite(host, o) {
        const l = o.noms; if (S.cle !== o.cle) { S.cle = o.cle; S.sel = 0; }
        host.className = 'rgt rgt-ici'; host.innerHTML = `<div class="rgt-card"><h4 class="rgt-h">📚 ${esc(l.length ? A().plural(l.length, 'nom relevé sur cette page', 'noms relevés sur cette page') : T('Aucun nom relevé sur cette page'))}</h4><canvas class="rgt-ici-bande" hidden aria-label="${esc(T('Le nom, redressé et agrandi'))}"></canvas><div data-rgt-nom></div>${l.length ? `<div class="rgt-li">${l.map(n => { const e = etat(n); return `<button type="button" data-rgt-n="${n.id}"><i${e[1] ? ` title="${esc(T(e[1]))}"` : ''}>${e[0]}</i><span>${esc(n.rang ? n.rang + ' · ' : '')}<b>${esc(n.nom)}</b> ${esc(n.prenom)}${n.person_id ? ' 🔗' : ''}</span></button>`; }).join('')}</div>` : ''}${l.length && !Object.keys(l[0].zones).length && !l.some(n => Object.keys(n.zones).length) ? `<p class="muted">${esc(T('Ces noms n’ont pas encore de zone sur la photo.'))}</p>` : ''}${o.source ? `<p class="rgt-src">${esc(o.source)}</p>` : ''}<div class="rgt-row">${l.length ? '' : `<button type="button" class="button small secondary" data-rgt-va="registre">📚 ${esc(T('Ouvrir le registre'))}</button>`}</div></div>`;
        const montre = (id, change) => {
            const n = l.find(n => n.id === id); S.sel = n ? id : 0; host.querySelectorAll('[data-rgt-n]').forEach(b => { if (Number(b.dataset.rgtN) === S.sel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
            const M = n ? Object.keys(n.zones).map(Number) : []; if (n && change && M.length && !M.includes(o.media) && o.change?.(M[0])) return; // sa zone est sur une autre prise : elle s'ouvre, puis la boîte revient ici
            const z = n?.zones[o.media] || null, img = o.img(); allume(img, z); bande(host.querySelector('.rgt-ici-bande'), img, z);
            host.querySelector('[data-rgt-nom]').innerHTML = n ? `<p class="rgt-ici-n"><b>${esc([n.nom, n.prenom].filter(Boolean).join(' '))}</b>${etat(n)[1] ? ` <span class="rgt-st">${etat(n)[0]} ${esc(T(etat(n)[1]))}</span>` : ''}</p><div class="rgt-row">${n.person_id ? `<button type="button" class="button small secondary" data-rgt-va="fiche">👤 ${esc(T('Fiche de {nom}', {nom: n.fiche}))}</button>` : ''}<button type="button" class="button small secondary" data-rgt-va="ligne">${RO() ? '📚 ' + esc(T('Voir dans le registre')) : '✎ ' + esc(T('Vérifier, corriger'))}</button></div>` : '';
        };
        host.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; if (b.dataset.rgtN) return montre(Number(b.dataset.rgtN) === S.sel ? 0 : Number(b.dataset.rgtN), true);
            const n = l.find(n => n.id === S.sel); if (b.dataset.rgtVa === 'fiche' && n) { A().state.currentPersonId = n.person_id; A().setModule('personnes'); } if (b.dataset.rgtVa === 'ligne' && n) ext.rangerTrouve?.open('registre', {ligne: n.id}); if (b.dataset.rgtVa === 'registre') ext.rangerTrouve?.open('registre', {registre: o.registre});
        });
        if (S.sel) montre(S.sel); const c = host.querySelector('[aria-current]'), li = host.querySelector('.rgt-li'); if (c) li.scrollTop = c.offsetTop - li.clientHeight / 2;
    }
    /** la boîte voisine (« 📑 Relevée dans… ») donne les mêmes noms, un par ligne : on la replie, elle s'ouvre d'un clic ; rien ne se montre deux fois, rien ne se perd */
    function replie(hote, meme) {
        const fais = () => hote.querySelectorAll('.rcdp-ul').forEach(ul => {
            const s = ul.previousElementSibling; if (!s?.matches('span.muted') || !/^\s*👤/u.test(ul.textContent) || !meme(ul)) return;
            const d = document.createElement('details'), t = document.createElement('summary'); d.className = 'rgt-detail'; t.textContent = T('Chaque nom, un par ligne : son âge, son métier, sa fiche'); d.open = S.detail; d.addEventListener('toggle', () => { S.detail = d.open; }); s.replaceWith(d); d.append(t, ul);
        });
        fais(); new MutationObserver(fais).observe(hote, {childList: true, subtree: true}); // elle arrive après nous, et se redessine
    }
    const demande = async (a, q) => { try { return await A().api(a, q); } catch (_) { return null; } };

    ext.registreAilleurs = {
        /** la page d'un recueil : body = sa vue, p = la page, media = la photo montrée, imgs = ses photos */
        async page(body, p, media, imgs = []) {
            const apres = body.querySelector('[data-rcdp-rpage]'), g = await demande('rgt_page', {page: p.id}); if (!g?.registre || !apres?.isConnected || body.querySelector('.rgt-ici')) return;
            const h = document.createElement('div'); apres.before(h);
            boite(h, {cle: 'p' + p.id, noms: g.noms, source: g.source, registre: g.registre, media, img: () => body.querySelector('.h-rc-figure img'), change: mid => { const i = imgs.find(i => i.media_id === mid), b = i && body.querySelector(`[data-rc-pick="${i.id}"]`); b?.click(); return !!b; }});
            if (g.noms.length) replie(apres, ul => Number(ul.closest('.rcdp-rpage')?.querySelector('[data-open-depouillement]')?.dataset.openDepouillement) === g.digest);
        },
        /** la page d'un dépouillement : la même boîte, et l'état de chaque personne dans la table */
        async digest(body, r, page, media) {
            const table = body.querySelector('[data-dp-table]'), g = await demande('rgt_digest', {id: r.id, page}); if (!g?.registre || !table?.isConnected || body.querySelector('.rgt-ici')) return;
            const h = document.createElement('div'); table.closest('section').before(h); boite(h, {cle: `d${r.id}:${page}`, noms: g.noms, source: g.source, registre: g.registre, media, img: () => body.querySelector('.h-rc-figure img'), change: mid => { const b = body.querySelector(`[data-dp-pick="${mid}"]`); b?.click(); return !!b; }});
            const voisine = body.querySelector('[data-rcdp-dpage]'); if (voisine && g.noms.length) replie(voisine, () => true);
            const par = new Map(g.noms.map(n => [n.pid, n])), marque = () => table.querySelectorAll('tr[data-dp-pid]').forEach(tr => { const n = par.get(Number(tr.dataset.dpPid)), td = tr.lastElementChild; if (!n || !td || td.querySelector('.rgt-ds')) return; const e = etat(n), b = document.createElement('button'); b.type = 'button'; b.className = 'rgt-ds'; b.innerHTML = `<i>${e[0] || '▭'}</i>`; b.title = [e[1] && T(e[1]), T('montrer sur la photo')].filter(Boolean).join(' · '); b.setAttribute('aria-label', b.title); b.addEventListener('click', () => { const x = h.querySelector(`[data-rgt-n="${n.id}"]`); if (x && !x.hasAttribute('aria-current')) x.click(); body.querySelector('.h-rc-figure')?.scrollIntoView({block: 'center', behavior: 'smooth'}); }); td.prepend(b); });
            marque(); new MutationObserver(marque).observe(table, {childList: true}); // la table se redessine quand on l'écrit
        },
    };
})();
