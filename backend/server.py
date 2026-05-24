"""Backend for Himnario Cristiano - serves hymn data from JSON."""
from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import json
import logging
import unicodedata
from pathlib import Path
from typing import List, Optional


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Load hymnal data once at startup
HYMNAL_PATH = ROOT_DIR / 'hymnal.json'
with open(HYMNAL_PATH, 'r', encoding='utf-8') as _f:
    HYMNS: List[dict] = json.load(_f)

# Build section list preserving order of appearance
SECTIONS = []
_seen = set()
for h in HYMNS:
    key = h['section']
    if key not in _seen:
        _seen.add(key)
        SECTIONS.append({
            'letter': key,
            'name': h['section_name'],
        })

# Build a quick id -> hymn lookup
HYMN_BY_ID = {h['id']: h for h in HYMNS}


def normalize(text: str) -> str:
    """Lowercase + strip accents for accent-insensitive search."""
    if not text:
        return ''
    nfkd = unicodedata.normalize('NFKD', text)
    return ''.join(c for c in nfkd if not unicodedata.combining(c)).lower()


# Precompute normalized title for search
for _h in HYMNS:
    _h['_norm_title'] = normalize(_h['title'])
    _h['_norm_id'] = normalize(_h['id'])


app = FastAPI(title='Himnario Cristiano')
api_router = APIRouter(prefix='/api')


@api_router.get('/')
async def root():
    return {'app': 'Himnario Cristiano', 'hymns': len(HYMNS), 'sections': len(SECTIONS)}


@api_router.get('/sections')
async def list_sections():
    """Return all sections with the count of hymns per section."""
    counts = {}
    for h in HYMNS:
        counts[h['section']] = counts.get(h['section'], 0) + 1
    return [
        {
            'letter': s['letter'],
            'name': s['name'],
            'count': counts.get(s['letter'], 0),
        }
        for s in SECTIONS
    ]


@api_router.get('/hymns')
async def list_hymns(q: Optional[str] = None, section: Optional[str] = None):
    """List hymns. Filter by ?section=A or search by ?q=...

    Search matches against id (e.g. "A3"), title (accent-insensitive),
    or section letter prefix.
    """
    results = HYMNS
    if section:
        results = [h for h in results if h['section'] == section.upper()]
    if q:
        nq = normalize(q.strip())
        if nq:
            results = [
                h for h in results
                if nq in h['_norm_title']
                or nq in h['_norm_id']
                or h['_norm_id'].startswith(nq)
            ]
    return [
        {
            'id': h['id'],
            'section': h['section'],
            'section_name': h['section_name'],
            'number': h['number'],
            'title': h['title'],
            'has_chorus': any(b['type'] == 'chorus' for b in h['blocks']),
        }
        for h in results
    ]


@api_router.get('/hymns/{hymn_id}')
async def get_hymn(hymn_id: str):
    """Return the full hymn including blocks (stanzas and choruses)."""
    h = HYMN_BY_ID.get(hymn_id.upper())
    if not h:
        raise HTTPException(status_code=404, detail='Himno no encontrado')
    return {
        'id': h['id'],
        'section': h['section'],
        'section_name': h['section_name'],
        'number': h['number'],
        'title': h['title'],
        'blocks': h['blocks'],
        'refs': h.get('refs', []),
    }


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=['*'],
    allow_headers=['*'],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
logger.info('Loaded %d hymns across %d sections', len(HYMNS), len(SECTIONS))
