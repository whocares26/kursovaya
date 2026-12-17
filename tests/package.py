"""Build the coursework archive from an explicit allowlist."""
import csv
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
files = """start.sh package.json package-lock.json tsconfig.json vite.config.ts index.html
activation.html README.md DESIGN.md test_report.md implementation.md
operator_guide.md developer_guide.md manifest.csv tests/entry.ts tests/run.mjs
tests/standalone.mjs tests/capture.mjs tests/results.txt tests/package.py tests/capture.txt tests/browser.mjs tests/browser.txt""".split()
files.extend(str(p.relative_to(root)) for p in sorted((root / 'src').glob('*'))
             if p.suffix in {'.vue', '.css', '.ts', '.json'})
with (root / 'manifest.csv').open(encoding='utf-8-sig', newline='') as stream:
    rows = list(csv.reader(stream))[1:]
assert len(rows) == 38
for i, row in enumerate(rows, 1):
    expected = f'{i:02}.png' if i < 38 else '38_help.png'
    assert row[0] == expected
    if row[-1].startswith('PNG'):
        path = 'screenshots/' + expected
        with (root / path).open('rb') as image:
            assert image.read(8) == b'\x89PNG\r\n\x1a\n'
        files.append(path)
output = root / 'activation_coursework_delivery.zip'
with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
    archive.writestr('screenshots/', b'')
    for file in files:
        archive.write(root / file, file)
with ZipFile(output) as archive:
    assert archive.testzip() is None
print(output.name, output.stat().st_size, 'bytes, PNG', sum(x.endswith('.png') for x in files))
