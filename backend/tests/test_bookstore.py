"""End-to-end backend tests for the Biblioteca (bookstore) module.

Covers:
- Public endpoints (/books, /books/categories, /books/{id})
- Admin CRUD: POST/PUT/DELETE /admin/books (auth gated)
- Orders: POST /orders (public), GET /admin/orders, PUT /admin/orders/{id}/status
- Pricing recalculation against DB (no client price trust)
- Validation: empty title, negative price, empty items, invalid email, invalid status
- RESEND_API_KEY not configured -> email_sent=False, order still persists
- _id from Mongo not leaked
- Unicode characters (¡¿áéíóúñ)
"""
import os
import uuid
import asyncio
from datetime import datetime, timezone, timedelta
from pathlib import Path

import pytest
import requests
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv(Path('/app/backend/.env'))

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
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


async def _insert_admin_session():
    db = _db()
    user_id = f'user_{uuid.uuid4().hex[:12]}'
    token = f'tok_{uuid.uuid4().hex}'
    await db.users.insert_one({
        'user_id': user_id,
        'email': f'TEST_bookadmin_{uuid.uuid4().hex[:6]}@ibr.test',
        'name': 'Bookstore Admin',
        'picture': '',
        'role': 'admin',
        'created_at': datetime.now(timezone.utc).isoformat(),
        '_test': True,
    })
    await db.user_sessions.insert_one({
        'session_token': token,
        'user_id': user_id,
        'expires_at': (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
        'created_at': datetime.now(timezone.utc).isoformat(),
        '_test': True,
    })
    return token, user_id


async def _cleanup_collections():
    db = _db()
    await db.books.delete_many({})
    await db.orders.delete_many({})


def _cookie(token):
    return {'session_token': token}


# ---------- fixtures ----------

@pytest.fixture(scope='session')
def event_loop():
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest.fixture(scope='module')
def clean_db(event_loop):
    """Wipe books + orders before AND after the module."""
    event_loop.run_until_complete(_cleanup_collections())
    yield
    event_loop.run_until_complete(_cleanup_collections())


@pytest.fixture(scope='module')
def admin_session(event_loop, clean_db):
    token, uid = event_loop.run_until_complete(_insert_admin_session())
    yield token, uid

    async def _teardown():
        db = _db()
        await db.users.delete_one({'user_id': uid})
        await db.user_sessions.delete_one({'session_token': token})
    event_loop.run_until_complete(_teardown())


# ===========================================================================
# Public endpoints - initial empty state
# ===========================================================================

class TestPublicInitial:
    def test_books_empty_initially(self, clean_db):
        r = requests.get(f'{API}/books', timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data, list)
        assert data == []

    def test_categories_empty_initially(self, clean_db):
        r = requests.get(f'{API}/books/categories', timeout=15)
        assert r.status_code == 200, r.text
        assert r.json() == []

    def test_book_not_found(self, clean_db):
        r = requests.get(f'{API}/books/no-existe', timeout=15)
        assert r.status_code == 404


# ===========================================================================
# Auth gating (without cookie) -> 401
# ===========================================================================

class TestAuthGating:
    def test_post_admin_books_unauth(self):
        r = requests.post(f'{API}/admin/books', json={
            'title': 'x', 'price': 1
        }, timeout=15)
        assert r.status_code == 401

    def test_put_admin_books_unauth(self):
        r = requests.put(f'{API}/admin/books/whatever', json={
            'title': 'x', 'price': 1
        }, timeout=15)
        assert r.status_code == 401

    def test_delete_admin_books_unauth(self):
        r = requests.delete(f'{API}/admin/books/whatever', timeout=15)
        assert r.status_code == 401

    def test_get_admin_orders_unauth(self):
        r = requests.get(f'{API}/admin/orders', timeout=15)
        assert r.status_code == 401


# ===========================================================================
# Admin CRUD: create / update / delete books
# ===========================================================================

class TestAdminBookCRUD:
    def test_create_book_success(self, admin_session):
        token, _ = admin_session
        payload = {
            'title': 'Comentario Romanos',
            'price': 45000,
            'category': 'doctrina',
            'author': 'John Murray',
            'description': 'Comentario reformado',
            'image': 'data:image/png;base64,iVBORw0KGgo=',
            'available': True,
        }
        r = requests.post(f'{API}/admin/books', json=payload,
                          cookies=_cookie(token), timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert 'book_id' in data and data['book_id'].startswith('book_')
        assert data['title'] == payload['title']
        assert data['price'] == payload['price']
        assert data['category'] == 'doctrina'
        assert data['author'] == 'John Murray'
        assert data['available'] is True
        assert '_id' not in data  # no Mongo leakage
        # store for later tests
        TestAdminBookCRUD.book_id = data['book_id']

    def test_list_books_after_create(self, admin_session):
        r = requests.get(f'{API}/books', timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 1
        assert data[0]['title'] == 'Comentario Romanos'
        assert '_id' not in data[0]

    def test_filter_by_category_match(self):
        r = requests.get(f'{API}/books', params={'category': 'doctrina'}, timeout=15)
        assert r.status_code == 200
        assert len(r.json()) == 1

    def test_filter_by_category_no_match(self):
        r = requests.get(f'{API}/books', params={'category': 'otra'}, timeout=15)
        assert r.status_code == 200
        assert r.json() == []

    def test_categories_lists_doctrina(self):
        r = requests.get(f'{API}/books/categories', timeout=15)
        assert r.status_code == 200
        assert r.json() == ['doctrina']

    def test_get_book_by_id(self):
        r = requests.get(f'{API}/books/{TestAdminBookCRUD.book_id}', timeout=15)
        assert r.status_code == 200
        data = r.json()
        assert data['book_id'] == TestAdminBookCRUD.book_id
        assert '_id' not in data

    def test_create_book_negative_price(self, admin_session):
        token, _ = admin_session
        r = requests.post(f'{API}/admin/books', json={
            'title': 'Mal libro', 'price': -10, 'category': 'x'
        }, cookies=_cookie(token), timeout=15)
        assert r.status_code == 422

    def test_create_book_empty_title(self, admin_session):
        token, _ = admin_session
        r = requests.post(f'{API}/admin/books', json={
            'title': '', 'price': 10, 'category': 'x'
        }, cookies=_cookie(token), timeout=15)
        assert r.status_code == 422

    def test_create_unavailable_book_hidden_from_public(self, admin_session):
        token, _ = admin_session
        r = requests.post(f'{API}/admin/books', json={
            'title': 'Libro oculto', 'price': 1000, 'category': 'oculta',
            'available': False
        }, cookies=_cookie(token), timeout=15)
        assert r.status_code == 200
        hidden_id = r.json()['book_id']
        # public endpoint must NOT return it
        r2 = requests.get(f'{API}/books', timeout=15)
        ids = [b['book_id'] for b in r2.json()]
        assert hidden_id not in ids
        # categorías tampoco debe listar 'oculta'
        r3 = requests.get(f'{API}/books/categories', timeout=15)
        assert 'oculta' not in r3.json()
        TestAdminBookCRUD.hidden_id = hidden_id

    def test_update_book(self, admin_session):
        token, _ = admin_session
        new_payload = {
            'title': 'Comentario a Romanos (2ª ed)',
            'price': 52000,
            'category': 'comentarios',
            'author': 'John Murray',
            'description': 'Edición actualizada con ¡acentos! áéíóúñ',
            'available': True,
        }
        r = requests.put(f'{API}/admin/books/{TestAdminBookCRUD.book_id}',
                         json=new_payload, cookies=_cookie(token), timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data['title'] == new_payload['title']
        assert data['price'] == 52000
        assert data['category'] == 'comentarios'
        assert 'áéíóúñ' in data['description']
        assert '_id' not in data
        # Verify persistence via GET
        r2 = requests.get(f'{API}/books/{TestAdminBookCRUD.book_id}', timeout=15)
        assert r2.json()['price'] == 52000

    def test_update_nonexistent_book(self, admin_session):
        token, _ = admin_session
        r = requests.put(f'{API}/admin/books/book_does_not_exist',
                         json={'title': 'x', 'price': 1},
                         cookies=_cookie(token), timeout=15)
        assert r.status_code == 404

    def test_delete_hidden_book(self, admin_session):
        token, _ = admin_session
        r = requests.delete(f'{API}/admin/books/{TestAdminBookCRUD.hidden_id}',
                            cookies=_cookie(token), timeout=15)
        assert r.status_code == 200
        # idempotency: 2nd delete -> 404
        r2 = requests.delete(f'{API}/admin/books/{TestAdminBookCRUD.hidden_id}',
                             cookies=_cookie(token), timeout=15)
        assert r2.status_code == 404


# ===========================================================================
# Orders (public POST + admin GET/PUT)
# ===========================================================================

class TestOrders:
    def test_create_order_public_no_auth(self, admin_session):
        book_id = TestAdminBookCRUD.book_id
        # Send price=1 deliberately; backend must IGNORE it and use DB price (52000)
        payload = {
            'customer_name': 'María Ñañez',
            'customer_email': 'maria@example.com',
            'customer_phone': '+57 300 000',
            'notes': '¡Por favor entregar el sábado!',
            'items': [
                {'book_id': book_id, 'title': 'IGNORADO', 'price': 1, 'quantity': 2}
            ]
        }
        r = requests.post(f'{API}/orders', json=payload, timeout=20)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data['order_id'].startswith('ord_')
        # 52000 * 2 = 104000 (NOT 1 * 2 = 2)
        assert data['total'] == 104000, f"Server trusted client price: {data}"
        assert data['currency'] == 'COP'
        assert data['email_sent'] is False  # RESEND_API_KEY not configured
        TestOrders.order_id = data['order_id']

    def test_order_persisted_with_real_prices_and_no_objectid(self, admin_session):
        token, _ = admin_session
        r = requests.get(f'{API}/admin/orders', cookies=_cookie(token), timeout=15)
        assert r.status_code == 200, r.text
        orders = r.json()
        assert any(o['order_id'] == TestOrders.order_id for o in orders)
        ord_doc = next(o for o in orders if o['order_id'] == TestOrders.order_id)
        assert '_id' not in ord_doc
        assert ord_doc['items'][0]['price'] == 52000  # real price
        assert ord_doc['items'][0]['title'] == 'Comentario a Romanos (2ª ed)'  # from DB
        assert ord_doc['status'] == 'pending'
        # unicode preserved
        assert 'Ñañez' in ord_doc['customer_name']
        assert 'sábado' in ord_doc['notes']
        # email info stored
        assert ord_doc['email']['sent'] is False

    def test_order_nonexistent_book(self):
        r = requests.post(f'{API}/orders', json={
            'customer_name': 'Test', 'customer_email': 't@t.com',
            'items': [{'book_id': 'book_no_existe', 'title': 'x', 'price': 1, 'quantity': 1}]
        }, timeout=15)
        assert r.status_code == 400

    def test_order_empty_items(self):
        r = requests.post(f'{API}/orders', json={
            'customer_name': 'Test', 'customer_email': 't@t.com', 'items': []
        }, timeout=15)
        assert r.status_code == 422

    def test_order_invalid_email(self):
        r = requests.post(f'{API}/orders', json={
            'customer_name': 'Test',
            'customer_email': 'not-an-email',
            'items': [{'book_id': TestAdminBookCRUD.book_id, 'title': 'x',
                       'price': 1, 'quantity': 1}]
        }, timeout=15)
        assert r.status_code == 422

    def test_update_order_status_paid(self, admin_session):
        token, _ = admin_session
        r = requests.put(f'{API}/admin/orders/{TestOrders.order_id}/status',
                         params={'status': 'paid'},
                         cookies=_cookie(token), timeout=15)
        assert r.status_code == 200
        # verify persistence
        r2 = requests.get(f'{API}/admin/orders', cookies=_cookie(token), timeout=15)
        ord_doc = next(o for o in r2.json() if o['order_id'] == TestOrders.order_id)
        assert ord_doc['status'] == 'paid'

    def test_update_order_status_invalid(self, admin_session):
        token, _ = admin_session
        r = requests.put(f'{API}/admin/orders/{TestOrders.order_id}/status',
                         params={'status': 'invalid'},
                         cookies=_cookie(token), timeout=15)
        assert r.status_code == 422

    def test_update_order_status_nonexistent(self, admin_session):
        token, _ = admin_session
        r = requests.put(f'{API}/admin/orders/ord_no_existe/status',
                         params={'status': 'paid'},
                         cookies=_cookie(token), timeout=15)
        assert r.status_code == 404


# ===========================================================================
# Unicode + categories aggregation
# ===========================================================================

class TestUnicodeAndCategories:
    def test_create_book_with_unicode(self, admin_session):
        token, _ = admin_session
        r = requests.post(f'{API}/admin/books', json={
            'title': '¿Quién soy yo? — Adoración íntegra',
            'description': 'Ñoñería áéíóú ¡vívelo!',
            'price': 30000,
            'category': 'adoración',
            'author': 'Anónimo',
            'available': True,
        }, cookies=_cookie(token), timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        assert '¿Quién' in data['title']
        assert data['category'] == 'adoración'

    def test_categories_contains_both(self):
        r = requests.get(f'{API}/books/categories', timeout=15)
        cats = r.json()
        assert 'comentarios' in cats
        assert 'adoración' in cats
