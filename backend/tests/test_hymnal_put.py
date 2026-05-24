"""Backend tests for the new PUT /api/hymns/{id} editor endpoint.

Covers:
- Successful update + persistence (GET after PUT)
- 404 on unknown id
- 422 on invalid payload (empty title, invalid block type)
- Disk persistence (hymnal.json updated, backup created)
- Case-insensitive id lookup
- Search index refresh after update
- UTF-8 Spanish characters preserved
- No internal/_norm_/_id leaks in responses
- Other hymns not affected
- Sequential concurrent-style PUTs all persist
- Backup pruning (>20 backups removed)

The test module saves the current /app/backend/hymnal.json before any PUT,
and restores it (in-memory + on disk) at the end via a final restore PUT
so subsequent tests / runs are deterministic.
"""
import os
import json
import shutil
import time
import pytest
import requests
from pathlib import Path

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL')
if not BASE_URL:
    env_path = '/app/frontend/.env'
    if os.path.exists(env_path):
        with open(env_path) as f:
            for line in f:
                if line.startswith('REACT_APP_BACKEND_URL='):
                    BASE_URL = line.split('=', 1)[1].strip().strip('"')
                    break
assert BASE_URL, "REACT_APP_BACKEND_URL not set"
BASE_URL = BASE_URL.rstrip('/')
API = f"{BASE_URL}/api"

HYMNAL_PATH = Path('/app/backend/hymnal.json')
BACKUPS_DIR = Path('/app/backend/hymnal_backups')


@pytest.fixture(scope='module')
def client():
    return requests.Session()


@pytest.fixture(scope='module')
def original_a2(client):
    """Capture A2's original state and restore at the end of the module."""
    r = client.get(f"{API}/hymns/A2")
    assert r.status_code == 200
    original = r.json()

    # Also capture some other hymns to verify they aren't disturbed
    r1 = client.get(f"{API}/hymns/A1")
    r3 = client.get(f"{API}/hymns/A3")
    others = {'A1': r1.json(), 'A3': r3.json()}

    yield {'A2': original, 'others': others}

    # Teardown: restore A2 via PUT (most reliable - keeps in-memory and disk in sync)
    payload = {'title': original['title'], 'blocks': original['blocks']}
    rr = client.put(f"{API}/hymns/A2", json=payload)
    assert rr.status_code == 200, f"Failed to restore A2: {rr.status_code} {rr.text}"


# ---------------- Happy path ----------------
def test_put_a2_success_and_persistence(client, original_a2):
    new_title = 'Título de Prueba ¡Áéíóúñ?'
    new_blocks = [
        {'type': 'stanza', 'label': '1', 'lines': ['Primera línea de prueba', 'Segunda línea']},
        {'type': 'chorus', 'label': 'Coro', 'lines': ['Coro de prueba']},
        {'type': 'stanza', 'label': '2', 'lines': ['Otra estrofa']},
    ]
    r = client.put(f"{API}/hymns/A2", json={'title': new_title, 'blocks': new_blocks})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data['id'] == 'A2'
    assert data['title'] == new_title
    assert data['blocks'] == new_blocks
    # No internal fields leaked
    assert '_norm_title' not in r.text
    assert '_norm_id' not in r.text
    assert '"_id"' not in r.text

    # Verify GET reflects update
    g = client.get(f"{API}/hymns/A2")
    assert g.status_code == 200
    gd = g.json()
    assert gd['title'] == new_title
    assert gd['blocks'] == new_blocks


def test_disk_persistence_after_put(client, original_a2):
    """The file on disk must reflect the latest PUT."""
    new_title = 'Disk Persistence Check Ñoño'
    r = client.put(f"{API}/hymns/A2", json={
        'title': new_title,
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 200
    # Read the file directly
    with open(HYMNAL_PATH, 'r', encoding='utf-8') as f:
        data = json.load(f)
    a2 = next((h for h in data if h['id'] == 'A2'), None)
    assert a2 is not None
    assert a2['title'] == new_title
    # File should NOT contain internal _norm_ fields
    assert '_norm_title' not in a2
    assert '_norm_id' not in a2


def test_backup_created_on_put(client, original_a2):
    # Wait > 1s so the second-level timestamp in the backup name is unique
    time.sleep(1.2)
    before = set(p.name for p in BACKUPS_DIR.glob('hymnal_*.json'))
    r = client.put(f"{API}/hymns/A2", json={
        'title': 'Backup Test Title',
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['line']}],
    })
    assert r.status_code == 200
    after = set(p.name for p in BACKUPS_DIR.glob('hymnal_*.json'))
    new_backups = after - before
    assert len(new_backups) >= 1, f"No new backup created. before={before} after={after}"


def test_case_insensitive_put(client, original_a2):
    r = client.put(f"{API}/hymns/a2", json={
        'title': 'Lowercase id put',
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['y']}],
    })
    assert r.status_code == 200
    assert r.json()['id'] == 'A2'


def test_search_index_updated_after_put(client, original_a2):
    unique_title = 'ZzzUniquePruebaSearch Ñandú'
    r = client.put(f"{API}/hymns/A2", json={
        'title': unique_title,
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 200
    # Search for the new title
    s = client.get(f"{API}/hymns", params={'q': 'zzzuniqueprueba'})
    assert s.status_code == 200
    ids = [h['id'] for h in s.json()]
    assert 'A2' in ids, f"Search index not refreshed; ids={ids}"
    # Accent-insensitive search of 'nandu' should also find it
    s2 = client.get(f"{API}/hymns", params={'q': 'nandu'})
    assert s2.status_code == 200
    assert 'A2' in [h['id'] for h in s2.json()]


def test_other_hymns_unaffected(client, original_a2):
    # Update A2
    r = client.put(f"{API}/hymns/A2", json={
        'title': 'No debe afectar a otros',
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 200
    # A1 and A3 should be untouched
    for hid, original in original_a2['others'].items():
        g = client.get(f"{API}/hymns/{hid}")
        assert g.status_code == 200
        cur = g.json()
        assert cur['title'] == original['title']
        assert cur['blocks'] == original['blocks']


def test_sequential_puts_all_persist(client, original_a2):
    titles = [f'Seq Title {i} áéí' for i in range(5)]
    for t in titles:
        r = client.put(f"{API}/hymns/A2", json={
            'title': t,
            'blocks': [{'type': 'stanza', 'label': str(i), 'lines': [f'line {i}']} for i in range(3)],
        })
        assert r.status_code == 200
    # The final title must persist
    g = client.get(f"{API}/hymns/A2")
    assert g.json()['title'] == titles[-1]
    # And on disk
    with open(HYMNAL_PATH, 'r', encoding='utf-8') as f:
        disk = json.load(f)
    a2 = next(h for h in disk if h['id'] == 'A2')
    assert a2['title'] == titles[-1]


def test_backup_pruning_keeps_max_20(client, original_a2):
    """After enough PUTs, only 20 backups should remain."""
    # Trigger enough PUTs to exceed 20 backups total. We don't know current
    # count exactly, but we can ensure that after this many calls, the cap holds.
    current = len(list(BACKUPS_DIR.glob('hymnal_*.json')))
    needed = max(0, 22 - current)
    for i in range(needed + 2):
        r = client.put(f"{API}/hymns/A2", json={
            'title': f'Prune test {i}',
            'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
        })
        assert r.status_code == 200
        # Slight sleep to ensure distinct timestamps (seconds resolution)
        time.sleep(1.05)
    backups = list(BACKUPS_DIR.glob('hymnal_*.json'))
    assert len(backups) <= 20, f"Expected at most 20 backups, found {len(backups)}"


# ---------------- Error / validation paths ----------------
def test_put_unknown_id_returns_404(client):
    r = client.put(f"{API}/hymns/Z99", json={
        'title': 'X',
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 404
    assert 'detail' in r.json()


def test_put_empty_title_422(client, original_a2):
    r = client.put(f"{API}/hymns/A2", json={
        'title': '',
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 422, r.text


def test_put_invalid_block_type_422(client, original_a2):
    r = client.put(f"{API}/hymns/A2", json={
        'title': 'Valid Title',
        'blocks': [{'type': 'invalid', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 422, r.text


def test_put_valid_block_types_accepted(client, original_a2):
    for t in ('stanza', 'chorus'):
        r = client.put(f"{API}/hymns/A2", json={
            'title': f'Tipo {t}',
            'blocks': [{'type': t, 'label': '1', 'lines': ['x']}],
        })
        assert r.status_code == 200, f"type={t} -> {r.status_code}: {r.text}"


def test_put_missing_title_422(client, original_a2):
    r = client.put(f"{API}/hymns/A2", json={
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 422


def test_put_response_no_internal_or_mongo_fields(client, original_a2):
    r = client.put(f"{API}/hymns/A2", json={
        'title': 'Limpieza de campos internos',
        'blocks': [{'type': 'stanza', 'label': '1', 'lines': ['x']}],
    })
    assert r.status_code == 200
    raw = r.text
    assert '_norm_title' not in raw
    assert '_norm_id' not in raw
    assert '"_id"' not in raw
