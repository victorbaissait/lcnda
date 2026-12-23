/* LCNDA — 🎲 Jeux traditionnels : les matières et les pièces, dessinées (canvas) — bois, pierre, tissu, sable, papier, herbe ;
 * jetons, billes, coquillages, galets ; visages d'ancêtres (la photo quand elle existe, sinon un portrait dessiné selon le sexe et l'époque).
 * Ce sont les dessins de la maquette validée (docs/design/jeux-qui-manquent.html), communs aux jeux posés sur app-jeu-trad.js.
 * window.LCNDA_JEUX_DESSIN (D) :
 *   hasard et outils   rng(graine) → () => 0..1 · mix(liste, hasard) · ease(k) · along(points, k) · mixColor(a, b, k) · shade(couleur, k) · alpha(couleur, a) · ink(fond)
 *   formes             rr(c, x, y, w, h, r) · poly(c, points) · off(w, h, dessin[, échelle]) → un dessin gardé (à poser avec put)
 *   matières           wood · grain · light · matter(c, x, y, w, h, 'bois'|'boisfonce'|'pierre'|'lave'|'sable'|'papier'|'tissu'|'herbe'|'neige'|'terre', graine[, couleur])
 *   pièces             disc · ball · cauri · galet · piece(c, x, y, r, {kind, color, person, ring, up}) · mark (sélection, coup possible, prise)
 *   textes             txt(c, texte, x, y, taille, {a, w, f, m, h, hw, c})
 *   personnes          face(c, x, y, r, personne ou numéro, {ring, rw, bg, bg2, sq, nu}) · nameOf(personne)
 * Sans écran (Node) : fake(w, h) rend un faux canvas qui compte les ordres, pour essayer un dessin sans navigateur.
 */
(function (root) {
    'use strict';
    const D = {};
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════ hasard et outils ═════ */
    D.rng=s=>{let a=s>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
    D.mix=(l,R=Math.random)=>{const a=l.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
    D.ease=k=>k<.5?2*k*k:1-(2-2*k)**2/2;
    D.along=(L,k)=>{let t=0;const d=[];for(let i=1;i<L.length;i++){const q=Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);d.push(q);t+=q}let s=t*k;for(let i=0;i<d.length;i++){if(s<=d[i]||i===d.length-1){const u=d[i]?Math.min(1,s/d[i]):0;return[L[i][0]+(L[i+1][0]-L[i][0])*u,L[i][1]+(L[i+1][1]-L[i][1])*u]}s-=d[i]}return L[0]};
    const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')); const n = parseInt(m ? m[1] : '888888', 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const toHex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    /** une couleur entre deux autres (k de 0 à 1) ; plus claire (k > 0) ou plus foncée (k < 0) ; transparente */
    D.mixColor = (a, b, k) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * clamp(k, 0, 1))); };
    D.shade = (c, k) => D.mixColor(c, k < 0 ? '#000000' : '#ffffff', Math.abs(k));
    D.alpha = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`; };
    /** encre lisible sur ce fond : noire ou blanche */
    D.ink = c => { const [r, g, b] = hex(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b > .36 ? '#14100c' : '#ffffff'; };

    /* ═════ formes ═════ */
    D.rr=(c,x,y,w,h,r)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()};
    D.poly = (c, pts, close = true) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
    /** un dessin fait une fois et gardé (fond, plateau) ; k = finesse (2 : net sur un écran fin). À poser avec D.put(c, dessin). */
    D.off = (w, h, fn, k = 1) => { const o = root.document ? root.document.createElement('canvas') : D.fake(w, h); o.width = Math.round(w * k); o.height = Math.round(h * k); o._w = w; o._h = h; const g = o.getContext('2d'); if (k !== 1) g.scale(k, k); fn(g, w, h); return o; };
    D.put = (c, o, x = 0, y = 0) => c.drawImage(o, x, y, o._w || o.width, o._h || o.height);

    /* ═════ matières ═════ */
    D.wood=(c,x,y,w,h,a='#c08a54',b='#6f4220',seed=1,pl=1)=>{const R=D.rng(seed);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();const ph=h/pl;for(let p=0;p<pl;p++){const y0=y+p*ph;c.globalAlpha=1;c.fillStyle=a;c.fillRect(x,y0,w,ph+1);c.globalAlpha=.05+.17*R();c.fillStyle=R()<.55?b:'#fff0cf';c.fillRect(x,y0,w,ph+1);c.strokeStyle=b;const n=Math.max(6,Math.round(ph/5)),k=R()*9,q=R()*9;for(let i=0;i<=n;i++){c.globalAlpha=.05+.26*R()*R();c.lineWidth=.8+2.4*R();c.beginPath();for(let j=0;j<=14;j++){const u=j/14,X=x+u*w,Y=y0+i/n*ph+Math.sin(u*5+k+i*.13)*Math.min(16,ph*.05)+Math.sin(u*11+q+i*.3)*Math.min(6,ph*.02);j?c.lineTo(X,Y):c.moveTo(X,Y)}c.stroke()}if(R()<.6){const kx=x+w*(.15+.7*R()),ky=y0+ph*(.3+.4*R());c.globalAlpha=.3;c.lineWidth=1.4;for(let r=Math.min(ph*.16,15);r>2;r-=3){c.beginPath();c.ellipse(kx,ky,r*1.8,r,0,0,7);c.stroke()}}if(pl>1){c.globalAlpha=.55;c.fillStyle='#2a1608';c.fillRect(x,y0+ph-2,w,2.4);c.globalAlpha=.22;c.fillStyle='#fff';c.fillRect(x,y0,w,1.6)}}c.restore()};
    D.grain=(c,x,y,w,h,n,cols,seed=1,s=2.4)=>{const R=D.rng(seed);c.save();for(let i=0;i<n;i++){c.globalAlpha=.08+.3*R();c.fillStyle=cols[Math.floor(R()*cols.length)];const q=.6+R()*s;c.fillRect(x+R()*w,y+R()*h,q,q)}c.restore()};
    D.light=(c,w,h,k=.32,x=.35,y=.25)=>{const g=c.createRadialGradient(w*x,h*y,10,w*.5,h*.5,Math.hypot(w,h)*.62);g.addColorStop(0,`rgba(255,250,225,${k*.75})`);g.addColorStop(.45,'rgba(255,250,225,0)');g.addColorStop(1,`rgba(10,6,0,${k})`);c.fillStyle=g;c.fillRect(0,0,w,h)};
    const MATTER = {bois: ['#c08a54', '#6f4220'], boisclair: ['#e0bb85', '#8d5a2b'], boisfonce: ['#7a4a26', '#2f1a0b'], pierre: ['#b9b2a4', '#7d7668'], lave: ['#3b3a3d', '#17161a'], sable: ['#dcc08a', '#a88749'], papier: ['#f2e8cf', '#c9b48a'], tissu: ['#1b2f52', '#101d35'], herbe: ['#7fa552', '#4e7330'], neige: ['#f3f6fa', '#c3d0de'], terre: ['#9a6b45', '#5c3c22']};
    D.MATTERS = Object.keys(MATTER);
    /** une matière posée dans un rectangle ; col remplace sa couleur */
    D.matter = (c, x, y, w, h, kind = 'bois', seed = 1, col = '') => {
        const [a0, b0] = MATTER[kind] || MATTER.bois, a = col || a0, b = col ? D.shade(col, -.45) : b0, R = D.rng(seed * 7919 + 13);
        if (/^bois/.test(kind)) { D.wood(c, x, y, w, h, a, b, seed, h > 420 ? 5 : 1); return; }
        c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = a; c.fillRect(x, y, w, h);
        if (kind === 'tissu') { c.globalAlpha = .12; c.strokeStyle = '#ffffff'; c.lineWidth = 1; for (let i = 0; i < w + h; i += 7) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i - h, y + h); c.stroke(); } c.strokeStyle = '#000000'; for (let i = -h; i < w; i += 7) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + h, y + h); c.stroke(); } }
        else if (kind === 'papier') { for (let i = 0; i < 26; i++) { const r = 30 + R() * 150, X = x + R() * w, Y = y + R() * h, g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, D.alpha(b, .16)); g.addColorStop(1, D.alpha(b, 0)); c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } }
        else { // pierre, lave, sable, herbe, neige, terre : des taches douces puis du grain
            for (let i = 0; i < 40; i++) { const r = 40 + R() * 170, X = x + R() * w, Y = y + R() * h, k = R() < .5 ? b : '#ffffff', g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, D.alpha(k, k === b ? .2 : .1)); g.addColorStop(1, D.alpha(k, 0)); c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r); }
            if (kind === 'herbe') { c.lineWidth = 1.6; c.lineCap = 'round'; const n = Math.min(2600, Math.round(w * h / 340)); for (let i = 0; i < n; i++) { const X = x + R() * w, Y = y + R() * h, l = 4 + R() * 8; c.strokeStyle = D.alpha(R() < .5 ? b : D.shade(a, .35), .35); c.beginPath(); c.moveTo(X, Y); c.lineTo(X + (R() - .5) * 5, Y - l); c.stroke(); } }
            if (kind === 'sable') { c.lineWidth = 1.4; for (let i = 0; i < h / 26; i++) { c.strokeStyle = D.alpha(i % 2 ? b : '#ffffff', .16); c.beginPath(); for (let j = 0; j <= 20; j++) { const X = x + w * j / 20, Y = y + i * 26 + Math.sin(j * .7 + i) * 5; j ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); } }
        }
        c.restore();
        D.grain(c, x, y, w, h, Math.min(3000, Math.round(w * h / 300)), [b, D.shade(a, .4)], seed, kind === 'pierre' || kind === 'lave' ? 2.8 : 1.8);
    };

    /* ═════ pièces ═════ */
    D.disc=(c,x,y,r,col,ring)=>{c.save();c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=r*.35;c.shadowOffsetX=r*.12;c.shadowOffsetY=r*.22;c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.shadowColor='transparent';const g=c.createRadialGradient(x-r*.4,y-r*.5,r*.05,x,y,r*1.05);g.addColorStop(0,'rgba(255,255,255,.62)');g.addColorStop(.35,'rgba(255,255,255,.12)');g.addColorStop(.8,'rgba(0,0,0,.12)');g.addColorStop(1,'rgba(0,0,0,.45)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();if(ring){c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=r*.08;c.beginPath();c.arc(x,y,r*.68,0,7);c.stroke();c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=r*.04;c.beginPath();c.arc(x,y,r*.73,0,7);c.stroke()}c.restore()};
    D.ball=(c,x,y,r,col)=>{c.save();c.fillStyle='rgba(0,0,0,.32)';c.beginPath();c.ellipse(x+r*.3,y+r*.42,r*1.02,r*.92,0,0,7);c.fill();c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill();let g=c.createRadialGradient(x-r*.35,y-r*.4,r*.05,x-r*.1,y-r*.1,r*1.15);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.16,'rgba(255,255,255,.35)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.6)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();g=c.createRadialGradient(x+r*.35,y+r*.5,0,x+r*.35,y+r*.5,r*.6);g.addColorStop(0,'rgba(255,255,255,.28)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.restore()};
    D.cauri=(c,x,y,r,rot=0,open=true)=>{c.save();c.translate(x,y);c.rotate(rot);c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=r*.4;c.shadowOffsetY=r*.22;const g=c.createRadialGradient(-r*.3,-r*.35,r*.05,0,0,r*1.1);g.addColorStop(0,'#fffdf4');g.addColorStop(.55,open?'#f0dfba':'#e9d3a2');g.addColorStop(1,open?'#a9834e':'#8c6434');c.fillStyle=g;c.beginPath();c.ellipse(0,0,r,r*.68,0,0,7);c.fill();c.shadowColor='transparent';if(open){c.fillStyle='#4a2c14';c.beginPath();c.ellipse(0,0,r*.76,r*.1,.04,0,7);c.fill();c.strokeStyle='#5b3a1c';c.lineWidth=Math.max(1,r*.05);for(let i=-5;i<6;i++){c.beginPath();c.moveTo(i*r*.13,-r*.24);c.lineTo(i*r*.13,-r*.06);c.moveTo(i*r*.13,r*.07);c.lineTo(i*r*.13,r*.25);c.stroke()}}else{c.strokeStyle='rgba(90,55,20,.55)';c.lineWidth=r*.09;c.beginPath();c.ellipse(0,0,r*.62,r*.36,0,0,7);c.stroke();c.fillStyle='rgba(255,255,255,.75)';c.beginPath();c.ellipse(-r*.25,-r*.2,r*.22,r*.08,-.3,0,7);c.fill()}c.restore()};
    D.galet=(c,x,y,r,a='#3a3f48',b='#14171c')=>{c.save();c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=r*.4;c.shadowOffsetY=r*.24;const g=c.createRadialGradient(x-r*.35,y-r*.4,r*.05,x,y,r*1.1);g.addColorStop(0,'#c9d0d8');g.addColorStop(.18,a);g.addColorStop(1,b);c.fillStyle=g;c.beginPath();c.ellipse(x,y,r,r*.86,.3,0,7);c.fill();c.restore()};
    /** une pièce de jeu : kind 'jeton' (bois peint), 'galet', 'coquillage', 'bille', 'portrait' (l'ancêtre dans un jeton), 'plat' (sans ombre, à imprimer) */
    D.piece = (c, x, y, r, o = {}) => {
        const col = o.color || '#c0392b', k = o.kind || 'jeton';
        if (k === 'galet') D.galet(c, x, y, r, D.mixColor(col, '#3a3f48', .25), D.shade(col, -.6));
        else if (k === 'coquillage') D.cauri(c, x, y, r * 1.08, o.rot ?? -.5, o.open !== false);
        else if (k === 'bille') D.ball(c, x, y, r, col);
        else if (k === 'portrait' && o.person != null) { D.disc(c, x, y, r * 1.06, col); D.face(c, x, y, r * .88, o.person); }
        else if (k === 'plat') { c.save(); c.fillStyle = col; c.strokeStyle = '#000'; c.lineWidth = Math.max(1.5, r * .1); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.restore(); }
        else D.disc(c, x, y, r, col, 1);
        if (o.sign) { // un signe dans le jeton (daltonien : la forme dit le camp, pas seulement la couleur) : 1 rond creux, 2 croix, 3 carré, 4 triangle
            c.save(); c.strokeStyle = D.ink(col); c.lineWidth = Math.max(2, r * .16); const q = r * .42; c.beginPath();
            if (o.sign === 1) c.arc(x, y, q, 0, 7); else if (o.sign === 2) { c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q); } else if (o.sign === 3) c.rect(x - q, y - q, 2 * q, 2 * q); else { c.moveTo(x, y - q * 1.1); c.lineTo(x + q, y + q * .8); c.lineTo(x - q, y + q * .8); c.closePath(); }
            c.stroke(); c.restore();
        }
        if (o.up) { c.save(); c.strokeStyle = '#ffc400'; c.lineWidth = Math.max(3, r * .16); c.beginPath(); c.arc(x, y, r * 1.22, 0, 7); c.stroke(); c.restore(); }
    };
    /** les repères du plateau, les mêmes dans tous les jeux : 'sel' (pièce choisie), 'go' (où l'on peut aller), 'take' (prise), 'last' (dernier coup), 'hint' (conseil) */
    D.mark = (c, x, y, r, kind) => {
        c.save();
        if (kind === 'go') { c.fillStyle = 'rgba(255,196,0,.92)'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(1, r * .06); c.beginPath(); c.arc(x, y, r * .36, 0, 7); c.fill(); c.stroke(); }
        else { c.strokeStyle = {sel: '#ffc400', take: '#e0251b', last: 'rgba(255,196,0,.8)', hint: '#17a34a'}[kind] || '#ffc400'; c.lineWidth = Math.max(3, r * (kind === 'last' ? .1 : .17)); if (kind === 'hint') c.setLineDash([r * .4, r * .22]); c.beginPath(); c.arc(x, y, r * 1.22, 0, 7); c.stroke(); }
        c.restore();
    };

    /* ═════ textes ═════ */
    D.txt=(c,t,x,y,s,o={})=>{c.save();c.textAlign=o.a||'center';c.textBaseline='middle';const f=k=>`${o.w||700} ${k}px ${o.f||'Georgia,"Times New Roman",serif'}`;c.font=f(s);if(o.m){const w=c.measureText(t).width;if(w>o.m)c.font=f(Math.max(11,s*o.m/w))}if(o.h){c.lineJoin='round';c.strokeStyle=o.h;c.lineWidth=o.hw||s*.24;c.strokeText(t,x,y)}c.fillStyle=o.c||'#1c140c';c.fillText(t,x,y);c.restore()};

    /* ═════ personnes ═════ */
    // des visages dessinés : prénom, nom, sexe, naissance, décès, métier, village, coiffe, barbe, cheveux, habit (noms inventés, pour les exemples)
    D.P = [['Antoine','MAZAUD','m',1842,1911,'sabotier','Uzerche','chapeau','moustache','#4a3526','#3d4a5c'],
        ['Jeanne','LACOMBE','f',1848,1926,'couturière','Tulle','coiffe','','#6b4a2c','#5a3247'],
        ['Pierre','DURAND','m',1815,1884,'meunier','Figeac','bonnet','barbe','#b9b2a6','#6b5a41'],
        ['Catherine','VALOMBRE','f',1821,1897,'fileuse','Ussel','chignon','','#3a2b20','#2f4a3f'],
        ['Léonard','MAZAUD','m',1788,1856,'maçon','Guéret','casquette','favoris','#2f241b','#4d4034'],
        ['Marguerite','DURAND','f',1793,1871,'dentellière','Aurillac','coiffe','','#cfc8bb','#39445f'],
        ['François','VALOMBRE','m',1866,1939,'facteur','Cahors','kepi','moustache','#5a3d25','#26355c'],
        ['Marie','LACOMBE','f',1870,1951,'institutrice','Brive','chignon','','#7a5636','#3d3a48'],
        ['Jean','LACOMBE','m',1824,1890,'charpentier','Limoges','chapeau','barbe','#8a8178','#54422f'],
        ['Anne','MAZAUD','f',1851,1933,'lavandière','Eymoutiers','foulard','','#3f2c1e','#7a4a33'],
        ['Martial','DURAND','m',1779,1848,'colporteur','Aubusson','tricorne','','#d8d2c6','#5d3a3a'],
        ['Louise','VALOMBRE','f',1802,1880,'nourrice','Bellac','coiffe','','#8f7a63','#4a5a4a']];
    const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
    /** l'allure d'une personne sans photo : son sexe, son époque, toujours la même pour la même personne */
    D.look = who => {
        if (who == null || typeof who === 'number') return D.P[(Number(who) || 0) % D.P.length];
        const f = who.g === 'f' || who.gender === 'female', y = Number(who.by) || 1850, h = hash(who.id ?? who.name ?? ''), pick = (l, k) => l[(h >> k) % l.length];
        const hats = f ? (y < 1880 ? ['coiffe', 'foulard', 'chignon', 'coiffe'] : ['chignon', 'chignon', '', 'foulard']) : y < 1800 ? ['tricorne', 'bonnet', 'chapeau'] : y < 1900 ? ['chapeau', 'casquette', 'bonnet', ''] : ['', 'casquette', ''];
        return [who.first || '', who.last || '', f ? 'f' : 'm', y, 0, '', '', pick(hats, 0), f ? '' : pick(y < 1920 ? ['moustache', 'barbe', 'favoris', ''] : ['', '', 'moustache'], 3), pick(['#4a3526', '#2f241c', '#6b4a2c', '#8a8178', '#3a2b20', '#b9b2a6'], 5), pick(['#3d4a5c', '#5a3247', '#6b5a41', '#2f4a3f', '#4d4034', '#39445f'], 8)];
    };
    D.nameOf = who => (who == null || typeof who === 'number' ? `${D.look(who)[0]} ${D.look(who)[1]}` : who.name || `${who.first || ''} ${String(who.last || '').toLocaleUpperCase('fr-FR')}`.trim());
    const drawn = (c,x,y,r,who,o={})=>{const p=D.look(who),f=p[2]==='f',hr=p[9],E=(X,Y,a,b,t=0,s=0,e=7)=>{c.beginPath();c.ellipse(X,Y,a,b,t,s,e)};c.save();if(!o.sq){c.beginPath();c.arc(x,y,r,0,7);c.clip()}c.translate(x,y);c.scale(r/100,r/100);if(!o.nu){const g=c.createRadialGradient(-30,-45,10,0,0,150);g.addColorStop(0,o.bg||'#efe4cb');g.addColorStop(1,o.bg2||'#a98f66');c.fillStyle=g;c.fillRect(-150,-150,300,300)}
         c.fillStyle=p[10];c.beginPath();c.moveTo(-92,130);c.bezierCurveTo(-92,60,-62,46,-26,38);c.lineTo(26,38);c.bezierCurveTo(62,46,92,60,92,130);c.closePath();c.fill();c.fillStyle='rgba(0,0,0,.18)';c.beginPath();c.moveTo(20,38);c.bezierCurveTo(62,46,92,60,92,130);c.lineTo(40,130);c.closePath();c.fill();
         if(f){if(p[7]==='chignon'){c.fillStyle=hr;E(0,-62,24,20);c.fill()}c.fillStyle=hr;E(0,-16,42,46);c.fill()}
         c.fillStyle='#c9956f';c.beginPath();c.moveTo(-15,18);c.lineTo(15,18);c.lineTo(18,48);c.lineTo(0,58);c.lineTo(-18,48);c.fill();
         if(f){c.fillStyle='#fbf7ec';E(0,54,30,12);c.fill();c.fillStyle='#c9a24a';E(0,62,5,6);c.fill()}else{c.fillStyle='#fbf7ec';c.beginPath();c.moveTo(-20,42);c.lineTo(0,66);c.lineTo(20,42);c.lineTo(12,100);c.lineTo(-12,100);c.fill();c.fillStyle='#5a1f1f';c.beginPath();c.moveTo(0,60);c.lineTo(12,52);c.lineTo(12,68);c.lineTo(-12,52);c.lineTo(-12,68);c.fill()}
         c.fillStyle='#d9a47c';E(-35,-8,7,11);c.fill();E(35,-8,7,11);c.fill();const s=c.createRadialGradient(-12,-24,4,0,-8,56);s.addColorStop(0,'#f6d3b0');s.addColorStop(1,'#cf9a72');c.fillStyle=s;E(0,-8,35,44);c.fill();
         c.fillStyle='#2a1c14';E(-13,-10,3.6,4.2);c.fill();E(13,-10,3.6,4.2);c.fill();c.fillStyle='#fff';E(-12,-11.5,1.2,1.2);c.fill();E(14,-11.5,1.2,1.2);c.fill();c.strokeStyle=f?'#5b3b28':hr;c.lineWidth=f?2.2:3.6;c.lineCap='round';c.beginPath();c.moveTo(-20,-20);c.quadraticCurveTo(-13,-24,-6,-20);c.moveTo(6,-20);c.quadraticCurveTo(13,-24,20,-20);c.stroke();
         c.strokeStyle='rgba(120,65,35,.75)';c.lineWidth=2.4;c.beginPath();c.moveTo(1,-8);c.quadraticCurveTo(7,4,-1,5);c.stroke();c.fillStyle='rgba(214,110,90,.28)';E(-21,6,8,6);c.fill();E(21,6,8,6);c.fill();c.strokeStyle=f?'#a8403a':'#8c4a3a';c.lineWidth=3;c.beginPath();c.moveTo(-9,17);c.quadraticCurveTo(0,22,9,17);c.stroke();
         if(p[8]==='barbe'){c.fillStyle=hr;c.beginPath();c.moveTo(-34,-2);c.bezierCurveTo(-34,40,-18,58,0,60);c.bezierCurveTo(18,58,34,40,34,-2);c.bezierCurveTo(26,14,14,10,0,10);c.bezierCurveTo(-14,10,-26,14,-34,-2);c.fill();c.strokeStyle='#8c4a3a';c.lineWidth=3;c.beginPath();c.moveTo(-8,18);c.quadraticCurveTo(0,22,8,18);c.stroke()}
         if(p[8]==='moustache'){c.fillStyle=hr;c.beginPath();c.moveTo(0,8);c.bezierCurveTo(10,4,22,12,28,6);c.bezierCurveTo(24,20,8,18,0,13);c.bezierCurveTo(-8,18,-24,20,-28,6);c.bezierCurveTo(-22,12,-10,4,0,8);c.fill()}
         if(p[8]==='favoris'){c.fillStyle=hr;E(-32,6,6,20,.15);c.fill();E(32,6,6,20,-.15);c.fill()}
         c.fillStyle=hr;if(f){c.beginPath();c.moveTo(-37,-6);c.bezierCurveTo(-40,-60,40,-60,37,-6);c.bezierCurveTo(30,-34,8,-38,0,-40);c.bezierCurveTo(-8,-38,-30,-34,-37,-6);c.fill()}else{c.beginPath();c.moveTo(-36,-12);c.bezierCurveTo(-42,-62,42,-62,36,-12);c.bezierCurveTo(32,-32,20,-38,0,-36);c.bezierCurveTo(-20,-38,-32,-32,-36,-12);c.fill()}
         const H=p[7];if(H==='chapeau'){c.fillStyle='#2b2320';E(0,-40,62,12);c.fill();c.beginPath();c.moveTo(-36,-42);c.bezierCurveTo(-36,-86,-18,-84,0,-80);c.bezierCurveTo(18,-84,36,-86,36,-42);c.fill();c.fillStyle='#6d5a48';c.fillRect(-36,-52,72,9)}
         if(H==='casquette'||H==='kepi'){c.fillStyle=H==='kepi'?'#26355c':'#4b3b2e';c.beginPath();c.moveTo(-39,-34);c.bezierCurveTo(-46,-78,46,-78,39,-34);c.fill();c.fillStyle='#17120e';E(0,-34,36,9,0,0,Math.PI);c.fill();if(H==='kepi'){c.fillStyle='#c9a24a';c.fillRect(-39,-44,78,5);E(0,-56,6,6);c.fill()}}
         if(H==='bonnet'){c.fillStyle='#efe9dc';c.beginPath();c.moveTo(-38,-26);c.bezierCurveTo(-44,-74,20,-92,52,-64);c.bezierCurveTo(40,-62,38,-44,38,-26);c.bezierCurveTo(14,-38,-14,-38,-38,-26);c.fill();c.strokeStyle='#b9ad97';c.lineWidth=3;c.beginPath();c.moveTo(-37,-30);c.bezierCurveTo(-14,-42,14,-42,37,-30);c.stroke()}
         if(H==='tricorne'){c.fillStyle='#201a18';c.beginPath();c.moveTo(-66,-38);c.quadraticCurveTo(0,-62,66,-38);c.quadraticCurveTo(30,-84,0,-86);c.quadraticCurveTo(-30,-84,-66,-38);c.fill();c.strokeStyle='#b8924a';c.lineWidth=3;c.beginPath();c.moveTo(-66,-38);c.quadraticCurveTo(0,-62,66,-38);c.stroke()}
         if(H==='coiffe'){c.fillStyle='#fdfaf2';c.beginPath();c.moveTo(-42,2);c.bezierCurveTo(-58,-74,58,-74,42,2);c.bezierCurveTo(38,-30,20,-40,0,-41);c.bezierCurveTo(-20,-40,-38,-30,-42,2);c.fill();c.strokeStyle='#cfc4ab';c.lineWidth=2;for(let i=-4;i<5;i++){c.beginPath();c.moveTo(i*8,-41+Math.abs(i)*2.4);c.lineTo(i*10,-57+Math.abs(i)*3.4);c.stroke()}}
         if(H==='foulard'){c.fillStyle='#b5452f';c.beginPath();c.moveTo(-41,4);c.bezierCurveTo(-54,-72,54,-72,41,4);c.bezierCurveTo(36,-30,18,-40,0,-41);c.bezierCurveTo(-18,-40,-36,-30,-41,4);c.fill();c.fillStyle='#f3dfa9';for(let i=0;i<9;i++){E(-30+i*7.6,-44-Math.sin(i/8*Math.PI)*9,2,2);c.fill()}}
         c.restore();if(o.ring){c.save();c.strokeStyle=o.ring;c.lineWidth=o.rw||r*.12;c.beginPath();c.arc(x,y,r-(o.rw||r*.12)/2,0,7);c.stroke();c.restore()}};
    /** le visage : sa photo si elle est chargée (personne.img), sinon le portrait dessiné */
    D.face = (c, x, y, r, who, o = {}) => {
        const im = who && typeof who === 'object' ? who.img : null, iw = im && (im.naturalWidth || im.width), ih = im && (im.naturalHeight || im.height);
        if (!iw || !ih) { drawn(c, x, y, r, who, o); return; }
        c.save(); c.beginPath(); if (o.sq) c.rect(x - r, y - r, 2 * r, 2 * r); else c.arc(x, y, r, 0, 7); c.clip();
        const s = Math.max(2 * r / iw, 2 * r / ih); try { c.drawImage(im, x - iw * s / 2, y - Math.min(ih * s / 2, r + (ih * s - 2 * r) * .22), iw * s, ih * s); } catch (_) { /* image pas prête */ }
        c.restore(); if (o.ring) { c.save(); c.strokeStyle = o.ring; c.lineWidth = o.rw || r * .12; c.beginPath(); c.arc(x, y, r - c.lineWidth / 2, 0, 7); c.stroke(); c.restore(); }
    };

    /* ═════ sans écran : un faux canvas ═════ */
    D.fake = (w = 100, h = 100) => {
        const log = {n: 0, texts: [], bad: 0}, grad = {addColorStop() {}};
        const num = a => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) log.bad++; };
        const ctx = new Proxy({canvas: null, _log: log}, {
            get: (t, k) => { if (k in t) return t[k]; if (k === 'measureText') return s => ({width: String(s).length * 6}); if (/^create/.test(String(k))) return (...a) => { num(a); return grad; }; if (k === 'getImageData') return (x, y, W, H) => ({width: W, height: H, data: new Uint8ClampedArray(W * H * 4)}); return (...a) => { log.n++; num(a); if (k === 'fillText') log.texts.push(String(a[0])); }; },
            set: (t, k, v) => { t[k] = v; if (typeof v === 'number' && !Number.isFinite(v)) log.bad++; return true; },
        });
        return {width: w, height: h, _w: w, _h: h, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,', _log: log};
    };

    root.LCNDA_JEUX_DESSIN = D;
    if (typeof module === 'object' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
