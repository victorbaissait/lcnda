#!/bin/bash
# usage : tools/cartons3-gen/run3.sh <fichier de tâches> [parallèle=4]
# Une tâche par ligne : les arguments de gen3.js (mécanismes graine nombre xmin xmax minutes), précédés de « HARD » pour
# C3_HARD=1 et/ou de « LONG » pour C3_LONG=1 (montée longue), ou de « GRAFT » pour graft3.js (mélanges de 4 mécanismes ou plus,
# avec C3_FROM=1 : à partir de niveaux déjà trouvés). Les lignes vides ou qui commencent par « # » sont sautées. Journaux (ajoutés à la suite) dans logs/.
# Relancer le même fichier après un arrêt reprend chaque tâche où elle en était (gen3.js complète son fichier out/…jsonl).
cd "$(dirname "$0")"; mkdir -p logs out
run() {
    set -- $1
    local hard=0 long=${C3_LONG:-0} prog=gen3.js
    while :; do case "$1" in HARD) hard=1; shift;; LONG) long=1; shift;; GRAFT) prog=graft3.js; shift;; *) break;; esac; done
    C3_FROM=1 C3_HARD=$hard C3_LONG=$long node $prog "$@" >> "logs/$1-$2.log" 2>&1
}
export -f run
grep -v '^\s*#' "$1" | grep -v '^\s*$' | xargs -P "${2:-4}" -I{} bash -c 'run "{}"'
echo FIN > "logs/$(basename "$1").fin"
