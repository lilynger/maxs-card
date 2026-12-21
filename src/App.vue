<script setup>
import { ref, computed } from 'vue'
import { LEVEL, SCHATZ, ZUFALL, FALLEN_ANZAHL } from './config.js'
import { neuesLevel } from './generator.js'
import W20 from './W20.vue'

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

// Legt die Fallen erst beim ersten Tipp (Aufdecken) fest. Meist ist die angetippte
// Platte der sichere Eingang. Mit der Wahrscheinlichkeit einer beliebigen Platte
// (Fallen / Platten) liegt aber eine Falle darunter: Dann kommt der Rettungswurf,
// und wer ihn schafft, landet auf dem Eingang daneben.
function fallenLegen(tipp) {
  const falleAmTipp = ZUFALL && Math.random() < FALLEN / (N * N)
  const neu = ZUFALL && neuesLevel(N, FALLEN, tipp, falleAmTipp)
  const flach = (neu ? neu.level : LEVEL).join('').split('')
  ausweichen = neu && neu.eingang !== tipp ? neu.eingang : null
  felder.value.forEach((f) => (f.falle = flach[f.i] === 'X'))
  felder.value.forEach((f) => (f.zahl = nachbarn(f.i).filter((j) => felder.value[j].falle).length))
  gelegt.value = true
}

const felder = ref([])
const gelegt = ref(false) // Fallen schon verteilt?
let ausweichen = null // Eingang, falls die erste Platte eine Falle war
const zustand = ref('intro') // intro | spiel | wurf | tot | sieg
const rettungswurfFrei = ref(true)
const wurf = ref(null) // { art, zahl, gelandet, ok, verbraucht }
const phase = ref(null) // nach dem Lösen: aufloesen | tuer | dunkel | wahrnehmung | licht | truhe | schatz
const wuerfelHalter = ref(null) // umschließt den W20, damit er nach oben schweben kann
const wuerfelStil = ref({})
const NACH_DEM_WURF = ['licht', 'truhe', 'schatz']
const truheOffen = ref(false)
const bildFehlt = ref(false)

function starten() {
  felder.value = Array.from({ length: N * N }, (_, i) => ({ i, falle: false, offen: false, markiert: false, entschaerft: false, zahl: 0 }))
  gelegt.value = false
  ausweichen = null
  rettungswurfFrei.value = true
  wurf.value = null
  truheOffen.value = false
  phase.value = null
  wuerfelStil.value = {}
  zustand.value = 'spiel'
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

// Kurz tippen = aufdecken, lange drücken = Schild setzen/entfernen
const LANG_MS = 450
let druck = null // { f, x, y, timer, lang }

function spielbar(f) {
  return zustand.value === 'spiel' && !f.offen && !f.entschaerft
}

function druckStart(f, e) {
  if (!spielbar(f) || (e.pointerType === 'mouse' && e.button !== 0)) return
  druckAbbruch()
  druck = { f, x: e.clientX, y: e.clientY, lang: false }
  druck.timer = setTimeout(() => {
    druck.lang = true
    schildUmschalten(f)
  }, LANG_MS)
}

function druckBewegt(e) {
  if (druck && !druck.lang && Math.hypot(e.clientX - druck.x, e.clientY - druck.y) > 12) druckAbbruch()
}

function druckEnde(f) {
  if (!druck || druck.f !== f) return
  const lang = druck.lang
  druckAbbruch()
  if (!lang) tippen(f)
}

function druckAbbruch() {
  if (druck) clearTimeout(druck.timer)
  druck = null
}

function schildUmschalten(f) {
  if (!spielbar(f)) return
  f.markiert = !f.markiert
  navigator.vibrate?.(30)
}

function tippen(f) {
  if (!spielbar(f) || f.markiert) return
  if (!gelegt.value) fallenLegen(f.i)
  if (f.falle) return falleAusgeloest(f)
  aufdecken(f.i)
  if (geloest.value) sieg()
}

let falle = null

function falleAusgeloest(f) {
  f.offen = true
  falle = f
  zustand.value = 'wurf'
  // Erst wenn der Würfel angetippt wird, fällt die Zahl
  wurf.value = { art: 'rettung', zahl: null, gelandet: false, ok: false, verbraucht: !rettungswurfFrei.value }
}

function wuerfeln() {
  if (wurf.value.art === 'wahrnehmung') {
    // Der Wahrnehmungswurf ist immer eine natürliche 20.
    wurf.value.zahl = 20
    wurf.value.ok = true
    return
  }
  const zahl = 1 + Math.floor(Math.random() * 20)
  wurf.value.zahl = zahl
  wurf.value.ok = rettungswurfFrei.value && zahl >= 10
}

function gelandet() {
  wurf.value.gelandet = true
  if (wurf.value.art === 'wahrnehmung') {
    setTimeout(aufsteigen, 2200)
    return
  }
  const ok = wurf.value.ok
  setTimeout(() => {
    if (ok) {
      rettungswurfFrei.value = false
      falle.entschaerft = true
      if (ausweichen !== null) aufdecken(ausweichen)
      ausweichen = null
      wurf.value = null
      zustand.value = 'spiel'
      if (geloest.value) sieg()
    } else {
      felder.value.forEach((x) => x.falle && (x.offen = true))
      wurf.value = null
      zustand.value = 'tot'
    }
  }, 1800)
}

// Sieg: Platten zerfallen, eine Tür erscheint und öffnet sich in die Dunkelheit.
function sieg() {
  zustand.value = 'sieg'
  phase.value = 'aufloesen'
  setTimeout(() => (phase.value = 'tuer'), 1900)
  setTimeout(() => (phase.value = 'dunkel'), 1900 + 2700)
}

// Die natürliche 20 schwebt nach oben und wird kleiner, langsam geht das Licht an,
// dann erscheint die Truhe.
function aufsteigen() {
  const r = wuerfelHalter.value?.getBoundingClientRect()
  if (r) {
    const dy = 16 + r.height * 0.2 - (r.top + r.height / 2)
    wuerfelStil.value = { transform: `translateY(${dy}px) scale(0.4)` }
  }
  phase.value = 'licht'
  setTimeout(() => (phase.value = 'truhe'), 3200)
}

function truheOeffnen() {
  if (phase.value !== 'truhe') return
  phase.value = 'schatz'
  truheOffen.value = true
}

// Öffnet den Wahrnehmungswurf: derselbe W20 wie beim Rettungswurf, antippen zum Werfen.
function wahrnehmungStarten() {
  if (phase.value !== 'dunkel') return
  phase.value = 'wahrnehmung'
  wurf.value = { art: 'wahrnehmung', zahl: null, gelandet: false, ok: false, verbraucht: false }
}
</script>

<template>
  <main class="gruft" :class="[zustand, phase && 'phase-' + phase]">
    <div class="fackelschein" aria-hidden="true"></div>
    <div class="licht" aria-hidden="true"></div>

    <!-- Intro -->
    <section v-if="zustand === 'intro'" class="schriftrolle">
      <h1>Die Gruft des Schmieds</h1>
      <p>Tief unter dem Berg ruht die Werkstatt eines Meisterschmieds. Seine Truhe birgt eine Maschine, die Dinge aus dem Nichts erschafft.</p>
      <p>Doch {{ FALLEN }} Fallen und Mimics lauern unter den Platten.</p>
      <ul>
        <li><b>🔥 Kurz tippen:</b> Platte aufdecken. Die Rune zeigt, wie viele Gefahren sie berühren.</li>
        <li><b>🛡 Lange drücken:</b> Schild auf eine vermutete Falle setzen (oder wieder entfernen).</li>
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
          @pointerdown="druckStart(f, $event)"
          @pointermove="druckBewegt"
          @pointerup="druckEnde(f)"
          @pointercancel="druckAbbruch"
          @pointerleave="druckAbbruch"
          @contextmenu.prevent="e => e.pointerType !== 'touch' && !druck && schildUmschalten(f)"
          @keydown.enter.prevent="tippen(f)"
          @keydown.space.prevent="schildUmschalten(f)"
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
          <button class="knopf" @click="wahrnehmungStarten">🎲 Wahrnehmung würfeln</button>
        </div>
      </div>
    </section>

    <!-- Würfelwurf -->
    <div v-if="wurf" class="overlay wurf" :class="{ aufgestiegen: NACH_DEM_WURF.includes(phase) }">
      <p class="ueberschrift">{{ wurf.art === 'wahrnehmung' ? 'Wurf auf Wahrnehmung!' : 'Eine Falle! Rettungswurf!' }}</p>
      <div ref="wuerfelHalter" class="wuerfel-halter" :style="wuerfelStil">
        <W20 :zahl="wurf.zahl" @geworfen="wuerfeln" @gelandet="gelandet" />
      </div>
      <p v-if="!wurf.zahl" class="hinweis">Tippe auf den Würfel, um zu werfen!</p>
      <p v-if="wurf.gelandet" class="urteil">
        <template v-if="wurf.art === 'wahrnehmung'">Natürliche 20! Deine Augen durchdringen die Finsternis …</template>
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
    <div v-if="phase === 'truhe' || phase === 'schatz'" class="overlay sieg">
      <!-- Bühne: feste Größe, damit die Truhe beim Öffnen an ihrem Platz bleibt -->
      <div class="buehne" :class="{ offen: truheOffen }">
        <div class="aufzug">
          <img v-if="!bildFehlt" class="druckerbild" :src="SCHATZ.bild" alt="Bambu Lab P2S 3D-Drucker" @error="bildFehlt = true" />
          <div v-else class="drucker druckerbild" aria-label="3D-Drucker">
            <div class="kopf"></div>
            <div class="bett"></div>
          </div>
        </div>
        <button class="truhe" :class="{ offen: truheOffen }" :disabled="truheOffen" aria-label="Truhe öffnen" @click="truheOeffnen">
          <span class="deckel"></span>
          <span class="korpus"></span>
          <span class="glanz"></span>
        </button>
      </div>
      <div class="unten">
        <p v-if="!truheOffen" class="hinweis">Tippe auf die Truhe, um sie zu öffnen!</p>
        <div class="schatz" :class="{ sichtbar: truheOffen }" :aria-hidden="!truheOffen">
          <h2>{{ SCHATZ.gruss }}</h2>
          <p>Dein Schatz: ein <b>Bambu Lab P2S</b> 3D-Drucker.</p>
          <a class="knopf" :href="SCHATZ.anleitung" target="_blank" rel="noopener" :tabindex="truheOffen ? 0 : -1">📜 Zur Bedienungsanleitung</a>
        </div>
      </div>
    </div>
  </main>
</template>
