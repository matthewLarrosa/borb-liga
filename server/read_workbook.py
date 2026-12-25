"""Local, read-only Excel extraction. No formulas or macros are executed."""
import sys, json, zipfile, re, posixpath
import xml.etree.ElementTree as ET

with zipfile.ZipFile(sys.argv[1]) as book:
    def xml(path):
        if book.getinfo(path).file_size > 32_000_000:
            raise ValueError('Worksheet too large')
        return ET.fromstring(book.read(path))

    strings = [''.join(n.itertext()) for n in xml('xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in book.namelist() else []
    targets = {r.get('Id'): posixpath.normpath('xl/' + r.get('Target')) if not r.get('Target').startswith('/') else r.get('Target')[1:] for r in xml('xl/_rels/workbook.xml.rels')}
    tables = {}
    for sheet in xml('xl/workbook.xml').findall('.//{*}sheet'):
        name = sheet.get('name')
        if name not in ('Game Data','League Summary','Game Log'):
            continue
        target=targets[sheet.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')]
        tables[name]=[]
        for row in xml(target).findall('.//{*}sheetData/{*}row'):
            values={}
            for cell in row.findall('{*}c'):
                v=cell.findtext('{*}v')
                if cell.get('t')=='inlineStr':
                    v=''.join(cell.find('{*}is').itertext())
                if v is not None:
                    values[re.sub('[0-9]', '',cell.get('r'))]=(strings[int(v)] if cell.get('t')=='s' else v).strip()
            if values:
                tables[name].append(values)
    print(json.dumps(tables))
