// Hier anpassen, falls nötig.
export const SCHATZ = {
  bild: import.meta.env.BASE_URL + 'p2s.jpg', // eigenes Foto in public/p2s.jpg legen
  anleitung: 'https://wiki.bambulab.com/en/p2s',
  gruss: 'Frohe Weihnachten, Max!',
}

// true: Bei jedem Start (und nach jeder Niederlage) wird ein neues, zufälliges
// Level erzeugt, das garantiert ohne Raten lösbar ist (siehe generator.js).
// false: immer das feste Level unten.
export const ZUFALL = true
export const FALLEN_ANZAHL = 10

// Festes Level: 7x7, 10 Fallen, ohne Raten lösbar (geprüft).
// X = Falle, . = sicher, S = Eingang (beim Zufallslevel ist der Eingang
// immer die zuerst angetippte Platte)
export const LEVEL = [
  '..X....',
  '.X.X...',
  '.......',
  'X..X.XX',
  '..X....',
  '.....X.',
  'X..S...',
]
