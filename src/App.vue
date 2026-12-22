<script setup>
import { ref, computed } from 'vue'
import { LEVEL, SCHATZ, ZUFALL, FALLEN_ANZAHL } from './config.js'
import { neuesLevel } from './generator.js'
import W20 from './W20.vue'
import Fackel from './Fackel.vue'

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
const wurf = ref(null) // { art, zahl, gelandet, ok }
const phase = ref(null) // nach dem Lösen: aufloesen | tuer | dunkel | wahrnehmung | licht | truhe | schatz
const wuerfelHalter = ref(null) // umschließt den W20, damit er nach oben schweben kann
const wuerfelStil = ref({})
const NACH_DEM_WURF = ['licht', 'truhe', 'schatz']
const truheOffen = ref(false)

// Texte beim Würfeln. Länge beliebig, die Position des Würfels hängt nicht davon ab.
const WURF_TEXTE = {
  rettung: {
    titel: 'A trap! Saving throw!',
    varianten: {
      hinweis: 'Tap the die to roll!',
      geschafft: 'Dodged just in time! The trap is disarmed.',
      verfehlt: 'Too low …',
    },
  },
  wahrnehmung: {
    titel: 'Perception check!',
    varianten: {
      hinweis: 'Tap the die to roll!',
      geschafft: 'Nat 20! Your eyes pierce the darkness …',
    },
  },
}
const wurfVariante = computed(() => {
  if (!wurf.value?.zahl) return 'hinweis'
  if (!wurf.value.gelandet) return null // Würfel rollt noch
  return wurf.value.ok ? 'geschafft' : 'verfehlt'
})
const bildFehlt = ref(false)

function starten() {
  felder.value = Array.from({ length: N * N }, (_, i) => ({ i, falle: false, offen: false, markiert: false, entschaerft: false, zahl: 0 }))
  gelegt.value = false
  ausweichen = null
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
  // Nie mehr Schilder als Fallen; Entfernen geht immer
  if (!f.markiert && markierte.value >= FALLEN) return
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
  wurf.value = { art: 'rettung', zahl: null, gelandet: false, ok: false }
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
  // Jede Falle hat ihren eigenen Rettungswurf; unter 10 heißt verloren
  wurf.value.ok = zahl >= 10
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
  setTimeout(() => (phase.value = 'truhe'), 6000) // Zeit, den Text zum Licht zu lesen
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
  wurf.value = { art: 'wahrnehmung', zahl: null, gelandet: false, ok: false }
}
</script>

<template>
  <main class="gruft" :class="[zustand, phase && 'phase-' + phase]">
    <Fackel />
    <div class="licht" aria-hidden="true"></div>

    <!-- Intro -->
    <section v-if="zustand === 'intro'" class="schriftrolle">
      <h1>The Smith's Crypt</h1>
      <p>Deep beneath the mountain lies the workshop of a master smith. Within, a great treasure awaits. Beware the traps on your path as you descend into the mountain.</p>
      <ul>
        <li><b>🔥 Tap:</b> Reveal a tile. Its rune shows how many traps it touches.</li>
        <li><b>🛡 Long press:</b> Place a shield on a suspected trap (or remove it again).</li>
        <li>Step into a trap and you roll a D20. On 10 or higher you survive, on 9 or lower the crypt claims you.</li>
      </ul>
      <p class="tipp">Use your wits, adventurer.</p>
      <button class="knopf" @click="starten">Enter the crypt</button>
    </section>

    <!-- Spiel -->
    <section v-else class="spielfeld">
      <header v-if="zustand !== 'sieg'" class="leiste">
        <span title="Marked / Traps">🛡 {{ markierte }} / {{ FALLEN }}</span>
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
          :aria-label="f.offen ? (f.falle ? 'Trap' : f.zahl + (f.zahl === 1 ? ' trap' : ' traps')) : 'hidden tile'"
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
        <!-- Texte stehen über der Tür, übereinander und immer im Layout: so bleibt die Tür stehen -->
        <div class="tor-texte">
          <div class="tor-text" :class="{ sichtbar: phase === 'dunkel' }">
            <p>The last trap falls silent and the door grinds open. Beyond it lies nothing but darkness.</p>
            <p>Perform a <b>perception check</b>.</p>
          </div>
          <div class="tor-text licht-text" :class="{ sichtbar: phase === 'licht' }">
            <p>One by one, the torches flare up. You stand in the lost workshop of the master smith.</p>
          </div>
          <div class="tor-text" :class="{ sichtbar: phase === 'truhe' }">
            <p>His last work rests in this chest, waiting for a worthy heir. <b>Tap to open it!</b></p>
          </div>
          <div class="tor-text schatz" :class="{ sichtbar: phase === 'schatz' }">
            <h2>{{ SCHATZ.gruss }}</h2>
            <p>A forge that needs neither hammer nor flame: the <a class="anleitung" :href="SCHATZ.anleitung" target="_blank" rel="noopener">Bambu Lab P2S</a>. It is yours now, master smith.</p>
          </div>
        </div>

        <div class="tor-platz">
          <div class="tor" aria-label="Stone door">
            <div class="durchgang"></div>
            <div class="fluegel links"></div>
            <div class="fluegel rechts"></div>
          </div>
          <!-- Die Truhe steht auf der Schwelle, das Bild steigt aus ihr nach oben -->
          <div v-if="phase === 'truhe' || phase === 'schatz'" class="buehne" :class="{ offen: truheOffen }">
            <div class="aufzug">
              <img v-if="!bildFehlt" class="druckerbild" :src="SCHATZ.bild" alt="Bambu Lab P2S 3D printer" @error="bildFehlt = true" />
              <div v-else class="drucker druckerbild" aria-label="3D printer">
                <div class="kopf"></div>
                <div class="bett"></div>
              </div>
            </div>
            <button class="truhe" :class="{ offen: truheOffen }" :disabled="truheOffen" aria-label="Open chest" @click="truheOeffnen">
              <span class="deckel"></span>
              <span class="korpus"></span>
              <span class="glanz"></span>
            </button>
          </div>
        </div>

        <!-- Knöpfe unter der Tür, ebenfalls immer im Layout -->
        <div class="tor-knoepfe">
          <button class="knopf" :class="{ sichtbar: phase === 'dunkel' }" @click="wahrnehmungStarten">Roll Perception</button>
          <button class="knopf nach-schatz" :class="{ sichtbar: phase === 'schatz' }" @click="starten">Play again</button>
        </div>
      </div>
    </section>

    <!-- Würfelwurf -->
    <div v-if="wurf" class="overlay wurf" :class="{ aufgestiegen: NACH_DEM_WURF.includes(phase) }">
      <!-- Nur der Würfel bestimmt das Layout; die Texte hängen darüber und verschieben ihn nie -->
      <div class="wurf-mitte">
        <div class="ansage">
          <p class="ueberschrift">{{ WURF_TEXTE[wurf.art].titel }}</p>
          <!-- Alle Varianten liegen übereinander, sichtbar ist nur eine: so bleibt auch die Überschrift stehen -->
          <div class="varianten" aria-live="polite">
            <p
              v-for="(text, name) in WURF_TEXTE[wurf.art].varianten"
              :key="name"
              :class="[name === 'hinweis' ? 'hinweis' : 'urteil', { sichtbar: name === wurfVariante }]"
            >{{ text }}</p>
          </div>
        </div>
        <div ref="wuerfelHalter" class="wuerfel-halter" :style="wuerfelStil">
          <W20 :zahl="wurf.zahl" @geworfen="wuerfeln" @gelandet="gelandet" />
        </div>
      </div>
    </div>

    <!-- Niederlage -->
    <div v-if="zustand === 'tot'" class="overlay">
      <p class="ueberschrift">The crypt has swallowed you.</p>
      <p>But every hero rises again.</p>
      <button class="knopf" @click="starten">Try again</button>
    </div>
  </main>
</template>
