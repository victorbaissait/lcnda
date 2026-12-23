#!/bin/bash
# usage : tools/cartons2-gen/file-douce.sh <fichier de tâches> [au plus=3]
# File d'attente « douce » pour les générateurs des parties 2 et 3 : jamais plus de N générateurs à la fois (tous ceux qui
# tournent sur la machine comptent : gen.js, gen3.js, graft3.js, climb.js), chacun sous « nice -n 19 », pour laisser la
# machine aux autres (tests du navigateur). Une tâche par ligne : « p2|<arguments de gen.js> », « p2h|… » (C2_HARD=1),
# « p3|… » (gen3.js), « p3l|… » (C3_LONG=1), « p3lh|… » (C3_LONG=1 et C3_HARD=1), « p3g|<GCLIMB>|… » (graft3.js, C3_FROM=1). « # » et lignes vides sautées.
# Chaque niveau est écrit dans out/ dès qu'il est trouvé : on peut arrêter et relancer sans rien perdre.
JOBS="$(realpath "$1")"; cd "$(dirname "$0")/.."; MAX="${2:-3}"
busy() { pgrep -fc '^node (gen|gen3|graft3|climb)\.js' || true; }
while IFS= read -r line; do
    case "$line" in ''|'#'*) continue;; esac
    while [ "$(busy)" -ge "$MAX" ]; do sleep 20; done
    kind="${line%%|*}"; rest="${line#*|}"
    case "$kind" in
        p2|p2h) set -- $rest; h=0; [ "$kind" = p2h ] && h=1
            (cd cartons2-gen && C2_HARD=$h nohup nice -n 19 node gen.js "$@" >> "logs/ch$1-$2.log" 2>&1 &) ;;
        p3|p3l|p3lh) set -- $rest; l=0; hh=0; [ "$kind" != p3 ] && l=1; [ "$kind" = p3lh ] && hh=1
            (cd cartons3-gen && C3_HARD=$hh C3_LONG=$l C3_FROM=1 nohup nice -n 19 node gen3.js "$@" >> "logs/$1-$2.log" 2>&1 &) ;;
        p3g) g="${rest%%|*}"; set -- ${rest#*|}
            (cd cartons3-gen && C3_GCLIMB=$g C3_FROM=1 nohup nice -n 19 node graft3.js "$@" >> "logs/$1-$2.log" 2>&1 &) ;;
    esac
    sleep 5
done < "$JOBS"
echo FIN > "cartons2-gen/logs/$(basename "$JOBS").fin"
