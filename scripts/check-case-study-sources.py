"""Read-only M8C evidence check. Pipe verify-case-studies.mjs --source-data here.

Requires the existing bundled openpyxl/pypdf libraries and private evidence files.
Never saves, recalculates, exports, or modifies a source workbook/PDF.
"""
import json
import math
from pathlib import Path
import re
import sys

import openpyxl
from pypdf import PdfReader

sys.stdout.reconfigure(encoding='utf-8')
data = json.load(sys.stdin)
root = Path(__file__).resolve().parents[1] / 'file-saya' / 'financial-evidence'
good = openpyxl.load_workbook(root / 'Worksheet Goodin aje.xlsx', read_only=True, data_only=True)
estika = openpyxl.load_workbook(root / 'My Estika Tata Tiara Cihuy.xlsx', read_only=True, data_only=True)
checks = 0


def equal(actual, expected, label, tolerance=0.000001):
    global checks
    assert math.isclose(actual, expected, abs_tol=tolerance, rel_tol=1e-10), (label, actual, expected)
    checks += 1


good_cells = {
    'revenue2025': ('FS_analys', 'B4'), 'revenue2024': ('FS_analys', 'C4'), 'revenue2023': ('FS_analys', 'D4'),
    'beverages2025': ('Business_raw', 'B5'), 'beverages2024': ('Business_raw', 'C5'),
    'packagedFoods2025': ('Business_raw', 'B7'), 'packagedFoods2024': ('Business_raw', 'C7'),
    'cogs2025': ('FS_analys', 'B6'), 'cogs2024': ('FS_analys', 'C6'),
    'grossProfit2025': ('FS_analys', 'B9'), 'grossProfit2024': ('FS_analys', 'C9'),
    'operatingIncome2025': ('FS_analys', 'B17'), 'operatingIncome2024': ('FS_analys', 'C17'),
    'sga2025': ('FS_analys', 'B11'), 'sga2024': ('FS_analys', 'C11'),
    'netIncome2025': ('FS_analys', 'B23'), 'cfo2025': ('FS_analys', 'B65'), 'capex2025': ('FS_analys', 'B68'),
}
estika_cells = {
    'revenue2018': 'J3', 'revenue2025': 'C3', 'revenue2024': 'D3',
    'grossProfit2018': 'J5', 'grossProfit2025': 'C5', 'netIncome2025': 'C14',
    'cfo2025': 'C52', 'cfo2024': 'D52', 'investingCashFlow2025': 'C53', 'financingCashFlow2025': 'C54',
    'currentAssets2022': 'F30', 'currentLiabilities2022': 'F39',
    'currentAssets2025': 'C30', 'inventory2025': 'C28', 'currentLiabilities2025': 'C39',
    'liabilities2024': 'D44', 'equity2024': 'D47', 'liabilities2025': 'C44', 'equity2025': 'C47',
}
for key, (sheet, cell) in good_cells.items():
    source = good[sheet][cell].value
    equal(data['financialEvidence']['garudafood'][key], abs(source) if key == 'capex2025' else source, f'GOOD {sheet}!{cell}')
for key, cell in estika_cells.items():
    equal(data['financialEvidence']['estika'][key], estika['Statement'][cell].value, f'BEEF Statement!{cell}')

g, e = data['financialEvidence']['garudafood'], data['financialEvidence']['estika']
for value, cell in [
    (g['revenue2025'] / g['revenue2024'] - 1, 'B5'),
    (g['revenue2024'] / g['revenue2023'] - 1, 'C5'),
    (g['cogs2025'] / g['cogs2024'] - 1, 'B8'),
    (g['grossProfit2025'] / g['revenue2025'], 'B10'),
    (g['grossProfit2024'] / g['revenue2024'], 'C10'),
    (g['operatingIncome2025'] / g['revenue2025'], 'B19'),
    (g['operatingIncome2024'] / g['revenue2024'], 'C19'),
    (g['cfo2025'] / g['netIncome2025'], 'B94'),
    (g['cfo2025'] - g['capex2025'], 'B95'),
]:
    equal(value, good['FS_analys'][cell].value, f'GOOD recomputation {cell}')
for value, cell in [
    (e['grossProfit2018'] / e['revenue2018'], 'J3'),
    (e['grossProfit2025'] / e['revenue2025'], 'C3'),
    (e['netIncome2025'] / e['revenue2025'], 'C5'),
    (e['currentAssets2022'] / e['currentLiabilities2022'], 'F11'),
    (e['currentAssets2025'] / e['currentLiabilities2025'], 'C11'),
    ((e['currentAssets2025'] - e['inventory2025']) / e['currentLiabilities2025'], 'C12'),
    (e['liabilities2024'] / e['equity2024'], 'D16'),
    (e['liabilities2025'] / e['equity2025'], 'C16'),
]:
    equal(value, estika['Financial Ratio'][cell].value, f'BEEF recomputation {cell}')
equal(e['revenue2025'] / e['revenue2024'] - 1, estika['Statement']['C17'].value, 'BEEF annual growth')
equal(g['netIncome2025'], good['IS_raw']['B64'].value, 'GOOD consolidated net income rounding', tolerance=0.02)
equal(e['netIncome2025'], estika['Income Statement']['B91'].value, 'BEEF consolidated net income rounding', tolerance=0.02)
assert good['Ratios']['E32'].value is None and good['Ratios']['E33'].value is None and good['Ratios']['E34'].value is None
assert estika['Statement']['C26'].value != estika['Statement']['C58'].value
assert estika['Cover']['K13'].value.year == 2019 and estika['Cover']['K13'].value.month == 1
formulas = openpyxl.load_workbook(root / 'Worksheet Goodin aje.xlsx', read_only=True, data_only=False)
assert formulas['FS_analys']['B95'].value == '=B65+B68'
assert g['capex2025'] > 0 and good['FS_analys']['B68'].value < 0
checks += 5

pdf = PdfReader(root / 'Skripsi_Tegar Ardiyansyah.pdf')
assert len(pdf.pages) == 123
sample_text = pdf.pages[65].extract_text()
for field in ['population', 'excluded', 'companies', 'observations']:
    assert str(data['thesisEvidence'][field]) in sample_text, field
    checks += 1
table = pdf.pages[95].extract_text()
for source_id, row in zip(['X1_DER', 'X2_CAPEX', 'X3_ROA', 'X4_ESG'], data['thesisEvidence']['regression']):
    match = re.search(rf'{source_id}\s+(-?[\d.]+)\s+([\d.]+)\s+(-?[\d.]+)\s+([\d.]+)', table)
    assert match, source_id
    equal(row['coefficient'], float(match[1]), f'thesis {source_id} coefficient')
    equal(row['pValue'], float(match[4]), f'thesis {source_id} p-value')
model_text = pdf.pages[94].extract_text() + pdf.pages[95].extract_text() + pdf.pages[96].extract_text()
for field, label in [('rSquared', 'R-squared'), ('adjustedRSquared', 'Adjusted R-squared'), ('fStatistic', 'F-statistic')]:
    match = re.search(rf'{re.escape(label)}\s+([\d.]+)', model_text)
    assert match, label
    equal(data['thesisEvidence'][field], float(match[1]), f'thesis {label}')
equal(data['thesisEvidence']['hausmanP'], float(re.search(r'Cross-section random\s+[\d.]+\s+4\s+([\d.]+)', pdf.pages[88].extract_text())[1]), 'thesis Hausman')
assert '0.0000' in pdf.pages[87].extract_text()
equation = pdf.pages[96].extract_text().split('Y_TOBIN')[1].split('Maka')[0]
assert 'CAPEX' not in equation
equal(data['thesisEvidence']['companies'] * data['thesisEvidence']['years'], data['thesisEvidence']['observations'], 'balanced panel')
equal(data['thesisEvidence']['population'] - data['thesisEvidence']['excluded'], data['thesisEvidence']['companies'], 'sample selection')
checks += 3
print(f'{checks} original-source checks passed. Workbooks read without saving; thesis tables, not manuscript, used. No model re-estimation or native Excel recalculation claimed.')
