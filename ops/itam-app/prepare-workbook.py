#!/usr/bin/env python3
"""Prepare the supplied workbook without losing rows or inventing custody.

Raw output contains employee/asset data: keep it outside git. Run --self-test for
the parser's collision, missing identity and date checks.
"""
import argparse
from collections import defaultdict
from datetime import date, datetime, time
import hashlib
import json
from pathlib import Path
import re
import uuid

from openpyxl import load_workbook
from openpyxl.utils.datetime import from_excel

CLASSES = {
    'BLR-MACBOOK': 10, 'WIN-BLR-LAP-ASSET': 10, 'MUM-LP-ASSET': 10,
    'HYD LP-ASSET': 10, 'NOIDA & GGN-ASSET': 10, 'Desktop-Workstations': 30,
    'Tabs-PAN India': 40, 'Printer Asset Register': 50,
}
FLAGS = {10: (True, False, True), 30: (False, True, True),
         40: (True, False, True), 50: (False, True, True)}
CITY_NAMES = {
    'bangalore': 'Bangalore', 'bengaluru': 'Bangalore', 'bengalore': 'Bangalore',
    'mumbai': 'Mumbai', 'hyderabad': 'Hyderabad', 'gurugram': 'Gurugram',
    'ggn': 'Gurugram', 'ggm': 'Gurugram', 'noida': 'Noida', 'pune': 'Pune',
}
BLR_SITES = {'site-blr-1', 'site-blr-2', 'site-blr-hq', 'site-blr-ops', 'blr_gen'}
NAMESPACE = uuid.UUID('3809f4ab-cf19-44f7-a952-ae152baf3139')
EMPTY = {'', '-', '--', 'NA', 'N/A', 'NONE', 'NIL', 'NULL', '#N/A'}


def text(value):
    if value is None:
        return None
    value = str(int(value) if isinstance(value, float) and value.is_integer() else value).strip()
    return None if value.upper() in EMPTY or re.fullmatch(r'X+', value, re.I) else value


def serial(value):
    value = text(value)
    if not value or not value.isascii() or value.casefold() in {'serial no.', 'serial no', '0'}:
        return None
    normal = re.sub('[^A-Z0-9]', '', value.upper())
    return (value, normal) if len(normal) >= 3 else None


def tag(value):
    value = text(value)
    return value if value and re.search('[A-Za-z]', value) and re.search('[0-9]', value) else None


def calendar_date(value, epoch):
    if isinstance(value, (datetime, date)):
        return value.date().isoformat() if isinstance(value, datetime) else value.isoformat()
    if isinstance(value, (int, float)) and 20000 < value < 80000:
        return from_excel(value, epoch).date().isoformat()
    # Ambiguous day/month strings remain in raw evidence, never guessed.
    if isinstance(value, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', value.strip()):
        try:
            return date.fromisoformat(value.strip()).isoformat()
        except ValueError:
            pass
    return None


def json_cell(value):
    if isinstance(value, (datetime, date)):
        return {'excel_date': value.isoformat()}
    if isinstance(value, time):
        return {'excel_time': value.isoformat()}
    return value


def prepare(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    workbook = load_workbook(path, read_only=True, data_only=True)
    missing = set(CLASSES) - set(workbook.sheetnames)
    if missing:
        raise ValueError(f'Missing primary sheets: {sorted(missing)}')
    rows, groups, tag_ids = [], defaultdict(list), defaultdict(set)
    for sheet in workbook:
        for number, cells in enumerate(sheet.iter_rows(values_only=True), 1):
            if not any(value is not None for value in cells):
                continue
            cells = list(cells)
            while cells and cells[-1] is None:
                cells.pop()
            payload = [json_cell(value) for value in cells]
            get = lambda column: cells[column] if column < len(cells) else None
            printer = sheet.title == 'Printer Asset Register'
            row = {'staging_row_id': str(uuid.uuid5(NAMESPACE, f'{digest}:{sheet.title}:{number}')),
                   'sheet_tab': sheet.title, 'sheet_row_number': number,
                   'row_payload': payload,
                   'row_content_hash': hashlib.sha256(json.dumps(payload, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest(),
                   'serial_raw': None if get(1) is None else str(get(1)),
                   'status_raw': None if get(21 if printer else 19) is None else str(get(21 if printer else 19)),
                   'site_raw': None if get(18) is None else str(get(18)), 'asset_id': None, 'issues': []}
            rows.append(row)
            if sheet.title not in CLASSES or number < 4:
                continue
            if text(get(0)) == 'Asset Tag' or text(get(1)) in {'Serial No.', 'Serial No'}:
                continue
            if sum(value is not None for value in cells) < 3:
                continue
            raw_serial, asset_tag = serial(get(1)), tag(get(0))
            if not raw_serial:
                row['issues'].append('serial_missing_or_requires_review')
            identity = f'serial:{raw_serial[1]}' if raw_serial else f'tag:{asset_tag}' if asset_tag else None
            if not identity:
                row['issues'].append('no_unambiguous_identity')
                continue
            row['asset_id'] = str(uuid.uuid5(NAMESPACE, identity))
            if asset_tag:
                tag_ids[asset_tag].add(row['asset_id'])
            values = {'serial_number': raw_serial[0] if raw_serial else None, 'asset_tag': asset_tag,
                      'asset_class_code': CLASSES[sheet.title], 'model': text(get(3)),
                      'cpu': None if printer else text(get(4)), 'ram': None if printer else text(get(5)),
                      'disk': None if printer else text(get(6)), 'os': None if printer else text(get(7)),
                      'vendor_or_seller': text(get(12 if printer else 11)),
                      'invoice_number': text(get(13 if printer else 12)),
                      'purchase_date': calendar_date(get(10 if printer else 9), workbook.epoch),
                      'warranty_until': calendar_date(get(14 if printer else 13), workbook.epoch)}
            groups[row['asset_id']].append((row, values))
    assets = []
    for asset_id, group in groups.items():
        fields, conflicts = {}, []
        for field in group[0][1]:
            present = {values[field] for _, values in group if values[field] is not None}
            if len(present) > 1 and field != 'serial_number':
                conflicts.append(f'conflicting_{field}')
                fields[field] = None
            else:
                # Serial spellings share exactly one canonical normalisation;
                # retain the earliest source spelling and preserve every raw row.
                fields[field] = next((values[field] for _, values in group if values[field] is not None), None)
        if fields['asset_tag'] and len(tag_ids[fields['asset_tag']]) > 1:
            fields['asset_tag'] = None
            conflicts.append('tag_used_by_multiple_serials')
        if not fields['asset_class_code'] or (not fields['serial_number'] and not fields['asset_tag']):
            for row, _ in group:
                row['asset_id'] = None
                row['issues'].extend(conflicts + ['identity_requires_review'])
            continue
        if len(group) > 1:
            conflicts.append('serial_occurs_in_multiple_source_rows')
        for row, _ in group:
            row['issues'].extend(conflicts)
        person, location, data = FLAGS[fields['asset_class_code']]
        assets.append({'asset_id': asset_id, **fields, 'person_issuable': person,
                       'location_bound': location, 'data_bearing': data,
                       'config_source_code': 20, 'config_captured_at': None})
    locations = {}
    for row in rows:
        if row['sheet_tab'] not in CLASSES or row['sheet_row_number'] < 4:
            continue
        source = (row['site_raw'] or '').strip()
        city = CITY_NAMES.get(source.casefold())
        if source.casefold() in BLR_SITES:
            name, city = source, 'Bangalore'
        else:
            name = city
        if city:
            entry = locations.setdefault(name, {'name': name, 'city': city, 'source_rows': []})
            entry['source_rows'].append({'sheet': row['sheet_tab'], 'row': row['sheet_row_number'], 'site_raw': row['site_raw']})
    workbook.close()
    return {'version': 1, 'file_digest': digest, 'source_name': path.name,
            'import_job_id': str(uuid.uuid5(NAMESPACE, digest)), 'rows': rows, 'assets': assets,
            'locations': list(locations.values())}


def self_test():
    import tempfile
    from openpyxl import Workbook
    from openpyxl.utils.datetime import WINDOWS_EPOCH
    assert serial(' Ab-c 123 ') == ('Ab-c 123', 'ABC123')
    assert serial('HА26XJMB') is None  # Cyrillic A must not change an identity.
    assert serial('XXXXX') is None and tag('Mumbai') is None
    assert calendar_date('04/05/2024', WINDOWS_EPOCH) is None
    assert calendar_date(25569, WINDOWS_EPOCH) == '1970-01-01'
    assert json_cell(time(12, 30)) == {'excel_time': '12:30:00'}
    w = Workbook(); w.remove(w.active)
    for name in CLASSES:
        s = w.create_sheet(name); s.append(['title']); s.append([]); s.append(['Asset Tag', 'Serial No.'])
    w['BLR-MACBOOK'].append(['MAC-1', 'ABC123', 'Apple', 'Model one'])
    w['HYD LP-ASSET'].append(['MAC-2', 'ABC-123', 'Apple', 'Model two'])
    w['WIN-BLR-LAP-ASSET'].append(['WIN-1', None, 'Dell', 'Latitude'])
    w['Printer Asset Register'].append(['Mumbai', None, 'HP', 'Printer'])
    with tempfile.TemporaryDirectory() as d:
        p = Path(d) / 'input.xlsx'; w.save(p)
        result = prepare(p)
        assert result == prepare(p)
        assert len(result['assets']) == 2
        mac = next(a for a in result['assets'] if a['serial_number'])
        assert mac['model'] is None and mac['asset_tag'] is None
        assert mac['config_captured_at'] is None
        linked = [r for r in result['rows'] if r['asset_id'] == mac['asset_id']]
        assert len(linked) == 2 and all('conflicting_model' in r['issues'] for r in linked)
        assert any('no_unambiguous_identity' in r['issues'] for r in result['rows'])
    print('workbook parser self-check passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook', type=Path, nargs='?')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--self-test', action='store_true')
    args = parser.parse_args()
    if args.self_test:
        self_test()
    else:
        if not args.workbook or not args.output:
            parser.error('workbook and --output are required')
        result = prepare(args.workbook)
        args.output.touch(mode=0o600, exist_ok=True)
        args.output.chmod(0o600)
        args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
        print(json.dumps({'sha256': result['file_digest'], 'source_rows': len(result['rows']),
                          'register_identities': len(result['assets']),
                          'rows_needing_review': sum(bool(r['issues']) for r in result['rows'])}))
