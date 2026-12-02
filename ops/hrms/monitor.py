#!/usr/bin/env python3
"""Independent deadman: reads only ITAM's success stamp, never DB credentials."""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import tempfile


def health(stamp: Path, now: dt.datetime, max_age_seconds: int) -> dict:
    try:
        at = dt.datetime.fromisoformat(stamp.read_text().strip().replace('Z', '+00:00'))
        if at.tzinfo is None:
            raise ValueError('timestamp has no timezone')
        age = (now - at).total_seconds()
        if age < -300:
            return {'ok': False, 'reason': 'future_success_stamp'}
        return {'ok': age <= max_age_seconds, 'reason': 'fresh' if age <= max_age_seconds else 'stale',
                'last_success_at': at.isoformat(), 'age_seconds': max(0, int(age)),
                'max_age_seconds': max_age_seconds}
    except FileNotFoundError:
        return {'ok': False, 'reason': 'missing_success_stamp'}
    except (OSError, ValueError):
        return {'ok': False, 'reason': 'invalid_success_stamp'}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--state-dir', type=Path,
                        default=Path(os.environ.get('ITAM_HOME', '/root/itam-app')) / 'state')
    parser.add_argument('--max-age-seconds', type=int,
                        default=int(os.environ.get('ITAM_hrms_MAX_AGE_SECONDS', '86400')))
    args = parser.parse_args()
    if args.max_age_seconds <= 0:
        parser.error('max-age-seconds must be positive')
    now = dt.datetime.now(dt.timezone.utc)
    result = {**health(args.state_dir / 'hrms-sync-last-ok', now, args.max_age_seconds),
              'checked_at': now.isoformat()}
    args.state_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode='w', dir=args.state_dir, delete=False) as output:
        json.dump(result, output)
        temporary = output.name
    os.replace(temporary, args.state_dir / 'hrms-sync-health.json')
    print(json.dumps(result))
    return 0 if result['ok'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
