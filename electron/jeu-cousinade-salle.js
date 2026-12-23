'use strict';
/**
 * 📱 La salle de jeu de la cousinade (jeux « 📱 Le quiz de la cousinade sur les téléphones » et « 📖 Le dictionnaire des vieux
 * mots » sur les téléphones, et « 📱 Chacun sur son téléphone » des jeux traditionnels ; écrans : assets/js/app-jeu-cousinade.js ; page du téléphone : assets/js/app-jeu-cousinade-telephone.js).
 * Aucune dépendance à Electron : ce module se teste seul (tests/test-jeux-cousinade.js).
 *
 * POURQUOI UN PETIT SERVEUR À PART, ET PAS LA PORTE DU WIFI
 *  - Les téléphones des invités ne sont pas des appareils acceptés (pas de jeton, pas de mot de passe de la généalogie) : ils ne
 *    doivent rien voir de la base. Ce serveur n'a AUCUN chemin vers PHP ni vers la base : il ne sait servir que sa page, trois
 *    fichiers, les mots de la langue, et quatre actions de jeu. Ce que l'écran de la salle lui donne (le texte de la question,
 *    les réponses proposées, le classement) est déjà filtré par l'écran (jamais un vivant ni une fiche confidentielle).
 *  - Technique : sondage court en HTTP (le téléphone demande l'état toutes les secondes), rien d'autre : ni WebSocket, ni service
 *    en ligne. Il marche partout où l'app de bureau marche ; le serveur PHP intégré n'a pas à tenir de connexion ouverte.
 *
 * CE QUI EST OUVERT, ET QUAND
 *  - Rien tant qu'on n'ouvre pas une salle (bouton de l'écran du jeu, fenêtre principale seulement : main.js, fromApp).
 *  - Ouverte : un serveur HTTP qui écoute SEULEMENT sur l'adresse privée de cet ordinateur (comme la porte du wifi : jamais
 *    0.0.0.0 ni une adresse publique) ; toute connexion qui ne vient pas d'une adresse privée du même réseau est coupée avant
 *    d'être lue ; nom d'hôte vérifié (contre le « DNS rebinding »), origine exacte exigée pour écrire, corps JSON de 2 Ko au plus.
 *  - Elle se ferme toute seule : l'écran du jeu ne la demande plus depuis 90 s (fenêtre fermée, autre écran), 30 min sans
 *    question nouvelle, 4 h au plus, mise en veille, l'adresse de cet ordinateur change, trop de codes faux, l'app se ferme.
 *
 * QUI ENTRE : le code de partie à 4 chiffres affiché sur l'écran de la salle (5 codes faux par adresse → 5 min d'attente ;
 * 60 codes faux en tout → la salle se ferme) et un pseudo (20 caractères, sans caractère de contrôle). Le téléphone reçoit un
 * jeton aléatoire (32 octets ; seule son empreinte est gardée) qu'il envoie dans l'en-tête x-jeu-joueur (pas de cookie : rien à
 * voler par une autre page). 30 joueurs au plus, 6 par adresse. Débit limité par adresse (429).
 *
 * L'ÉTAPE « plateau » (jeux traditionnels, assets/js/app-jeu-trad-telephones.js) : une image du plateau (PNG, JPEG ou WebP, 700 Ko au plus,
 * vérifiée à son contenu, donnée seulement aux téléphones entrés dans la partie), et, pour le joueur dont c'est le tour, les points qu'il peut
 * toucher. Le téléphone ne renvoie qu'un de ces points (ou deux nombres bornés : direction et force) ; à main cachée, chacun n'a que son image.
 *
 * CE QUI EST GARDÉ : en mémoire seulement, le temps de la partie (pseudos, réponses, points) ; rien sur le disque, rien dans la
 * généalogie. La salle fermée, tout est oublié.
 */
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { isPrivateAddress, sameNetwork, pickLanAddress, normalizeIp, cleanName } = require('./lan-gate');

const MAX_PLAYERS = 30;
const PER_IP = 6;                      // joueurs venus d'une même adresse
const CODE_TRIES = 5;                  // codes faux par adresse avant l'attente
const CODE_PAUSE_MS = 5 * 60 * 1000;
const BAD_CODES_CLOSE = 60;            // codes faux en tout : la salle se ferme
const RATE = { n: 40, ms: 10000 };     // 40 demandes en 10 s par adresse (le téléphone en fait une par seconde)
const HOST_MS = 90 * 1000;             // l'écran de la salle ne demande plus rien : fermée
const IDLE_MS = 30 * 60 * 1000;        // 30 min sans question nouvelle
const LIFE_MS = 4 * 60 * 60 * 1000;    // 4 h au plus
const SEEN_MS = 8000;                  // « connecté » : vu depuis moins de 8 s
const MAX_BODY = 2048;
const TEXT_MAX = 150;                  // une définition inventée
const KINDS = ['attente', 'choix', 'texte', 'vote', 'plateau', 'resultat', 'fin'];
const ROOMS = ['quiz', 'dico', 'plateau'];
const PIC_MAX = 700 * 1024;            // une image du plateau
const PIC_ALL = 12 * 1024 * 1024;      // toutes les images gardées (à main cachée : une par joueur)
const PTS_MAX = 400, BTNS_MAX = 16;    // points à toucher et boutons, par joueur
const FILES = {
    'telephone.js': ['assets/js/app-jeu-cousinade-telephone.js', 'text/javascript; charset=utf-8'],
    'telephone.css': ['assets/css/jeu-cousinade-telephone.css', 'text/css; charset=utf-8'],
    'i18n.js': ['assets/js/app-i18n.js', 'text/javascript; charset=utf-8'],
};
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl', 'cs', 'sv', 'da', 'sk', 'nb', 'ro', 'fi', 'hu', 'hr', 'sl', 'lt', 'lv', 'et', 'is', 'tr', 'lb', 'sq', 'mt', 'vi', 'id', 'ru', 'uk', 'el', 'bg'];

const now = () => Date.now();
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
/** un texte venu de l'écran ou d'un téléphone : une ligne, sans caractère de contrôle ni d'inversion, borné (jamais du HTML : la page l'écrit en texte) */
function cleanText(s, max) {
    const v = String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
    return [...v].slice(0, max).join('');
}
const fourDigits = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');
const langOf = (accept) => {
    for (const part of String(accept || '').toLowerCase().split(',')) { let c = part.trim().slice(0, 2); if (c === 'no' || c === 'nn') c = 'nb'; if (LANGS.includes(c)) return c; }
    return 'fr';
};

const num = (v, min, max, def = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def; };
const span = (v) => (Array.isArray(v) && v.length >= 2 ? [num(v[0], -100000, 100000), num(v[1], -100000, 100000), Math.max(0.0001, num(v[2], 0, 100000, 1))] : [0, 1, 1]);
/** Une place à la table (étape « plateau ») : ce que ce joueur peut toucher, ses lignes à lui, sa visée ; des textes et des nombres bornés. */
function cleanSeat(s) {
    const o = s && typeof s === 'object' ? s : {}, id = (v) => cleanText(v, 40);
    const pts = Array.isArray(o.pts) ? o.pts.slice(0, PTS_MAX).filter((p) => Array.isArray(p) && id(p[5])).map((p) => [num(p[0], -10000, 10000), num(p[1], -10000, 10000), num(p[2], 1, 10000, 10), num(p[3], 1, 10000, 10), cleanText(p[4], 120), id(p[5])]) : [];
    const btns = Array.isArray(o.btns) ? o.btns.slice(0, BTNS_MAX).filter((b) => Array.isArray(b) && id(b[0])).map((b) => [id(b[0]), cleanText(b[1], 120)]) : [];
    const a = o.aim && typeof o.aim === 'object' ? o.aim : null;
    const aim = a ? { a: span(a.a), f: span(a.f), a0: num(a.a0, -100000, 100000), f0: num(a.f0, -100000, 100000), al: cleanText(a.al, 40), fl: cleanText(a.fl, 40) } : null;
    return { turn: !!o.turn, name: cleanText(o.name, 60), color: /^#[0-9a-f]{6}$/i.test(String(o.color || '')) ? String(o.color).toLowerCase() : '', pts, btns, aim, lines: Array.isArray(o.lines) ? o.lines.slice(0, 16).map((l) => cleanText(l, 160)).filter(Boolean) : [] };
}
/** Une image : data:image/(png|jpeg|webp);base64,… vérifiée à ses premiers octets → {type, buf} ou null */
function cleanPicture(data) {
    const m = String(data || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/);
    if (!m || m[2].length > Math.ceil(PIC_MAX * 4 / 3) + 8) return null;
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length < 24 || buf.length > PIC_MAX) return null;
    const ok = m[1] === 'png' ? buf.readUInt32BE(0) === 0x89504e47 : m[1] === 'jpeg' ? buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff : buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP';
    return ok ? { type: 'image/' + m[1], buf } : null;
}

/** Une étape donnée par l'écran de la salle, nettoyée et bornée. ends : secondes restantes (0 = sans limite). */
function cleanStep(s, prevId = 0) {
    const o = s && typeof s === 'object' ? s : {};
    const kind = KINDS.includes(o.kind) ? o.kind : 'attente';
    const choices = Array.isArray(o.choices) ? o.choices.slice(0, 12).map((c) => cleanText(c, 200)) : [];
    const own = {};
    if (o.own && typeof o.own === 'object') for (const [k, v] of Object.entries(o.own).slice(0, MAX_PLAYERS * 2)) if (/^[a-f0-9]{16}$/.test(k) && Number.isInteger(v) && v >= 0 && v < choices.length) own[k] = v;
    const feedback = {};
    if (o.feedback && typeof o.feedback === 'object') for (const [k, v] of Object.entries(o.feedback).slice(0, MAX_PLAYERS * 2)) {
        if (!/^[a-f0-9]{16}$/.test(k) || !v || typeof v !== 'object') continue;
        feedback[k] = { ok: v.ok === true ? true : v.ok === false ? false : null, pts: Math.max(-9999, Math.min(9999, Math.round(Number(v.pts) || 0))), score: Math.max(-99999, Math.min(999999, Math.round(Number(v.score) || 0))), rank: Math.max(0, Math.min(99, Math.round(Number(v.rank) || 0))), text: cleanText(v.text, 200) };
    }
    const board = Array.isArray(o.board) ? o.board.slice(0, 10).map((b) => ({ pseudo: cleanText(b && b.pseudo, 20), score: Math.round(Number(b && b.score) || 0) })) : [];
    const id = Number.isInteger(o.id) && o.id > 0 ? Math.min(o.id, 1e9) : prevId + 1;
    const ends = Math.max(0, Math.min(600, Number(o.ends) || 0));
    const table = {};
    if (kind === 'plateau') {
        table.W = Math.round(num(o.W, 100, 6000, 1000)); table.H = Math.round(num(o.H, 100, 6000, 700)); table.seats = {};
        if (o.seats && typeof o.seats === 'object') for (const [k, v] of Object.entries(o.seats).slice(0, MAX_PLAYERS * 2)) if (/^[a-f0-9]{16}$/.test(k)) table.seats[k] = cleanSeat(v);
    }
    return { id, kind, prompt: cleanText(o.prompt, 300), sub: cleanText(o.sub, 300), choices, own, feedback, board, ends, answer: Number.isInteger(o.answer) && o.answer >= 0 && o.answer < choices.length ? o.answer : -1, ...table };
}

class JeuSalle extends EventEmitter {
    /**
     * @param {object} o
     * @param {string} o.appRoot   dossier de l'app (la page du téléphone et ses fichiers)
     * @param {() => object} [o.interfaces] os.networkInterfaces (remplaçable pour les essais)
     * @param {boolean} [o.packaged] app installée : le mode d'essai est refusé
     * @param {object} [o.test]   essais seulement : {bind: '127.0.0.1', address: {ip, prefix}, peer: (socket) => ip, clock: () => ms}
     */
    constructor(o = {}) {
        super();
        this.o = o;
        this.interfaces = o.interfaces || (() => os.networkInterfaces());
        this.test = o.test && !o.packaged ? o.test : null;
        this.clock = this.test && typeof this.test.clock === 'function' ? this.test.clock : now;
        this.httpd = null;
        this._reset();
    }
    _reset() {
        this.address = null; this.port = 0; this.code = ''; this.kind = ''; this.title = '';
        this.players = new Map();   // id → {id, hash, pseudo, ip, joined, seen, score}
        this.step = cleanStep({ kind: 'attente', id: 1 });
        this.stepAt = 0;
        this.answers = new Map();   // id du joueur → {v, ms} (pour l'étape en cours seulement)
        this.pics = new Map();      // '' (l'image de tous) ou id du joueur (la sienne) → {type, buf, n}
        this.picN = 0;
        this.rate = new Map();      // adresse → heures de ses demandes
        this.bad = new Map();       // adresse → {n, until}
        this.badTotal = 0;
        this.opened = 0; this.hostSeen = 0; this.lastStep = 0;
        this.closedReason = '';
    }
    get isOn() { return !!this.httpd; }
    get url() { if (!this.address) return ''; return `http://${this.address.family === 6 ? `[${this.address.ip}]` : this.address.ip}:${this.port}`; }

    /** Ouvrir une salle (une autre déjà ouverte est fermée d'abord : nouveau code, joueurs oubliés). Une ouverture à la fois (double clic). */
    async open(o = {}) {
        while (this._opening) await this._opening.catch(() => {});
        this._opening = this._open(o);
        try { return await this._opening; } finally { this._opening = null; }
    }
    async _open({ kind = 'quiz', title = '' } = {}) {
        if (this.isOn) await this._close('nouvelle');
        let address, bind;
        if (this.test) { const ip = normalizeIp(this.test.address.ip); address = { ip, prefix: this.test.address.prefix || 24, family: net.isIPv4(ip) ? 4 : 6 }; bind = this.test.bind || '127.0.0.1'; }
        else { address = pickLanAddress(this.interfaces()); bind = address && address.ip; }
        if (!address || !isPrivateAddress(address.ip)) return { ok: false, error: 'noprivate' };
        const server = http.createServer((req, res) => this._handle(req, res).catch(() => { if (res.headersSent) res.destroy(); else this._send(res, 400, { error: 'body' }); })); // un corps bizarre reçoit une réponse
        server.requestTimeout = 15000; server.headersTimeout = 10000; server.keepAliveTimeout = 5000; server.maxConnections = 128;
        server.on('connection', (socket) => { if (!this._peerOk(this._peer(socket))) socket.destroy(); });
        server.on('clientError', (_e, socket) => { try { socket.destroy(); } catch { /* ignore */ } });
        try {
            this.port = await new Promise((resolve, reject) => {
                server.once('error', reject);
                server.listen({ port: 0, host: bind, exclusive: true }, () => { server.off('error', reject); resolve(server.address().port); });
            });
        } catch (e) { this.port = 0; return { ok: false, error: 'listen', detail: e.code || e.message }; }
        this._reset();
        this.httpd = server; this.address = address; this.port = server.address().port;
        this.code = fourDigits(); this.kind = ROOMS.includes(kind) ? kind : 'quiz'; this.title = cleanText(title, 80);
        this.opened = this.clock(); this.hostSeen = this.opened; this.lastStep = this.opened; this.stepAt = this.opened;
        this._timer = setInterval(() => this._tick(), this.test ? 200 : 5000); this._timer.unref?.();
        this.emit('open', { url: this.url });
        return { ok: true, url: this.url, code: this.code };
    }

    /** @param {string} reason 'main' | 'fin' | 'ecran' (l'écran ne demande plus) | 'duree' | 'inactive' | 'veille' | 'reseau' | 'essais' | 'quit' | 'nouvelle' */
    async close(reason = 'main') {
        if (this._opening) await this._opening.catch(() => {}); // fermée pendant qu'elle s'ouvre : elle ne reste pas ouverte
        return this._close(reason);
    }
    async _close(reason) {
        clearInterval(this._timer); this._timer = null;
        const server = this.httpd; this.httpd = null;
        this._reset(); this.closedReason = reason;
        if (!server) return { ok: true };
        try { server.closeAllConnections(); } catch { /* ignore */ }
        await new Promise((r) => server.close(() => r()));
        this.emit('close', { reason });
        return { ok: true };
    }

    _tick() {
        if (!this.isOn) return;
        const t = this.clock();
        if (t - this.hostSeen > HOST_MS) { this.close('ecran'); return; }
        if (t - this.lastStep > IDLE_MS) { this.close('inactive'); return; }
        if (t - this.opened > LIFE_MS) { this.close('duree'); return; }
        if (this.test || !this.address) return;
        const still = Object.values(this.interfaces() || {}).flat().some((a) => a && normalizeIp(a.address) === this.address.ip);
        if (!still) this.close('reseau');
    }

    /* ─── l'écran de la salle (IPC de la fenêtre principale seulement) ─── */

    /** L'état pour l'écran de la salle (chaque appel compte comme « l'écran est là »). */
    hostState() {
        if (!this.isOn) return { on: false, closedReason: this.closedReason };
        const t = this.clock(); this.hostSeen = t;
        const left = this.step.ends ? Math.max(0, Math.ceil((this.stepAt + this.step.ends * 1000 - t) / 1000)) : 0;
        return {
            on: true, url: this.url, code: this.code, kind: this.kind, title: this.title,
            players: [...this.players.values()].map((p) => ({ id: p.id, pseudo: p.pseudo, connected: t - p.seen < SEEN_MS, answered: this.answers.has(p.id) })),
            step: { id: this.step.id, kind: this.step.kind, left },
            answers: Object.fromEntries([...this.answers].map(([id, a]) => [id, { v: a.v, ms: a.ms }])),
            closesIn: Math.max(0, Math.round((Math.min(this.opened + LIFE_MS, this.lastStep + IDLE_MS) - t) / 1000)),
        };
    }
    /** Une nouvelle étape (ou la même, complétée : résultat, classement). Les réponses sont remises à zéro à chaque nouvel id. */
    setStep(s) {
        if (!this.isOn) return { ok: false, error: 'off' };
        const st = cleanStep(s, this.step.id);
        const t = this.clock(); this.hostSeen = t;
        if (st.id !== this.step.id) { this.answers = new Map(); this.stepAt = t; this.lastStep = t; }
        else if (st.ends !== this.step.ends) this.stepAt = t;
        this.step = st;
        for (const [id, f] of Object.entries(st.feedback)) { const p = this.players.get(id); if (p) p.score = f.score; }
        return { ok: true, id: st.id };
    }
    /** L'image du plateau : celle de tous (who = '') ou celle d'un joueur (main cachée). data = '' : l'enlever. */
    setPicture(who, data) {
        if (!this.isOn) return { ok: false, error: 'off' };
        const id = String(who || '');
        if (id && !this.players.has(id)) return { ok: false, error: 'joueur' };
        this.hostSeen = this.clock();
        if (!data) { this.pics.delete(id); return { ok: true, n: 0 }; }
        const p = cleanPicture(data); if (!p) return { ok: false, error: 'image' };
        let all = p.buf.length; for (const [k, v] of this.pics) if (k !== id) all += v.buf.length;
        if (all > PIC_ALL) return { ok: false, error: 'place' };
        this.pics.set(id, { ...p, n: ++this.picN });
        return { ok: true, n: this.picN };
    }
    kick(id) { const k = String(id || ''), ok = this.players.delete(k); this.answers.delete(k); if (k) this.pics.delete(k); return { ok }; }

    /* ─── les téléphones ─── */

    _peer(socket) { return this.test && typeof this.test.peer === 'function' ? normalizeIp(this.test.peer(socket)) : normalizeIp(socket && socket.remoteAddress); }
    _peerOk(ip) { return !!this.address && isPrivateAddress(ip) && sameNetwork(ip, this.address); }
    _hostOk(req) { return String(req.headers.host || '').toLowerCase() === (this.address.family === 6 ? `[${this.address.ip}]` : this.address.ip) + ':' + this.port; }
    _send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
        const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
        res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', ...extra });
        res.end(data);
    }
    _player(req) {
        const tok = String(req.headers['x-jeu-joueur'] || '');
        if (!/^[A-Za-z0-9_-]{43}$/.test(tok)) return null;
        const h = sha256(tok);
        for (const p of this.players.values()) if (safeEqual(p.hash, h)) return p;
        return null;
    }
    _readJson(req) {
        return new Promise((resolve) => {
            let n = 0, done = false; const chunks = [];
            const end = (v) => { if (!done) { done = true; resolve(v); } };
            req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { req.destroy(); end(null); } else chunks.push(c); });
            req.on('end', () => { try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); end(v && typeof v === 'object' && !Array.isArray(v) ? v : null); } catch { end(null); } });
            req.on('error', () => end(null));
        });
    }

    async _handle(req, res) {
        const peer = this._peer(req.socket);
        if (!this.isOn || !this._peerOk(peer)) { req.socket.destroy(); return; }
        if (!this._hostOk(req)) { req.resume(); this._send(res, 421, { error: 'host' }); return; }
        const t = this.clock();
        const hits = (this.rate.get(peer) || []).filter((x) => t - x < RATE.ms); hits.push(t); this.rate.set(peer, hits);
        if (this.rate.size > 512) for (const [k, v] of this.rate) if (!v.length || t - v[v.length - 1] > RATE.ms) this.rate.delete(k);
        if (hits.length > RATE.n) { req.resume(); this._send(res, 429, { error: 'flood' }, undefined, { 'Retry-After': String(Math.ceil(RATE.ms / 1000)) }); return; }
        const raw = String(req.url || '/');
        if (!raw.startsWith('/') || raw.startsWith('//') || raw.length > 200) { req.resume(); this._send(res, 400, { error: 'url' }); return; }
        let u; try { u = new URL(raw, 'http://salle.invalid'); } catch { req.resume(); this._send(res, 400, { error: 'url' }); return; }
        const method = String(req.method || 'GET').toUpperCase(), p = u.pathname;
        const origin = req.headers.origin, referer = req.headers.referer;
        // jamais une page d'un autre site, même pour lire
        if (origin !== undefined && origin !== this.url) { req.resume(); this._send(res, 403, { error: 'origin' }); return; }
        if (referer !== undefined && !String(referer).startsWith(this.url + '/')) { req.resume(); this._send(res, 403, { error: 'referer' }); return; }
        if (method === 'GET' || method === 'HEAD') {
            req.resume();
            if (p === '/' || p === '/index.html') { this._page(req, res); return; }
            if (p === '/f/langue.js') { this._send(res, 200, `window.LCNDA_I18N_FIRST=${JSON.stringify(langOf(req.headers['accept-language']))};`, 'text/javascript; charset=utf-8'); return; }
            if (p.startsWith('/f/') && Object.prototype.hasOwnProperty.call(FILES, p.slice(3))) { this._file(res, FILES[p.slice(3)]); return; }
            const m = p.match(/^\/assets\/i18n\/([a-z]{2})\.json$/);
            if (m && LANGS.includes(m[1]) && m[1] !== 'fr') { this._file(res, [`assets/i18n/${m[1]}.json`, 'application/json; charset=utf-8']); return; }
            if (p === '/etat') { this._etat(req, res); return; }
            if (p === '/image') { this._image(req, res); return; }
            this._send(res, 404, { error: 'introuvable' }); return;
        }
        if (method !== 'POST') { req.resume(); this._send(res, 405, { error: 'method' }); return; }
        // une écriture : depuis cette page seulement (origine exacte), un petit JSON (une autre page ne peut pas l'envoyer sans demander la permission, que ce serveur ne donne jamais)
        if (origin !== this.url) { req.resume(); this._send(res, 403, { error: 'origin' }); return; }
        if (!/^application\/json(;\s*charset=utf-8)?$/i.test(String(req.headers['content-type'] || ''))) { req.resume(); this._send(res, 415, { error: 'type' }); return; }
        if (req.headers['transfer-encoding'] !== undefined) { req.resume(); this._send(res, 411, { error: 'length' }); return; }
        const len = Number(req.headers['content-length']);
        if (req.headers['content-length'] === undefined || !Number.isFinite(len) || len < 0) { req.resume(); this._send(res, 411, { error: 'length' }); return; }
        if (len > MAX_BODY) { this._send(res, 413, { error: 'size' }, undefined, { Connection: 'close' }); req.socket.destroySoon?.(); return; }
        if (!['/rejoindre', '/reponse', '/quitter'].includes(p)) { req.resume(); this._send(res, 404, { error: 'introuvable' }); return; }
        const body = await this._readJson(req);
        if (!this.isOn) { this._send(res, 410, { error: 'fermee' }); return; }
        if (!body) { this._send(res, 400, { error: 'body' }); return; }
        if (p === '/rejoindre') { await this._join(res, body, peer); return; }
        const pl = this._player(req);
        if (!pl) { this._send(res, 401, { error: 'joueur' }); return; }
        pl.seen = this.clock();
        if (p === '/quitter') { this.players.delete(pl.id); this.answers.delete(pl.id); this.pics.delete(pl.id); this.emit('change'); this._send(res, 200, { ok: true }); return; }
        this._answer(res, pl, body);
    }

    async _join(res, body, peer) {
        const t = this.clock(), b = this.bad.get(peer) || { n: 0, until: 0 };
        if (b.until > t) { this._send(res, 429, { error: 'pause', wait: Math.ceil((b.until - t) / 1000) }, undefined, { 'Retry-After': String(Math.ceil((b.until - t) / 1000)) }); return; }
        const code = String(body.code ?? '').replace(/\D/g, '');
        if (!safeEqual(code, this.code)) {
            b.n++; this.badTotal++;
            if (b.n >= CODE_TRIES) { b.n = 0; b.until = t + CODE_PAUSE_MS; }
            this.bad.set(peer, b);
            if (this.badTotal >= BAD_CODES_CLOSE) { this._send(res, 403, { error: 'code' }); this.emit('too-many-codes'); this.close('essais'); return; }
            await new Promise((r) => setTimeout(r, this.test ? 5 : 300)); // freine les essais au hasard
            this._send(res, 403, { error: 'code' }); return;
        }
        this.bad.delete(peer);
        const pseudo = cleanText(cleanName(body.pseudo), 20);
        if (!pseudo) { this._send(res, 400, { error: 'pseudo' }); return; }
        if (this.players.size >= MAX_PLAYERS) { this._send(res, 409, { error: 'pleine' }); return; }
        if ([...this.players.values()].filter((x) => x.ip === peer).length >= PER_IP) { this._send(res, 409, { error: 'adresse' }); return; }
        // deux fois le même pseudo : le second devient « Pseudo 2 »
        let name = pseudo; const taken = new Set([...this.players.values()].map((x) => fold(x.pseudo)));
        for (let k = 2; taken.has(fold(name)); k++) name = [...pseudo].slice(0, 17).join('') + ' ' + k;
        const token = crypto.randomBytes(32).toString('base64url'), id = crypto.randomBytes(8).toString('hex');
        this.players.set(id, { id, hash: sha256(token), pseudo: name, ip: peer, joined: t, seen: t, score: 0 });
        this.emit('change');
        this._send(res, 200, { ok: true, token, id, pseudo: name });
    }

    _answer(res, pl, body) {
        const s = this.step, t = this.clock();
        if (!['choix', 'texte', 'vote', 'plateau'].includes(s.kind)) { this._send(res, 409, { error: 'etape' }); return; }
        if (Number(body.step) !== s.id) { this._send(res, 409, { error: 'etape' }); return; }
        if (s.ends && t > this.stepAt + s.ends * 1000 + 1500) { this._send(res, 409, { error: 'temps' }); return; }
        let v;
        if (s.kind === 'plateau') {
            // un point ou un bouton montré à ce joueur, ou sa visée : rien d'autre, et une seule fois par étape
            const seat = s.seats[pl.id], b = body.value && typeof body.value === 'object' ? body.value : {};
            if (this.answers.has(pl.id)) { this._send(res, 409, { error: 'deja' }); return; }
            if (seat && typeof b.id === 'string' && (seat.pts.some((x) => x[5] === b.id) || seat.btns.some((x) => x[0] === b.id))) v = { id: b.id };
            else if (seat && seat.aim && Number.isFinite(b.a) && Number.isFinite(b.f)) v = { a: num(b.a, seat.aim.a[0], seat.aim.a[1]), f: num(b.f, seat.aim.f[0], seat.aim.f[1]) };
            else { this._send(res, 400, { error: 'valeur' }); return; }
        } else if (s.kind === 'texte') {
            v = cleanText(body.value, TEXT_MAX);
            if (!v) { this._send(res, 400, { error: 'valeur' }); return; }
        } else {
            v = body.value;
            if (!Number.isInteger(v) || v < 0 || v >= s.choices.length) { this._send(res, 400, { error: 'valeur' }); return; }
            if (s.kind === 'vote' && s.own[pl.id] === v) { this._send(res, 400, { error: 'sienne' }); return; }
            if (s.kind === 'choix' && this.answers.has(pl.id)) { this._send(res, 409, { error: 'deja' }); return; } // un quiz : une seule réponse
        }
        this.answers.set(pl.id, { v, ms: t - this.stepAt });
        this.emit('answer', { id: pl.id });
        this._send(res, 200, { ok: true });
    }

    /** L'état pour un téléphone : l'étape (sans les réponses des autres), sa réponse, ses points, le classement montré. */
    _etat(req, res) {
        const pl = this._player(req), s = this.step, t = this.clock();
        const left = s.ends ? Math.max(0, Math.ceil((this.stepAt + s.ends * 1000 - t) / 1000)) : 0;
        const pub = { id: s.id, kind: s.kind, prompt: s.prompt, sub: s.sub, choices: s.choices, left, board: s.board, answer: ['resultat', 'fin'].includes(s.kind) ? s.answer : -1 };
        if (!pl) { this._send(res, 200, { open: true, joined: false, kind: this.kind, title: this.title }); return; }
        pl.seen = t;
        if (s.kind === 'plateau') { const pic = this.pics.get(pl.id) || this.pics.get(''); Object.assign(pub, { W: s.W, H: s.H, pic: pic ? pic.n : 0, seat: s.seats[pl.id] || null }); }
        const a = this.answers.get(pl.id), f = s.feedback[pl.id] || null;
        this._send(res, 200, { open: true, joined: true, kind: this.kind, title: this.title, players: this.players.size, step: { ...pub, own: Object.prototype.hasOwnProperty.call(s.own, pl.id) ? s.own[pl.id] : -1 },
            me: { pseudo: pl.pseudo, score: pl.score, answered: !!a, answer: a ? a.v : null, feedback: f } });
    }

    /** L'image du plateau, à un téléphone entré dans la partie seulement : la sienne (main cachée), sinon celle de tous. */
    _image(req, res) {
        const pl = this._player(req); if (!pl) { this._send(res, 401, { error: 'joueur' }); return; }
        const p = this.pics.get(pl.id) || this.pics.get(''); if (!p) { this._send(res, 404, { error: 'introuvable' }); return; }
        this._send(res, 200, p.buf, p.type);
    }
    _file(res, [rel, type]) {
        const root = this.o.appRoot;
        if (!root) { this._send(res, 404, { error: 'introuvable' }); return; }
        fs.readFile(path.join(root, rel), (err, data) => {
            if (err) { this._send(res, 404, { error: 'introuvable' }); return; }
            this._send(res, 200, data, type, { 'Cache-Control': 'no-cache' });
        });
    }
    _page(req, res) {
        const lang = langOf(req.headers['accept-language']);
        const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#2f5d8a"><title>🎲 LCNDA</title>
<link rel="stylesheet" href="/f/telephone.css"><script src="/f/langue.js"></script><script src="/f/i18n.js"></script></head>
<body class="jcs-body"><main id="jcs" class="jcs" aria-live="polite"></main><script src="/f/telephone.js"></script></body></html>`;
        this._send(res, 200, html, 'text/html; charset=utf-8', { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'" });
    }
}

module.exports = { JeuSalle, cleanStep, cleanPicture, cleanText, PIC_MAX, MAX_PLAYERS, PER_IP, CODE_TRIES, CODE_PAUSE_MS, BAD_CODES_CLOSE, RATE, HOST_MS, IDLE_MS, LIFE_MS, TEXT_MAX, FILES };
