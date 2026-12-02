#!/usr/bin/env python3
"""Resolve every cross-file citation in the pack.

Deterministic check, so it lives in code rather than in a model (golden rule A1).
Two failure modes, and the second is the one a path check normally misses:

  DEAD PATH     a citation naming a file that is not on disk
  DEAD SECTION  a citation naming a numbered section the target file does not contain
  DEAD SCREEN   a citation naming a screen section ("§ S43") the target does not declare
  DEAD CONTRACT a manifest ui_screens[].data_contract whose target declares no section
                for that screen -- the screen is built against nothing

The third mode is why this file grew: a screen-id section carries no number, so the
numbered-section index above declares nothing for it and every "§ S43" fell through
the "file numbers nothing — unverifiable, not wrong" branch. 2889 citations reported
ALL RESOLVE while S43 and S44 had no section in lld-ui.md at all.

Usage: python3 ops/lint-citations.py <pack-dir>
Exit 0 when every citation resolves, 1 otherwise.
"""
import os, re, sys, json, collections

PACK = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')

# `file.md` optionally followed by a section reference: "§ 1.2", "section 4", "§§ 1.2/2.2"
CITE = re.compile(r'`?([A-Za-z0-9][\w./-]*\.md)`?((?:\s*(?:§+|[Ss]ection)\s*[\d.]+[\w/.]*)?)')
SECREF = re.compile(r'(?:§+|[Ss]ection)\s*([\d]+(?:\.[\d]+)*)')
HEADING = re.compile(r'^(#{1,6})\s+(.*)$')
# "### S13 — Finance" declares screen section S13. Screen ids are the one section
# family in this pack that is named rather than numbered.
SCREEN_HEADING = re.compile(r'^#{1,6}\s*\**\s*(S\d+)\b', re.M)
SCREEN_TOKEN = re.compile(r'\bS\d+\b')


def md_files(root):
    for dirpath, dirnames, names in os.walk(root):
        # `_ds` is the vendored design system: upstream prose we do not author and must
        # not edit, so its citations are not ours to keep resolving. Its readme mentions
        # a "`.prompt.md` usage note" as prose, which reads as a dead path here and is
        # not one. Vendored copies are checked for byte-exactness by
        # ops/check-design-assets.py, which is the right gate for them.
        dirnames[:] = [d for d in dirnames if d not in {'.git', 'node_modules', '.qa', '_ds'}]
        for n in names:
            if n.endswith('.md'):
                yield os.path.join(dirpath, n)


def index_sections(path):
    """Every section number a file declares, however it declares it.

    A heading may carry its number ("## 1. The inventory", "### 2.6 Grants") or a
    file may number its sections only in body prose. Both count as declared.
    """
    nums = set()
    try:
        text = open(path, encoding='utf-8', errors='replace').read()
    except OSError:
        return nums
    for line in text.splitlines():
        m = HEADING.match(line)
        if not m:
            continue
        head = m.group(2)
        n = re.match(r'\**\s*([\d]+(?:\.[\d]+)*)\s*[.)]?\s', head)
        if n:
            nums.add(n.group(1))
    # a section is also declared if the file addresses itself as "§ N" in a heading
    for n in re.findall(r'^#{1,6}[^\n]*?(?:§+|[Ss]ection)\s*([\d]+(?:\.[\d]+)*)', text, re.M):
        nums.add(n)
    return nums


def index_screen_sections(path):
    """Every screen-id section a file declares as a heading ("### S13 — Finance")."""
    try:
        text = open(path, encoding='utf-8', errors='replace').read()
    except OSError:
        return set()
    return set(SCREEN_HEADING.findall(text))


# A file that carries a handful of screen headings incidentally (SCREEN-LIST.md keeps
# its screens as table rows and heads only three) is not a screen-contract file, and a
# "§ S44" against it is unverifiable rather than wrong -- the same judgement the
# numbered pass makes when a file numbers nothing. Only a file whose screen sections
# ARE its structure can convict a citation.
SCREEN_CONTRACT_MIN = 10


def screen_refs(line, after):
    """Screen sections cited for one file.

    Citations on a `specified by:` line are semicolon-separated, so one file's
    section list ends at the next ';'. Only a span that actually opens with a
    section marker counts -- a bare "S17" in prose is not a citation.
    """
    span = line[after:].split(';')[0]
    if not re.match(r'`?\s*(?:§+|[Ss]ections?\b)', span):
        return []
    return SCREEN_TOKEN.findall(span)


def exists_case_exact(p):
    """os.path.isfile is case-INSENSITIVE on macOS and case-sensitive on Linux, so this
    gate passed on the laptop and failed in CI on the same commit -- and worse, it passed
    for the wrong reason: `readme.md` matched design/services/README.md, a different file
    than the citation meant. A gate whose answer depends on the filesystem it runs on is
    not a gate. This verifies the name as the directory actually spells it."""
    d, name = os.path.split(p)
    try:
        return name in os.listdir(d)
    except OSError:
        return False


def resolve(cited, citing_path):
    """A citation may be written relative to the citing file or to the pack root."""
    for base in (os.path.dirname(citing_path), PACK, os.path.join(PACK, 'design'),
                 os.path.join(PACK, 'design', 'services')):
        p = os.path.normpath(os.path.join(base, cited))
        if os.path.isfile(p) and exists_case_exact(p):
            return p
    # last resort: match on basename anywhere in the pack
    hits = [f for f in md_files(PACK) if os.path.basename(f) == os.path.basename(cited)]
    return hits[0] if len(hits) == 1 else None


# A citation may legitimately point outside the pack — at the rig's own rule files,
# at the sibling vault, at repo docs. Those are not pack defects, so they are counted
# and set aside rather than reported as breakage.
# PATH-TO-PRODUCTION.md and DECISIONS-OPEN.md are repo-root docs written after this
# linter was, and they are the same class as the names already listed: real files the
# pack legitimately cites, living one level above it. Without them a component citing
# either reads as a dead path while the file sits on disk.
EXTERNAL = re.compile(r'(^~|/|^(?:CLAUDE|AGENTS|GOLDEN-RULES|SKILL|INDEX|README'
                      r'|PATH-TO-PRODUCTION|DECISIONS-OPEN)\.md$'
                      r'|^(?:agents|claude|docs|ops_host|scratchpad|specs)/)')


# Targets the pack knows are absent and names anyway, because naming the gap IS the
# deliverable. Declared once here with the reason, so the pack can write plainly about
# what it does not have instead of contorting its prose to keep a linter quiet.
# A target leaves this table when the gap it records closes.
EXPECTED_DEAD = {
    'loaner-pool.md': 'gap G1 — the loaner offer at S3 is unowned; no contract exists in any file',
}


def is_external(cited, line):
    if EXTERNAL.match(cited):
        return True
    # `~/.agents/skills/auteur/SKILL.md` — the tilde sits outside the backticked span
    idx = line.find(cited)
    return idx > 0 and line[max(0, idx - 12):idx].rstrip('`').endswith(('~', '~/'))


sections = {}
screen_sections = {}
dead_paths = collections.defaultdict(list)
dead_sections = collections.defaultdict(list)
dead_screens = collections.defaultdict(list)
n_cites = 0
n_external = 0
expected_dead = collections.Counter()

targets = list(md_files(PACK))
for path in targets:
    rel = os.path.relpath(path, PACK)
    try:
        lines = open(path, encoding='utf-8', errors='replace').read().splitlines()
    except OSError:
        continue
    for lineno, line in enumerate(lines, 1):
        for m in CITE.finditer(line):
            cited, sec_raw = m.group(1), m.group(2)
            if os.path.basename(cited) == os.path.basename(path):
                continue  # a file citing itself is not a cross-reference
            n_cites += 1
            target = resolve(cited, path)
            if target is None:
                base = os.path.basename(cited)
                if base in EXPECTED_DEAD:
                    expected_dead[base] += 1
                elif is_external(cited, line):
                    n_external += 1
                else:
                    dead_paths[rel].append((lineno, cited, line.strip()[:120]))
                continue
            # screen-id sections ("§§ S13, S33, S43") -- checked independently of the
            # numbered pass below, because they carry no number to index.
            cited_screens = screen_refs(line, m.end(1))
            if cited_screens:
                if target not in screen_sections:
                    screen_sections[target] = index_screen_sections(target)
                declared_screens = screen_sections[target]
                if len(declared_screens) >= SCREEN_CONTRACT_MIN:
                    for sid in sorted(set(cited_screens)):
                        if sid not in declared_screens:
                            entry = (lineno, f'{cited} § {sid}', len(declared_screens))
                            if entry not in dead_screens[rel]:
                                dead_screens[rel].append(entry)

            if not sec_raw.strip():
                continue
            sec = SECREF.search(sec_raw)
            if not sec:
                continue
            num = sec.group(1)
            if target not in sections:
                sections[target] = index_sections(target)
            declared = sections[target]
            if not declared:
                continue  # file numbers nothing; a section reference is unverifiable, not wrong
            # "§ 1.6" resolves if 1.6 is declared, or if the file numbers only top level and 1 exists
            top = num.split('.')[0]
            if num not in declared and not (num != top and top in declared and
                                            not any('.' in d for d in declared)):
                dead_sections[rel].append((lineno, f'{cited} § {num}', sorted(declared)[:12]))

print(f'pack: {PACK}')
print(f'files: {len(targets)}   citations examined: {n_cites}   '
      f'pointing outside the pack (not checked): {n_external}\n')

fail = 0
if dead_paths:
    fail = 1
    total = sum(len(v) for v in dead_paths.values())
    print(f'DEAD PATHS — the cited file is not on disk ({total})')
    for rel in sorted(dead_paths):
        for lineno, cited, ctx in dead_paths[rel]:
            print(f'  {rel}:{lineno}  ->  {cited}')
            print(f'      {ctx}')
    print()

if dead_sections:
    fail = 1
    total = sum(len(v) for v in dead_sections.values())
    print(f'DEAD SECTIONS — the file resolves, the section does not exist in it ({total})')
    for rel in sorted(dead_sections):
        for lineno, cite, declared in dead_sections[rel]:
            print(f'  {rel}:{lineno}  ->  {cite}')
            print(f'      that file declares: {", ".join(declared) or "(no numbered sections)"}')
    print()

# manifest.json's data_contract is a citation too, and the one that decides what a
# screen is built against. S44 dangled here rather than in prose: nothing in the pack
# writes "lld-ui.md § S44", so no citation check could ever have convicted it.
dead_contracts = []
_mf = os.path.join(PACK, 'manifest.json')
if os.path.isfile(_mf):
    try:
        _screens = json.load(open(_mf, encoding='utf-8')).get('ui_screens', [])
    except (OSError, ValueError):
        _screens = []
    for _s in _screens:
        _sid, _dc = _s.get('id'), _s.get('data_contract')
        if not (_sid and _dc):
            continue
        _t = resolve(_dc, _mf)
        if _t is None:
            dead_contracts.append((_sid, _dc, 'file not on disk'))
            continue
        _declared = index_screen_sections(_t)
        if len(_declared) >= SCREEN_CONTRACT_MIN and _sid not in _declared:
            dead_contracts.append((_sid, _dc, f'declares {len(_declared)} screen sections, not {_sid}'))

if dead_contracts:
    fail = 1
    print(f'DEAD DATA CONTRACTS -- manifest.json points the screen at a section that does not exist ({len(dead_contracts)})')
    for sid, dc, why in dead_contracts:
        print(f'  manifest.json  ui_screens[{sid}].data_contract  ->  {dc}')
        print(f'      {why}')
    print()

if dead_screens:
    fail = 1
    total = sum(len(v) for v in dead_screens.values())
    print(f'DEAD SCREEN SECTIONS -- the file resolves, the screen section does not exist in it ({total})')
    for rel in sorted(dead_screens):
        for lineno, cite, n_declared in dead_screens[rel]:
            print(f'  {rel}:{lineno}  ->  {cite}')
            print(f'      that file declares {n_declared} screen sections, not this one')
    print()

if expected_dead:
    print('EXPECTED DEAD — named deliberately, because naming the gap is the deliverable')
    for base, n in sorted(expected_dead.items()):
        print(f'  {base}  ({n} reference{"s" if n != 1 else ""})  —  {EXPECTED_DEAD[base]}')
    print()

print('CITATIONS: ALL RESOLVE' if not fail else 'CITATIONS: BROKEN')
sys.exit(fail)
