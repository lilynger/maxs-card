// Erzeugt zufällige Level, die sich vom Eingang aus komplett ohne Raten lösen lassen.
// Ablauf: Fallen zufällig verteilen, dann mit einem Löser prüfen, der nur sichere
// Schlüsse zieht. Klappt das nicht bis zum Ende, wird neu gewürfelt.

export function nachbarnVon(i, N) {
  const r = Math.floor(i / N), c = i % N, out = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc
      if ((dr || dc) && rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc)
    }
  return out
}

// Prüft, ob ein Level (Array aus Zeilen mit X . S) ohne Raten lösbar ist.
export function istLoesbar(level) {
  const N = level.length
  const flach = level.join('').split('')
  const falle = flach.map((ch) => ch === 'X')
  const fallen = falle.filter(Boolean).length
  const nb = flach.map((_, i) => nachbarnVon(i, N))
  const zahl = flach.map((_, i) => nb[i].filter((j) => falle[j]).length)

  const offen = new Array(N * N).fill(false)
  const mine = new Array(N * N).fill(false) // vom Löser erkannte Fallen

  function aufdecken(start) {
    const stapel = [start]
    while (stapel.length) {
      const i = stapel.pop()
      if (offen[i]) continue
      if (falle[i]) return false // darf nie passieren: Löser hat sich geirrt
      offen[i] = true
      if (zahl[i] === 0) stapel.push(...nb[i])
    }
    return true
  }

  const start = flach.indexOf('S')
  if (falle[start] || !aufdecken(start)) return false

  for (;;) {
    let fortschritt = false

    // 1) Einfache Regeln pro Zahl
    for (let i = 0; i < N * N; i++) {
      if (!offen[i] || zahl[i] === 0) continue
      const zu = nb[i].filter((j) => !offen[j] && !mine[j])
      if (!zu.length) continue
      const bekannt = nb[i].filter((j) => mine[j]).length
      if (bekannt === zahl[i]) {
        zu.forEach((j) => aufdecken(j))
        fortschritt = true
      } else if (bekannt + zu.length === zahl[i]) {
        zu.forEach((j) => (mine[j] = true))
        fortschritt = true
      }
    }
    if (fortschritt) continue

    // 2) Vollständige Fallunterscheidung über den Rand (inkl. Gesamtzahl der Fallen)
    const ergebnis = randAnalyse()
    if (!ergebnis) return false
    if (!ergebnis.sicher.length && !ergebnis.fallen.length) break
    ergebnis.fallen.forEach((j) => (mine[j] = true))
    for (const j of ergebnis.sicher) if (!aufdecken(j)) return false
  }

  return flach.every((_, i) => falle[i] || offen[i])

  function randAnalyse() {
    const verdeckt = []
    for (let i = 0; i < N * N; i++) if (!offen[i] && !mine[i]) verdeckt.push(i)
    if (!verdeckt.length) return { sicher: [], fallen: [] }
    const rand = verdeckt.filter((i) => nb[i].some((j) => offen[j]))
    const innen = verdeckt.filter((i) => !nb[i].some((j) => offen[j]))
    const rest = fallen - mine.filter(Boolean).length
    const zahlen = []
    for (let i = 0; i < N * N; i++)
      if (offen[i] && nb[i].some((j) => !offen[j] && !mine[j])) zahlen.push(i)

    const belegung = new Map() // Zelle -> 0/1
    const istMineIn = new Array(rand.length).fill(true)
    const istSicherIn = new Array(rand.length).fill(true)
    let innenImmerLeer = true, innenImmerVoll = true, gueltig = 0, knoten = 0

    function passt() {
      for (const z of zahlen) {
        let m = nb[z].filter((j) => mine[j]).length, offenRest = 0
        for (const j of nb[z]) {
          if (offen[j] || mine[j]) continue
          const v = belegung.get(j)
          if (v === 1) m++
          else if (v === undefined) offenRest++
        }
        if (m > zahl[z] || m + offenRest < zahl[z]) return false
      }
      return true
    }

    function suche(k, gesetzt) {
      if (++knoten > 200000) throw new Error('zu groß')
      if (gesetzt > rest) return
      if (k === rand.length) {
        const innenFallen = rest - gesetzt
        if (innenFallen < 0 || innenFallen > innen.length) return
        gueltig++
        rand.forEach((c, x) => {
          if (belegung.get(c) === 1) istSicherIn[x] = false
          else istMineIn[x] = false
        })
        if (innenFallen > 0) innenImmerLeer = false
        if (innenFallen < innen.length) innenImmerVoll = false
        return
      }
      for (const v of [0, 1]) {
        belegung.set(rand[k], v)
        if (passt()) suche(k + 1, gesetzt + v)
      }
      belegung.delete(rand[k])
    }

    try {
      suche(0, 0)
    } catch {
      return null
    }
    if (!gueltig) return null

    const sicher = rand.filter((_, x) => istSicherIn[x])
    const fallenListe = rand.filter((_, x) => istMineIn[x])
    if (innen.length && innenImmerLeer) sicher.push(...innen)
    if (innen.length && innenImmerVoll) fallenListe.push(...innen)
    return { sicher, fallen: fallenListe }
  }
}

// Erzeugt ein neues, ohne Raten lösbares Level.
// tipp: die zuerst angetippte Platte.
// falleAmTipp = false: tipp ist der Eingang; er und seine Nachbarn bleiben frei,
//   damit sich beim ersten Tipp eine Fläche öffnet.
// falleAmTipp = true: unter tipp liegt eine Falle. Der Eingang (mit freier Fläche)
//   liegt dann zwei Platten daneben und öffnet sich nach überstandenem Rettungswurf.
// Rückgabe: { level, eingang } oder null.
export function neuesLevel(N = 7, anzahl = 10, tipp = (N - 1) * N + Math.floor(N / 2), falleAmTipp = false, versuche = 5000) {
  const r0 = Math.floor(tipp / N), c0 = tipp % N
  const zweiWeiter = [...Array(N * N).keys()].filter(
    (i) => Math.max(Math.abs(Math.floor(i / N) - r0), Math.abs((i % N) - c0)) === 2,
  )

  for (let v = 0; v < versuche; v++) {
    const start = falleAmTipp ? zweiWeiter[Math.floor(Math.random() * zweiWeiter.length)] : tipp
    const frei = new Set([start, ...nachbarnVon(start, N)])
    const kandidaten = [...Array(N * N).keys()].filter((i) => !frei.has(i) && i !== tipp)
    for (let i = kandidaten.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[kandidaten[i], kandidaten[j]] = [kandidaten[j], kandidaten[i]]
    }
    const fallen = new Set(kandidaten.slice(0, falleAmTipp ? anzahl - 1 : anzahl))
    if (falleAmTipp) fallen.add(tipp)
    const flach = [...Array(N * N).keys()].map((i) => (i === start ? 'S' : fallen.has(i) ? 'X' : '.'))
    const level = []
    for (let r = 0; r < N; r++) level.push(flach.slice(r * N, r * N + N).join(''))
    if (istLoesbar(level)) return { level, eingang: start }
  }
  return null // sollte praktisch nie passieren; dann greift das feste Level
}
