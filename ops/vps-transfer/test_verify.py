import contextlib
import hashlib
import importlib.util
import io
from pathlib import Path
import re
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('verify', Path(__file__).with_name('verify.py'))
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)


class TransferChecks(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_placeholder_and_permissions_refused(self):
        path = self.root / 'env'
        path.write_text('VALUE=REQUIRED_VALUE\n')
        path.chmod(0o600)
        with self.assertRaises(ValueError):
            verify.env_file(path)
        path.write_text('VALUE=actual\n')
        path.chmod(0o644)
        with self.assertRaises(ValueError):
            verify.env_file(path)

    def config(self, origin='https://itam.ops.example.org', username='itam_app'):
        for name in ('db', 'docs'):
            (self.root / name).mkdir(exist_ok=True)
        password = self.root / 'password'
        password.write_text('synthetic-test-only')
        password.chmod(0o600)
        runtime = self.root / 'runtime'
        runtime.write_text(f'DATABASE_URL=postgresql://{username}:synthetic@db:5432/itam\nITAM_AUTH_ORIGIN={origin}\nITAM_GOOGLE_CLIENT_ID=synthetic\nITAM_GOOGLE_CLIENT_SECRET=synthetic\n')
        runtime.chmod(0o600)
        config = self.root / 'target'
        config.write_text(f'POSTGRES_IMAGE=postgres:16-alpine@sha256:{"a" * 64}\nITAM_IMAGE=itam@sha256:{"b" * 64}\nRESTORE_ADMIN=transfer_bootstrap\nDATABASE_DIRECTORY={self.root / "db"}\nDOCUMENT_DIRECTORY={self.root / "docs"}\nBOOTSTRAP_PASSWORD_FILE={password}\nRUNTIME_ENV_FILE={runtime}\nAPP_PORT=3110\n')
        config.chmod(0o600)
        return config

    def test_valid_target(self):
        with contextlib.redirect_stdout(io.StringIO()):
            verify.preflight(self.config(), fresh=True)

    def test_image_version_is_read_from_tag_not_digest(self):
        for image in ('postgres', 'postgres:17', 'postgres:160', 'notpostgres:16'):
            config = self.config()
            config.write_text(config.read_text().replace('postgres:16-alpine@sha256:' + 'a' * 64, image + '@sha256:16' + 'a' * 62))
            with self.subTest(image=image), self.assertRaises(ValueError):
                verify.preflight(config)

    def test_fresh_refuses_existing_database(self):
        config = self.config()
        (self.root / 'db' / 'PG_VERSION').write_text('16')
        with self.assertRaises(ValueError):
            verify.preflight(config, fresh=True)

    def test_origin_and_privileged_role_refused(self):
        for origin in ('http://itam.ops.example.org', 'https://itam.ops.example.org/', 'https://x.invalid', 'https://example.com', 'https://user@itam.ops.example.org', 'https://itam.ops.example.org?x=1'):
            with self.subTest(origin=origin), self.assertRaises(ValueError):
                verify.preflight(self.config(origin))
        with self.assertRaises(ValueError):
            verify.preflight(self.config(username='itam'))

    def archive(self, name, body=b'evidence', link=False):
        archive = self.root / 'documents.tar.gz'
        with tarfile.open(archive, 'w:gz') as tar:
            entry = tarfile.TarInfo(name)
            entry.size = len(body)
            if link:
                entry.type = tarfile.SYMTYPE
                entry.linkname = '/tmp/escape'
            tar.addfile(entry, io.BytesIO(body))
        return archive

    def test_documents_real_hash_and_corruption(self):
        digest = hashlib.sha256(b'evidence').hexdigest()
        archive = self.archive(f'./sha256/{digest[:2]}/{digest}')
        metadata = self.root / 'metadata'
        metadata.write_text(f'{digest}|8\n')
        dest = self.root / 'restore'
        dest.mkdir()
        with contextlib.redirect_stdout(io.StringIO()):
            verify.documents(archive, metadata, dest)
        dest2 = self.root / 'corrupt'
        dest2.mkdir()
        metadata.write_text(f'{digest}|9\n')
        with self.assertRaises(ValueError):
            verify.documents(archive, metadata, dest2)

    def test_archive_escape_links_and_existing_target_refused(self):
        metadata = self.root / 'metadata'
        metadata.write_text('')
        for i, (name, link) in enumerate((('../escape', False), ('/absolute', False), ('link', True))):
            dest = self.root / str(i)
            dest.mkdir()
            with self.assertRaises(ValueError):
                verify.documents(self.archive(name, link=link), metadata, dest)
        dest = self.root / 'occupied'
        dest.mkdir()
        (dest / 'existing').write_text('keep')
        with self.assertRaises(ValueError):
            verify.documents(self.archive('safe'), metadata, dest)

    def waves(self, applied=(1, 2), extra=(3,)):
        directory = self.root / 'migrations'
        directory.mkdir()
        ledger = []
        for number in (*applied, *extra):
            file = directory / f'M{number:02d}-wave-{"abc"[number - 1]}.up.sql'
            file.write_bytes(b'SELECT %d;\n' % number)
            if number in applied:
                ledger.append(f'{hashlib.sha256(file.read_bytes()).hexdigest()}  {file.name}')
        (directory / 'APPLIED.sha256').write_text('\n'.join(ledger) + '\n')
        captured = self.root / 'migrations.txt'
        # Wave 2 registers a hyphenated name, as the real waves 15 to 18 do; the others use underscores.
        captured.write_text(''.join(f'{n}|wave{"-" if n == 2 else "_"}{"abc"[n - 1]}\n' for n in applied))
        return captured, directory

    def test_migrations_lists_forward_waves_in_order(self):
        captured, directory = self.waves()
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            verify.migrations(captured, directory)
        self.assertEqual(out.getvalue().splitlines()[0], 'M03-wave-c.up.sql')
        self.assertIn('1 forward waves', out.getvalue())

    def test_migrations_refusals(self):
        def drift(captured, directory): (directory / 'M02-wave-b.up.sql').write_text('SELECT 22;\n')
        def unledgered(captured, directory): (directory / 'APPLIED.sha256').write_text(
            (directory / 'APPLIED.sha256').read_text().splitlines()[0] + '\n')
        def renamed(captured, directory): captured.write_text('1|wave_a\n2|other-name\n')
        def fileless(captured, directory): (directory / 'M02-wave-b.up.sql').unlink()
        def gap(captured, directory): captured.write_text('1|wave_a\n3|wave_c\n')
        def empty(captured, directory): captured.write_text('')
        def unordered(captured, directory): captured.write_text('2|wave-b\n1|wave_a\n')
        for index, (mutate, message) in enumerate(((drift, 'differs from its applied checksum'),
                (unledgered, 'no line in APPLIED'), (renamed, 'no file named'), (fileless, 'no file named'),
                (gap, 'below the highest applied: 2'), (empty, 'register is empty'), (unordered, 'strictly ordered'))):
            self.root = Path(self.temp.name) / f'case{index}'
            self.root.mkdir()
            # The gap case needs wave 3 applied and ledgered so only the missing wave 2 can refuse it.
            captured, directory = self.waves(applied=(1, 2, 3), extra=()) if mutate is gap else self.waves()
            with contextlib.redirect_stdout(io.StringIO()):
                verify.migrations(captured, directory)  # positive control
            mutate(captured, directory)
            with self.subTest(case=mutate.__name__), self.assertRaisesRegex(ValueError, message):
                verify.migrations(captured, directory)

    def test_repository_ledger_matches_the_real_migration_directory(self):
        directory = Path(__file__).resolve().parents[2] / 'migrations'
        captured = self.root / 'migrations.txt'
        # The register is what each wave itself inserted, not a guess from its file name.
        insert = re.compile(r"INSERT INTO (?:itam\.)?migration \(number, name\) VALUES \((\d+), '([^']+)'\);")
        rows = []
        for line in (directory / 'APPLIED.sha256').read_text().splitlines():
            found = insert.findall((directory / line.split('  ')[1]).read_text())
            self.assertEqual(len(found), 1, line)
            rows.append(found[0])
        self.assertIn(('15', 's8-exception-queue-seed'), rows)
        captured.write_text(''.join(f'{number}|{name}\n' for number, name in rows))
        with contextlib.redirect_stdout(io.StringIO()):
            verify.migrations(captured, directory)

    def proof(self):
        for side, nonce in (('source', 'AAA111'), ('restored', 'BBB222')):
            folder = self.root / side
            folder.mkdir()
            (folder / 'migrations.txt').write_text('1|substrate\n17|nullable-surnames\n')  # a real hyphenated register row
            (folder / 'counts.txt').write_text('code_alias|3\nstate_transition|4\n')
            (folder / 'schema.sql').write_text(f'\\restrict {nonce}\nCREATE TABLE t();\n\\unrestrict {nonce}\n')
        (self.root / 'restored' / 'role.txt').write_text('f|f|f|f|f\n')
        return self.root / 'source', self.root / 'restored'

    def test_restore_proof_ignores_only_the_nonce(self):
        with contextlib.redirect_stdout(io.StringIO()):
            verify.restore_proof(*self.proof())

    def test_restore_proof_refusals(self):
        for index, (name, text, message) in enumerate((
                ('migrations.txt', '1|substrate\n17|nullable_surnames\n', 'register differs'),
                ('counts.txt', 'code_alias|3\nstate_transition|5\n', 'counts'),
                ('counts.txt', '', 'counts'),
                ('schema.sql', '\\restrict X1\nCREATE TABLE t();\nGRANT ALL ON t TO itam_app;\n\\unrestrict X1\n', 'on 1 lines'),
                ('schema.sql', '\\restrict X1\nCREATE TABLE u();\n\\unrestrict X1\n', 'on 1 lines'),
                ('role.txt', 't|f|f|f|f\n', 'itam_app must have no'),
                ('role.txt', '', 'itam_app must have no'))):
            self.root = Path(self.temp.name) / f'proof{index}'
            self.root.mkdir()
            source, restored = self.proof()
            with contextlib.redirect_stdout(io.StringIO()):
                verify.restore_proof(source, restored)  # positive control
            (restored / name).write_text(text)
            with self.subTest(case=index), self.assertRaisesRegex(ValueError, message):
                verify.restore_proof(source, restored)

    def test_nginx_render_reproduces_the_original_host_and_refuses_bad_values(self):
        app = Path(__file__).resolve().parents[1] / 'itam-app'
        live = '/etc/letsencrypt/live/app.example.org/'
        good = ('app.example.org', live + 'fullchain.pem', live + 'privkey.pem', 'http://itam-app:3000')
        self.assertEqual(verify.nginx(app / 'nginx.conf.template', *good), (app / 'nginx.conf').read_text())
        moved = verify.nginx(app / 'nginx.conf.template', 'itam.ops.example.org', '/tls/full.pem', '/tls/key.pem', 'http://127.0.0.1:3110')
        self.assertNotIn('ops_host', moved)
        self.assertIn('$request_uri', moved)
        for position, bad in ((0, 'itam.example.com'), (0, 'host;evil'), (1, 'relative.pem'), (2, '/tls/key.pem; include /x'), (3, 'https://itam-app:3000'), (3, 'http://itam-app:3000/x')):
            values = list(good)
            values[position] = bad
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                verify.nginx(app / 'nginx.conf.template', *values)
        stale = self.root / 'template'
        stale.write_text('server_name @SERVER_NAME@; @TLS_CERTIFICATE@ @TLS_CERTIFICATE_KEY@ @UPSTREAM@ @NEW_VALUE@\n')
        with self.assertRaisesRegex(ValueError, 'unresolved'):
            verify.nginx(stale, *good)


if __name__ == '__main__':
    unittest.main()
