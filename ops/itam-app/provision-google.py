#!/usr/bin/env python3
"""Provision existing Google web credentials to ITAM without logging secrets."""
import argparse
import importlib.util
import json
from pathlib import Path
import re
import stat
import subprocess
import sys

REMOTE_SCRIPT = r'''
import json, os, pathlib, sys, tempfile
payload = json.load(sys.stdin)
expected = {'ITAM_GOOGLE_CLIENT_ID', 'ITAM_GOOGLE_CLIENT_SECRET', 'ITAM_AUTH_ORIGIN'}
target = pathlib.Path(payload.pop('runtime_env', ''))
if not target.is_absolute() or target.name != 'runtime.env' or not target.parent.is_dir():
    raise SystemExit('Invalid ITAM runtime configuration path')
if set(payload) != expected or any('\n' in value or '\r' in value for value in payload.values()):
    raise SystemExit('Invalid ITAM runtime configuration payload')
lines = target.read_text().splitlines() if target.exists() else []
retained = [line for line in lines if line.split('=', 1)[0] not in expected]
with tempfile.NamedTemporaryFile(mode='w', dir=target.parent, delete=False) as out:
    os.chmod(out.name, 0o600)
    out.write('\n'.join(retained + [key + '=' + payload[key] for key in sorted(expected)]) + '\n')
    temporary = out.name
os.replace(temporary, target)
print('ITAM Google runtime credentials provisioned; existing unrelated settings preserved')
'''


def origin_check():
    # One origin contract for the whole transfer package: the verifier's, which is googleAuthConfig's.
    spec = importlib.util.spec_from_file_location(
        'verify', Path(__file__).resolve().parents[1] / 'vps-transfer' / 'verify.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.canonical_origin


def settings(argv):
    """Defaults are the original host; another host names its origin, ssh host and home."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('credentials')
    parser.add_argument('--origin', default='https://app.example.org')
    parser.add_argument('--ssh-host', default='ops_host')
    parser.add_argument('--itam-home', default='/root/itam-app')
    args = parser.parse_args(argv)
    origin_check()(args.origin)
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._@-]*', args.ssh_host):
        raise ValueError('ssh host must be a plain alias or user@host, never an option')
    if not re.fullmatch(r'/[A-Za-z0-9._/-]+', args.itam_home) or args.itam_home.endswith('/'):
        raise ValueError('ITAM home must be a plain absolute path')
    source = Path(args.credentials)
    if stat.S_IMODE(source.stat().st_mode) & 0o077:
        raise ValueError('Credential file must be private')
    web = json.loads(source.read_text())['web']
    if args.origin + '/auth/callback' not in web['redirect_uris']:
        raise ValueError('ITAM callback must be registered')
    return args, web


def main() -> None:
    args, web = settings(sys.argv[1:])
    values = {'ITAM_GOOGLE_CLIENT_ID': web['client_id'],
              'ITAM_GOOGLE_CLIENT_SECRET': web['client_secret'],
              'ITAM_AUTH_ORIGIN': args.origin}
    for key in ('ITAM_GOOGLE_CLIENT_ID', 'ITAM_GOOGLE_CLIENT_SECRET'):
        if not re.fullmatch(r'[A-Za-z0-9_.-]+', values[key]):
            raise ValueError('Unexpected credential encoding')
    # The command contains only fixed code; values travel through stdin, never
    # argv, shell interpolation, command tracing or tool output.
    import shlex
    subprocess.run(['ssh', '-o', 'BatchMode=yes', args.ssh_host,
                    'python3 -c ' + shlex.quote(REMOTE_SCRIPT)],
                   input=json.dumps({**values, 'runtime_env': args.itam_home + '/runtime.env'}),
                   text=True, check=True)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('ITAM Google provisioning failed; no credential values logged', file=sys.stderr)
        raise SystemExit(1)
