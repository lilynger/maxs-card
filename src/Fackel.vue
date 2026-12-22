<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

// Fackellicht aus zwei Zufallsbewegungen: außen wandert der Schein langsam,
// innen flackert die Helligkeit. Jeder Schritt blendet weich zum nächsten
// Zufallswert über, daher gibt es weder Sprünge noch ein Muster.
const wandern = ref(null)
const flackern = ref(null)
const laufend = new Map()

const zufall = (min, max) => min + Math.random() * (max - min)

function schleife(el, ziel, dauer) {
  let von = ziel()
  const weiter = () => {
    const nach = ziel()
    const a = el.animate([von, nach], { duration: dauer(), easing: 'ease-in-out', fill: 'forwards' })
    laufend.get(el)?.cancel()
    laufend.set(el, a)
    von = nach
    a.onfinish = weiter
  }
  weiter()
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  schleife(
    wandern.value,
    () => ({ transform: `translate(${zufall(-2.5, 2.5)}%, ${zufall(-2.5, 1.5)}%) scale(${zufall(1, 1.08)})` }),
    () => zufall(900, 2400),
  )
  schleife(
    flackern.value,
    // meist ruhig und hell, ab und zu ein tieferes Aufflackern
    () => ({ opacity: Math.random() < 0.15 ? zufall(0.62, 0.75) : zufall(0.78, 1) }),
    () => zufall(160, 480),
  )
})

onBeforeUnmount(() => {
  for (const a of laufend.values()) {
    a.onfinish = null
    a.cancel()
  }
})
</script>

<template>
  <div ref="wandern" class="fackel" aria-hidden="true">
    <div ref="flackern" class="fackelschein"></div>
  </div>
</template>
