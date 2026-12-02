"""Settings validation only: nothing here opens ssh or reads a real credential."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location(
    'provision', Path(__file__).resolve().parents[1] / 'itam-app' / 'provision-google.py')
provision = importlib.util.module_from_spec(spec)
spec.loader.exec_module(provision)


class ProvisionSettings(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.file = Path(self.temp.name) / 'client.json'
        self.file.write_text(json.dumps({'web': {'client_id': 'synthetic', 'client_secret': 'synthetic', 'redirect_uris': [
            'https://app.example.org/auth/callback', 'https://itam.ops.example.org/auth/callback']}}))
        self.file.chmod(0o600)

    def test_defaults_are_the_original_host_and_another_host_is_explicit(self):
        args, _ = provision.settings([str(self.file)])
        self.assertEqual((args.origin, args.ssh_host, args.itam_home),
                         ('https://app.example.org', 'ops_host', '/root/itam-app'))
        args, web = provision.settings([str(self.file), '--origin', 'https://itam.ops.example.org',
                                        '--ssh-host', 'ops@target-host', '--itam-home', '/srv/itam'])
        self.assertEqual((args.origin, args.ssh_host, args.itam_home, web['client_id']),
                         ('https://itam.ops.example.org', 'ops@target-host', '/srv/itam', 'synthetic'))

    def test_refusals(self):
        good = ['--origin', 'https://itam.ops.example.org']
        provision.settings([str(self.file), *good])  # positive control
        for extra in (['--origin', 'http://itam.ops.example.org'], ['--origin', 'https://itam.ops.example.org/'],
                      ['--origin', 'https://ITAM.ops.example.org'], ['--origin', 'https://itam.ops.example.org:443'],
                      ['--origin', 'https://user@itam.ops.example.org'], ['--origin', 'https://example.com'],
                      ['--origin', 'https://unregistered.ops.example.org'],
                      [*good, '--ssh-host=-oProxyCommand=x'], [*good, '--ssh-host', 'host name'],
                      [*good, '--itam-home', 'relative'], [*good, '--itam-home', '/srv/itam/']):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                provision.settings([str(self.file), *extra])
        self.file.chmod(0o644)
        with self.assertRaises(ValueError):
            provision.settings([str(self.file), *good])


if __name__ == '__main__':
    unittest.main()
