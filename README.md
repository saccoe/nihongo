# 日本語 · みち

Un camino para aprender japonés: gramática primero (curso Nankai, después el orden
de Genki II), en frases que sirven. Cada parada enseña la regla una vez y la practica
con 8–10 frases distintas; lo que fallás vuelve una sola vez. Todo lo aprendido está
a un toque en **Resumen**, con buscador.

Además: entrenador de verbos, kanji del Basic Kanji Book 1 y referencia de reglas.

Hecho con **Astro + React + Tailwind + daisyUI**. Los datos viven en JSON. El progreso
se guarda en el navegador (localStorage).

## Estructura

```
src/
  data/genki2.json       ← paradas de Genki II: regla + ejercicios (frases originales)
  data/chapters.json     ← índice de los capítulos 1–21 (sale de gramatica.astro)
  data/items.json        ← léxico (verbos, sustantivos, adjetivos…)
  data/exercises.json    ← banco de preguntas del repaso
  data/lessons.json      ← capítulos (agrupan ejercicios)
  data/kanji.json        ← los 251 kanji del BKB1 (lección · on · kun · significado)
  data/kanji-words.json  ← palabras con esos kanji, en furigana: [新|しん][聞|ぶん]
  lib/path.ts            ← arma el camino (capítulos del curso + Genki II)
  lib/progress.ts        ← progreso por ejercicio, sesiones y repaso
  lib/conjugator.ts      ← reglas de conjugación (ます · ない · た · て · なければ…)
  lib/kanji.ts           ← arma los ejercicios de kanji y sus distractores
  components/            PathApp · LessonPlayer · PointCard · VerbDrill · KanjiQuiz · Reference…
  layouts/ · pages/ · styles/
```

## Desarrollo

```sh
pnpm install
pnpm dev       # http://localhost:4321/nihongo
pnpm build     # genera dist/
```

## Deploy

GitHub Pages vía Actions (`.github/workflows/deploy.yml`): cada push a `main`
publica en `https://esacco.dev/nihongo/`.
