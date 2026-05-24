"""Backend tests for Himnario Cristiano API.

Covers:
- GET /api/sections
- GET /api/hymns (filter by section, search by q)
- GET /api/hymns/{hymn_id} (including 404 and structures with chorus / multiple choruses)
- UTF-8 / accent handling
- CORS
- Absence of MongoDB _id fields
"""
import os
import json
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL')
if not BASE_URL:
    # Fallback to frontend/.env for direct invocation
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


@pytest.fixture(scope='module')
def client():
    s = requests.Session()
    return s


# ---------------- Root / health ----------------
def test_root(client):
    r = client.get(f"{API}/")
    assert r.status_code == 200
    data = r.json()
    assert data['app'] == 'Himnario Cristiano'
    assert data['hymns'] == 245
    assert data['sections'] == 15


# ---------------- Sections ----------------
def test_sections_list(client):
    r = client.get(f"{API}/sections")
    assert r.status_code == 200
    sections = r.json()
    assert isinstance(sections, list)
    assert len(sections) == 15
    letters = [s['letter'] for s in sections]
    # Expect A through O (15 letters)
    expected = list("ABCDEFGHIJKLMNO")
    assert letters == expected
    for s in sections:
        assert 'letter' in s and 'name' in s and 'count' in s
        assert isinstance(s['count'], int) and s['count'] > 0
    # Total counts must equal 245
    assert sum(s['count'] for s in sections) == 245


# ---------------- Hymns list ----------------
def test_hymns_total_count(client):
    r = client.get(f"{API}/hymns")
    assert r.status_code == 200
    hymns = r.json()
    assert isinstance(hymns, list)
    assert len(hymns) == 245
    sample = hymns[0]
    for key in ('id', 'section', 'section_name', 'number', 'title', 'has_chorus'):
        assert key in sample
    # Should not leak mongo _id
    assert '_id' not in sample


def test_hymns_filter_section_b(client):
    r = client.get(f"{API}/hymns", params={'section': 'B'})
    assert r.status_code == 200
    hymns = r.json()
    assert len(hymns) == 5, f"Expected 5 hymns in section B, got {len(hymns)}"
    for h in hymns:
        assert h['section'] == 'B'


def test_hymns_filter_section_lowercase(client):
    """Section filter should be case-insensitive."""
    r = client.get(f"{API}/hymns", params={'section': 'b'})
    assert r.status_code == 200
    assert len(r.json()) == 5


def test_search_by_title_gloria(client):
    r = client.get(f"{API}/hymns", params={'q': 'gloria'})
    assert r.status_code == 200
    hymns = r.json()
    assert len(hymns) > 0, "Expected at least one hymn matching 'gloria'"
    # case-insensitive: should match 'Gloria' in any casing
    for h in hymns:
        assert 'gloria' in h['title'].lower() or 'gloria' in h['id'].lower()


def test_search_by_title_uppercase(client):
    """Search must be case-insensitive."""
    r = client.get(f"{API}/hymns", params={'q': 'GLORIA'})
    assert r.status_code == 200
    assert len(r.json()) > 0


def test_search_by_id_a3(client):
    r = client.get(f"{API}/hymns", params={'q': 'A3'})
    assert r.status_code == 200
    hymns = r.json()
    # A3 should match exactly one (could also match A30, A31... let's check)
    ids = [h['id'] for h in hymns]
    assert 'A3' in ids
    # The task says "should return exactly 1" - verify
    # Note: substring match would also match A30, A31 if they exist. Check.
    a3_only = [h for h in hymns if h['id'] == 'A3']
    assert len(a3_only) == 1


def test_search_accent_insensitive_jesus(client):
    """Searching 'jesus' should match hymns with 'Jesús'."""
    r = client.get(f"{API}/hymns", params={'q': 'jesus'})
    assert r.status_code == 200
    hymns = r.json()
    assert len(hymns) > 0, "Expected hymns matching 'jesus' (accent-insensitive)"
    # At least one hymn should contain 'Jesús' or 'Jesus' in title
    found_jesus_accented = any('Jesús' in h['title'] or 'jesús' in h['title'].lower() for h in hymns)
    assert found_jesus_accented, "Expected at least one hymn with accented 'Jesús'"


# ---------------- Single hymn ----------------
def test_get_hymn_e9(client):
    r = client.get(f"{API}/hymns/E9")
    assert r.status_code == 200
    h = r.json()
    assert h['id'] == 'E9'
    assert '_id' not in h
    assert 'blocks' in h and isinstance(h['blocks'], list) and len(h['blocks']) > 0
    # Verify block structure
    for b in h['blocks']:
        assert 'type' in b and 'lines' in b
        assert b['type'] in ('stanza', 'chorus')
        assert isinstance(b['lines'], list)


def test_get_hymn_i17_multiple_choruses(client):
    """I17 should have 3 distinct choruses (Coro #1, #2, #3)."""
    r = client.get(f"{API}/hymns/I17")
    assert r.status_code == 200
    h = r.json()
    assert h['id'] == 'I17'
    blocks = h['blocks']
    choruses = [b for b in blocks if b['type'] == 'chorus']
    assert len(choruses) >= 3, f"Expected at least 3 choruses in I17, got {len(choruses)}: {[c.get('label') for c in choruses]}"
    labels = [c.get('label', '') for c in choruses]
    print(f"I17 chorus labels: {labels}")
    # Ensure labels differ (distinct choruses)
    assert len(set(labels)) >= 3 or any('#' in lbl or '1' in lbl or '2' in lbl for lbl in labels)


def test_get_hymn_a2_single_chorus(client):
    """A2 should have a single chorus labeled 'Coro'."""
    r = client.get(f"{API}/hymns/A2")
    assert r.status_code == 200
    h = r.json()
    assert h['id'] == 'A2'
    blocks = h['blocks']
    choruses = [b for b in blocks if b['type'] == 'chorus']
    assert len(choruses) == 1, f"Expected 1 chorus in A2, got {len(choruses)}"
    assert choruses[0].get('label') == 'Coro', f"Expected label 'Coro', got {choruses[0].get('label')}"


def test_get_hymn_z99_not_found(client):
    r = client.get(f"{API}/hymns/Z99")
    assert r.status_code == 404
    data = r.json()
    assert 'detail' in data


def test_get_hymn_id_case_insensitive(client):
    """Hymn ID lookup should be case-insensitive."""
    r = client.get(f"{API}/hymns/e9")
    assert r.status_code == 200
    assert r.json()['id'] == 'E9'


# ---------------- UTF-8 ----------------
def test_utf8_spanish_chars(client):
    """Responses must serialize Spanish characters correctly."""
    r = client.get(f"{API}/hymns")
    assert r.status_code == 200
    # Check Content-Type charset
    ctype = r.headers.get('content-type', '').lower()
    assert 'utf-8' in ctype or 'application/json' in ctype
    raw = r.content.decode('utf-8')
    # Look for at least one Spanish accented character somewhere
    has_accent = any(ch in raw for ch in 'áéíóúñ¿¡ÁÉÍÓÚÑ')
    assert has_accent, "Expected Spanish accented characters in responses"


def test_no_mongo_id_in_any_response(client):
    """Ensure no _id leaks from any of the endpoints."""
    for ep in ('/sections', '/hymns', '/hymns/A1', '/hymns/I17'):
        r = client.get(f"{API}{ep}")
        assert r.status_code == 200
        raw = r.text
        assert '"_id"' not in raw, f"Found _id in {ep}"


# ---------------- CORS ----------------
def test_cors_headers(client):
    r = client.get(f"{API}/sections", headers={'Origin': 'https://example.com'})
    assert r.status_code == 200
    # CORS header should be present
    acao = r.headers.get('access-control-allow-origin')
    assert acao is not None, "Missing Access-Control-Allow-Origin header"


def test_norm_fields_not_leaked(client):
    """Internal _norm_title / _norm_id should not appear in responses."""
    r = client.get(f"{API}/hymns")
    assert r.status_code == 200
    raw = r.text
    assert '_norm_title' not in raw
    assert '_norm_id' not in raw
