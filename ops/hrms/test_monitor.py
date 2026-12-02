import datetime as dt
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('monitor', Path(__file__).with_name('monitor.py'))
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class DeadmanTests(unittest.TestCase):
    def test_missing_malformed_stale_future_and_fresh(self):
        now = dt.datetime(2026, 9, 5, 12, tzinfo=dt.timezone.utc)
        with tempfile.TemporaryDirectory() as directory:
            stamp = Path(directory) / 'stamp'
            self.assertEqual(monitor.health(stamp, now, 86400)['reason'], 'missing_success_stamp')
            for text, reason, ok in [
                ('invalid', 'invalid_success_stamp', False),
                ('2026-09-05T11:00:00', 'invalid_success_stamp', False),
                ('2026-09-04T11:59:59Z', 'stale', False),
                ('2026-09-05T13:00:00Z', 'future_success_stamp', False),
                ('2026-09-04T12:00:00Z', 'fresh', True),
                ('2026-09-05T11:00:00Z', 'fresh', True),
            ]:
                with self.subTest(text=text):
                    stamp.write_text(text)
                    result = monitor.health(stamp, now, 86400)
                    self.assertEqual(result['reason'], reason)
                    self.assertEqual(result['ok'], ok)


if __name__ == '__main__':
    unittest.main()
