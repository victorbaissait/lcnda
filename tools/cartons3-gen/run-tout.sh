#!/bin/bash
# Toute la production de la partie 3, en deux chaînes de 2 processus (4 au plus en même temps) :
#   chaîne 1 : jobs-p3a.txt (chapitres 1, 3, 5, 7, 9, 11, 12) puis jobs-p3c1.txt (mélanges) ;
#   chaîne 2 : jobs-p3b.txt (chapitres 2, 4, 6, 8, 10, 13, 14) puis jobs-p3c2.txt (mélanges).
# Relancer après un arrêt reprend où l'on en était (chaque tâche complète son fichier out/…jsonl ; une tâche finie s'arrête tout de suite).
# usage : nohup tools/cartons3-gen/run-tout.sh > /dev/null 2>&1 &
cd "$(dirname "$0")"
( ./run3.sh jobs-p3a.txt 2; ./run3.sh jobs-p3c1.txt 2 ) &
( ./run3.sh jobs-p3b.txt 2; ./run3.sh jobs-p3c2.txt 2 ) &
wait
echo FIN > logs/run-tout.fin
