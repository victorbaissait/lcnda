#!/bin/bash
# usage : tools/cartons3-gen/run3.sh <fichier de tâches> [parallèle=4]
# Une tâche par ligne : les arguments de gen3.js (mécanismes graine nombre xmin xmax minutes), précédés de « HARD » pour
# C3_HARD=1. Les lignes vides ou qui commencent par « # » sont sautées. Journaux (ajoutés à la suite) dans logs/.
# Relancer le même fichier après un arrêt reprend chaque tâche où elle en était (gen3.js complète son fichier out/…jsonl).
cd "$(dirname "$0")"; mkdir -p logs out
run() {
    set -- $1
    local hard=0; if [ "$1" = HARD ]; then hard=1; shift; fi
    C3_HARD=$hard node gen3.js "$@" >> "logs/$1-$2.log" 2>&1
}
export -f run
grep -v '^\s*#' "$1" | grep -v '^\s*$' | xargs -P "${2:-4}" -I{} bash -c 'run "{}"'
echo FIN > "logs/$(basename "$1").fin"
