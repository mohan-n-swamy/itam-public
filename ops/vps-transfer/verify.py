"""Offline target and paired-document checks. No network calls or database writes."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import tarfile
from urllib.parse import urlsplit


def require(condition, message):
    if not condition:
        raise ValueError(message)


def env_file(path):
    path = Path(path)
    require(path.is_file() and path.stat().st_mode & 0o077 == 0,
            'env file must exist with mode 0600 or stricter')
    result = {}
    for line in path.read_text().splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        key, separator, value = line.partition('=')
        require(separator and re.fullmatch(r'[A-Z][A-Z0-9_]*', key)
                and key not in result, 'invalid or duplicate env key')
        require(value and not any(x in value for x in ('REQUIRED', 'ACTUAL_', 'URL_ENCODED', '$', '\n')),
                'empty value or unresolved placeholder')
        require(value == value.strip() and not value.startswith(('"', "'")),
                'use literal unquoted env values')
        result[key] = value
    return result


HOSTNAME = r'(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}'


def approved_host(host):
    require(re.fullmatch(HOSTNAME, host or '')
            and not host.endswith(('.example', '.invalid', '.test', '.localhost')),
            'host must be a canonical DNS name')
    require(not any(host == domain or host.endswith('.' + domain)
                    for domain in ('example.com', 'example.net', 'example.org')),
            'example domains are placeholders')
    return host


def canonical_origin(origin):
    """Same contract as googleAuthConfig (src/http/google-auth.ts), plus placeholder refusal."""
    parsed = urlsplit(origin)
    require(parsed.scheme == 'https' and parsed.hostname and not parsed.username
            and not parsed.password and not parsed.path and not parsed.query and not parsed.fragment
            and parsed.port in (None, 443) and parsed.netloc == parsed.hostname,
            'origin must be a canonical approved HTTPS DNS origin')
    approved_host(parsed.hostname)
    return origin


def preflight(path, fresh=False):
    config = env_file(path)
    for key in ('POSTGRES_IMAGE', 'ITAM_IMAGE'):
        require(re.fullmatch(r'[^\s]+@sha256:[0-9a-f]{64}', config.get(key, '')),
                key + ' must pin an image digest')
    # Tag is matched before '@': hex inside the digest must never satisfy the version check.
    require(re.fullmatch(r'(?:[^@\s]+/)?postgres:16(?:[.-][^@\s]*)?', config['POSTGRES_IMAGE'].split('@')[0]),
            'use the reviewed PostgreSQL 16 image')
    require(re.fullmatch(r'[a-z][a-z0-9_]{0,62}', config.get('RESTORE_ADMIN', ''))
            and config['RESTORE_ADMIN'] not in ('itam', 'itam_app', 'postgres'),
            'bootstrap role must be distinct from source roles')
    require(config.get('APP_PORT', '').isdigit() and 1024 <= int(config['APP_PORT']) <= 65535,
            'invalid loopback port')
    paths = []
    for key in ('DATABASE_DIRECTORY', 'DOCUMENT_DIRECTORY', 'BOOTSTRAP_PASSWORD_FILE', 'RUNTIME_ENV_FILE'):
        p = Path(config.get(key, ''))
        require(p.is_absolute() and p.exists() and not p.is_symlink(), key + ' needs an existing absolute path')
        paths.append(p.resolve())
    require(len(set(paths)) == 4, 'target paths must be distinct')
    require(all(paths[0] not in p.parents and paths[1] not in p.parents for p in paths[2:]),
            'secrets must be outside data directories')
    for p in paths[:2]:
        require(p.is_dir(), 'data path must be a directory')
        if fresh:
            require(not any(p.iterdir()), 'fresh restore requires empty data directories')
    require(paths[0] not in paths[1].parents and paths[1] not in paths[0].parents,
            'data directories must not overlap')
    secret = paths[2]
    require(secret.is_file() and secret.stat().st_mode & 0o077 == 0 and secret.stat().st_size > 0,
            'bootstrap password must be a private nonempty file')
    runtime = env_file(paths[3])
    canonical_origin(runtime.get('ITAM_AUTH_ORIGIN', ''))
    db = urlsplit(runtime.get('DATABASE_URL', ''))
    require(db.scheme in ('postgres', 'postgresql') and db.username == 'itam_app'
            and db.password and db.hostname == 'db' and db.port == 5432 and db.path == '/itam'
            and not db.query and not db.fragment, 'runtime must use limited itam_app at db:5432/itam')
    require(runtime.get('ITAM_GOOGLE_CLIENT_ID') and runtime.get('ITAM_GOOGLE_CLIENT_SECRET'),
            'SSO OAuth client values are required')
    require(not any(key in runtime for key in ('ITAM_GOOGLE_CREDENTIALS_FILE', 'ITAM_DOCUMENT_ROOT', 'HOST', 'PORT')),
            'runtime contains conflicting compose-managed settings')
    print('PASS target configuration syntax; ownership, DNS, image provenance and OAuth consent still require operator proof')


def documents(archive, metadata, destination):
    root = Path(destination)
    require(root.is_dir() and not root.is_symlink() and not any(root.iterdir()),
            'document restore destination must be a new empty directory')
    with tarfile.open(archive, 'r:gz') as tar:
        members = tar.getmembers()
        for member in members:
            name = Path(member.name)
            require(not name.is_absolute() and '..' not in name.parts and
                    (member.isdir() or member.isfile()), 'unsafe document archive entry')
        # Extract only ordinary files/directories; links and special files were rejected.
        for member in members:
            target = root / member.name
            if member.isdir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                require(not target.exists(), 'duplicate document archive entry')
                with tar.extractfile(member) as source, target.open('xb') as out:
                    while chunk := source.read(1024 * 1024):
                        out.write(chunk)
                os.chmod(target, 0o600)
    count = 0
    for line in Path(metadata).read_text().splitlines():
        digest, separator, length = line.partition('|')
        require(separator and re.fullmatch('[0-9a-f]{64}', digest) and length.isdigit(),
                'invalid restored document metadata')
        file = root / 'sha256' / digest[:2] / digest
        require(file.is_file() and not file.is_symlink() and file.stat().st_size == int(length),
                'missing document or byte-length mismatch')
        with file.open('rb') as stream:
            require(hashlib.file_digest(stream, 'sha256').hexdigest() == digest, 'document hash mismatch')
        count += 1
    print(f'PASS {count} restored document references verified against restored SQL metadata')


def register(path):
    rows = []
    for line in Path(path).read_text().splitlines():
        number, separator, name = line.partition('|')
        require(separator and re.fullmatch(r'[1-9][0-9]{0,3}', number)
                and re.fullmatch(r'[a-z][a-z0-9_-]*', name), 'invalid migration register line')  # waves 15-18 registered hyphenated names
        rows.append((int(number), name))
    require(rows, 'migration register is empty')
    require(all(a[0] < b[0] for a, b in zip(rows, rows[1:])), 'register must be strictly ordered by number')
    return rows


def migrations(captured, directory):
    """Forward waves a restored register still needs. Reads files only; applies nothing."""
    directory = Path(directory)
    disk = {}
    for file in sorted(directory.glob('M*.up.sql')):
        match = re.fullmatch(r'M([0-9]{2,4})-([a-z0-9-]+)\.up\.sql', file.name)
        require(match and int(match[1]) not in disk, 'unexpected or duplicate wave file ' + file.name)
        disk[int(match[1])] = file
    ledger = {}
    for line in (directory / 'APPLIED.sha256').read_text().splitlines():
        digest, separator, name = line.partition('  ')
        require(separator and re.fullmatch('[0-9a-f]{64}', digest) and name not in ledger,
                'invalid applied ledger line')
        ledger[name] = digest
    rows = register(captured)
    for number, name in rows:
        expected = f'M{number:02d}-{name.replace("_", "-")}.up.sql'
        require(number in disk and disk[number].name == expected,
                f'registered wave {number} has no file named {expected}')
        # Without the recorded checksum nothing proves this file is what built the source.
        require(expected in ledger, f'registered wave {number} has no line in APPLIED.sha256')
        with disk[number].open('rb') as stream:
            require(hashlib.file_digest(stream, 'sha256').hexdigest() == ledger[expected],
                    f'registered wave {number} file differs from its applied checksum')
    highest = rows[-1][0]
    applied = {number for number, _ in rows}
    gaps = [n for n in sorted(disk) if n < highest and n not in applied]
    require(not gaps, 'unapplied wave below the highest applied: ' + ','.join(map(str, gaps)))
    forward = [disk[n].name for n in sorted(disk) if n > highest]
    for name in forward:
        print(name)
    print(f'PASS {len(rows)} registered waves match their applied checksums; '
          f'{len(forward)} forward waves listed in order; nothing was applied')


def restore_proof(source, restored):
    """Source bundle versus files recaptured from the restored target, before any forward wave."""
    source, restored = Path(source), Path(restored)
    require(register(source / 'migrations.txt') == register(restored / 'migrations.txt'),
            'restored migration register differs from source')
    counts = (source / 'counts.txt').read_text()
    require(counts.strip() and counts == (restored / 'counts.txt').read_text(),
            'restored counts are empty or differ from source')

    def schema(path):
        # pg_dump 16.10+ wraps every dump in a random nonce; nothing else is ignored.
        lines = [line for line in path.read_text().splitlines()
                 if not re.fullmatch(r'\\(?:un)?restrict [A-Za-z0-9]+', line)]
        require(lines, 'schema dump is empty')
        return lines
    left, right = schema(source / 'schema.sql'), schema(restored / 'schema.sql')
    differing = abs(len(left) - len(right)) + sum(a != b for a, b in zip(left, right))
    require(not differing, f'restored schema differs from source on {differing} lines')
    require((restored / 'role.txt').read_text().strip() == 'f|f|f|f|f',
            'itam_app must have no superuser, createdb, createrole, replication or bypassrls flag')
    print('PASS restored register, counts, schema and itam_app role flags match; '
          'globals, grants as itam_app, and document download still require operator proof')


def nginx(template, server_name, certificate, certificate_key, upstream):
    """Render the proxy server blocks. Placeholders are @NAME@ because nginx owns the dollar sign."""
    approved_host(server_name)
    for path in (certificate, certificate_key):
        require(re.fullmatch(r'/[A-Za-z0-9._/-]+', path), 'certificate paths must be plain absolute paths')
    require(re.fullmatch(r'http://[A-Za-z0-9.-]+:[0-9]{2,5}', upstream), 'upstream must be http://host:port')
    # '#@ ' lines are notes for the template's reader and never reach the rendered file.
    text = ''.join(line for line in Path(template).read_text().splitlines(keepends=True)
                   if not line.startswith('#@ '))
    for key, value in (('SERVER_NAME', server_name), ('TLS_CERTIFICATE', certificate),
                       ('TLS_CERTIFICATE_KEY', certificate_key), ('UPSTREAM', upstream)):
        require(f'@{key}@' in text, 'template is missing a placeholder')
        text = text.replace(f'@{key}@', value)
    require(not re.search(r'@[A-Z_]+@', text), 'unresolved placeholder after render')
    return text


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    pre = commands.add_parser('preflight')
    pre.add_argument('env')
    pre.add_argument('--fresh', action='store_true')
    doc = commands.add_parser('documents')
    for arg in ('archive', 'metadata', 'destination'):
        doc.add_argument(arg)
    mig = commands.add_parser('migrations')
    for arg in ('register', 'directory'):
        mig.add_argument(arg)
    proof = commands.add_parser('restore-proof')
    for arg in ('source', 'restored'):
        proof.add_argument(arg)
    ngx = commands.add_parser('nginx')
    for arg in ('template', 'server_name', 'certificate', 'certificate_key', 'upstream'):
        ngx.add_argument(arg)
    args = parser.parse_args()
    try:
        if args.command == 'preflight':
            preflight(args.env, args.fresh)
        elif args.command == 'documents':
            documents(args.archive, args.metadata, args.destination)
        elif args.command == 'migrations':
            migrations(args.register, args.directory)
        elif args.command == 'restore-proof':
            restore_proof(args.source, args.restored)
        else:
            print(nginx(args.template, args.server_name, args.certificate, args.certificate_key,
                        args.upstream), end='')
    except (ValueError, OSError, tarfile.TarError) as error:
        # The three file-comparison commands name wave numbers and line counts only, never values.
        reason = f' ({error})' if isinstance(error, ValueError) and args.command in ('migrations', 'restore-proof', 'nginx') else ''
        parser.exit(1, f'FAIL validation refused{reason}; check configuration/artifacts locally (values suppressed)\n')
