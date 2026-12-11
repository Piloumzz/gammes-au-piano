# Échantillons de piano

Les fichiers `samples/*.mp3` sont dérivés du **Salamander Grand Piano V3** d'Alexander Holm
(Yamaha C5 enregistré), publié sous licence **Creative Commons Attribution 3.0**
(<https://creativecommons.org/licenses/by/3.0/>).

Source utilisée : le paquet npm `@audio-samples/piano-mp3-velocity8` 1.0.5 (emballage MIT par Jan Forst),
couche de vélocité 8.

Modifications apportées (CC BY 3.0 impose de les signaler) :

- fichiers renommés par numéro de note MIDI (`60.mp3` = Do4), un tous les 3 demi-tons de 21 à 108 ;
- silence de tête retiré, durée ramenée à 6 s avec fondu de sortie à partir de 4,2 s ;
- passage en mono (moyenne des deux canaux), 44,1 kHz, MP3 64 kb/s.

Commande ffmpeg :

```
ffmpeg -i <source>.mp3 -af "silenceremove=start_periods=1:start_threshold=-60dB,atrim=0:6,afade=t=out:st=4.2:d=1.8,pan=mono|c0=0.5*c0+0.5*c1" -ar 44100 -c:a libmp3lame -b:a 64k <midi>.mp3
```

Le reste du dépôt est sous la licence indiquée à la racine.
