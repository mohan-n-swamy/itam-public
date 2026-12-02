#!/usr/bin/env python3
"""Mechanical audit of a product-design pack.

WHY THIS EXISTS
---------------
Two failures kept recurring, and both are the same failure: prose accepted as
evidence.

  1. A design gets "implemented" and the implementation is asserted, not shown.
     Three separate rounds reported files as authored when nothing was on disk.
  2. A pack gets "fine-combed" and the comb is a paragraph. A worker that timed
     out and a worker that checked carefully return the same shape of answer.

A model cannot be trusted to report on its own output, and neither can I. So
every check below is a command with an exit code. Where a property cannot be
reduced to one, this file says so out loud rather than pretending — see
UNCHECKABLE at the bottom, which is printed on every run.

Usage: python3 ops/pack-audit.py <pack-dir> [--verbose]
Exit 0 when every check passes, 1 otherwise.
"""
import json, os, re, sys, collections

PACK = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
VERBOSE = '--verbose' in sys.argv
FIELDS = ['PLACEMENT','CODE','COMMANDS','EXPECTED','PRECONDITIONS','POSTCONDITIONS','STOP']

results = []          # (name, ok, headline, [evidence])
def check(name):
    def deco(fn):
        try:
            ok, headline, ev = fn()
        except Exception as e:                       # a check that crashes is a FAIL
            ok, headline, ev = False, f'check raised {type(e).__name__}: {e}', []
        results.append((name, ok, headline, ev))
    return deco

def rel(p): return os.path.relpath(p, PACK)
def md_files(sub=''):
    root = os.path.join(PACK, sub)
    for dp, dn, fs in os.walk(root):
        dn[:] = [d for d in dn if d not in {'.git','node_modules'}]
        for f in fs:
            if f.endswith('.md'): yield os.path.join(dp, f)
def read(p): return open(p, encoding='utf-8', errors='replace').read()
def manifest():
    p = os.path.join(PACK,'manifest.json')
    return json.load(open(p)) if os.path.exists(p) else None

# Backticked spans hold commands and forbidden-word lists; prohibition prose says
# a thing must NOT happen. Neither is a use. Stripping both is the difference
# between a check that means something and one that cries wolf on every pack.
BACKTICK  = re.compile(r'`[^`]*`')
PROHIBIT  = re.compile(r'\b(never|forbidden|must not|may not|not a|rather than|instead of|'
                       r'is the same lie|red check|halt|refus|reject|would require|'
                       r'anything requir\w*|no (?:business|production|placeholder|sample|'
                       r'hard-coded|dummy|invented))\w*\b', re.I)


@check('MANIFEST_PATHS   every path the manifest names exists on disk')
def _():
    m = manifest()
    if m is None: return False, 'manifest.json is absent', []
    bad = []
    for c in m.get('components', []):
        if not os.path.exists(os.path.join(PACK, c.get('spec',''))):
            bad.append(f"component {c.get('id')} -> {c.get('spec')}")
    for s in m.get('ui_screens', []):
        for k in ('mock','data_contract'):
            v = s.get(k)
            if v and not os.path.exists(os.path.join(PACK, v)):
                bad.append(f"screen {s.get('id')} {k} -> {v}")
    n = len(m.get('components',[])) + len(m.get('ui_screens',[]))
    return not bad, f'{n} manifest entries, {len(bad)} unresolved', bad


@check('COMPONENT_FIELDS every component carries the seven fields as bare labels')
def _():
    d = os.path.join(PACK,'components')
    if not os.path.isdir(d): return False, 'components/ is absent', []
    bad = []
    for f in sorted(os.listdir(d)):
        if not f.endswith('.md'): continue
        txt = read(os.path.join(d,f))
        missing = [x for x in FIELDS
                   if not re.search(rf'^\s*#{{1,4}}\s+{x}\b|^\s*{x}:', txt, re.M)]
        if missing: bad.append(f"{f}: missing {', '.join(missing)}")
    total = len([f for f in os.listdir(d) if f.endswith('.md')])
    return not bad, f'{total} components, {len(bad)} incomplete', bad


@check('SCREEN_BUILDERS  every declared screen has exactly one component building it')
def _():
    m = manifest()
    if m is None: return False, 'manifest.json is absent', []
    d = os.path.join(PACK,'components')
    builders = collections.defaultdict(list)
    for f in sorted(os.listdir(d)):
        if not f.startswith('U') or not f.endswith('.md'): continue
        txt = read(os.path.join(d,f))
        owned = set(re.findall(r'\b(S\d+)[^\n`]{0,60}\.dc\.html', txt))   # names its mock
        title = txt.splitlines()[0] if txt.splitlines() else ''
        owned |= set(re.findall(r'\b(S\d+)\b', title))                     # its title line only —
        # the header's dependency prose names screens it READS, and reading is not owning
        for sid in owned:
            builders[sid].append(f[:-3])
    bad = []
    for s in m.get('ui_screens', []):
        who = builders.get(s['id'], [])
        if not who:          bad.append(f"{s['id']}: no component builds it")
        elif len(who) > 1:   bad.append(f"{s['id']}: {len(who)} builders — {', '.join(sorted(who))}")
    return not bad, f"{len(m.get('ui_screens',[]))} screens, {len(bad)} without exactly one builder", bad


@check('DAG              dependencies exist, no cycles, order is topological')
def _():
    m = manifest()
    if m is None: return False, 'manifest.json is absent', []
    comps = {c['id']: c for c in m.get('components', [])}
    bad = []
    for c in comps.values():
        for dep in c.get('deps', []):
            if dep not in comps:
                bad.append(f"{c['id']} depends on {dep}, which is not a component")
            elif comps[dep].get('order', 0) >= c.get('order', 0):
                bad.append(f"{c['id']} (order {c.get('order')}) depends on {dep} "
                           f"(order {comps[dep].get('order')}) — dependency runs after its dependent")
    return not bad, f'{len(comps)} components, {len(bad)} ordering or reference faults', bad


@check('STATE_CODES      no bare two-digit state code survives the four-digit rebase')
def _():
    # "state 40" is ambiguous between flows and is exactly the shape that seeds a
    # migration with the wrong integer. Four-digit forms and non-state vocabularies
    # (record_status_code, trigger codes) are deliberately not matched.
    # A range is a legitimate form; a lone code beside the word "state" is not.
    pat = re.compile(r'\bstate[s]?\s+`?(\d{2})`?(?![\d\u2013\u2014-])', re.I)
    bad = []
    for p in md_files():
        for i, line in enumerate(read(p).splitlines(), 1):
            # A dated log quoting a historical code accurately is correct, not stale.
            if re.search(r'SCREEN-STATUS|PROMPT-AUDIT|CODEX-ADVERSARIAL|AUDIT-20', rel(p)): continue
            if re.search(r'\bstates?\s+\d\d\s*(?:to|through|[\u2013\u2014-])\s*\d\d', line, re.I): continue
            if re.search(r'Part 0|invents its own words|universal status', line, re.I): continue
            if re.search(r'record_status|trigger|rung|SKU|grade|movement_kind|'
                         r'holder_kind|actor_kind|document_type|outcome_code|'
                         r'record status|status code|consumption|version|P dial|'
                         r'flow band|band|vocabulary', line, re.I): continue
            for m in pat.finditer(BACKTICK.sub('', line)):
                bad.append(f"{rel(p)}:{i}  state {m.group(1)} — which flow?")
    return not bad, f'{len(bad)} bare two-digit state references', bad[:40]


@check('DUMMY_DATA       no placeholder token on a production path')
def _():
    tok = re.compile(r'\b(dummy|placeholder|sampleData|lorem|fakeUser)\b', re.I)
    bad = []
    for p in md_files('components'):
        fenced, lines = False, read(p).splitlines()
        for i, line in enumerate(lines, 1):
            if line.lstrip().startswith('```'):
                fenced = not fenced; continue
            if fenced: continue                                   # inside a code fence
            if re.search(r'\bgrep\b|\btest !', line): continue    # the check itself
            if not tok.search(BACKTICK.sub('', line)): continue   # only inside a code span
            if PROHIBIT.search(line): continue                    # the line forbids it
            bad.append(f"{rel(p)}:{i}  {line.strip()[:110]}")
    return not bad, f'{len(bad)} real uses (guards and prohibitions excluded)', bad


@check('STALE_XREF       no file asserts what another file currently contains')
def _():
    # True when written, false within the hour. This class cost four rounds on the
    # contract layer and one on the execution plan.
    pat = re.compile(r'(must be extended|not yet (?:rows|written|a row)|'
                     r'is (?:still )?absent|does not exist yet|has not been (?:written|authored)|'
                     r'until it is,? this (?:section|file) is the authority|'
                     r'current observed result)', re.I)
    bad = []
    for p in md_files():
        if 'KNOWN' in os.path.basename(p).upper(): continue
        for i, line in enumerate(read(p).splitlines(), 1):
            m = pat.search(line)
            if not m: continue
            # Only a cross-FILE assertion counts. "does not exist yet" about a design
            # artifact or a product concept is legitimate prose, not stale state.
            if not re.search(r'`[^`]+\.md`|\b\w+\.md\b|README|section \d|§', line): continue
            # A PRECONDITION correctly states the pre-state; an open NEEDS_LIVE_WIRE
            # states a decision, not another file's contents; neither is stale.
            if re.search(r'is absent before this component|before this component is authored|'
                         r'N-STACK|NEEDS_LIVE_WIRE|already live|is open \(pinned', line, re.I): continue
            # The class is asserting a FALSE CURRENT state of another file. A line in the
            # past tense is a historical record and is correct: "the placeholder was
            # replaced on 2026-08-24" must be sayable, and struck text is already retired.
            if re.search(r'was replaced|were replaced|no longer|the old |предыд|'
                         r'~~|superseded|until 2026|on 2026-\d\d-\d\d\)', line, re.I): continue
            bad.append(f"{rel(p)}:{i}  \"{m.group(1)}\" — {line.strip()[:90]}")
    return not bad, f'{len(bad)} assertions about another file\'s current state', bad[:30]


@check('HEDGES           no component leaves a decision to the executor')
def _():
    # The whole promise of a Haiku-proof spec is zero degrees of freedom. These
    # phrases are where that promise leaks.
    pat = re.compile(r'(handle (?:the |any )?errors? appropriately|as appropriate|as needed|'
                     r'add the necessary|update as required|and so on|,\s*etc\.|'
                     r'should (?:pass|work|succeed)\b)', re.I)
    bad = []
    for p in md_files('components'):
        for i, line in enumerate(read(p).splitlines(), 1):
            m = pat.search(line)
            if m: bad.append(f"{rel(p)}:{i}  \"{m.group(1)}\"")
    return not bad, f'{len(bad)} phrases requiring executor judgement', bad[:30]


@check('BANNER_SYNC     the revision pointer is one identical line everywhere')
def _():
    # A block of text copied into N files WILL diverge — it already did, twice. This is
    # the only guard here that prevents the class rather than detecting an instance.
    copies = {}
    for p in md_files():
        for line in read(p).splitlines():
            if 'Revisions apply' in line and 'prd.md' in line:
                copies.setdefault(line.strip(), []).append(rel(p))
    if len(copies) <= 1:
        n = sum(len(v) for v in copies.values())
        return True, f'{n} banner copies, all identical', []
    bad = []
    for text, files in sorted(copies.items(), key=lambda kv: -len(kv[1]))[1:]:
        bad.append(f"{len(files)} file(s) diverge: {', '.join(files[:4])}")
        bad.append(f"    -> {text[:100]}")
    n = sum(len(v) for v in copies.values())
    return False, f'{n} copies in {len(copies)} different versions', bad


@check('MARKERS          every referenced live-wire id is registered')
def _():
    reg = os.path.join(PACK,'design','services','README.md')
    if not os.path.exists(reg): return True, 'no register to check against', []
    registered = set(re.findall(r'\|\s*\**~*(N\d+)', read(reg)))
    used = collections.defaultdict(list)
    for p in md_files():
        if p == reg: continue
        for i, line in enumerate(read(p).splitlines(), 1):
            for n in re.findall(r'\b(N\d+)\b', line):
                used[n].append(f"{rel(p)}:{i}")
    orphan = {n: v for n, v in used.items() if n not in registered}
    bad = [f"{n} referenced at {v[0]} and {len(v)-1} more, not in the register"
           if len(v) > 1 else f"{n} referenced at {v[0]}, not in the register"
           for n, v in sorted(orphan.items())]
    return not orphan, f'{len(registered)} registered, {len(orphan)} referenced but unregistered', bad[:30]


# ---------------------------------------------------------------- report
print(f'pack: {PACK}\n')
w = max(len(n) for n, *_ in results)
fails = 0
for name, ok, headline, ev in results:
    print(f"{'PASS' if ok else 'FAIL'}  {name:<{w}}  {headline}")
    if not ok:
        fails += 1
        for e in ev[:12 if not VERBOSE else 10**6]:
            print(f"        {e}")
        if not VERBOSE and len(ev) > 12:
            print(f"        ... {len(ev)-12} more (--verbose for all)")

print(f"\nUNCHECKABLE BY THIS TOOL — stated so silence is not mistaken for coverage:")
for line in [
    "whether a component's CODE actually implements what its contract says",
    "whether a screen's built DOM matches its vendored .dc.html",
    "whether a journey a user needs is complete across screens",
    "whether a NEEDS_LIVE_WIRE marker names the right owner",
    "whether a design decision is any good",
]:
    print(f"  - {line}")
print("These need a reader. Every check above does not, which is the point:")
print("a claim that cannot be reduced to an exit code is an opinion, and should say so.")

print(f"\n{'PACK AUDIT: ALL CHECKS PASS' if not fails else f'PACK AUDIT: {fails} CHECK(S) FAILED'}")
sys.exit(1 if fails else 0)
