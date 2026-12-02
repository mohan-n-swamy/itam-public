#!/usr/bin/env python3
"""Classify every generated screen by how it could be wired to live services.

PATH-TO-PRODUCTION.md item 2.6a. S8 was wireable because its design was drawn with a
seam -- `data() { return this.state.data || this.seed() }` -- so a live subclass empties
seed() and the screen switches over with no generated line edited. Nothing else has one,
and "wire the remaining 41" hides 41 different answers to "wire it HOW".

This does not decide anything. It reports what each screen's shape allows, so the work
can be sequenced instead of discovered one screen at a time.

Three classes, cheapest first:

  SEAM      seed()/data() present. A live subclass overrides seed(). This is S8.
  METHOD    no seam, but sample constants are read only inside overridable methods, so a
            subclass can override those methods and inject real rows.
  COPY      a sample constant is interpolated into rendered copy (string concatenation),
            so wiring it still prints a sample count, total or date. Reaching that means
            overriding the screen body, which the U-series STOP calls a fork. These need
            a design revision before they need a wiring job.

WHAT THIS DOES NOT SEE, stated because the number is otherwise read as a clean bill.
It finds sample data held in TOP-LEVEL ARRAY CONSTANTS. Sample content written inline in
the JSX is invisible to it. S40 Application Shell is the proof and the reason this
paragraph exists: it reports 0 sample constants and METHOD, and its header nonetheless
renders the literal person "Rohit Menon". So METHOD means "no array constant reaches
rendered copy", never "this screen is clean". The `as-at` column is a second, concrete
signal of the same class -- a baked date in the copy -- but it is not exhaustive either.
Only reading a screen settles it -- and on 2026-08-31 every screen was read. The result is
design/SCREEN-SAMPLE-CONTENT-AUDIT.md, and it inverts this script's headline: 38 of 42 hold
their sample content as JSX literals no subclass can reach, against the 34 this script calls
METHOD. Keep using this for the constant-shaped half, which it measures correctly and
instantly. Do not quote its tally as the wiring estimate.

Usage: python3 ops/seam-audit.py [--only S9]
Exit 0 always -- this is a report, not a gate. Nothing here can "fail"; the numbers are
the deliverable.
"""
import os, re, sys, glob

GEN = 'web/src/screens/generated'
only = None
if '--only' in sys.argv:
    only = sys.argv[sys.argv.index('--only') + 1]

# A top-level sample constant: `const NAME = [` or `const NAME = {` at column 0.
CONST = re.compile(r'^const ([A-Z][A-Z0-9_]*)\s*=\s*[\[{]', re.M)
# The constant used inside a string concatenation -- the shape that puts a sample value
# into rendered copy. Either side of a `+`.
def in_copy(text, name):
    pats = [
        rf'"\s*\+\s*{name}\b',        # "..." + NAME
        rf'\b{name}\.\w+\s*\+\s*"',   # NAME.length + "..."
        rf'\b{name}\b[^\n]*\+\s*"',   # NAME ... + "
    ]
    return any(re.search(p, text) for p in pats)

rows = []
for f in sorted(glob.glob(os.path.join(GEN, '*.tsx'))):
    name = os.path.basename(f)[:-4]
    if only and only.lower() not in name.lower():
        continue
    t = open(f, encoding='utf-8').read()
    consts = CONST.findall(t)
    seam = 'seed()' in t
    copy_baked = sorted({c for c in consts if in_copy(t, c)})
    # A baked as-at date is sample content that no subclass can reach, in the same class
    # as a sample count. Concrete and greppable, unlike inline prose generally.
    asat = len(re.findall(r'As at \d|As at [A-Z][a-z]+ \d', t))
    if seam:
        klass = 'SEAM'
    elif copy_baked:
        klass = 'COPY'
    else:
        klass = 'METHOD'
    rows.append((klass, name, len(consts), copy_baked, asat))

order = {'SEAM': 0, 'METHOD': 1, 'COPY': 2}
rows.sort(key=lambda r: (order[r[0]], r[1]))

print(f'generated screens: {len(rows)}\n')
w = max((len(r[1]) for r in rows), default=10)
for klass, name, n, baked, asat in rows:
    note = ''
    if klass == 'COPY':
        shown = ', '.join(baked[:3]) + ('…' if len(baked) > 3 else '')
        note = f'  sample values in copy: {shown}'
    elif klass == 'METHOD':
        note = f'  {n} sample constant(s), none in copy'
    if asat:
        note += f'  [{asat} baked as-at date(s)]'
    print(f'  {klass:<7} {name:<{w}}{note}')

tally = {}
for klass, *_ in rows:
    tally[klass] = tally.get(klass, 0) + 1
print()
for k in ('SEAM', 'METHOD', 'COPY'):
    print(f'  {k:<7} {tally.get(k, 0)}')
print('\nSEAM is wireable today. METHOD is wireable by a live subclass overriding the')
print('methods that read the constants. COPY needs a design revision first -- a sample')
print('count, total or date reaches rendered copy and no subclass can reach it.')
