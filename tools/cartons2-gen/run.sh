#!/bin/bash
# usage : tools/cartons2-gen/run.sh <fichier de tâches> [parallèle=4] — une tâche par ligne (les arguments de gen.js, précédés de
# « HARD » pour C2_HARD=1) ; lignes vides et « # » sautées ; journaux dans logs/
cd "$(dirname "$0")"; mkdir -p logs out
run() { set -- $1; local hard=0; if [ "$1" = HARD ]; then hard=1; shift; fi; C2_HARD=$hard node gen.js "$@" >> "logs/ch$1-$2.log" 2>&1; }
export -f run
grep -v '^\s*#' "$1" | grep -v '^\s*$' | xargs -P "${2:-4}" -I{} bash -c 'run "{}"'
echo FIN > "logs/$(basename "$1").fin"
