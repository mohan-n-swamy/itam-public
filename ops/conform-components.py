#!/usr/bin/env python3
"""Check every component against what the template would produce.

The template (ops/templates/component.md) is the conformance authority for a component
spec's SHAPE. This does not rewrite content — it reports where an existing spec deviates
from the shape the generator emits, so a spec authored before the template existed can
be brought up to it without losing what it says.

Usage: ops/conform-components.py <pack-dir> [--fix]
Exit 0 when every component conforms.
"""
import os, re, sys

PACK = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
FIX = '--fix' in sys.argv
FIELDS = ['PLACEMENT','CODE','COMMANDS','EXPECTED','PRECONDITIONS','POSTCONDITIONS','STOP']
D = os.path.join(PACK, 'components')

# What the template guarantees, and therefore what conformance means.
def audit(txt):
    lines = txt.splitlines()
    d = []
    # 1. title line: "# <ID> — <surface>"
    if not lines or not re.match(r'^#\s+[CUV]\d+[ab]?\s+[—-]\s+\S', lines[0]):
        d.append('title line is not "# <ID> — <surface>"')
    # 2. identity line naming tier / rung / deps
    head = '\n'.join(lines[1:6])
    for k in ('tier:', 'rung', 'depends on'):
        if k not in head:
            d.append(f'identity line missing "{k}"')
    # 3. sources named
    if 'Sources used' not in head and 'specified by' not in head.lower():
        d.append('no "Sources used:" line — the authority is unnamed')
    # 4. seven bare labels, in order, unnumbered
    found = [m.group(1) for m in re.finditer(r'^##\s+([A-Z]+)\s*$', txt, re.M)]
    seq = [f for f in found if f in FIELDS]
    for f in FIELDS:
        if f not in seq:
            d.append(f'missing bare "## {f}"')
    if seq and seq != [f for f in FIELDS if f in seq]:
        d.append(f'sections out of template order: {" ".join(seq)}')
    if re.search(r'^##\s+\d+\.\s*(' + '|'.join(FIELDS) + ')', txt, re.M):
        d.append('numbered heading — the validator matches the bare label')
    # 5. banned shapes the template names inline
    for pat, why in [(r'\bas appropriate\b', 'hands the executor a decision'),
                     (r'\bhandle (?:the |any )?errors? appropriately\b', 'hands the executor a decision'),
                     (r'\bas needed\b', 'hands the executor a decision'),
                     (r'should (?:pass|work|succeed)\b', 'EXPECTED must give the literal output')]:
        for m in re.finditer(pat, txt, re.I):
            d.append(f'banned phrase "{m.group(0)}" — {why}')
            break
    return d

rows, bad = [], 0
for fn in sorted(os.listdir(D)):
    if not fn.endswith('.md'): continue
    p = os.path.join(D, fn)
    txt = open(p, encoding='utf-8', errors='replace').read()
    d = audit(txt)
    if FIX and d:
        fixed = txt
        # Only the mechanical deviations are auto-fixable; content is never touched.
        fixed = re.sub(r'^(##\s+)\d+\.\s*(' + '|'.join(FIELDS) + r')\b.*$', r'\1\2', fixed, flags=re.M)
        if fixed != txt:
            open(p,'w').write(fixed); txt = fixed; d = audit(txt)
    if d: bad += 1
    rows.append((fn[:-3], d))

print(f'pack: {PACK}\ncomponents: {len(rows)}   conforming: {len(rows)-bad}   deviating: {bad}\n')
for cid, d in rows:
    if d:
        print(f'  {cid}')
        for x in d[:6]: print(f'      {x}')
print('\nCONFORMANCE: ALL COMPONENTS MATCH THE TEMPLATE' if not bad
      else f'\nCONFORMANCE: {bad} COMPONENT(S) DEVIATE')
sys.exit(1 if bad else 0)
