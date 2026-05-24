"""Backend for Himnario Cristiano - serves hymn data from JSON."""
from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import os
import json
import logging
import unicodedata
import shutil
import threading
from datetime import datetime
from pathlib import Path
from typing import List, Optional, Literal


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Load hymnal data once at startup
HYMNAL_PATH = ROOT_DIR / 'hymnal.json'
BACKUPS_DIR = ROOT_DIR / 'hymnal_backups'
BACKUPS_DIR.mkdir(exist_ok=True)
_FILE_LOCK = threading.Lock()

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


# ---- Editor: update hymn ----------------------------------------------------

class BlockIn(BaseModel):
    type: Literal['stanza', 'chorus']
    label: str = Field(..., min_length=1, max_length=40)
    lines: List[str] = Field(default_factory=list)


class HymnUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    blocks: List[BlockIn] = Field(default_factory=list)


def _persist_hymnal() -> None:
    """Atomically rewrite hymnal.json, keeping a timestamped backup."""
    # Backup current file
    if HYMNAL_PATH.exists():
        stamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S_%f')
        shutil.copy2(HYMNAL_PATH, BACKUPS_DIR / f'hymnal_{stamp}.json')
        # Keep only last 20 backups
        backups = sorted(BACKUPS_DIR.glob('hymnal_*.json'))
        for old in backups[:-20]:
            old.unlink(missing_ok=True)

    # Serialise WITHOUT the internal _norm_* fields
    payload = []
    for h in HYMNS:
        payload.append({
            k: v for k, v in h.items() if not k.startswith('_')
        })
    tmp = HYMNAL_PATH.with_suffix('.json.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    tmp.replace(HYMNAL_PATH)


@api_router.put('/hymns/{hymn_id}')
async def update_hymn(hymn_id: str, body: HymnUpdate):
    """Update a hymn's title and blocks; persist to disk."""
    h = HYMN_BY_ID.get(hymn_id.upper())
    if not h:
        raise HTTPException(status_code=404, detail='Himno no encontrado')

    with _FILE_LOCK:
        h['title'] = body.title.strip()
        h['blocks'] = [b.model_dump() for b in body.blocks]
        h['_norm_title'] = normalize(h['title'])
        try:
            _persist_hymnal()
        except OSError as e:
            logger.error('Failed to persist hymnal.json: %s', e)
            raise HTTPException(status_code=500, detail='No se pudo guardar el himno')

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
