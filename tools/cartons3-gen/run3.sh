#!/bin/bash
# usage : tools/cartons3-gen/run3.sh <fichier de tâches> [parallèle=2] — une tâche par ligne (les arguments de gen3.js) ; journaux dans logs/
cd "$(dirname "$0")"; mkdir -p logs out
run() { set -- $1; node gen3.js "$@" > "logs/$1-$2.log" 2>&1; }
export -f run
xargs -P "${2:-2}" -I{} bash -c 'run "{}"' < "$1"
echo FIN > "logs/$(basename "$1").fin"
