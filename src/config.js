// Hier anpassen, falls nötig.
export const SCHATZ = {
  bild: import.meta.env.BASE_URL + 'p2s.jpg', // eigenes Foto in public/p2s.jpg legen
  anleitung: 'https://wiki.bambulab.com/en/p2s',
  gruss: 'Frohe Weihnachten, Max!',
}

// Handgebautes Level: 7x7, 10 Fallen, ohne Raten lösbar (geprüft).
// X = Falle, . = sicher, S = Eingang (startet aufgedeckt)
export const LEVEL = [
  '..X....',
  '.X.X...',
  '.......',
  'X..X.XX',
  '..X....',
  '.....X.',
  'X..S...',
]
