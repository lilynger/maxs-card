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

// Legt die Fallen erst beim ersten Fackel-Tipp fest. Meist ist die angetippte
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
const modus = ref('fackel') // 'fackel' | 'schild'
const zustand = ref('intro') // intro | spiel | wurf | tot | sieg
const rettungswurfFrei = ref(true)
const wurf = ref(null) // { zahl, rollt, ok }
const truheOffen = ref(false)
const bildFehlt = ref(false)

function starten() {
  felder.value = Array.from({ length: N * N }, (_, i) => ({ i, falle: false, offen: false, markiert: false, entschaerft: false, zahl: 0 }))
  gelegt.value = false
  ausweichen = null
  rettungswurfFrei.value = true
  wurf.value = null
  truheOffen.value = false
  modus.value = 'fackel'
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

function tippen(f) {
  if (zustand.value !== 'spiel' || f.offen || f.entschaerft) return
  if (modus.value === 'schild') {
    f.markiert = !f.markiert
    return
  }
  if (f.markiert) return
  if (!gelegt.value) fallenLegen(f.i)
  if (f.falle) return falleAusgeloest(f)
  aufdecken(f.i)
  if (geloest.value) sieg()
}

function falleAusgeloest(f) {
  f.offen = true
  zustand.value = 'wurf'
  const zahl = 1 + Math.floor(Math.random() * 20)
  const ok = rettungswurfFrei.value && zahl >= 10
  wurf.value = { zahl, rollt: true, ok, verbraucht: !rettungswurfFrei.value }
  setTimeout(() => (wurf.value.rollt = false), 1400)
  setTimeout(() => {
    if (ok) {
      rettungswurfFrei.value = false
      f.entschaerft = true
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
  }, 3000)
}

function sieg() {
  zustand.value = 'sieg'
  felder.value.forEach((x) => x.falle && (x.entschaerft = true))
  setTimeout(() => (truheOffen.value = true), 900)
}
</script>

<template>
  <main class="gruft" :class="zustand">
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
      <header class="leiste">
        <span title="Markiert / Fallen">🛡 {{ markierte }} / {{ FALLEN }}</span>
        <span :class="{ verbraucht: !rettungswurfFrei }" title="Rettungswurf">🎲 {{ rettungswurfFrei ? 'Rettungswurf bereit' : 'Kein Rettungswurf mehr' }}</span>
      </header>

      <div class="raster" :style="{ '--n': N }">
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

      <nav v-if="zustand === 'spiel'" class="modus">
        <button :class="{ aktiv: modus === 'fackel' }" @click="modus = 'fackel'">🔥 Fackel</button>
        <button :class="{ aktiv: modus === 'schild' }" @click="modus = 'schild'">🛡 Schild</button>
      </nav>
    </section>

    <!-- Würfelwurf -->
    <div v-if="wurf" class="overlay">
      <p class="ueberschrift">Eine Falle! Rettungswurf!</p>
      <div class="w20" :class="{ rollt: wurf.rollt }">
        <span>{{ wurf.rollt ? '' : wurf.zahl }}</span>
      </div>
      <p v-if="!wurf.rollt" class="urteil">
        <template v-if="wurf.verbraucht">Dein Glück ist aufgebraucht …</template>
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
    <div v-if="zustand === 'sieg'" class="overlay sieg">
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
