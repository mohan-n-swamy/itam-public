#!/usr/bin/env python3
"""Derive `_ds_manifest.json`'s token values from the token CSS, instead of trusting them.

The manifest is the design system's machine-readable contract: it is what a generator
reads when it wants to know what `--orange-500` is. On 2026-08-25 it said `#FFAC3B`
while the brand orange is `#F7941D`, because colors.css declared the token twice and the
manifest faithfully recorded the losing resolution. A hand-edit would have fixed the
symptom and left the manifest hand-kept, which is how it drifts again. So it is derived.

    ops/sync-ds-manifest.py            rewrite the manifest's token values from the CSS
    ops/sync-ds-manifest.py --check    report drift and exit 1, changing nothing

The CSS is the source. A token's `value` is taken from it; a token the CSS no longer
declares is removed; a token the CSS declares and the manifest lacks is added. Kinds,
scopes and annotations on surviving entries are left alone, because the design tooling
owns those and this script does not. Every add and remove is printed — a rename leaves
under its old name and arrives under its new one, and both lines say so.
"""
import argparse
import json
import re
import sys
from pathlib import Path

DESIGN = Path(__file__).resolve().parent.parent / "specs/001-itam-phase1/design"
COMMENT = re.compile(r"/\*.*?\*/", re.S)
# Only at-rules that actually open a block. Stopping at `;` matters: `@import url(...);`
# opens nothing, and a pattern that runs past it swallows the next real selector.
AT_RULE = re.compile(r"@[a-z-]+[^{;]*\{", re.I)
BLOCK = re.compile(r"([^{}]+)\{([^{}]*)\}", re.S)
DECL = re.compile(r"(--[A-Za-z0-9_-]+)\s*:\s*([^;}]+)")

# The manifest records `scope: null` for the default cascade and the literal dark
# selector for the dark override. Anything else is passed through unchanged so an
# unexpected selector shows up as a mismatch rather than being silently folded in.
DEFAULT_SELECTORS = {":root", ':root,[data-theme="light"]'}


def resolve(css_path: Path) -> dict:
    """Resolve each token to its winning value, per scope.

    Plain last-declaration-wins, and at-rule wrappers such as
    `@media (prefers-reduced-motion:reduce)` are unwrapped rather than treated as a
    separate scope — that is what the design tooling's own generator does, and this
    file's job is to agree with the manifest's convention, not to invent a better one.
    """
    text = COMMENT.sub("", css_path.read_text(encoding="utf-8"))
    text = AT_RULE.sub("", text)
    values = {}
    for selector, body in BLOCK.findall(text):
        # A statement at-rule such as `@import url(...);` leaves its text sitting in
        # front of the next selector, so keep only what follows the last `;`.
        selector = "".join(selector.rsplit(";", 1)[-1].split())
        scope = None if selector in DEFAULT_SELECTORS else selector
        for name, raw in DECL.findall(body):
            values[(scope, name)] = raw.strip()
    return values


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="report drift, change nothing")
    args = ap.parse_args()

    roots = sorted(DESIGN.glob("_ds/*/_ds_manifest.json"))
    if not roots:
        print(f"no _ds_manifest.json under {DESIGN}/_ds", file=sys.stderr)
        return 2

    drifted = False
    for manifest_path in roots:
        ds = manifest_path.parent
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        css_cache = {}

        tokens = manifest.get("tokens", [])
        changes, dropped, added = [], [], []
        kept = []
        for token in tokens:
            defined_in = token.get("definedIn")
            if not defined_in or not (ds / defined_in).exists():
                kept.append(token)
                continue
            if defined_in not in css_cache:
                css_cache[defined_in] = resolve(ds / defined_in)
            actual = css_cache[defined_in].get((token.get("scope"), token["name"]))
            if actual is None:
                dropped.append(f"{token['name']} (scope {token.get('scope')!r}) — no longer declared in {defined_in}")
                continue
            if actual != token.get("value"):
                changes.append(f"{token['name']} (scope {token.get('scope')!r}): {token.get('value')!r} -> {actual!r}")
                token["value"] = actual
            kept.append(token)

        # Anything the CSS declares that the manifest never knew about. A renamed token
        # arrives here as its new name, having left as its old one under `dropped`.
        known = {(t.get("scope"), t.get("name")) for t in kept}
        for defined_in, resolved in css_cache.items():
            kind = next((t.get("kind") for t in tokens if t.get("definedIn") == defined_in), "other")
            for (scope, name), value in resolved.items():
                if (scope, name) in known:
                    continue
                entry = {"name": name, "value": value, "kind": kind, "definedIn": defined_in}
                if scope is not None:
                    entry["scope"] = scope
                kept.append(entry)
                added.append(f"{name} (scope {scope!r}) = {value!r} from {defined_in}")
        manifest["tokens"] = kept

        rel = manifest_path.relative_to(DESIGN)
        if not changes and not dropped and not added:
            print(f"ok: {rel} — every token value matches its CSS")
            continue

        drifted = True
        print(f"{'DRIFT' if args.check else 'synced'}: {rel}")
        for c in changes:
            print(f"  ~ value  {c}")
        for d in dropped:
            print(f"  - remove {d}")
        for a in added:
            print(f"  + add    {a}")
        if not args.check:
            # Match the tooling's own compact form, so a sync shows as a value diff
            # rather than a whole-file reformat.
            manifest_path.write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
            print(f"  wrote {manifest_path.name} ({manifest_path.stat().st_size} bytes)")

    if args.check and drifted:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
