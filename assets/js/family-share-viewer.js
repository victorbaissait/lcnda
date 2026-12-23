/* LCNDA — 📤 visionneuse de la copie « Partager avec la famille » (lib/family_share.php la recopie dans index.html).
 * Fichier autonome : aucune bibliothèque, aucune requête, rien n'est écrit. Les données sont lues dans #fs-data (JSON) et
 * tout le texte est posé avec textContent (jamais innerHTML avec une donnée). Pages : accueil, personnes (index + recherche),
 * fiche d'une personne, arbre des ascendants, récits et souvenirs (liste, puis une page par texte) ; adresse #p/N, #arbre/N,
 * #personnes, #recits, #texte/N (le bouton Retour du navigateur marche).
 */
(function () {
    'use strict';
    var D;
    try { D = JSON.parse(document.getElementById('fs-data').textContent || '{}'); } catch (e) { D = {people: [], fams: [], media: []}; }
    var people = D.people || [], fams = D.fams || [], media = D.media || [], texts = D.texts || [], W = D.w || {};
    var byI = {};
    people.forEach(function (p) { byI[p.i] = p; });
    var app = document.getElementById('fs-app');

    function el(tag, attrs, kids) {
        var n = document.createElement(tag);
        if (attrs) Object.keys(attrs).forEach(function (k) {
            var v = attrs[k];
            if (v === null || v === undefined || v === false) return;
            if (k === 'text') n.textContent = String(v);
            else if (k === 'class') n.className = v;
            else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
            else n.setAttribute(k, v === true ? '' : String(v));
        });
        (kids || []).forEach(function (c) { if (c === null || c === undefined || c === false) return; n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
        return n;
    }
    /* 📖 🕯 les textes des récits et des souvenirs, dans la langue de l'app qui a fait la copie (FS_WORDS, lib/family_share.php) */
    function T(s, v) { return String(W[s] || s).replace(/\{(\w+)\}/g, function (m, k) { return v && k in v ? String(v[k]) : m; }); }
    var fold = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    var plural = function (n, one, many) { return n + ' ' + (n > 1 ? (many || one + 's') : one); };
    function name(p) { return p ? (p.lv ? p.f : [p.f, p.l].filter(Boolean).join(' ')) || 'Sans nom' : ''; }
    function years(p) {
        if (!p || p.lv) return p && p.lv ? 'vivant' + (p.s === 'f' ? 'e' : '') : '';
        if (!p.by && !p.dy) return '';
        return (p.by || '?') + ' – ' + (p.dy || (p.by && p.by < new Date().getFullYear() - 110 ? '?' : ''));
    }
    function initials(p) { return ((p.f || '?').charAt(0) + (p.l || '').charAt(0)).toUpperCase(); }
    function parentsOf(p) { var f = (p.par || []).map(function (k) { return fams[k]; }).filter(Boolean)[0]; return f ? [byI[f.a], byI[f.b]] : [null, null]; }
    function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

    /* ─── 🖊 relecture demandée (lib/plus_famille.php) : « d'accord / faux » et un mot sur chaque fait, gardés dans ce navigateur ─── */
    var RV = D.review || null, RKEY = RV ? 'lcnda-relecture-' + RV.t : '', ans = {}, from = '';
    function store() { try { return window.localStorage; } catch (e) { return null; } }
    if (RV) { try { var s0 = JSON.parse((store() && store().getItem(RKEY)) || 'null'); if (s0 && typeof s0 === 'object') { ans = s0.a || {}; from = String(s0.from || '').slice(0, 120); } } catch (e) {} }
    function keep() { try { var s = store(); if (s) s.setItem(RKEY, JSON.stringify({a: ans, from: from})); } catch (e) {} }
    function nAns() { return Object.keys(ans).filter(function (k) { return ans[k] && (ans[k].v || ans[k].c); }).length; }
    function reviewBox(e) {
        if (!RV || !e.r) return null;
        var a = ans[e.r] || {}, note = el('textarea', {class: 'fs-rv-c', rows: 2, maxlength: 4000, placeholder: 'Un mot ? (ce que tu sais, d’où tu le sais)', 'aria-label': 'Ton commentaire sur ce fait'});
        note.value = a.c || ''; note.hidden = a.v !== 'wrong' && !a.c;
        var set = function (v) { var cur = ans[e.r] || {}; cur.v = cur.v === v ? '' : v; ans[e.r] = cur; keep(); paint(); if (cur.v === 'wrong') { note.hidden = false; note.focus(); } counter(); };
        var ok = el('button', {type: 'button', class: 'fs-rv-b is-ok', onclick: function () { set('ok'); }, text: '✓ D’accord'});
        var no = el('button', {type: 'button', class: 'fs-rv-b is-no', onclick: function () { set('wrong'); }, text: '✗ Je pense que c’est faux'});
        var talk = el('button', {type: 'button', class: 'fs-rv-b', title: 'Ajouter un mot', onclick: function () { note.hidden = false; note.focus(); }, text: '💬'});
        note.addEventListener('input', function () { var cur = ans[e.r] || {}; cur.c = note.value.slice(0, 4000); ans[e.r] = cur; keep(); counter(); });
        function paint() { var v = (ans[e.r] || {}).v; ok.setAttribute('aria-pressed', v === 'ok' ? 'true' : 'false'); no.setAttribute('aria-pressed', v === 'wrong' ? 'true' : 'false'); }
        paint();
        return el('div', {class: 'fs-rv'}, [ok, no, talk, note]);
    }
    function counter() { var c = document.getElementById('fs-rv-n'); if (c) c.className = 'fs-muted'; if (c) c.textContent = nAns() ? plural(nAns(), 'remarque') + ' (gardées dans ce navigateur)' : 'Aucune remarque pour l’instant'; }
    function sendBack() {
        var list = Object.keys(ans).filter(function (k) { return ans[k] && (ans[k].v || ans[k].c); }).map(function (k) { return {r: k, v: ans[k].v || '', c: ans[k].c || ''}; });
        if (!list.length) { var c = document.getElementById('fs-rv-n'); if (c) { c.textContent = 'Coche d’abord « D’accord » ou « Je pense que c’est faux » sur au moins un fait.'; c.className = 'fs-rv-warn'; } return; }
        var d = new Date(), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        var blob = new Blob([JSON.stringify({format: 'lcnda-relecture', v: 1, token: RV.t, title: RV.title || D.title || '', from: from, date: iso, answers: list}, null, 1)], {type: 'application/json'});
        var a = el('a', {href: URL.createObjectURL(blob), download: 'remarques-' + (fold(from || 'relecture').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'relecture') + '.json'});
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
    function reviewBar() {
        if (!RV) return null;
        var who = el('input', {type: 'text', maxlength: 120, placeholder: 'Ton prénom', 'aria-label': 'Ton prénom', value: from});
        who.addEventListener('input', function () { from = who.value.trim(); keep(); });
        return el('section', {class: 'fs-rv-bar', 'aria-label': 'Relecture'}, [el('p', {}, [el('b', {text: '🖊 Relecture demandée'}), ' — sur chaque fait, coche « ✓ D’accord » ou « ✗ Je pense que c’est faux », et ajoute un mot si tu veux. Puis renvoie tes remarques : un petit fichier .json à envoyer par courriel.']),
            el('div', {class: 'fs-rv-row'}, [who, el('span', {id: 'fs-rv-n', class: 'fs-muted'}), el('button', {type: 'button', class: 'fs-btn', onclick: sendBack, text: '⤓ Renvoyer mes remarques'})])]);
    }

    /* ─── 💬 commentaires permis (lib/famille_commente.php) : un mot ou une réaction par page, gardés dans ce navigateur, puis renvoyés dans un fichier ─── */
    var CM = D.comments || null, CKEY = CM ? 'lcnda-commentaires-' + CM.t : '', said = {}, cfrom = '';
    if (CM) { try { var s1 = JSON.parse((store() && store().getItem(CKEY)) || 'null'); if (s1 && typeof s1 === 'object') { said = s1.a || {}; cfrom = String(s1.from || '').slice(0, 80); } } catch (e) {} }
    function ckeep() { try { var s = store(); if (s) s.setItem(CKEY, JSON.stringify({a: said, from: cfrom})); } catch (e) {} }
    function cList() { var out = []; Object.keys(said).forEach(function (k) { var x = said[k] || {}; if (x.e) out.push({r: k, e: x.e}); if (String(x.c || '').trim()) out.push({r: k, c: String(x.c).trim()});
        Object.keys(x.p || {}).forEach(function (q) { if (String(x.p[q] || '').trim()) out.push({r: k, q: q, c: String(x.p[q]).trim()}); }); }); return out; }
    function cCount(warn) { var c = document.getElementById('fs-cm-n'); if (!c) return; var n = cList().length; c.className = warn && !n ? 'fs-rv-warn' : 'fs-muted'; c.textContent = n ? plural(n, 'commentaire') + ' (dans ce navigateur, pas encore envoyé' + (n > 1 ? 's' : '') + ')' : warn ? 'Écris d’abord un mot sous une fiche' + (texts.length ? ', un récit' : '') + ' ou une photo.' : 'Aucun commentaire pour l’instant'; }
    function commentBox(key, label) {
        if (!CM || !key) return null;
        var x = said[key] || {}, ta = el('textarea', {class: 'fs-rv-c', rows: 2, maxlength: 2000, placeholder: 'Un souvenir, une précision…', 'aria-label': label});
        ta.value = x.c || '';
        ta.addEventListener('input', function () { var cur = said[key] || {}; cur.c = ta.value.slice(0, 2000); said[key] = cur; ckeep(); cCount(); });
        var btns = Object.keys(CM.e || {}).map(function (k) { return el('button', {type: 'button', class: 'fs-rv-b is-ok', 'data-cm': k, text: CM.e[k], onclick: function () { var cur = said[key] || {}; cur.e = cur.e === k ? '' : k; said[key] = cur; ckeep(); paint(); cCount(); }}); });
        function paint() { btns.forEach(function (b) { b.setAttribute('aria-pressed', (said[key] || {}).e === b.getAttribute('data-cm') ? 'true' : 'false'); }); }
        paint();
        return el('div', {class: 'fs-rv fs-cm'}, [el('b', {class: 'fs-cm-t', text: '💬 ' + label})].concat(btns, [ta]));
    }
    function commentSend() {
        var list = cList(); if (!list.length) { cCount(true); return; }
        var d = new Date(), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        var blob = new Blob([JSON.stringify({format: 'lcnda-commentaires', v: 1, token: CM.t, from: cfrom, date: iso, items: list}, null, 1)], {type: 'application/json'});
        var a = el('a', {href: URL.createObjectURL(blob), download: 'commentaires-' + (fold(cfrom || 'famille').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'famille') + '.json'});
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
    function commentBar() {
        if (!CM) return null;
        var who = el('input', {type: 'text', maxlength: 80, placeholder: 'Ton prénom', 'aria-label': 'Ton prénom', value: cfrom});
        who.addEventListener('input', function () { cfrom = who.value.trim(); ckeep(); });
        return el('section', {class: 'fs-rv-bar fs-cm-bar', 'aria-label': 'Commentaires'}, [el('p', {}, [el('b', {text: '💬 Tu peux commenter'}), ' — écris un mot sous une fiche, une photo' + (texts.length ? ', un document, un récit ou un souvenir' : ' ou un document') + '. Rien ne part tout seul : quand tu as fini, clique sur « ⤓ Renvoyer mes commentaires » et envoie le petit fichier à la personne qui tient l’arbre.']),
            el('div', {class: 'fs-rv-row'}, [who, el('span', {id: 'fs-cm-n', class: 'fs-muted'}), el('button', {type: 'button', class: 'fs-btn', onclick: commentSend, text: '⤓ Renvoyer mes commentaires'})])]);
    }

    function avatar(p, size) {
        var m = p && p.ph !== undefined && media[p.ph] && !media[p.ph].gone ? media[p.ph] : null;
        var box = el('span', {class: 'fs-av fs-av-' + (p && p.s || 'u') + (size ? ' is-' + size : ''), 'aria-hidden': 'true'});
        if (m) box.appendChild(el('img', {src: m.th, alt: '', loading: 'lazy'}));
        else box.textContent = p ? (p.lv ? '🙂' : initials(p)) : '?';
        return box;
    }
    function personLink(p, extra) {
        if (!p) return el('span', {class: 'fs-muted', text: 'Inconnu'});
        return el('a', {class: 'fs-plink' + (p.lv ? ' is-living' : ''), href: '#p/' + p.i}, [avatar(p, 's'), el('span', {}, [el('b', {text: name(p)}), years(p) ? el('small', {text: ' ' + years(p)}) : null, extra ? el('small', {class: 'fs-extra', text: ' · ' + extra}) : null])]);
    }

    /* ─── la page autour ─── */
    var q = '';
    function shell(main, current) {
        app.textContent = ''; app.className = current === 'texts' ? 'is-reading' : '';
        var search = el('input', {type: 'search', id: 'fs-q', placeholder: 'Chercher quelqu’un… (nom, prénom, lieu, année)', 'aria-label': 'Chercher une personne', value: q, autocomplete: 'off'});
        search.addEventListener('input', function () { q = search.value; if (!/^#personnes/.test(location.hash)) { history.replaceState(null, '', '#personnes'); } renderIndex(true); });
        var nav = el('nav', {class: 'fs-nav', 'aria-label': 'Pages'}, [
            el('a', {href: '#', class: current === 'home' ? 'is-active' : ''}, ['🏠 Accueil']),
            el('a', {href: '#personnes', class: current === 'index' ? 'is-active' : ''}, ['👥 Les personnes']),
            el('a', {href: '#arbre/' + (D.root || (people[0] && people[0].i) || ''), class: current === 'tree' ? 'is-active' : ''}, ['🌳 L’arbre']),
            texts.length ? el('a', {href: '#recits', class: current === 'texts' ? 'is-active' : ''}, [T('📖 Récits et souvenirs')]) : null]);
        app.appendChild(el('header', {class: 'fs-top'}, [el('div', {class: 'fs-brand'}, [el('h1', {text: D.title || 'L’arbre de la famille'}),
            el('p', {text: 'Copie en lecture seule du ' + frDate(D.made) + ' · ' + plural(people.length, 'personne')})]), el('div', {class: 'fs-search'}, [search]), nav]));
        var bar = reviewBar(); if (bar) app.appendChild(bar);
        var cbar = commentBar(); if (cbar) app.appendChild(cbar);
        app.appendChild(el('main', {class: 'fs-main', id: 'fs-main'}, [main]));
        counter(); cCount();
        app.appendChild(el('footer', {class: 'fs-foot'}, [el('p', {text: 'Cette copie ne peut pas être modifiée. ' + (D.living === 'first' ? 'Les personnes vivantes n’y apparaissent que par leur prénom' : 'Les personnes vivantes n’y figurent pas') + ', ni les fiches confidentielles. Fait avec LCNDA — Le Carnet numérique des ancêtres.'})]));
        return search;
    }
    function frDate(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return ''; var mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']; return Number(m[3]) + ' ' + mois[Number(m[2]) - 1] + ' ' + m[1]; }

    /* ─── accueil ─── */
    function renderHome() {
        var root = byI[D.root];
        var counts = {}; people.forEach(function (p) { if (!p.lv && p.l) { var k = p.l.toUpperCase(); counts[k] = (counts[k] || 0) + 1; } });
        var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b, 'fr'); }).slice(0, 40);
        var photos = media.filter(function (m) { return m.k === 'photo' && !m.gone; }).length, docs = media.filter(function (m) { return m.k === 'doc' && !m.gone; }).length;
        var box = el('section', {class: 'fs-home'}, [
            el('div', {class: 'fs-card fs-welcome'}, [el('h2', {text: 'Bienvenue'}), el('p', {text: 'Voici l’arbre de la famille : ' + plural(people.length, 'personne') + (photos ? ', ' + plural(photos, 'photo') : '') + (docs ? ', ' + plural(docs, 'document') : '') + '. Clique sur un nom pour ouvrir sa fiche, ou cherche quelqu’un en haut.'}),
                root ? el('div', {class: 'fs-root'}, [personLink(root), el('a', {class: 'fs-btn', href: '#arbre/' + root.i, text: '🌳 Voir ses ancêtres'})]) : null]),
            texts.length ? section(T('📖 Récits et souvenirs'), [el('p', {text: T('À lire : les récits et les souvenirs de la famille.')}), el('div', {class: 'fs-people'}, texts.slice(0, 6).map(textLink)), texts.length > 6 ? el('p', {}, [el('a', {class: 'fs-btn', href: '#recits', text: T('📖 Récits et souvenirs') + ' (' + texts.length + ')'})]) : null]) : null,
            names.length ? el('div', {class: 'fs-card'}, [el('h2', {text: 'Les noms de famille'}), el('div', {class: 'fs-names'}, names.map(function (n) {
                return el('button', {type: 'button', class: 'fs-chip', onclick: function () { q = n; history.replaceState(null, '', '#personnes'); renderIndex(); }}, [n + ' ', el('small', {text: String(counts[n])})]);
            }))]) : null]);
        shell(box, 'home');
    }

    /* ─── les personnes (et la recherche) ─── */
    function hay(p) {
        if (p._h) return p._h;
        return (p._h = fold([p.f, p.l, p.l + ' ' + p.f, p.by, p.dy].concat((p.ev || []).map(function (e) { return e.p + ' ' + e.d; })).join(' ')));
    }
    function renderIndex(keepFocus) {
        var words = fold(q).split(/\s+/).filter(Boolean);
        var list = people.filter(function (p) { return words.every(function (w) { return hay(p).indexOf(w) >= 0; }); })
            .sort(function (a, b) { return (a.l || '~').localeCompare(b.l || '~', 'fr', {sensitivity: 'base'}) || (a.f || '').localeCompare(b.f || '', 'fr') || (a.by || 0) - (b.by || 0); });
        var groups = {}, order = [];
        list.forEach(function (p) { var k = p.lv ? '…' : (p.l || '?').charAt(0).toUpperCase(); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(p); });
        var shown = list.slice(0, 600);
        var box = el('section', {class: 'fs-index'}, [el('h2', {text: words.length ? plural(list.length, 'personne trouvée', 'personnes trouvées') : 'Toutes les personnes (' + list.length + ')'}),
            list.length ? null : el('p', {class: 'fs-empty', text: 'Personne ne correspond. Vérifie l’orthographe, ou cherche seulement le nom de famille.'})]);
        var seen = {};
        shown.forEach(function (p) {
            var k = p.lv ? '…' : (p.l || '?').charAt(0).toUpperCase();
            if (!seen[k]) { seen[k] = el('div', {class: 'fs-group'}, [el('h3', {text: k === '…' ? 'Personnes vivantes (prénom seulement)' : k})]); box.appendChild(seen[k]); }
            var birth = (p.ev || []).filter(function (e) { return e.p; })[0];
            seen[k].appendChild(personLink(p, birth ? birth.p.split(',')[0] : ''));
        });
        if (list.length > shown.length) box.appendChild(el('p', {class: 'fs-muted', text: '… et ' + (list.length - shown.length) + ' autres : précise la recherche.'}));
        var input = shell(box, 'index');
        if (keepFocus) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    }

    /* ─── la fiche ─── */
    function section(title, kids) { return el('section', {class: 'fs-card'}, [el('h2', {text: title})].concat(kids)); }
    function renderPerson(p) {
        if (!p) return renderHome();
        var head = el('div', {class: 'fs-hero'}, [avatar(p, 'l'), el('div', {}, [el('h2', {text: name(p)}), el('p', {class: 'fs-muted', text: p.lv ? 'Personne vivante : seulement son prénom.' : years(p)}),
            p.lv ? null : el('a', {class: 'fs-btn', href: '#arbre/' + p.i, text: '🌳 Ses ancêtres'})])]);
        var kids = [head];
        if (!p.lv && (p.ev || []).length) kids.push(section('📅 Sa vie', [el('ul', {class: 'fs-events'}, p.ev.map(function (e) {
            return el('li', {}, [el('b', {text: e.t}), e.d ? el('span', {text: ' ' + e.d}) : null, e.p ? el('span', {class: 'fs-muted', text: ' · ' + e.p}) : null, e.x ? el('p', {class: 'fs-note', text: e.x}) : null, reviewBox(e)]);
        }))]));
        var par = parentsOf(p);
        if (par[0] || par[1]) kids.push(section('👪 Ses parents', [el('div', {class: 'fs-people'}, [par[0] ? personLink(par[0], 'père') : null, par[1] ? personLink(par[1], 'mère') : null])]));
        (p.fam || []).forEach(function (k) {
            var f = fams[k]; if (!f) return;
            var other = byI[f.a === p.i ? f.b : f.a];
            var ev = (f.ev || []).map(function (e) { return e.t + (e.d ? ' ' + e.d : '') + (e.p ? ' · ' + e.p : ''); }).join(' ; ');
            var children = (f.c || []).map(function (c) { return byI[c]; }).filter(Boolean);
            kids.push(section(other ? '💍 Avec ' + name(other) : '👶 Ses enfants', [other ? el('div', {class: 'fs-people'}, [personLink(other, ev)]) : null,
                RV && (f.ev || []).some(function (e) { return e.r; }) ? el('ul', {class: 'fs-events'}, f.ev.filter(function (e) { return e.r; }).map(function (e) { return el('li', {}, [el('b', {text: e.t}), e.d ? el('span', {text: ' ' + e.d}) : null, e.p ? el('span', {class: 'fs-muted', text: ' · ' + e.p}) : null, reviewBox(e)]); })) : null,
                children.length ? el('h3', {text: plural(children.length, 'enfant')}) : null, children.length ? el('div', {class: 'fs-people'}, children.map(function (c) { return personLink(c); })) : null]));
        });
        var mine = (p.md || []).map(function (k) { return media[k]; }).filter(Boolean);
        var ph = mine.filter(function (m) { return m.k === 'photo'; }), docs = mine.filter(function (m) { return m.k === 'doc'; });
        if (ph.length) kids.push(section('📷 Photos', [gallery(ph)]));
        if (docs.length) kids.push(section('📄 Documents', [gallery(docs)]));
        var mineT = p.lv ? [] : texts.filter(function (x) { return (x.p || []).indexOf(p.i) >= 0; });
        if (mineT.length) kids.push(section(T('📖 Son récit et ses souvenirs'), [el('div', {class: 'fs-people'}, mineT.map(textLink))]));
        if ((p.no || []).length) kids.push(section('📝 Notes', p.no.map(function (t) { return el('p', {class: 'fs-note', text: t}); })));
        if (!p.lv && CM && p.ck) kids.push(section('💬 Commentaires', [commentBox(p.ck, 'Ton commentaire sur cette fiche')]));
        shell(el('article', {class: 'fs-person'}, kids), 'person');
        document.title = name(p) + ' — ' + (D.title || 'Arbre');
    }
    function gallery(list) {
        return el('div', {class: 'fs-gallery'}, list.map(function (m) {
            if (m.gone) return el('div', {class: 'fs-tile is-gone'}, [el('span', {text: '🖼'}), el('small', {text: m.t + ' (image absente)'})]);
            return el('button', {type: 'button', class: 'fs-tile', onclick: function () { lightbox(list.filter(function (x) { return !x.gone; }), m); }}, [el('img', {src: m.th, alt: m.t, loading: 'lazy'}), el('small', {text: m.t + (m.y ? ' · ' + m.y : '')})]);
        }));
    }
    function lightbox(list, cur) {
        var i = Math.max(0, list.indexOf(cur));
        var img = el('img', {alt: ''}), cap = el('p', {}), tr = el('p', {class: 'fs-note'}), cbox = el('div', {class: 'fs-cm-box'});
        var close = function () { box.remove(); document.removeEventListener('keydown', key); };
        var show = function () { var m = list[i]; img.src = m.f; img.alt = m.t; cap.textContent = m.t + (m.y ? ' · ' + m.y : '') + (m.c ? ' · ' + m.c : ''); tr.textContent = m.tr || ''; tr.hidden = !m.tr;
            cbox.textContent = ''; [commentBox(m.ck, m.k === 'doc' ? 'Ton commentaire sur ce document' : 'Ton commentaire sur cette photo'), commentBox(m.tk, 'Ton commentaire sur la transcription')].forEach(function (b) { if (b) cbox.appendChild(b); }); };
        var step = function (d) { i = (i + d + list.length) % list.length; show(); };
        var key = function (e) { if (e.key === 'Escape') close(); if (e.target && e.target.tagName === 'TEXTAREA') return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
        var box = el('div', {class: 'fs-lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Image en grand', onclick: function (e) { if (e.target === box) close(); }}, [
            el('button', {type: 'button', class: 'fs-x', 'aria-label': 'Fermer', onclick: close, text: '×'}),
            list.length > 1 ? el('button', {type: 'button', class: 'fs-prev', 'aria-label': 'Image précédente', onclick: function () { step(-1); }, text: '‹'}) : null,
            el('figure', {}, [img, el('figcaption', {}, [cap, tr, cbox])]),
            list.length > 1 ? el('button', {type: 'button', class: 'fs-next', 'aria-label': 'Image suivante', onclick: function () { step(1); }, text: '›'}) : null]);
        document.body.appendChild(box); document.addEventListener('keydown', key); show(); box.querySelector('.fs-x').focus();
    }

    /* ─── 📖 🕯 les récits et les souvenirs : la liste, puis un texte par page ; un passage se commente avec son 💬 ─── */
    function textTitle(x) { return x.k === 'recit' ? T('Le récit de {n}', {n: name(byI[(x.p || [])[0]])}) : x.t; }
    function textSaid(x) { var s = CM && said[x.ck]; return !!s && (!!s.e || !!String(s.c || '').trim() || Object.keys(s.p || {}).some(function (q) { return String(s.p[q] || '').trim(); })); }
    function textLink(x) {
        var who = x.k === 'recit' ? years(byI[(x.p || [])[0]]) : (x.p || []).slice(0, 3).map(function (i) { return name(byI[i]); }).join(', ');
        return el('a', {class: 'fs-plink', href: '#texte/' + (texts.indexOf(x) + 1)}, [el('span', {class: 'fs-tx-i', 'aria-hidden': 'true', text: x.k === 'recit' ? '📖' : '🕯'}), el('span', {}, [el('b', {text: textTitle(x)}), who ? el('small', {text: ' ' + who}) : null, textSaid(x) ? el('small', {text: ' · ' + T('💬 commenté')}) : null])]);
    }
    var tq = '';
    function renderTexts(keepFocus) {
        var words = fold(tq).split(/\s+/).filter(Boolean);
        var list = texts.filter(function (x) { if (!x._h) x._h = fold([textTitle(x), x.x].concat((x.p || []).map(function (i) { return name(byI[i]); })).join(' ')); return words.every(function (w) { return x._h.indexOf(w) >= 0; }); });
        var find = el('input', {type: 'search', class: 'fs-tx-q', value: tq, placeholder: T('Chercher dans les récits et les souvenirs'), 'aria-label': T('Chercher dans les récits et les souvenirs'), autocomplete: 'off'});
        find.addEventListener('input', function () { tq = find.value; renderTexts(true); });
        var box = el('section', {class: 'fs-index fs-search'}, [el('h2', {text: T('📖 Récits et souvenirs') + ' (' + list.length + ')'}), texts.length > 8 ? find : null, list.length ? null : el('p', {class: 'fs-empty', text: T('Aucun récit ni souvenir ne correspond.')})]);
        [['recit', T('📖 Les récits')], ['souvenir', T('🕯 Les souvenirs')]].forEach(function (g) {
            var l = list.filter(function (x) { return x.k === g[0]; });
            if (l.length) box.appendChild(el('div', {class: 'fs-group'}, [el('h3', {text: g[1]})].concat(l.map(textLink))));
        });
        shell(box, 'texts');
        if (keepFocus) { var i = document.querySelector('.fs-tx-q'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    }
    /** le repère d'un passage : ses mots (300 lettres au plus, coupés entre deux mots), retrouvés dans le texte d'aujourd'hui à la relecture */
    function quoteOf(par) { var s = par.replace(/\s+/g, ' ').trim(); if (s.length <= 300) return s; s = s.slice(0, 299); var k = s.lastIndexOf(' '); return (k > 100 ? s.slice(0, k) : s.slice(0, 298)) + '…'; }
    function passage(x, par) {
        var txt = el('p', {class: 'fs-tx-p', text: par});
        if (!CM || !x.ck || !par.replace(/\[[^\]]*\]/g, '').replace(/[\s!-\/:-@\[-`{-~…—–’«»]/g, '')) return txt; // un passage retiré ne se commente pas
        var q = quoteOf(par), cur = function () { return ((said[x.ck] || {}).p || {})[q] || ''; };
        var ta = el('textarea', {class: 'fs-rv-c', rows: 2, maxlength: 2000, placeholder: 'Un souvenir, une précision…', 'aria-label': T('Ton commentaire sur ce passage')});
        ta.value = cur(); ta.hidden = !cur();
        var b = el('button', {type: 'button', class: 'fs-tx-b', 'aria-label': T('💬 Commenter ce passage'), title: T('💬 Commenter ce passage'), 'aria-expanded': ta.hidden ? 'false' : 'true', text: '💬', onclick: function () { ta.hidden = !ta.hidden && !ta.value.trim(); b.setAttribute('aria-expanded', ta.hidden ? 'false' : 'true'); if (!ta.hidden) ta.focus(); }});
        ta.addEventListener('input', function () { var s = said[x.ck] || {}; s.p = s.p || {}; if (ta.value.trim()) s.p[q] = ta.value.slice(0, 2000); else delete s.p[q]; said[x.ck] = s; ckeep(); cCount(); });
        return el('div', {class: 'fs-tx-row'}, [txt, b, ta]);
    }
    function renderText(x) {
        if (!x) return renderTexts();
        var pics = (x.md || []).map(function (k) { return media[k]; }).filter(Boolean);
        var who = (x.p || []).map(function (i) { return byI[i]; }).filter(Boolean);
        var kids = [el('p', {}, [el('a', {href: '#recits', text: '← ' + T('📖 Récits et souvenirs')})]),
            el('section', {class: 'fs-card fs-tx'}, [el('h2', {text: (x.k === 'recit' ? '📖 ' : '🕯 ') + textTitle(x)})].concat(String(x.x || '').split(/\n+/).filter(function (s) { return s.trim(); }).map(function (par) { return passage(x, par); }), [x.cut ? el('p', {class: 'fs-muted', text: T('La suite de ce texte est trop longue pour cette copie.')}) : null])),
            pics.length ? section('📷 Photos', [gallery(pics)]) : null, who.length ? section('👥 ' + T('Avec'), [el('div', {class: 'fs-people'}, who.map(function (p) { return personLink(p); }))]) : null,
            CM && x.ck ? section('💬 Commentaires', [commentBox(x.ck, T(x.k === 'recit' ? 'Ton commentaire sur ce récit' : 'Ton commentaire sur ce souvenir'))]) : null];
        shell(el('article', {class: 'fs-person'}, kids), 'texts');
        document.title = textTitle(x) + ' — ' + (D.title || 'Arbre');
    }

    /* ─── l'arbre des ascendants (4 générations) ─── */
    function renderTree(p) {
        if (!p) return renderHome();
        var gens = [[p]];
        for (var g = 1; g < 4; g++) { var row = []; gens[g - 1].forEach(function (x) { var pr = x ? parentsOf(x) : [null, null]; row.push(pr[0] || null, pr[1] || null); }); gens.push(row); }
        var cols = gens.map(function (row, g) {
            return el('div', {class: 'fs-tcol'}, row.map(function (x, k) {
                if (!x) return el('div', {class: 'fs-tbox is-empty'}, [el('span', {text: g ? (k % 2 ? 'Mère inconnue' : 'Père inconnu') : ''})]);
                return el('a', {class: 'fs-tbox fs-sex-' + x.s, href: g ? '#arbre/' + x.i : '#p/' + x.i, title: g ? 'Voir ses ancêtres' : 'Ouvrir sa fiche'}, [el('b', {text: name(x)}), el('small', {text: years(x)})]);
            }));
        });
        var heads = ['', 'Parents', 'Grands-parents', 'Arrière-grands-parents'].map(function (t) { return el('h3', {class: 'fs-thead', text: t}); });
        var main = el('section', {class: 'fs-tree-page'}, [el('div', {class: 'fs-tree-head'}, [el('h2', {text: 'Les ancêtres de ' + name(p)}), el('a', {class: 'fs-btn', href: '#p/' + p.i, text: '👤 Sa fiche'})]),
            el('p', {class: 'fs-muted', text: 'Clique sur un ancêtre pour remonter plus haut.'}), el('div', {class: 'fs-tree'}, heads.concat(cols))]);
        shell(main, 'tree');
    }

    function render() {
        var h = decodeURIComponent(location.hash.replace(/^#/, ''));
        var m = /^(p|arbre|texte)\/(\d+)$/.exec(h);
        document.title = D.title || 'Arbre de la famille';
        if (m && m[1] === 'texte') renderText(texts[Number(m[2]) - 1]);
        else if (m) { var p = byI[Number(m[2])]; if (m[1] === 'p') renderPerson(p); else renderTree(p && !p.lv ? p : null); }
        else if (h === 'personnes') renderIndex();
        else if (h === 'recits' && texts.length) renderTexts();
        else renderHome();
        window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', render);
    document.addEventListener('keydown', function (e) { if (e.key === '/' && document.activeElement && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); var s = document.getElementById('fs-q'); if (s) s.focus(); } });
    render();
})();
