#!/usr/bin/env python3
"""Independent XLSX reopen qualification; requires Python openpyxl, never Excel automation.

Run from the checkout root: python3 tests/verify-xlsx.py
Optionally retain the checked workbook: --output /absolute/path/qualification.xlsx
"""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile
import sys

try:
    import openpyxl
except ImportError:
    raise SystemExit('openpyxl is required for this independent qualification (python3 -m pip install openpyxl==3.1.5).')

ROOT = Path(__file__).resolve().parents[1]
CASES = [
    '00000123', '1234567890123456789012345', '1E10', '01-02', 'O0I1',
    "'initial", "'=1+1", "''literal", '=SUM(A1:A2)', '+1', '-1', '@A1',
    'à;"\t\nligne\r\nfin', ' emoji 🔎 ', '_x0041_',
]
GENERATOR = r"""
import { writeFileSync, readFileSync } from 'node:fs';
import { toXlsx } from './src/files.js';
const cases = JSON.parse(readFileSync(0, 'utf8'));
writeFileSync(process.argv[2], toXlsx(cases.map(text => ({
  text, format: 'Code128', timestamp: '2026-12-04T10:00:00.000Z',
  serial: text, product: text, count: 3,
}))));
"""

def check(path):
    subprocess.run(['node', '--input-type=module', '-e', GENERATOR, '--', 'verify-xlsx', str(path)], cwd=ROOT, input=json.dumps(CASES), text=True, check=True)
    workbook = openpyxl.load_workbook(path, data_only=False)
    sheet = workbook.active
    headers = {cell.value: cell.column for cell in sheet[1]}
    for row, original in enumerate(CASES, 2):
        for name in ['Contenu', 'Numéro de série', 'Référence produit']:
            cell = sheet.cell(row, headers[name])
            if cell.value != original or cell.data_type != 's':
                raise AssertionError(f'Exact text/type mismatch at {cell.coordinate}: {cell.value!r}, {cell.data_type!r} != {original!r}, s')
        count = sheet.cell(row, headers['Lectures'])
        if count.value != 3 or count.data_type != 'n':
            raise AssertionError(f'Counter is not numeric at {count.coordinate}')
    if any(cell.data_type == 'f' for row in sheet for cell in row):
        raise AssertionError('The workbook contains a formula')
    if sheet.max_row != len(CASES) + 1:
        raise AssertionError('Unexpected row count')
    workbook.close()
    print(json.dumps({'reader': 'openpyxl', 'version': openpyxl.__version__, 'rows': len(CASES), 'exact_text_cells': len(CASES) * 3, 'numeric_counters': len(CASES), 'formulas': 0, 'result': 'PASS'}, ensure_ascii=False))

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path, help='Retain the validated workbook at this path')
args = parser.parse_args()
if args.output:
    output = args.output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    check(output)
else:
    with tempfile.TemporaryDirectory(prefix='scancam-xlsx-check-') as directory:
        check(Path(directory) / 'qualification.xlsx')
