"""Exercise the launcher process against a recording Docker executable."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest


class LauncherTests(unittest.TestCase):
    def test_cleanup_owns_only_its_container(self):
        for mode, expected_status, should_stop in [
            ('success', 0, True), ('failed-import', 1, True), ('overlap', 125, False)
        ]:
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                state = root / 'state'
                state.mkdir()
                launcher = Path(__file__).with_name('run.sh')
                docker = root / 'docker'
                docker.write_text('''#!/usr/bin/env python3
import os, pathlib, sys
args = sys.argv[1:]
if args[0] == 'inspect':
    print('sha256:test-image')
elif args[0] == 'run':
    if os.environ['TEST_MODE'] == 'overlap':
        sys.exit(125)
    pathlib.Path(os.environ['TEST_RUN_LOG']).write_text(' '.join(args))
    pathlib.Path(args[args.index('--cidfile') + 1]).write_text('owned-container')
    sys.exit(1 if os.environ['TEST_MODE'] == 'failed-import' else 0)
elif args[0] == 'stop':
    pathlib.Path(os.environ['TEST_STOP_LOG']).write_text(args[-1])
else:
    sys.exit(99)
''')
                docker.chmod(0o700)
                stop_log, run_log = root / 'stopped', root / 'ran'
                result = subprocess.run(['bash', str(launcher), '--baseline'],
                    env={**os.environ, 'PATH': str(root) + os.pathsep + os.environ['PATH'],
                         'ITAM_HOME': str(root), 'ITAM_DOCKER_NETWORK': 'target_default',
                         'TEST_MODE': mode, 'TEST_STOP_LOG': str(stop_log), 'TEST_RUN_LOG': str(run_log)},
                    capture_output=True, text=True, timeout=10)
                self.assertEqual(result.returncode, expected_status, result.stderr)
                self.assertEqual(stop_log.exists(), should_stop)
                if should_stop:
                    self.assertEqual(stop_log.read_text(), 'owned-container')
                self.assertEqual(list(state.iterdir()), [])
                if should_stop:
                    ran = run_log.read_text()
                    self.assertIn(f'--network target_default --env-file {root}/.env', ran)
                    self.assertIn(f'src={root}/secrets,dst=/run/itam-secrets,readonly', ran)
                    self.assertNotIn('/root/itam-app', ran)

    def test_install_render_is_identity_by_default_and_complete_for_another_host(self):
        source = Path(__file__).parent
        names = ['run.sh', 'validate.sh', 'monitor.py', 'itam-hrms-sync.service', 'itam-hrms-sync.timer',
                 'itam-hrms-monitor.service', 'itam-hrms-monitor.timer']
        clean = {key: value for key, value in os.environ.items() if key not in ('ITAM_HOME', 'ITAM_DOCKER_NETWORK')}
        for extra, moved in (({}, False), ({'ITAM_HOME': '/srv/itam', 'ITAM_DOCKER_NETWORK': 'org_default'}, True)):
            with self.subTest(moved=moved), tempfile.TemporaryDirectory() as directory:
                subprocess.run(['bash', str(source / 'install.sh'), '--render', directory],
                               env={**clean, **extra}, check=True, timeout=10)
                self.assertEqual(sorted(os.listdir(directory)), sorted(names))
                for name in names:
                    text = (Path(directory) / name).read_text()
                    if not moved:
                        self.assertEqual(text, (source / name).read_text(), name)
                    else:
                        self.assertNotIn('/root/itam-app', text, name)
                        self.assertNotIn('itam-db_default', text, name)
                if moved:
                    unit = (Path(directory) / 'itam-hrms-monitor.service').read_text()
                    self.assertIn('ReadWritePaths=/srv/itam/state', unit)
                    self.assertIn('ExecStart=/usr/bin/python3 /srv/itam/ops/hrms/monitor.py', unit)
                    self.assertIn('network=${ITAM_DOCKER_NETWORK:-org_default}', (Path(directory) / 'run.sh').read_text())
        for bad in ({'ITAM_HOME': 'relative'}, {'ITAM_HOME': '/srv/itam#x'}, {'ITAM_DOCKER_NETWORK': 'a b'}):
            with self.subTest(bad=bad), tempfile.TemporaryDirectory() as directory:
                result = subprocess.run(['bash', str(source / 'install.sh'), '--render', directory],
                                        env={**clean, **bad}, capture_output=True, timeout=10)
                self.assertEqual(result.returncode, 2)
                self.assertEqual(os.listdir(directory), [])

    @unittest.skipIf(os.geteuid() == 0, 'as root the positive control would install')
    def test_install_names_the_resolved_home_and_refuses_one_without_env(self):
        install = str(Path(__file__).with_name('install.sh'))
        clean = {key: value for key, value in os.environ.items() if key not in ('ITAM_HOME', 'ITAM_DOCKER_NETWORK')}
        with tempfile.TemporaryDirectory() as directory:
            home = str(Path(directory).resolve() / 'itam')
            os.mkdir(home)
            env = {**clean, 'ITAM_HOME': home, 'ITAM_DOCKER_NETWORK': 'org_default'}
            (Path(home) / '.env').write_text('')
            control = subprocess.run(['bash', install, '--prepare'], env=env, capture_output=True, text=True, timeout=10)
            self.assertIn('Run on ITAM VPS as root', control.stderr)  # positive control: got past the .env check
            (Path(home) / '.env').unlink()
            result = subprocess.run(['bash', install, '--prepare'], env=env, capture_output=True, text=True, timeout=10)
            self.assertEqual(result.returncode, 1)
            self.assertIn(f'ITAM_HOME={home} ITAM_DOCKER_NETWORK=org_default', result.stderr)
            self.assertIn(f'No {home}/.env', result.stderr)
            self.assertNotIn('as root', result.stderr)
            self.assertEqual(os.listdir(home), [])

if __name__ == '__main__':
    unittest.main()
