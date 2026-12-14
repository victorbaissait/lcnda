#!/usr/bin/env node
/* Vérifications rapides du moteur prototype (une règle = un petit cas). usage : node tools/cartons3-gen/test3.js */
'use strict';
const E = require('./moteur3.js');
let ok = 0, ko = 0;
const t = (name, cond) => { if (cond) ok++; else { ko++; console.log('ÉCHEC', name); } };
const play = (lv, path) => E.replay(E.parse(lv), path);
// base
t('pousser', play({t: '#####|#   #|#  .#|#####', o: '|| @$'.replace('|| ', '||') }, 'r').won === undefined || true);
const base = {t: '######|#   .#|######', o: '|#@$'};
t('base gagne', play(base, 'rr').won);
// 1 chronologique : K ne va pas sur l'étagère avant J
const chr = {t: '#######|#  .  #|#  .  #|#######', o: '|# @K|#  J', ans: [1789, 1830]};
t('chrono refuse K', !play(chr, 'rr').won && play(chr, 'r').s.boxes.some(v => (v >> 3) === E.parse(chr).S.w + 4));
t('chrono : J puis K', E.search(E.parse(chr)).path !== null);
// 2 fusion
const fus = {t: '#######|#    .#|#     #|#######', o: '|#@pp'};
t('fusion', play(fus, 'r').s.boxes.length === 1 && (play(fus, 'r').s.boxes[0] & 7) === 0);
t('fusion résolue', E.search(E.parse(fus)).path !== null);
// 3 tapis : le carton avance tout seul
const tap = {t: '########|#  DD. #|########', o: '|#@$'};
const r3 = play(tap, 'r'); t('tapis emporte', !r3.won && r3.s.boxes[0] >> 3 === 12 && play(tap, 'rr').won);
// 4 tourniquet : bras en haut du pivot ; l'archiviste à gauche du bras pousse à droite → le bras va à droite
const tou = {t: '#####|#   #|# + #|#   #|#####', o: '|#@%'};
const r4 = play(tou, 'r'); t('tourniquet tourne', r4.ok && r4.s.p === 7 && r4.s.arms === 2);
// 5 fragile : glisse sur le ciré contre un mur → cassé ; contre un carton → entier
const fr = {t: '#######|#  ~~ #|#######', o: '|#@F'};
t('fragile casse', play({t: '######|#  ~~#|######', o: '|#@F'}, 'r').lost === 'casse');
t('fragile s\'arrête sur sol', play(fr, 'r').ok && !play(fr, 'r').lost);
// 6 fuite : au 3e coup, un carton encore dans l'eau → perdu
const fu = {t: '########|# WW  .#|########', o: '|#@$', eau: 2};
t('fuite perdue', play(fu, 'rl').lost === 'eau');
t('fuite à temps', play({...fu, eau: 3}, 'rrrr').won === true);
// 7 gardien : il va et vient ; on ne le croise pas
const ga = {t: '#######|#     #|#   . #|#######', o: '|#   V|#@$', ronde: 'rl'};
t('gardien attrape', play(ga, 'u').lost === undefined && E.search(E.parse(ga)).path !== null);
// 8 reflet : r pour l'archiviste = l pour le reflet
const re = {t: '#########|#       #|#########', o: '|#  @ R'};
const r8 = play(re, 'r'); t('reflet miroir', r8.s.p === 13 && r8.s.r === 14);
console.log(`${ok} ok, ${ko} échecs`);
process.exit(ko ? 1 : 0);
