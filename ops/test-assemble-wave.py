#!/usr/bin/env python3
"""CLI regression: only temporary fixture files are mutated; no SQL executes."""
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    15: 'M15-s8-exception-queue-seed.up.sql',
    16: 'M16-s8-exception-queue-aliases.up.sql',
    17: 'M17-nullable-surnames.up.sql',
    18: 'M18-entity-type-seed.up.sql',
    39: 'M39-canonical-location-master.up.sql',
    40: 'M40-source-reconciliation-confirmation.up.sql',
}


class HandAuthoredChecks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        shutil.copy(ROOT / 'ops/assemble-wave.py', self.root / 'assemble-wave.py')
        self.migrations = self.root / 'migrations'
        self.migrations.mkdir()
        self.ledger = self.migrations / 'APPLIED.sha256'
        shutil.copy(ROOT / 'migrations/APPLIED.sha256', self.ledger)
        for name in FILES.values():
            shutil.copy(ROOT / 'migrations' / name, self.migrations / name)

    def run_cli(self, *args, success=False):
        result = subprocess.run([sys.executable, 'assemble-wave.py', *map(str, args)],
                                cwd=self.root, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0 if success else 1, result.stdout + result.stderr)
        return result.stdout

    def test_matches_all_hand_authored_applied_waves(self):
        for wave in FILES:
            with self.subTest(wave=wave):
                self.assertIn('not generated from specs', self.run_cli(wave, '--check', success=True))

    def test_missing_ledger(self):
        self.ledger.unlink()
        self.assertIn('DRIFT:', self.run_cli(15, '--check'))

    def test_missing_duplicate_and_malformed_entries(self):
        original = self.ledger.read_text()
        entry = next(line for line in original.splitlines() if line.endswith(FILES[15]))
        for text in [original.replace(entry + '\n', ''), original + entry + '\n',
                     original.replace(entry, 'bad-hash  ' + FILES[15])]:
            with self.subTest(ledger=text[-100:]):
                self.ledger.write_text(text)
                self.assertIn('exactly one valid entry', self.run_cli(15, '--check'))

    def test_modified_bytes_and_missing_sql(self):
        for wave, name in FILES.items():
            with self.subTest(wave=wave):
                path = self.migrations / name
                path.write_bytes(path.read_bytes() + b'\n')
                self.assertIn('differs from its APPLIED.sha256 entry', self.run_cli(wave, '--check'))
                path.unlink()
                self.assertIn('DRIFT:', self.run_cli(wave, '--check'))

    def test_generation_down_and_unknown_refuse_without_writes(self):
        def contents():
            return {path.name: hashlib.sha256(path.read_bytes()).hexdigest()
                    for path in self.migrations.iterdir()}
        before = contents()
        for wave in FILES:
            for flags in [(), ('--down',), ('--down', '--check'), ('--check', '--down')]:
                with self.subTest(wave=wave, flags=flags):
                    self.assertIn('REFUSED:', self.run_cli(wave, *flags))
        # 19/20/21 are registered by sibling workers; an unregistered number must refuse.
        self.assertIn('no wave 99', self.run_cli(99, '--check'))
        self.assertEqual(before, contents())


@unittest.skipUnless((ROOT / Path('specs/001-itam-phase1/components/C32.md')).is_file(), 'component spec markdown omitted in public twin')
class Wave21RegistrationChecks(unittest.TestCase):
    """C32's registration: wave 21 assembles from its component spec, byte-identical
    to the repo's M21 files, and refuses when the spec is gone. Guards the
    registration row itself (WAVES[21] -> ['C32']) -- removing it or reordering its
    partitions changes what M21 means, and this is the check that goes red."""

    SPEC = Path('specs/001-itam-phase1/components/C32.md')
    WAVE_FILES = {
        'up': 'M21-s8-queue-code-correction.up.sql',
        'down': 'M21-s8-queue-code-correction.down.sql',
    }

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        shutil.copy(ROOT / 'ops/assemble-wave.py', self.root / 'assemble-wave.py')
        self.spec_dir = self.root / self.SPEC.parent
        self.spec_dir.mkdir(parents=True)
        shutil.copy(ROOT / self.SPEC, self.root / self.SPEC)
        self.migrations = self.root / 'migrations'
        self.migrations.mkdir()

    def run_cli(self, *args, success=False):
        result = subprocess.run([sys.executable, 'assemble-wave.py', *map(str, args)],
                                cwd=self.root, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0 if success else 1, result.stdout + result.stderr)
        return result.stdout

    def repo_digest(self, name):
        return hashlib.sha256((ROOT / 'migrations' / name).read_bytes()).hexdigest()

    def test_check_passes_on_the_repos_own_m21_bytes(self):
        for name in self.WAVE_FILES.values():
            shutil.copy(ROOT / 'migrations' / name, self.migrations / name)
        self.assertIn('matches its specs', self.run_cli(21, '--check', success=True))
        self.assertIn('matches its specs', self.run_cli(21, '--down', '--check', success=True))

    def test_generation_reproduces_the_repos_m21_bytes(self):
        self.assertIn('wrote', self.run_cli(21, success=True))
        self.assertIn('wrote', self.run_cli(21, '--down', success=True))
        for name in self.WAVE_FILES.values():
            with self.subTest(file=name):
                digest = hashlib.sha256((self.migrations / name).read_bytes()).hexdigest()
                self.assertEqual(digest, self.repo_digest(name))

    def test_missing_spec_refuses_without_writes(self):
        (self.root / self.SPEC).unlink()
        self.assertIn('REFUSED to assemble M21', self.run_cli(21))
        self.assertEqual(list(self.migrations.iterdir()), [])


if __name__ == '__main__':
    unittest.main()
