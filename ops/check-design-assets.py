#!/usr/bin/env python3
"""Two gates over the vendored design surface, both closing a class that already bit us.

1. REFERENCE RESOLUTION. Every non-remote path the 42 .dc.html screens reference must
   exist on disk. The whole _ds/ tree and support.js were absent from the repo while
   every screen linked them, and nothing said so: the screens still opened, just blank.
   A missing link target is a build defect, not a rendering nuance.

2. TOKEN UNIQUENESS. No CSS custom property may be declared twice inside one block in
   the vendored token files. colors.css declared five brand primitives twice each in the
   same :root{}, so last-wins silently replaced the three Pantone brand colours with
   tint-ramp values -- including --grey-500, the body-text colour, which dropped from
   6.12:1 to 2.56:1 against white and fails WCAG AA. A duplicate looks like a definition,
   which is why it survived every read of the file.

Exit 0 if both hold, 1 otherwise. Prints the offenders, never just a count.
"""
import re
import sys
from pathlib import Path

DESIGN = Path(__file__).resolve().parent.parent / "specs/001-itam-phase1/design"
REMOTE = re.compile(r"^(https?:)?//|^data:|^#|^mailto:")
REF = re.compile(r'(?:src|href)="([^"]+)"')
DECL = re.compile(r"(--[A-Za-z0-9_-]+)\s*:")
OPEN = re.compile(r"^(\S[^{]*)\{")


def check_references() -> list[str]:
    screens = sorted(DESIGN.glob("*.dc.html"))
    if not screens:
        return [f"no .dc.html screens found under {DESIGN}"]
    missing: dict[str, set[str]] = {}
    for screen in screens:
        for ref in REF.findall(screen.read_text(errors="replace")):
            if REMOTE.match(ref):
                continue
            rel = ref[2:] if ref.startswith("./") else ref
            if not (DESIGN / rel).exists():
                missing.setdefault(rel, set()).add(screen.name)
    return [
        f"{ref} -- referenced by {len(who)} screen(s): {', '.join(sorted(who)[:3])}"
        f"{' ...' if len(who) > 3 else ''}"
        for ref, who in sorted(missing.items())
    ]


def check_token_uniqueness() -> list[str]:
    token_dir = DESIGN.glob("_ds/*/tokens/*.css")
    problems = []
    for css in sorted(token_dir):
        seen: dict[tuple[str, str], int] = {}
        block = "(file scope)"
        for lineno, line in enumerate(css.read_text(errors="replace").splitlines(), 1):
            opened = OPEN.match(line)
            if opened:
                block = opened.group(1).strip()
            for name in DECL.findall(line):
                key = (block, name)
                if key in seen:
                    problems.append(
                        f"{css.relative_to(DESIGN)}: {name} declared twice in "
                        f"`{block}` -- lines {seen[key]} and {lineno}; the later one wins"
                    )
                else:
                    seen[key] = lineno
    return problems


def main() -> int:
    failed = False
    for title, problems in (
        ("screen references resolve", check_references()),
        ("token declarations unique", check_token_uniqueness()),
    ):
        if problems:
            failed = True
            print(f"FAIL: {title} -- {len(problems)} problem(s)")
            for p in problems:
                print(f"  - {p}")
        else:
            print(f"ok: {title}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
