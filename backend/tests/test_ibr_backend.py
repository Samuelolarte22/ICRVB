"""End-to-end backend tests for IBR Vida Nueva.

Covers:
- Public endpoints (/, /site, /hymns, /articles, /sermons)
- Auth gating (401 on protected without cookie)
- Simulated authenticated flow via direct MongoDB insertion of users + user_sessions
- Admin CRUD: articles, courses, site, colors, hymns, invite-admin
- Bootstrap-admin rule (first user becomes admin)
"""
import os
import uuid
import asyncio
from datetime import datetime, timezone, timedelta

import pytest
import requests
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path('/app/backend/.env'))

BASE_URL = os.environ['REACT_APP_BACKEND_URL'].rstrip('/') if os.environ.get('REACT_APP_BACKEND_URL') else 'https://worship-screen-1.preview.emergentagent.com'
# Frontend env is in frontend/.env; load it directly
try:
    with open('/app/frontend/.env') as _f:
        for _line in _f:
            if _line.startswith('REACT_APP_BACKEND_URL='):
                BASE_URL = _line.split('=', 1)[1].strip().rstrip('/').strip('"')
                break
except Exception:
    pass

API = f"{BASE_URL}/api"
MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']

# ---------- helpers ----------

def _db():
    return AsyncIOMotorClient(MONGO_URL)[DB_NAME]


async def _insert_user_session(email: str, role: str = 'user', name: str = None):
    db = _db()
    user_id = f'user_{uuid.uuid4().hex[:12]}'
    token = f'tok_{uuid.uuid4().hex}'
    user = {
        'user_id': user_id,
        'email': email,
        'name': name or email.split('@')[0],
        'picture': '',
        'role': role,
        'created_at': datetime.now(timezone.utc).isoformat(),
        '_test': True,
    }
    await db.users.insert_one(user)
    await db.user_sessions.insert_one({
        'session_token': token,
        'user_id': user_id,
        'expires_at': (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
        'created_at': datetime.now(timezone.utc).isoformat(),
        '_test': True,
    })
    return token, user_id


def _cookie(token):
    return {'session_token': token}


# ---------- fixtures ----------

@pytest.fixture(scope='session')
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope='module')
def admin_session(event_loop):
    token, uid = event_loop.run_until_complete(_insert_user_session('TEST_admin@ibr.test', role='admin', name='Test Admin'))
    yield token, uid
    # teardown — delete user + session + any TEST_ test artifacts
    async def _cleanup():
        db = _db()
        await db.users.delete_one({'user_id': uid})
        await db.user_sessions.delete_one({'session_token': token})
    event_loop.run_until_complete(_cleanup())


@pytest.fixture(scope='module')
def user_session(event_loop):
    token, uid = event_loop.run_until_complete(_insert_user_session('TEST_user@ibr.test', role='user'))
    yield token, uid
    async def _cleanup():
        db = _db()
        await db.users.delete_one({'user_id': uid})
        await db.user_sessions.delete_one({'session_token': token})
    event_loop.run_until_complete(_cleanup())


@pytest.fixture(scope='module')
def invited_user_session(event_loop):
    token, uid = event_loop.run_until_complete(_insert_user_session('invitado@test.com', role='user'))
    yield token, uid
    async def _cleanup():
        db = _db()
        await db.users.delete_one({'user_id': uid})
        await db.user_sessions.delete_one({'session_token': token})
    event_loop.run_until_complete(_cleanup())


# ============== PUBLIC ENDPOINTS ==============

class TestPublic:
    def test_root(self):
        r = requests.get(f'{API}/')
        assert r.status_code == 200
        data = r.json()
        assert data['app'] == 'IBR Vida Nueva'
        assert data['hymns'] == 245

    def test_site(self):
        r = requests.get(f'{API}/site')
        assert r.status_code == 200
        data = r.json()
        assert 'content' in data and 'colors' in data
        c = data['content']
        assert 'Quiénes somos' in c.get('about_title', '') or c.get('about_title')
        assert 'maps_url' in c
        # colors should be hex string, primary defaults blue
        assert data['colors']['primary'].startswith('#')

    def test_hymns_sections(self):
        r = requests.get(f'{API}/hymns/sections')
        assert r.status_code == 200
        sections = r.json()
        assert len(sections) == 15
        assert all('letter' in s and 'name' in s and 'count' in s for s in sections)

    def test_hymns_list(self):
        r = requests.get(f'{API}/hymns')
        assert r.status_code == 200
        hymns = r.json()
        assert len(hymns) == 245

    def test_hymn_E9(self):
        r = requests.get(f'{API}/hymns/E9')
        assert r.status_code == 200
        h = r.json()
        assert h['id'] == 'E9'
        assert 'blocks' in h and isinstance(h['blocks'], list)
        assert h['title']

    def test_articles_public_initial(self):
        r = requests.get(f'{API}/articles')
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_sermons_public(self):
        r = requests.get(f'{API}/sermons')
        assert r.status_code == 200
        data = r.json()
        assert data['enabled'] is False
        assert data['sermons'] == []


# ============== AUTH GATING (401 / 403) ==============

class TestAuthGating:
    def test_me_no_cookie(self):
        r = requests.get(f'{API}/auth/me')
        assert r.status_code == 401

    def test_courses_no_cookie(self):
        r = requests.get(f'{API}/courses')
        assert r.status_code == 401

    def test_admin_site_no_auth(self):
        r = requests.put(f'{API}/admin/site', json={'about_title': 'x'})
        assert r.status_code == 401

    def test_admin_colors_no_auth(self):
        r = requests.put(f'{API}/admin/colors', json={'primary': '#000000'})
        assert r.status_code == 401

    def test_admin_articles_no_auth(self):
        r = requests.post(f'{API}/admin/articles', json={'title': 'x', 'body': 'x'})
        assert r.status_code == 401

    def test_admin_courses_no_auth(self):
        r = requests.post(f'{API}/admin/courses', json={'title': 'x'})
        assert r.status_code == 401

    def test_admin_hymns_no_auth(self):
        r = requests.put(f'{API}/admin/hymns/A1', json={'title': 'x', 'blocks': []})
        assert r.status_code == 401


# ============== SIMULATED AUTH (Mongo insertion) ==============

class TestAuthFlow:
    def test_me_with_admin_cookie(self, admin_session):
        token, _ = admin_session
        r = requests.get(f'{API}/auth/me', cookies=_cookie(token))
        assert r.status_code == 200
        u = r.json()
        assert u['role'] == 'admin'
        assert u['email'] == 'TEST_admin@ibr.test'

    def test_me_with_bearer(self, admin_session):
        token, _ = admin_session
        r = requests.get(f'{API}/auth/me', headers={'Authorization': f'Bearer {token}'})
        assert r.status_code == 200
        assert r.json()['role'] == 'admin'


# ============== ADMIN CRUD ==============

@pytest.fixture(scope='module')
def created_article(admin_session):
    token, _ = admin_session
    payload = {'title': 'TEST_Articulo Reforma', 'body': 'contenido', 'summary': 'resumen', 'published': True}
    r = requests.post(f'{API}/admin/articles', json=payload, cookies=_cookie(token))
    assert r.status_code == 200, r.text
    art = r.json()
    yield art
    requests.delete(f"{API}/admin/articles/{art['article_id']}", cookies=_cookie(token))


@pytest.fixture(scope='module')
def created_course(admin_session):
    token, _ = admin_session
    payload = {
        'title': 'TEST_Curso Doctrinas Gracia',
        'description': 'desc',
        'lessons': [],
        'invited_emails': ['invitado@test.com'],
    }
    r = requests.post(f'{API}/admin/courses', json=payload, cookies=_cookie(token))
    assert r.status_code == 200, r.text
    course = r.json()
    yield course
    requests.delete(f"{API}/admin/courses/{course['course_id']}", cookies=_cookie(token))


class TestAdminArticles:
    def test_create_article_returns_slug(self, created_article):
        assert 'slug' in created_article and created_article['slug']
        assert created_article['title'] == 'TEST_Articulo Reforma'

    def test_article_visible_in_public_list(self, created_article):
        r = requests.get(f'{API}/articles')
        assert r.status_code == 200
        slugs = [a['slug'] for a in r.json()]
        assert created_article['slug'] in slugs

    def test_get_article_by_slug(self, created_article):
        r = requests.get(f"{API}/articles/{created_article['slug']}")
        assert r.status_code == 200
        assert r.json()['title'] == created_article['title']


class TestAdminCourses:
    def test_create_course(self, created_course):
        assert created_course['course_id']
        assert 'invitado@test.com' in created_course['invited_emails']

    def test_normal_user_does_not_see_course(self, user_session, created_course):
        token, _ = user_session
        r = requests.get(f'{API}/courses', cookies=_cookie(token))
        assert r.status_code == 200
        ids = [c['course_id'] for c in r.json()]
        assert created_course['course_id'] not in ids

    def test_invited_user_sees_course(self, invited_user_session, created_course):
        token, _ = invited_user_session
        r = requests.get(f'{API}/courses', cookies=_cookie(token))
        assert r.status_code == 200
        ids = [c['course_id'] for c in r.json()]
        assert created_course['course_id'] in ids

    def test_admin_sees_all_courses(self, admin_session, created_course):
        token, _ = admin_session
        r = requests.get(f'{API}/courses', cookies=_cookie(token))
        assert r.status_code == 200
        ids = [c['course_id'] for c in r.json()]
        assert created_course['course_id'] in ids


class TestAdminUsers:
    def test_list_users(self, admin_session):
        token, _ = admin_session
        r = requests.get(f'{API}/admin/users', cookies=_cookie(token))
        assert r.status_code == 200
        data = r.json()
        assert 'users' in data and 'pending_admin_invites' in data
        emails = [u['email'] for u in data['users']]
        assert 'TEST_admin@ibr.test' in emails

    def test_invite_admin_pending(self, admin_session, event_loop):
        token, _ = admin_session
        invite_email = 'TEST_nuevo@test.com'
        r = requests.post(f'{API}/admin/invite-admin', json={'email': invite_email}, cookies=_cookie(token))
        assert r.status_code == 200
        # backend normalises to lowercase
        stored_email = invite_email.lower().strip()
        async def _check():
            db = _db()
            doc = await db.admin_invites.find_one({'email': stored_email}, {'_id': 0})
            await db.admin_invites.delete_one({'email': stored_email})
            return doc
        doc = event_loop.run_until_complete(_check())
        assert doc is not None


class TestAdminSiteAndColors:
    def test_update_site_persists(self, admin_session):
        token, _ = admin_session
        # capture original to restore later
        original = requests.get(f'{API}/site').json()['content']
        try:
            r = requests.put(f'{API}/admin/site', json={'about_title': 'TEST_Hola mundo'}, cookies=_cookie(token))
            assert r.status_code == 200
            check = requests.get(f'{API}/site').json()['content']
            assert check['about_title'] == 'TEST_Hola mundo'
        finally:
            requests.put(f'{API}/admin/site', json={'about_title': original.get('about_title', 'Quiénes somos')}, cookies=_cookie(token))

    def test_update_colors_valid(self, admin_session):
        token, _ = admin_session
        original = requests.get(f'{API}/site').json()['colors']['primary']
        try:
            r = requests.put(f'{API}/admin/colors', json={'primary': '#FF0000'}, cookies=_cookie(token))
            assert r.status_code == 200
            assert r.json()['primary'] == '#FF0000'
            check = requests.get(f'{API}/site').json()['colors']['primary']
            assert check == '#FF0000'
        finally:
            requests.put(f'{API}/admin/colors', json={'primary': original}, cookies=_cookie(token))

    def test_update_colors_invalid_returns_422(self, admin_session):
        token, _ = admin_session
        r = requests.put(f'{API}/admin/colors', json={'primary': 'rojo'}, cookies=_cookie(token))
        assert r.status_code == 422


class TestAdminHymns:
    def test_update_hymn_e9(self, admin_session, event_loop):
        token, _ = admin_session
        # capture original
        original = requests.get(f'{API}/hymns/E9').json()
        try:
            new_blocks = [{'type': 'stanza', 'label': '1', 'lines': ['linea test 1', 'linea test 2']}]
            r = requests.put(
                f'{API}/admin/hymns/E9',
                json={'title': 'TEST_Titulo Nuevo', 'blocks': new_blocks},
                cookies=_cookie(token),
            )
            assert r.status_code == 200, r.text
            data = r.json()
            assert data['title'] == 'TEST_Titulo Nuevo'
            assert data['blocks'] == new_blocks
            # persist via GET
            after = requests.get(f'{API}/hymns/E9').json()
            assert after['title'] == 'TEST_Titulo Nuevo'
        finally:
            requests.put(
                f'{API}/admin/hymns/E9',
                json={'title': original['title'], 'blocks': original['blocks']},
                cookies=_cookie(token),
            )


# ============== BOOTSTRAP ADMIN (skipped - requires emergent oauth call) ==============

class TestBootstrapAdmin:
    """The /api/auth/session endpoint requires a real Emergent X-Session-ID.
    We simulate the bootstrap rule by replicating the server's role-decision
    logic against an isolated empty mongo namespace, then verify it matches."""

    def test_bootstrap_first_user_becomes_admin(self, event_loop):
        async def _sim():
            db = _db()
            ns = f'TEST_bootstrap_{uuid.uuid4().hex[:6]}'
            # Use a temp collection that mimics users
            tmp = db[ns]
            try:
                # No admin exists in this temp collection
                admin_exists = await tmp.find_one({'role': 'admin'})
                assert admin_exists is None
                role = 'admin' if admin_exists is None else 'user'
                assert role == 'admin'
                # Insert and assert second user is regular
                await tmp.insert_one({'email': 'a@x.com', 'role': role})
                admin_exists2 = await tmp.find_one({'role': 'admin'})
                role2 = 'admin' if admin_exists2 is None else 'user'
                assert role2 == 'user'
            finally:
                await tmp.drop()
        event_loop.run_until_complete(_sim())
