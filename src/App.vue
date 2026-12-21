<script setup>
import { ref, computed } from 'vue'
import { LEVEL, SCHATZ, ZUFALL, FALLEN_ANZAHL } from './config.js'
import { neuesLevel } from './generator.js'

const N = LEVEL.length
const FALLEN = ZUFALL ? FALLEN_ANZAHL : LEVEL.join('').split('').filter((c) => c === 'X').length

function nachbarn(i) {
  const r = Math.floor(i / N), c = i % N, out = []
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc
      if ((dr || dc) && rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc)
    }
  return out
}

function neuesFeld() {
  const level = (ZUFALL && neuesLevel(N, FALLEN)) || LEVEL
  const flach = level.join('').split('')
  const felder = flach.map((ch, i) => ({ i, falle: ch === 'X', offen: false, markiert: false, entschaerft: false, zahl: 0 }))
  felder.forEach((f) => (f.zahl = nachbarn(f.i).filter((j) => felder[j].falle).length))
  return { felder, start: flach.indexOf('S') }
}

const felder = ref([])
const modus = ref('fackel') // 'fackel' | 'schild'
const zustand = ref('intro') // intro | spiel | wurf | tot | sieg
const rettungswurfFrei = ref(true)
const wurf = ref(null) // { art, zahl, anzeige, rollt, ok, verbraucht }
const phase = ref(null) // nach dem Lösen: aufloesen | tuer | dunkel | wahrnehmung | schatz
const WAHRNEHMUNG_SG = 12 // Schwierigkeit des Wahrnehmungswurfs
const truheOffen = ref(false)
const bildFehlt = ref(false)

function starten() {
  const { felder: f, start } = neuesFeld()
  felder.value = f
  rettungswurfFrei.value = true
  wurf.value = null
  truheOffen.value = false
  phase.value = null
  modus.value = 'fackel'
  zustand.value = 'spiel'
  aufdecken(start)
}

function aufdecken(i) {
  const stapel = [i]
  while (stapel.length) {
    const f = felder.value[stapel.pop()]
    if (f.offen || f.markiert) continue
    f.offen = true
    if (f.zahl === 0 && !f.falle) stapel.push(...nachbarn(f.i))
  }
}

const markierte = computed(() => felder.value.filter((f) => f.markiert || f.entschaerft).length)
const geloest = computed(() => felder.value.length && felder.value.every((f) => f.falle || f.offen))

function tippen(f) {
  if (zustand.value !== 'spiel' || f.offen || f.entschaerft) return
  if (modus.value === 'schild') {
    f.markiert = !f.markiert
    return
  }
  if (f.markiert) return
  if (f.falle) return falleAusgeloest(f)
  aufdecken(f.i)
  if (geloest.value) sieg()
}

// W20 werfen: zeigt beim Rollen alle Zahlen 1–20 in zufälliger Reihenfolge,
// immer langsamer werdend, und landet dann auf `zahl`. Gibt die Dauer in ms zurück.
function wuerfeln(zahl, extra) {
  const folge = Array.from({ length: 20 }, (_, k) => k + 1)
  for (let k = folge.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1))
    ;[folge[k], folge[j]] = [folge[j], folge[k]]
  }
  const w = { zahl, anzeige: folge[0], rollt: true, ...extra }
  wurf.value = w
  let t = 0
  folge.forEach((n, k) => {
    t += 40 + k * 3.5
    setTimeout(() => (w.anzeige = n), t)
  })
  t += 120
  setTimeout(() => {
    w.anzeige = zahl
    w.rollt = false
  }, t)
  return t
}

function falleAusgeloest(f) {
  f.offen = true
  zustand.value = 'wurf'
  const zahl = 1 + Math.floor(Math.random() * 20)
  const ok = rettungswurfFrei.value && zahl >= 10
  const dauer = wuerfeln(zahl, { art: 'rettung', ok, verbraucht: !rettungswurfFrei.value })
  setTimeout(() => {
    if (ok) {
      rettungswurfFrei.value = false
      f.entschaerft = true
      wurf.value = null
      zustand.value = 'spiel'
      if (geloest.value) sieg()
    } else {
      felder.value.forEach((x) => x.falle && (x.offen = true))
      wurf.value = null
      zustand.value = 'tot'
    }
  }, dauer + 1600)
}

// Sieg: Platten zerfallen, eine Tür erscheint und öffnet sich in die Dunkelheit.
function sieg() {
  zustand.value = 'sieg'
  phase.value = 'aufloesen'
  setTimeout(() => (phase.value = 'tuer'), 1900)
  setTimeout(() => (phase.value = 'dunkel'), 1900 + 2700)
}

// Der Wahrnehmungswurf gelingt immer: Ergebnis liegt zwischen SG und 20.
function wahrnehmungWuerfeln() {
  if (phase.value !== 'dunkel') return
  phase.value = 'wahrnehmung'
  const zahl = WAHRNEHMUNG_SG + Math.floor(Math.random() * (21 - WAHRNEHMUNG_SG))
  const dauer = wuerfeln(zahl, { art: 'wahrnehmung', ok: true })
  setTimeout(() => {
    wurf.value = null
    phase.value = 'schatz'
    setTimeout(() => (truheOffen.value = true), 900)
  }, dauer + 2400)
}
</script>

<template>
  <main class="gruft" :class="[zustand, phase && 'phase-' + phase]">
    <div class="fackelschein" aria-hidden="true"></div>

    <!-- Intro -->
    <section v-if="zustand === 'intro'" class="schriftrolle">
      <h1>Die Gruft des Schmieds</h1>
      <p>Tief unter dem Berg ruht die Werkstatt eines Meisterschmieds. Seine Truhe birgt eine Maschine, die Dinge aus dem Nichts erschafft.</p>
      <p>Doch {{ FALLEN }} Fallen und Mimics lauern unter den Platten.</p>
      <ul>
        <li><b>🔥 Fackel:</b> Platte aufdecken. Die Rune zeigt, wie viele Gefahren sie berühren.</li>
        <li><b>🛡 Schild:</b> Eine vermutete Falle markieren.</li>
        <li>Trittst du in eine Falle, würfelst du einen W20. Ab 10 überlebst du, aber nur ein einziges Mal.</li>
      </ul>
      <p class="tipp">Kein Raten nötig. Nur Verstand, Abenteurer.</p>
      <button class="knopf" @click="starten">Die Gruft betreten</button>
    </section>

    <!-- Spiel -->
    <section v-else class="spielfeld">
      <header v-if="zustand !== 'sieg'" class="leiste">
        <span title="Markiert / Fallen">🛡 {{ markierte }} / {{ FALLEN }}</span>
      </header>

      <div v-if="!phase || phase === 'aufloesen'" class="raster" :class="{ aufloesen: phase === 'aufloesen' }" :style="{ '--n': N }">
        <button
          v-for="f in felder"
          :key="f.i"
          class="platte"
          :class="{ offen: f.offen, markiert: f.markiert, falle: f.falle && f.offen, entschaerft: f.entschaerft, ['z' + f.zahl]: true }"
          :style="{ '--verz': (f.i % N + Math.floor(f.i / N)) * 30 + 'ms' }"
          @click="tippen(f)"
          :aria-label="f.offen ? (f.falle ? 'Falle' : f.zahl + ' Gefahren') : 'verdeckte Platte'"
        >
          <span class="vorne"></span>
          <span class="hinten">
            <template v-if="f.falle">{{ f.entschaerft ? '⚔' : '☠' }}</template>
            <template v-else-if="f.zahl">{{ f.zahl }}</template>
          </span>
        </button>
      </div>

      <!-- Nach dem Lösen: Tür in die Dunkelheit -->
      <div v-else class="tor-szene">
        <div class="tor" aria-label="Steinerne Tür">
          <div class="durchgang"></div>
          <div class="fluegel links"></div>
          <div class="fluegel rechts"></div>
        </div>
        <div v-if="phase === 'dunkel'" class="dunkel-text">
          <p>Hinter der Tür liegt nichts als Finsternis.</p>
          <p>Wirf auf <b>Wahrnehmung</b>, um zu erkennen, was dort verborgen liegt.</p>
          <button class="knopf" @click="wahrnehmungWuerfeln">🎲 Wahrnehmung würfeln</button>
        </div>
      </div>

      <nav v-if="zustand === 'spiel'" class="modus">
        <button :class="{ aktiv: modus === 'fackel' }" @click="modus = 'fackel'">🔥 Fackel</button>
        <button :class="{ aktiv: modus === 'schild' }" @click="modus = 'schild'">🛡 Schild</button>
      </nav>
    </section>

    <!-- Würfelwurf -->
    <div v-if="wurf" class="overlay">
      <p class="ueberschrift">{{ wurf.art === 'wahrnehmung' ? 'Wurf auf Wahrnehmung!' : 'Eine Falle! Rettungswurf!' }}</p>
      <div class="w20" :class="{ rollt: wurf.rollt, gelandet: !wurf.rollt }">
        <span>{{ wurf.anzeige }}</span>
      </div>
      <p v-if="!wurf.rollt" class="urteil">
        <template v-if="wurf.art === 'wahrnehmung'">Erfolg! Deine Augen gewöhnen sich an die Dunkelheit … dort schimmert etwas Goldenes.</template>
        <template v-else-if="wurf.verbraucht">Dein Glück ist aufgebraucht …</template>
        <template v-else-if="wurf.ok">Gerade noch ausgewichen! Die Falle ist entschärft.</template>
        <template v-else>Zu niedrig …</template>
      </p>
    </div>

    <!-- Niederlage -->
    <div v-if="zustand === 'tot'" class="overlay">
      <p class="ueberschrift">Die Gruft hat dich verschlungen.</p>
      <p>Doch jeder Held steht wieder auf.</p>
      <button class="knopf" @click="starten">Erneut wagen</button>
    </div>

    <!-- Sieg -->
    <div v-if="phase === 'schatz'" class="overlay sieg">
      <p class="ueberschrift">Die Gruft ist bezwungen!</p>
      <div class="truhe" :class="{ offen: truheOffen }">
        <div class="deckel"></div>
        <div class="korpus"></div>
        <div class="glanz"></div>
      </div>
      <transition name="schatz">
        <div v-if="truheOffen" class="schatz">
          <img v-if="!bildFehlt" :src="SCHATZ.bild" alt="Bambu Lab P2S 3D-Drucker" @error="bildFehlt = true" />
          <div v-else class="drucker" aria-label="3D-Drucker">
            <div class="kopf"></div>
            <div class="bett"></div>
          </div>
          <h2>{{ SCHATZ.gruss }}</h2>
          <p>Dein Schatz: ein <b>Bambu Lab P2S</b> 3D-Drucker.</p>
          <a class="knopf" :href="SCHATZ.anleitung" target="_blank" rel="noopener">📜 Zur Bedienungsanleitung</a>
        </div>
      </transition>
    </div>
  </main>
</template>
