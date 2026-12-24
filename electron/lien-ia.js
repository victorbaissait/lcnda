#!/usr/bin/env node
'use strict';
/**
 * 🔗 LCNDA — le lien avec une app d’IA de cet ordinateur (norme ouverte MCP, transport stdio, sans dépendance).
 * L’app d’IA (Claude Desktop…) lance ce petit programme et lui parle par son entrée et sa sortie, une ligne JSON à la fois. Lui ne
 * parle qu’à LCNDA, ouverte sur CET ordinateur : 127.0.0.1, une seule adresse (/lien-ia.php), jamais Internet.
 *
 * Trois gestes, pas un de plus :
 *   fiche_ouverte        lire la fiche que la personne a ouverte pour l’IA (jamais un vivant, jamais du confidentiel)
 *   deposer_trouvailles  déposer des lignes « à vérifier » (rien n’est rangé dans la généalogie)
 *   avancement           où en est la recherche
 *
 * Le jeton (LCNDA_JETON), montré une seule fois par l’app, ne part jamais : il signe chaque demande (lib/trouvailles_porte.php), et la
 * réponse est signée aussi, pour être sûr que c’est bien LCNDA qui répond. LCNDA_DOSSIER : où l’app écrit son port.
 * Livré dans l’app et dans le fichier lcnda-lien.mcpb qu’elle fabrique (Listes › Ranger ce qu’on a trouvé › Des trouvailles › Sans
 * rien copier). Éteint tant qu’on ne l’a pas allumé là. Essai : tests/test-trouvailles.js.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TOKEN = String(process.env.LCNDA_JETON || '').trim();
const DIR = String(process.env.LCNDA_DOSSIER || '').trim();
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_LINE = 4e6;
const TYPES = ['naissance', 'bapteme', 'mariage', 'deces', 'sepulture', 'metier', 'residence', 'militaire', 'blessure', 'decoration', 'signalement', 'personne', 'lieu', 'transcription', 'note', 'image', 'autre'];

const INSTRUCTIONS = 'LCNDA est le logiciel de généalogie de la personne. Quand elle te demande de ranger ce que vous avez trouvé, dépose-le avec « deposer_trouvailles » : un fait par ligne, sans en oublier, sans rien inventer ; ce que tu ne sais pas reste vide. '
  + '« vu » dit d’où vient le fait : « image » si tu l’as lu sur une image qu’elle t’a donnée, « site » si tu l’as lu sur une page (mets son adresse), « livre », ou « deduit » si c’est ta déduction. Mets toujours la phrase exacte que tu as lue dans « citation ». '
  + 'Ajoute ce que vous avez cherché sans rien trouver, et les pistes qui restent. Rien n’est rangé tout seul : la personne vérifie chaque ligne dans LCNDA. Avant de chercher, « fiche_ouverte » te dit ce qui est déjà connu, si elle l’a permis.';

const text = (description) => ({ type: 'string', description });
const TOOLS = [
  {
    name: 'fiche_ouverte', title: 'Lire la fiche ouverte dans LCNDA',
    description: 'Ce que LCNDA sait déjà de l’ancêtre dont la personne a ouvert la fiche pour toi : ses faits, sa famille, ce qui a été cherché sans résultat, les pistes, ce qui manque. Une seule fiche, jamais celle d’une personne vivante.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { title: 'Lire la fiche ouverte dans LCNDA', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'deposer_trouvailles', title: 'Déposer des trouvailles à vérifier',
    description: 'Dépose dans LCNDA tout ce qui a été trouvé, ligne par ligne. Les lignes arrivent dans « À vérifier » : rien n’est rangé dans la généalogie sans la personne. Un fait par ligne, avec sa source et la phrase exacte. N’invente rien.',
    inputSchema: {
      type: 'object',
      properties: {
        ia: text('Ton nom (Claude, Mistral…)'),
        date: text('La date de la recherche, AAAA-MM-JJ'),
        personne: { type: 'object', description: 'De qui ça parle', properties: { nom: text('Nom'), prenom: text('Prénom'), naissance: text('Année ou date de naissance'), deces: text('Année ou date de décès') } },
        trouvailles: {
          type: 'array', description: 'Un fait par ligne, dans l’ordre où ils ont été trouvés',
          items: {
            type: 'object', required: ['type', 'texte'],
            properties: {
              type: { type: 'string', enum: TYPES }, texte: text('Le fait, en une phrase courte'), date: text('Sa date, telle qu’elle est écrite'), lieu: text('Son lieu'),
              qui: text('Une autre personne, s’il s’agit d’elle : frère, conjoint, témoin'), lien: text('Son lien : frère, mère, témoin…'),
              vu: { type: 'string', enum: ['image', 'site', 'livre', 'deduit'], description: 'Où tu l’as lu ; « deduit » si c’est ta déduction' },
              citation: text('La phrase exacte que tu as lue'),
              source: { type: 'object', properties: { titre: text('Titre du document'), depot: text('Où il est conservé'), cote: text('Sa cote'), page: text('Page, vue ou acte'), adresse: text('L’adresse de la page, si c’est un site') } },
              image: text('Le nom du fichier, si tu l’as lu sur une image donnée par la personne'), vivant: { type: 'boolean', description: 'true si cette personne est peut-être encore en vie' },
            },
          },
        },
        sans_resultat: { type: 'array', description: 'Ce qui a été cherché sans rien trouver', items: { type: 'object', properties: { ou: text('Où'), cherche: text('Quoi'), periode: text('Quelles années') } } },
        pistes: { type: 'array', description: 'Ce qui reste à faire', items: { type: 'object', properties: { texte: text('Quoi faire'), ou: text('Où') } } },
      },
      required: ['trouvailles'],
    },
    annotations: { title: 'Déposer des trouvailles à vérifier', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'avancement', title: 'Où en est la recherche',
    description: 'Combien de lignes attendent d’être vérifiées, combien sont rangées, et ce qui reste à chercher pour la fiche ouverte.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { title: 'Où en est la recherche', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

/* ═════════ parler à LCNDA ═════════ */

/** les ports à essayer : celui que l’app garde d’un lancement à l’autre, puis celui noté quand le lien a été allumé */
function ports() {
  const out = [];
  for (const f of [path.join(DIR, '..', '..', 'config.json'), path.join(DIR, 'adresse.json')]) {
    try { const p = Number(JSON.parse(fs.readFileSync(f, 'utf8')).port); if (Number.isInteger(p) && p > 0 && p < 65536 && !out.includes(p)) out.push(p); } catch { /* absent */ }
  }
  return out;
}

const key = () => crypto.createHash('sha256').update(TOKEN).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/** une demande signée ; {ok:false, code} si ce n’est pas LCNDA, ou si elle refuse */
function post(port, body) {
  return new Promise((resolve) => {
    const at = String(Math.floor(Date.now() / 1000)), nonce = crypto.randomBytes(16).toString('hex'), hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
    const sign = crypto.createHmac('sha256', key()).update(`${at}.${nonce}.${hash(body)}`).digest('hex');
    const req = http.request({ host: '127.0.0.1', port, path: '/lien-ia.php', method: 'POST', agent: false, timeout: 25000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'X-LCNDA-Lien': `1.${at}.${nonce}.${sign}` } }, (res) => {
      const parts = []; let size = 0;
      res.on('data', (c) => { size += c.length; if (size > 3e6) { req.destroy(); return; } parts.push(c); });
      res.on('end', () => {
        const buf = Buffer.concat(parts), proof = crypto.createHmac('sha256', key()).update(`reponse.${nonce}.${hash(buf)}`).digest('hex');
        if (!same(proof, res.headers['x-lcnda-lien'] || '')) { resolve({ ok: false, code: res.statusCode === 403 ? 'refus' : 'autre' }); return; }
        try { resolve({ ok: true, data: JSON.parse(buf.toString('utf8')) }); } catch { resolve({ ok: false, code: 'autre' }); }
      });
      res.on('error', () => resolve({ ok: false, code: 'autre' }));
    });
    req.on('timeout', () => { req.destroy(); });
    req.on('error', () => resolve({ ok: false, code: 'ferme' }));
    req.end(body);
  });
}

async function ask(quoi, donnees = {}) {
  if (!/^[a-f0-9]{64}$/.test(TOKEN)) return { ok: false, texte: 'Le jeton de LCNDA manque ou est incomplet : dans LCNDA, « Sans rien copier », allume le lien et recopie le jeton dans les réglages de cette extension.' };
  if (!DIR) return { ok: false, texte: 'Le dossier de LCNDA n’est pas indiqué : refais le fichier depuis LCNDA, « Sans rien copier ».' };
  let refused = false; const body = JSON.stringify({ quoi, donnees });
  for (const p of ports()) { const r = await post(p, body); if (r.ok) return r.data; if (r.code === 'refus') refused = true; }
  return { ok: false, texte: refused ? 'LCNDA a refusé : le lien est éteint, ou le jeton a changé. La personne doit le rallumer dans LCNDA, « Sans rien copier », et recopier le nouveau jeton.' : 'LCNDA n’est pas ouverte sur cet ordinateur. Demande à la personne de l’ouvrir, puis réessaie.' };
}

/** la fiche, en phrases */
function sheetText(k) {
  const line = (...a) => a.filter(Boolean).join(', '), L = [`${k.name}${k.years ? ` (${k.years})` : ''}`, ''];
  const block = (title, rows) => { if (rows.length) L.push(`${title} :`, ...rows.map((r) => `- ${r}`), ''); };
  block('Ce qui est déjà connu', (k.events || []).map((e) => `${e.label} : ${line(e.date, e.place, e.with ? `avec ${e.with}` : '', e.text)}`));
  block('Sa famille', (k.links || []).map((l) => `${l.rel} : ${line(l.name, l.years)}`));
  block('Déjà cherché sans résultat', (k.negatives || []).map((n) => line(n.where, n.what, n.period)));
  block('Pistes notées', k.leads || []);
  block('Ce qui manque', k.gaps || []);
  return L.join('\n').trim();
}

async function call(name, args) {
  if (name === 'fiche_ouverte') { const r = await ask('fiche'); return { text: r.ok ? sheetText(r.known) : r.texte, error: !r.ok }; }
  if (name === 'deposer_trouvailles') { const r = await ask('deposer', args); return { text: r.texte || 'LCNDA n’a pas répondu.', error: !r.ok }; }
  if (name === 'avancement') {
    const r = await ask('avancement'); if (!r.ok) return { text: r.texte, error: true };
    const L = [`Lignes à vérifier : ${r.a_verifier}. Rangées : ${r.rangees}. Déjà connues : ${r.deja_connues}. Écartées : ${r.ecartees}.`];
    if (r.fiche) { L.push(`Fiche ouverte : ${r.fiche}.`); for (const [t, v] of [['Déjà cherché sans résultat', (r.sans_resultat || []).map((n) => [n.where, n.what, n.period].filter(Boolean).join(', '))], ['Pistes notées', r.pistes || []], ['Ce qui manque', r.manque || []]]) if (v.length) L.push(`${t} :`, ...v.map((x) => `- ${x}`)); }
    return { text: L.join('\n'), error: false };
  }
  return null;
}

/* ═════════ la norme MCP : JSON-RPC 2.0, une ligne par message ; rien d’autre sur la sortie ═════════ */

const send = (o) => { process.stdout.write(JSON.stringify(o) + '\n'); };
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

async function handle(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.method !== 'string') { if (m && m.id !== undefined && m.method !== undefined) fail(m.id, -32600, 'Invalid Request'); return; }
  const { id, method } = m, params = m.params && typeof m.params === 'object' ? m.params : {}, wants = id !== undefined && id !== null;
  if (!wants) return; // une notification (notifications/initialized, notifications/cancelled…) : rien à répondre
  if (method === 'initialize') {
    const v = VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0];
    reply(id, { protocolVersion: v, capabilities: { tools: {} }, serverInfo: { name: 'lcnda', title: 'LCNDA', version: '1.0.0' }, instructions: INSTRUCTIONS });
  } else if (method === 'ping') reply(id, {});
  else if (method === 'tools/list') reply(id, { tools: TOOLS });
  else if (method === 'tools/call') {
    let r; try { r = await call(String(params.name || ''), params.arguments && typeof params.arguments === 'object' ? params.arguments : {}); } catch { r = { text: 'LCNDA n’a pas pu répondre : réessaie dans un instant.', error: true }; }
    if (!r) fail(id, -32602, `Unknown tool: ${String(params.name || '').slice(0, 80)}`); else reply(id, { content: [{ type: 'text', text: r.text }], isError: !!r.error });
  } else fail(id, -32601, 'Method not found');
}

function main() {
  let buf = '', queue = Promise.resolve(), over = false;
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => {
    buf += d;
    for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (over) { over = false; continue; } if (!line) continue;
      let m; try { m = JSON.parse(line); } catch { fail(null, -32700, 'Parse error'); continue; }
      for (const x of Array.isArray(m) ? m.slice(0, 50) : [m]) queue = queue.then(() => handle(x)).catch(() => {});
    }
    if (buf.length > MAX_LINE) { buf = ''; over = true; fail(null, -32600, 'Message too large'); }
  });
  process.stdin.on('end', () => { queue.then(() => process.exit(0)); });
  process.stdout.on('error', () => process.exit(0)); // l’app d’IA s’est fermée
}
if (require.main === module) main(); else module.exports = { TOOLS, sheetText, ports };
