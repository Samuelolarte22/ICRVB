"""Parse the PDF hymnal into a structured JSON document."""
import pypdf
import re
import json
import unicodedata

PDF_PATH = '/app/data/himnario.pdf'
OUT_PATH = '/app/data/hymnal.json'

HYMNS_START_PAGE = 16

SECTIONS = {
    'A': 'LLAMADO A LA ADORACIÓN',
    'B': 'DÍA DEL SEÑOR',
    'C': 'DIOS PADRE',
    'D': 'TRINIDAD',
    'E': 'JESUCRISTO, NACIMIENTO, VIDA Y MUERTE',
    'F': 'JESUCRISTO, OBRA DE SALVACIÓN',
    'G': 'ESPÍRITU SANTO',
    'H': 'LA PALABRA DE DIOS',
    'I': 'VIDA EN CRISTO',
    'J': 'CONSAGRACIÓN',
    'K': 'ORACIÓN',
    'L': 'CONFESIÓN DE PECADOS',
    'M': 'CENA DEL SEÑOR Y BAUTISMO',
    'N': 'IGLESIA',
    'O': 'FUTURO GLORIOSO',
}

CHORUS_LABELS = {
    'coro': 'Coro',
    'coro #1': 'Coro #1',
    'coro #2': 'Coro #2',
    'coro #3': 'Coro #3',
    'refrán': 'Refrán',
    'refran': 'Refrán',
    'estribillo': 'Estribillo',
    'coro final': 'Coro Final',
    'segundo coro': 'Segundo Coro',
    'primer coro': 'Primer Coro',
}


def read_all_text():
    """Read PDF pages and return list of (page_num, section_letter, lines)."""
    reader = pypdf.PdfReader(PDF_PATH)
    pages = []
    current_section = None
    for p in range(HYMNS_START_PAGE, len(reader.pages)):
        text = reader.pages[p].extract_text()
        m = re.search(r'SECCIÓN\s+([A-Z]):', text)
        if m:
            current_section = m.group(1)
        # Split into lines, drop empty
        raw_lines = [ln.rstrip() for ln in text.split('\n')]
        # Drop page header lines (first 2-3): "SECCIÓN X: ..." and numeric page number
        cleaned = []
        for ln in raw_lines:
            stripped = ln.strip()
            if not stripped:
                continue
            if re.match(r'^SECCIÓN\s+[A-Z]:', stripped):
                continue
            # page number alone
            if re.match(r'^\d{1,3}$', stripped):
                continue
            cleaned.append(stripped)
        pages.append((p, current_section, cleaned))
    return pages


def is_uppercase_title(line):
    """Return True if the line looks like an ALL CAPS hymn title portion."""
    # remove punctuation/digits/spanish chars
    letters = [c for c in line if c.isalpha()]
    if not letters:
        return False
    upper = [c for c in letters if c.upper() == c]
    # Consider accents: "Ó" is uppercase, "ó" lowercase.
    return len(upper) / len(letters) >= 0.8 and len(letters) >= 2


RE_HYMN_HEADER = re.compile(r'^(\d{1,3})\.\s+(.+)$')
# Stanza may or may not have a dot: "1." or "1 ¡Santo!"
RE_STANZA_HEADER = re.compile(r'^(\d{1,3})[\.\s]\s*(.*)$')
RE_FOOTER = re.compile(r'^\(.*\)\s*(Salmo\s+\d+)?\s*$')


def normalize_chorus_label(line):
    low = line.lower().strip().rstrip(':')
    return CHORUS_LABELS.get(low)


def parse():
    pages = read_all_text()
    # Flatten lines but tag with section letter
    tagged_lines = []
    for p, sec, lines in pages:
        for ln in lines:
            tagged_lines.append((p, sec, ln))

    hymns = []
    i = 0
    n = len(tagged_lines)

    def is_hymn_header(idx):
        """A line starting with 'N. TITLE' where TITLE is uppercase, possibly continued next line."""
        if idx >= n:
            return False
        _, sec, line = tagged_lines[idx]
        m = RE_HYMN_HEADER.match(line)
        if not m:
            return False
        rest = m.group(2).strip()
        # Must be uppercase-leaning. Title may also be on next line if current is short.
        if is_uppercase_title(rest):
            return True
        # Short number with empty rest? unlikely
        return False

    while i < n:
        page, sec, line = tagged_lines[i]
        if not is_hymn_header(i):
            i += 1
            continue
        m = RE_HYMN_HEADER.match(line)
        hymn_num = int(m.group(1))
        title = m.group(2).strip()
        i += 1
        # Consume continuation lines of title (all uppercase) until we hit a stanza "1."
        while i < n:
            _, _, ln = tagged_lines[i]
            if re.match(r'^1\.\s+\S', ln):
                # stanza starts: the content after "1." must be mixed-case
                m2 = re.match(r'^1\.\s+(.+)$', ln)
                if m2 and not is_uppercase_title(m2.group(1)):
                    break
            if is_uppercase_title(ln) and not re.match(r'^\d+\.', ln):
                title += ' ' + ln
                i += 1
                continue
            break

        # Parse blocks until next hymn header or end of section change
        blocks = []  # list of {type: 'stanza'|'chorus', label: str, lines: [str]}
        current_block = None
        footer_refs = []

        def push():
            nonlocal current_block
            if current_block and current_block['lines']:
                blocks.append(current_block)
            current_block = None

        while i < n:
            p2, sec2, ln = tagged_lines[i]
            # End if new section letter differs
            if sec2 != sec and sec2 is not None:
                break
            # End if next hymn header
            if is_hymn_header(i):
                break
            # Footer references like "(G 632)" or "(HB 20)" etc.
            if re.match(r'^\((G|HB|FA|HBR|HT|Salmo)[^)]*\)', ln) or re.match(r'^\(.*\)\s*$', ln):
                footer_refs.append(ln)
                i += 1
                continue
            # Stanza marker: "1." or "1 " at start
            m_st = re.match(r'^(\d{1,3})[\.\s]\s*(.*)$', ln)
            if m_st:
                num = int(m_st.group(1))
                # Only treat as stanza if number is small and content is mixed case (or empty)
                if num <= 25:
                    stanza_text = m_st.group(2)
                    if not stanza_text or not is_uppercase_title(stanza_text):
                        push()
                        current_block = {'type': 'stanza', 'label': str(num),
                                         'lines': [stanza_text] if stanza_text else []}
                        i += 1
                        continue
            # Chorus label
            chorus = normalize_chorus_label(ln)
            if chorus:
                push()
                current_block = {'type': 'chorus', 'label': chorus, 'lines': []}
                i += 1
                continue
            # Content line
            if current_block is None:
                # No stanza/chorus label yet - treat as implicit stanza 1 content
                current_block = {'type': 'stanza', 'label': '1', 'lines': []}
            current_block['lines'].append(ln)
            i += 1
        push()

        # Store hymn
        hymns.append({
            'section': sec,
            'section_name': SECTIONS.get(sec, ''),
            'number': hymn_num,
            'id': f'{sec}{hymn_num}',
            'title': title.strip(),
            'blocks': blocks,
            'refs': footer_refs,
            'page': page,
        })

    return hymns


def main():
    hymns = parse()
    print(f'Parsed {len(hymns)} hymns')
    # Report per section
    from collections import Counter
    c = Counter(h['section'] for h in hymns)
    for k in sorted(c):
        print(f'  {k}: {c[k]}')
    # Sample hymn inspections
    for h in hymns[:3]:
        print('---')
        print(h['id'], h['title'])
        for b in h['blocks']:
            print(f"  [{b['type']}:{b['label']}] {len(b['lines'])} lines")
            for ln in b['lines'][:2]:
                print(f"    {ln}")
    # Save
    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(hymns, f, ensure_ascii=False, indent=2)
    print(f'Saved to {OUT_PATH}')


if __name__ == '__main__':
    main()
