#!/bin/bash
# usage : tools/cartons2-gen/run.sh <fichier de tâches> — une tâche par ligne (les arguments de gen.js), 4 à la fois ; journaux dans logs/
cd "$(dirname "$0")"; mkdir -p logs out
run() { set -- $1; node gen.js "$@" > "logs/ch$1-$2.log" 2>&1; }
export -f run
xargs -P 4 -I{} bash -c 'run "{}"' < "$1"
echo FIN > "logs/$(basename "$1").fin"
