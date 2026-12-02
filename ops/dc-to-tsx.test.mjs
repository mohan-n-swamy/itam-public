import { test } from 'vitest'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { split } from './dc-to-tsx.mjs'

for (const quote of ["'", '"']) {
  test(`quoted > in data-props and neighbouring attributes (${quote})`, () => {
    const props = { rows: { default: [], tsType: 'Array<{id:string}>' }, $preview: { width: 400, height: 800 } }
    const raw = JSON.stringify(props)
    const encoded = quote === '"' ? raw.replaceAll('"', '&quot;') : raw
    const js = 'class Component extends DCLogic { renderVals() { return {}; } }'
    const src = `<x-dc><div>body</div></x-dc><script title=${quote}before > after${quote} data-props=${quote}${encoded}${quote} data-dc-script>${js}</script>`
    const got = split(src)
    assert.equal(got.js, js)
    assert.deepEqual(got.props, { rows: props.rows })
    assert.deepEqual(got.preview, props.$preview)
  })
}

test('marker inside an unrelated quoted value is not a data-dc-script attribute', () => {
  const source = '<x-dc></x-dc><script title="data-dc-script">wrong()</script><script data-dc-script>class Component {}</script>'
  assert.equal(split(source).js, 'class Component {}')
})

for (const name of ['S8 Exception Queues', 'S9 Asset Register']) {
  const boardUrl = new URL(`../specs/001-itam-phase1/design/${name}.dc.html`, import.meta.url)
  test.skipIf(!existsSync(boardUrl))(`existing ${name} keeps the former extraction byte for byte`, async () => {
    const src = await readFile(new URL(`../specs/001-itam-phase1/design/${name}.dc.html`, import.meta.url), 'utf8')
    const old = /<script[^>]*\bdata-dc-script\b[^>]*>/.exec(src)
    assert.ok(old)
    const start = old.index + old[0].length
    const parsed = split(src)
    assert.equal(parsed.js, src.slice(start, src.indexOf('</script>', start)))
    assert.ok(Object.keys(parsed.props).length > 0)
    assert.doesNotThrow(() => new Function(parsed.js))
  })
}

const shellUrl = new URL('../specs/001-itam-phase1/design/S40 Application Shell.dc.html', import.meta.url)
test.skipIf(!existsSync(shellUrl))('canonical mobile shell preserves generic metadata and extracts executable logic', async () => {
  const src = await readFile(new URL('../specs/001-itam-phase1/design/S40 Application Shell.dc.html', import.meta.url), 'utf8')
  const parsed = split(src)
  assert.deepEqual(parsed.props.mobileDestinations, {
    editor: null, default: [], tsType: 'Array<{id:string,label?:string,icon?:string}>', section: 'Mobile navigation',
  })
  assert.ok(parsed.props.onNavigate)
  assert.match(parsed.js, /class Component extends DCLogic/)
  assert.doesNotThrow(() => new Function(parsed.js))
})
