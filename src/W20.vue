<script setup>
// Ein echter W20: Ikosaeder mit 20 nummerierten Flächen, gezeichnet als SVG.
// Der Würfel ist selbst der Knopf. Antippen → 'geworfen'. Sobald die Elternkomponente
// die gewürfelte Zahl als Prop setzt, rollt er und bleibt mit dieser Zahl vorne liegen.
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({ zahl: { type: Number, default: null } })
const emit = defineEmits(['geworfen', 'gelandet'])

// ---------- Vektor- und Quaternion-Helfer ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => mul(a, 1 / Math.hypot(...a))

const qAchse = (achse, w) => { const s = Math.sin(w / 2); const n = norm(achse); return [Math.cos(w / 2), n[0] * s, n[1] * s, n[2] * s] }
const qMal = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
]
const qDreh = (q, v) => {
  const u = [q[1], q[2], q[3]]
  const t = mul(cross(u, v), 2)
  return add(add(v, mul(t, q[0])), cross(u, t))
}
function qSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
  if (d < 0) { b = b.map((x) => -x); d = -d }
  if (d > 0.9995) return norm4(a.map((x, i) => x + (b[i] - x) * t))
  const w = Math.acos(d), s = Math.sin(w)
  return a.map((x, i) => (x * Math.sin((1 - t) * w) + b[i] * Math.sin(t * w)) / s)
}
const norm4 = (q) => { const l = Math.hypot(...q); return q.map((x) => x / l) }
// Quaternion aus Drehmatrix (Zeilen r0, r1, r2)
function qAusMatrix([r0, r1, r2]) {
  const [m00, m01, m02] = r0, [m10, m11, m12] = r1, [m20, m21, m22] = r2
  const tr = m00 + m11 + m22
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [s / 4, (m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s] }
  if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [(m21 - m12) / s, s / 4, (m01 + m10) / s, (m02 + m20) / s] }
  if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m02 - m20) / s, (m01 + m10) / s, s / 4, (m12 + m21) / s] }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m10 - m01) / s, (m02 + m20) / s, (m12 + m21) / s, s / 4]
}

// ---------- Ikosaeder aufbauen ----------
const PHI = (1 + Math.sqrt(5)) / 2
const ECKEN = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
].map(norm)
const KANTE = Math.hypot(...sub(ECKEN[0], ECKEN[1]))

const FLAECHEN = []
for (let a = 0; a < 12; a++)
  for (let b = a + 1; b < 12; b++)
    for (let c = b + 1; c < 12; c++) {
      const nah = (i, j) => Math.abs(Math.hypot(...sub(ECKEN[i], ECKEN[j])) - KANTE) < 1e-6
      if (!(nah(a, b) && nah(b, c) && nah(a, c))) continue
      const mitte = mul(add(add(ECKEN[a], ECKEN[b]), ECKEN[c]), 1 / 3)
      const n = norm(mitte)
      // Ecken gegen den Uhrzeigersinn (von außen gesehen) sortieren
      let idx = [a, b, c]
      if (dot(cross(sub(ECKEN[b], ECKEN[a]), sub(ECKEN[c], ECKEN[a])), n) < 0) idx = [a, c, b]
      const oben = norm(sub(ECKEN[idx[0]], mitte)) // Spitze, zu der die Zahl "hoch" zeigt
      FLAECHEN.push({ idx, mitte, n, oben, rechts: cross(oben, n), zahl: 0 })
    }

// Zahlen wie bei einem echten W20: gegenüberliegende Flächen ergeben 21
{
  let k = 1
  for (const f of FLAECHEN) {
    if (f.zahl) continue
    const gegen = FLAECHEN.find((g) => dot(g.n, f.n) < -0.999)
    f.zahl = k
    gegen.zahl = 21 - k
    k++
  }
}

// Ausrichtung, in der Fläche f exakt zum Betrachter zeigt, Zahl aufrecht
const zielLage = (f) => qAusMatrix([f.rechts, f.oben, f.n])

// ---------- Darstellung ----------
const GROESSE = 200
const RADIUS = 88
const LICHT = norm([-0.5, 0.7, 1])

const lage = ref(norm4([0.9, 0.25, 0.35, 0.1]))
const sprung = ref(0)
const zustand = ref('bereit') // bereit | rollt | liegt

function projiziere(v) {
  return [GROESSE / 2 + v[0] * RADIUS, GROESSE / 2 - v[1] * RADIUS]
}

const sichtbare = ref([])
function zeichne() {
  const q = lage.value
  const ecken = ECKEN.map((e) => qDreh(q, e))
  const liste = []
  for (const f of FLAECHEN) {
    const n = qDreh(q, f.n)
    if (n[2] <= 0.01) continue
    const punkte = f.idx.map((i) => projiziere(ecken[i]).map((x) => x.toFixed(2)).join(',')).join(' ')
    const hell = 0.35 + 0.65 * Math.max(0, dot(n, LICHT))
    // Textmatrix: lokale Achsen der Fläche auf den Bildschirm abbilden
    const m = projiziere(qDreh(q, f.mitte))
    const r = qDreh(q, f.rechts), o = qDreh(q, f.oben)
    const s = RADIUS * 0.017
    const matrix = [r[0] * s, -r[1] * s, -o[0] * s, o[1] * s, m[0], m[1]].map((x) => x.toFixed(3)).join(' ')
    liste.push({ zahl: f.zahl, punkte, hell, matrix, z: n[2] })
  }
  sichtbare.value = liste
}

// ---------- Leerlauf: Würfel schwebt und dreht sich langsam ----------
let raf = 0
let letzte = 0
function leerlauf(t) {
  if (zustand.value !== 'bereit') return
  const dt = letzte ? (t - letzte) / 1000 : 0
  letzte = t
  lage.value = norm4(qMal(qAchse([0.3, 1, 0.2], dt * 0.9), lage.value))
  sprung.value = Math.sin(t / 450) * 6
  zeichne()
  raf = requestAnimationFrame(leerlauf)
}

// ---------- Wurf ----------
const DAUER = 2600
function rollen(zahl) {
  cancelAnimationFrame(raf)
  zustand.value = 'rollt'
  const start = lage.value
  const ziel = zielLage(FLAECHEN.find((f) => f.zahl === zahl))
  const achse = norm([Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5])
  const umdrehungen = 4 + Math.floor(Math.random() * 2)
  const t0 = performance.now()
  const schritt = (t) => {
    const p = Math.min(1, (t - t0) / DAUER)
    const e = 1 - Math.pow(1 - p, 3) // schnell los, langsam ausrollen
    const drall = qAchse(achse, umdrehungen * 2 * Math.PI * (1 - e))
    lage.value = qMal(drall, qSlerp(start, ziel, e))
    // Aufschlagen und abklingendes Hüpfen
    sprung.value = -Math.abs(Math.sin(p * Math.PI * 3.5)) * 40 * Math.pow(1 - p, 1.6)
    zeichne()
    if (p < 1) raf = requestAnimationFrame(schritt)
    else {
      zustand.value = 'liegt'
      sprung.value = 0
      emit('gelandet')
    }
  }
  raf = requestAnimationFrame(schritt)
}

function antippen() {
  if (zustand.value !== 'bereit') return
  emit('geworfen')
}

watch(() => props.zahl, (z) => { if (z && zustand.value === 'bereit') rollen(z) })

onMounted(() => { zeichne(); raf = requestAnimationFrame(leerlauf) })
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <button
    class="w20"
    :class="zustand"
    :disabled="zustand !== 'bereit'"
    :aria-label="zustand === 'liegt' ? 'Gewürfelt: ' + zahl : 'W20 werfen'"
    @click="antippen"
  >
    <svg :viewBox="`0 0 ${GROESSE} ${GROESSE}`" :style="{ transform: `translateY(${sprung}px)` }">
      <defs>
        <radialGradient id="w20-glanz" cx="35%" cy="30%" r="80%">
          <stop offset="0" stop-color="#fff6d8" />
          <stop offset="1" stop-color="#c98d2c" />
        </radialGradient>
      </defs>
      <g v-for="f in sichtbare" :key="f.zahl">
        <polygon
          :points="f.punkte"
          fill="url(#w20-glanz)"
          :style="{ filter: `brightness(${f.hell})` }"
          stroke="#5a3a12"
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        <text
          :transform="`matrix(${f.matrix})`"
          :class="{ ergebnis: zustand === 'liegt' && f.zahl === zahl }"
          :opacity="Math.min(1, f.z * 1.6)"
          text-anchor="middle"
          dominant-baseline="central"
        >{{ f.zahl }}{{ f.zahl === 6 || f.zahl === 9 ? '.' : '' }}</text>
      </g>
    </svg>
  </button>
</template>
