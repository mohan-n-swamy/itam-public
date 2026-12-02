// Compare rendered screens against the masters, pixel by pixel.
//
// The masters under design/.masters are what the vendored .dc.html files actually look
// like (ops/render-screens.mjs produces them). This asks whether a candidate rendering —
// the built React route — matches. "Implements the design" is settled here, by diffing
// pixels, never by reading the code that produced them.
//
//   node ops/pixel-gate.mjs <candidate-dir> [--threshold 0.1] [--out <diff-dir>]
//   node ops/pixel-gate.mjs <candidate-dir> --only "S1"
//   node ops/pixel-gate.mjs --self-test
//
// Filenames must match the masters: "<screen>--<theme>.png".
//
// --self-test proves the gate can fail. A gate nobody has watched fail is a gate nobody
// should trust: it perturbs a master by one channel step on a single pixel and asserts
// the comparison goes red, then perturbs nothing and asserts it goes green.

import { readdir, mkdir, writeFile, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

const ROOT = resolve(import.meta.dirname, '..')
const MASTERS = join(ROOT, 'specs/001-itam-phase1/design/.masters')

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)

// Per-pixel colour distance below which two pixels count as the same. 0.1 is strict:
// it catches a token swapped for a near neighbour, which is exactly the class of defect
// that made this gate necessary in the first place.
const THRESHOLD = Number(flag('--threshold', '0.1'))
// Share of differing pixels a screen may carry and still pass. Zero by default — a
// deliberate number, not an oversight. Raise it per screen only with a reason recorded.
const TOLERANCE = Number(flag('--tolerance', '0'))

// Restrict the run to the masters whose name contains this string. It scopes WHICH
// screens are graded; it never softens HOW they are graded, and a scoped run says so
// on its last line so a green "1/1" can never be misread as a green estate.
//
// It exists because porting is one screen at a time: without it the first ported
// screen reports 2 passes and 82 "no candidate rendered" failures, and a red gate that
// is red for an expected reason is a gate people learn to ignore.
const ONLY = flag('--only', null)

async function loadPng(path) {
  return PNG.sync.read(await readFile(path))
}

function compare(master, candidate) {
  if (master.width !== candidate.width || master.height !== candidate.height) {
    return {
      ok: false,
      reason: `size ${candidate.width}x${candidate.height} against master ${master.width}x${master.height}`,
      differing: null,
      share: null,
      diff: null,
    }
  }
  const diff = new PNG({ width: master.width, height: master.height })
  const differing = pixelmatch(master.data, candidate.data, diff.data, master.width, master.height, {
    threshold: THRESHOLD,
    includeAA: false,
  })
  const share = differing / (master.width * master.height)
  return {
    ok: share <= TOLERANCE,
    reason: differing === 0 ? 'identical' : `${differing} pixels differ (${(share * 100).toFixed(4)}%)`,
    differing,
    share,
    diff,
  }
}

async function selfTest() {
  const masters = (await readdir(MASTERS)).filter(f => f.endsWith('.png'))
  if (!masters.length) {
    console.error(`no masters in ${MASTERS} — run ops/render-screens.mjs first`)
    return 2
  }
  const png = await loadPng(join(MASTERS, masters[0]))
  let failures = 0

  // 1. A master against itself must pass, or the gate is red on everything and means nothing.
  const same = compare(png, PNG.sync.read(PNG.sync.write(png)))
  console.log(`identical input  -> ${same.ok ? 'PASS' : 'FAIL'}  (${same.reason})`)
  if (!same.ok) failures++

  // 2. One pixel, one channel, changed enough to clear the threshold. Must go red.
  const nudged = PNG.sync.read(PNG.sync.write(png))
  const middle = (Math.floor(nudged.height / 2) * nudged.width + Math.floor(nudged.width / 2)) * 4
  nudged.data[middle] = nudged.data[middle] > 127 ? 0 : 255
  const perturbed = compare(png, nudged)
  console.log(`one pixel moved  -> ${perturbed.ok ? 'FAIL (gate did not notice)' : 'PASS'}  (${perturbed.reason})`)
  if (perturbed.ok) failures++

  // 3. A size difference must be caught before any pixel is compared.
  const cropped = new PNG({ width: png.width, height: png.height - 1 })
  png.data.copy(cropped.data, 0, 0, cropped.width * cropped.height * 4)
  const resized = compare(png, cropped)
  console.log(`one row shorter  -> ${resized.ok ? 'FAIL (gate did not notice)' : 'PASS'}  (${resized.reason})`)
  if (resized.ok) failures++

  console.log(failures ? `\nself-test FAILED (${failures})` : '\nself-test passed — the gate can fail')
  return failures ? 1 : 0
}

async function main() {
  if (args.includes('--self-test')) return selfTest()

  // The first bare argument that is not some flag's value. Listing the value-taking
  // flags explicitly beats guessing: a new flag whose value happened to be a path used
  // to be silently adopted as the candidate directory.
  const VALUE_FLAGS = new Set(['--threshold', '--tolerance', '--out', '--only'])
  const candidateDir = args.find((a, i) => !a.startsWith('--') && !VALUE_FLAGS.has(args[i - 1]))
  if (!candidateDir) {
    console.error('usage: node ops/pixel-gate.mjs <candidate-dir> [--threshold 0.1] [--tolerance 0] [--only "S1"] [--out <diff-dir>]')
    console.error('       node ops/pixel-gate.mjs --self-test')
    return 2
  }
  const candidates = resolve(candidateDir)
  const outDir = resolve(flag('--out', join(ROOT, 'specs/001-itam-phase1/design/.diffs')))
  if (!existsSync(MASTERS)) {
    console.error(`no masters at ${MASTERS} — run ops/render-screens.mjs first`)
    return 2
  }

  const allMasters = (await readdir(MASTERS)).filter(f => f.endsWith('.png')).sort()
  const masterFiles = ONLY ? allMasters.filter(f => f.includes(ONLY)) : allMasters
  if (!masterFiles.length) {
    console.error(ONLY ? `no master matches --only ${ONLY}` : `no masters in ${MASTERS}`)
    return 2
  }
  const candidateFiles = new Set((await readdir(candidates)).filter(f => f.endsWith('.png')))
  await mkdir(outDir, { recursive: true })

  const rows = []
  for (const file of masterFiles) {
    if (!candidateFiles.has(file)) {
      rows.push({ file, ok: false, reason: 'no candidate rendered for this master' })
      continue
    }
    const result = compare(await loadPng(join(MASTERS, file)), await loadPng(join(candidates, file)))
    if (result.diff && result.differing > 0) {
      await writeFile(join(outDir, file), PNG.sync.write(result.diff))
    }
    rows.push({ file, ok: result.ok, reason: result.reason })
  }
  // A candidate with no master is a failure: something was rendered that the design
  // does not contain. Under --only the comparison is scoped to the selected screens,
  // so candidates for OTHER screens are out of scope rather than orphaned — they are
  // judged on their own run.
  for (const extra of candidateFiles) {
    if (masterFiles.includes(extra)) continue
    if (ONLY && !extra.includes(ONLY)) continue
    if (!allMasters.includes(extra)) {
      rows.push({ file: extra, ok: false, reason: 'candidate has no master — nothing to compare against' })
    }
  }

  const failed = rows.filter(r => !r.ok)
  for (const r of rows) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${basename(r.file, '.png').padEnd(52)} ${r.reason}`)
  }
  // A scoped run must never read as a verdict on the estate. It says what it covered
  // and what it did not look at, on the same line as the score.
  const scope = ONLY
    ? ` — SCOPED to --only ${JSON.stringify(ONLY)}: ${allMasters.length - masterFiles.length} of ${allMasters.length} masters NOT graded`
    : ''
  console.log(`\n${rows.length - failed.length}/${rows.length} match at threshold ${THRESHOLD}, tolerance ${TOLERANCE}${scope}`)
  if (failed.length) console.log(`diffs written to ${outDir}`)
  return failed.length ? 1 : 0
}

main().then(code => process.exit(code))
