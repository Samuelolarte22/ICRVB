"""Backend Iglesia Bautista Reformada Vida Nueva.

Sirve:
- Sitio público (about, beliefs, articles, courses listings public-safe).
- Himnario (lectura pública; edición sólo admin).
- Auth Google vía Emergent (cookies httpOnly + bootstrap del primer admin).
- Panel admin protegido por rol "admin".
"""
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Cookie, Header, status
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field
import os
import re
import json
import uuid
import shutil
import logging
import unicodedata
import threading
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional, Literal
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# --- Mongo ---
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# --- Hymnal JSON (file-based, edited by admin) ---
HYMNAL_PATH = ROOT_DIR / 'hymnal.json'
BACKUPS_DIR = ROOT_DIR / 'hymnal_backups'
BACKUPS_DIR.mkdir(exist_ok=True)
_FILE_LOCK = threading.Lock()

with open(HYMNAL_PATH, 'r', encoding='utf-8') as _f:
    HYMNS: List[dict] = json.load(_f)

SECTIONS = []
_seen = set()
for h in HYMNS:
    if h['section'] not in _seen:
        _seen.add(h['section'])
        SECTIONS.append({'letter': h['section'], 'name': h['section_name']})
HYMN_BY_ID = {h['id']: h for h in HYMNS}


def normalize(text: str) -> str:
    if not text:
        return ''
    nfkd = unicodedata.normalize('NFKD', text)
    return ''.join(c for c in nfkd if not unicodedata.combining(c)).lower()


for _h in HYMNS:
    _h['_norm_title'] = normalize(_h['title'])
    _h['_norm_id'] = normalize(_h['id'])


# --- App ---
app = FastAPI(title='IBR Vida Nueva')
api = APIRouter(prefix='/api')

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)


# =========================================================================
# AUTH (Emergent Google)
# =========================================================================
# REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH

EMERGENT_SESSION_URL = 'https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data'


async def get_current_user(
    request: Request,
    session_token: Optional[str] = Cookie(default=None),
    authorization: Optional[str] = Header(default=None),
) -> Optional[dict]:
    """Returns the user document or None (does NOT raise)."""
    token = session_token
    if not token and authorization and authorization.startswith('Bearer '):
        token = authorization[7:]
    if not token:
        return None
    session = await db.user_sessions.find_one({'session_token': token}, {'_id': 0})
    if not session:
        return None
    expires_at = session['expires_at']
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    user = await db.users.find_one({'user_id': session['user_id']}, {'_id': 0})
    return user


async def require_user(request: Request, session_token: Optional[str] = Cookie(default=None), authorization: Optional[str] = Header(default=None)) -> dict:
    user = await get_current_user(request, session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail='No autenticado')
    return user


async def require_admin(request: Request, session_token: Optional[str] = Cookie(default=None), authorization: Optional[str] = Header(default=None)) -> dict:
    user = await require_user(request, session_token, authorization)
    if user.get('role') != 'admin':
        raise HTTPException(status_code=403, detail='Acceso solo para administradores')
    return user


@api.post('/auth/session')
async def auth_session(response: Response, x_session_id: str = Header(..., alias='X-Session-ID')):
    """Intercambia el session_id efímero (vía Emergent) por una sesión propia + cookie."""
    async with httpx.AsyncClient(timeout=15.0) as ac:
        r = await ac.get(EMERGENT_SESSION_URL, headers={'X-Session-ID': x_session_id})
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail='Sesión inválida o expirada')
    data = r.json()
    email = data['email']
    name = data.get('name', email)
    picture = data.get('picture', '')
    session_token = data['session_token']

    # Upsert user
    existing = await db.users.find_one({'email': email}, {'_id': 0})
    if existing:
        user = existing
        await db.users.update_one({'user_id': user['user_id']}, {'$set': {'name': name, 'picture': picture}})
        user['name'] = name
        user['picture'] = picture
    else:
        # First user becomes admin automatically (bootstrap)
        admin_exists = await db.users.find_one({'role': 'admin'}, {'_id': 0})
        # Also admin if email is in pre-invited list
        invite = await db.admin_invites.find_one({'email': email}, {'_id': 0})
        role = 'admin' if (admin_exists is None or invite is not None) else 'user'
        user = {
            'user_id': f'user_{uuid.uuid4().hex[:12]}',
            'email': email,
            'name': name,
            'picture': picture,
            'role': role,
            'created_at': datetime.now(timezone.utc).isoformat(),
        }
        await db.users.insert_one(user)
        user = {k: v for k, v in user.items() if k != '_id'}
        if invite:
            await db.admin_invites.delete_one({'email': email})

    # Save session
    await db.user_sessions.insert_one({
        'session_token': session_token,
        'user_id': user['user_id'],
        'expires_at': (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
        'created_at': datetime.now(timezone.utc).isoformat(),
    })

    response.set_cookie(
        key='session_token',
        value=session_token,
        max_age=7 * 24 * 60 * 60,
        httponly=True,
        secure=True,
        samesite='none',
        path='/',
    )
    return {
        'user_id': user['user_id'],
        'email': user['email'],
        'name': user['name'],
        'picture': user.get('picture', ''),
        'role': user['role'],
    }


@api.get('/auth/me')
async def auth_me(request: Request, session_token: Optional[str] = Cookie(default=None), authorization: Optional[str] = Header(default=None)):
    user = await get_current_user(request, session_token, authorization)
    if not user:
        raise HTTPException(status_code=401, detail='No autenticado')
    return {
        'user_id': user['user_id'],
        'email': user['email'],
        'name': user['name'],
        'picture': user.get('picture', ''),
        'role': user.get('role', 'user'),
    }


@api.post('/auth/logout')
async def auth_logout(response: Response, session_token: Optional[str] = Cookie(default=None)):
    if session_token:
        await db.user_sessions.delete_one({'session_token': session_token})
    response.delete_cookie('session_token', path='/')
    return {'ok': True}


# =========================================================================
# SITE CONTENT (About / Beliefs) + COLOR PALETTE
# =========================================================================

DEFAULT_SITE = {
    'about_title': 'Quiénes somos',
    'about_body': (
        'Somos la Iglesia Bautista Reformada Vida Nueva, una comunidad de creyentes '
        'comprometidos con la Palabra de Dios, la sana doctrina y el discipulado bíblico. '
        'Sostenemos las verdades históricas de la fe cristiana resumidas en la Confesión de Fe '
        'Bautista de 1689 y procuramos vivir en obediencia al evangelio de Jesucristo. '
        'Nos reunimos cada domingo para adorar al Dios trino, escuchar la predicación de las '
        'Escrituras, celebrar las ordenanzas y crecer en amor unos por otros.'
    ),
    'beliefs_title': 'En qué creemos',
    'beliefs_body': (
        'Creemos en las Cinco Solas de la Reforma:\n\n'
        '• **Sola Scriptura** — Sólo la Escritura es nuestra autoridad final.\n'
        '• **Sola Fide** — La justificación es sólo por fe.\n'
        '• **Sola Gratia** — La salvación es sólo por gracia.\n'
        '• **Solus Christus** — Sólo Cristo es el Mediador entre Dios y los hombres.\n'
        '• **Soli Deo Gloria** — Sólo a Dios sea la gloria.\n\n'
        'Confesamos la fe cristiana en armonía con la Confesión Bautista de Londres de 1689 y '
        'sostenemos las doctrinas de la gracia, la regulación bíblica del culto, el bautismo '
        'de creyentes por inmersión y el gobierno congregacional bajo el señorío de Cristo.'
    ),
    'address': 'Av. Principal, Ciudad',
    'maps_url': 'https://maps.app.goo.gl/SYwWV9fucnvwj6iD8',
    'service_times': 'Domingos · 10:00 AM',
    'phone': '',
    'email_contact': '',
}

DEFAULT_COLORS = {
    'primary': '#2C82C9',       # azul del logo
    'primary_dark': '#1F5F94',
    'accent': '#4DA3DB',
    'background': '#FFFFFF',
    'surface': '#F5F7FA',
    'border': '#E1E7EE',
    'text': '#1A2733',
    'text_muted': '#5A6B7B',
}


@api.get('/site')
async def get_site():
    doc = await db.site.find_one({'_singleton': True}, {'_id': 0})
    if not doc:
        doc = {**DEFAULT_SITE, '_singleton': True}
        await db.site.insert_one(dict(doc))
    colors = await db.colors.find_one({'_singleton': True}, {'_id': 0})
    if not colors:
        colors = {**DEFAULT_COLORS, '_singleton': True}
        await db.colors.insert_one(dict(colors))
    return {
        'content': {k: v for k, v in doc.items() if k != '_singleton'},
        'colors': {k: v for k, v in colors.items() if k != '_singleton'},
    }


class SiteContentUpdate(BaseModel):
    about_title: Optional[str] = None
    about_body: Optional[str] = None
    beliefs_title: Optional[str] = None
    beliefs_body: Optional[str] = None
    address: Optional[str] = None
    maps_url: Optional[str] = None
    service_times: Optional[str] = None
    phone: Optional[str] = None
    email_contact: Optional[str] = None


from fastapi import Depends


@api.put('/admin/site')
async def update_site(body: SiteContentUpdate, user=Depends(require_admin)):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail='Sin cambios')
    await db.site.update_one({'_singleton': True}, {'$set': update}, upsert=True)
    doc = await db.site.find_one({'_singleton': True}, {'_id': 0})
    return {k: v for k, v in doc.items() if k != '_singleton'}


class ColorsUpdate(BaseModel):
    primary: Optional[str] = None
    primary_dark: Optional[str] = None
    accent: Optional[str] = None
    background: Optional[str] = None
    surface: Optional[str] = None
    border: Optional[str] = None
    text: Optional[str] = None
    text_muted: Optional[str] = None


@api.put('/admin/colors')
async def update_colors(body: ColorsUpdate, user=Depends(require_admin)):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    # Validate hex colors
    for k, v in update.items():
        if not re.match(r'^#[0-9A-Fa-f]{6}$', v):
            raise HTTPException(status_code=422, detail=f'Color inválido en {k}')
    await db.colors.update_one({'_singleton': True}, {'$set': update}, upsert=True)
    doc = await db.colors.find_one({'_singleton': True}, {'_id': 0})
    return {k: v for k, v in doc.items() if k != '_singleton'}


# =========================================================================
# ARTICLES
# =========================================================================

class ArticleIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    summary: str = Field(default='', max_length=500)
    body: str = Field(default='')
    published: bool = True


def slugify(text: str) -> str:
    s = normalize(text)
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return s[:80] or uuid.uuid4().hex[:8]


@api.get('/articles')
async def list_articles(include_drafts: bool = False, user=Depends(get_current_user)):
    q = {} if (include_drafts and user and user.get('role') == 'admin') else {'published': True}
    cur = db.articles.find(q, {'_id': 0}).sort('created_at', -1)
    return await cur.to_list(500)


@api.get('/articles/{slug}')
async def get_article(slug: str):
    doc = await db.articles.find_one({'slug': slug, 'published': True}, {'_id': 0})
    if not doc:
        raise HTTPException(status_code=404, detail='Artículo no encontrado')
    return doc


@api.post('/admin/articles')
async def create_article(body: ArticleIn, user=Depends(require_admin)):
    slug = slugify(body.title)
    # Ensure uniqueness
    while await db.articles.find_one({'slug': slug}, {'_id': 0}):
        slug = f'{slug}-{uuid.uuid4().hex[:4]}'
    doc = {
        'article_id': f'art_{uuid.uuid4().hex[:12]}',
        'slug': slug,
        'title': body.title.strip(),
        'summary': body.summary.strip(),
        'body': body.body,
        'published': body.published,
        'author_email': user['email'],
        'author_name': user['name'],
        'created_at': datetime.now(timezone.utc).isoformat(),
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }
    await db.articles.insert_one(dict(doc))
    return {k: v for k, v in doc.items() if k != '_id'}


@api.put('/admin/articles/{article_id}')
async def update_article(article_id: str, body: ArticleIn, user=Depends(require_admin)):
    update = body.model_dump()
    update['updated_at'] = datetime.now(timezone.utc).isoformat()
    res = await db.articles.update_one({'article_id': article_id}, {'$set': update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail='Artículo no encontrado')
    doc = await db.articles.find_one({'article_id': article_id}, {'_id': 0})
    return doc


@api.delete('/admin/articles/{article_id}')
async def delete_article(article_id: str, user=Depends(require_admin)):
    res = await db.articles.delete_one({'article_id': article_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Artículo no encontrado')
    return {'ok': True}


# =========================================================================
# COURSES (con invitaciones)
# =========================================================================

class LessonIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(default='')
    video_url: Optional[str] = ''


class CourseIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default='')
    lessons: List[LessonIn] = Field(default_factory=list)
    invited_emails: List[str] = Field(default_factory=list)


@api.get('/courses')
async def list_courses(user=Depends(require_user)):
    if user.get('role') == 'admin':
        cur = db.courses.find({}, {'_id': 0}).sort('created_at', -1)
    else:
        cur = db.courses.find({'invited_emails': user['email']}, {'_id': 0}).sort('created_at', -1)
    docs = await cur.to_list(500)
    return [
        {
            'course_id': d['course_id'],
            'title': d['title'],
            'description': d['description'],
            'lessons_count': len(d.get('lessons', [])),
            'created_at': d['created_at'],
        }
        for d in docs
    ]


@api.get('/courses/{course_id}')
async def get_course(course_id: str, user=Depends(require_user)):
    doc = await db.courses.find_one({'course_id': course_id}, {'_id': 0})
    if not doc:
        raise HTTPException(status_code=404, detail='Curso no encontrado')
    if user.get('role') != 'admin' and user['email'] not in doc.get('invited_emails', []):
        raise HTTPException(status_code=403, detail='No tienes acceso a este curso')
    return doc


@api.post('/admin/courses')
async def create_course(body: CourseIn, user=Depends(require_admin)):
    doc = {
        'course_id': f'course_{uuid.uuid4().hex[:12]}',
        'title': body.title.strip(),
        'description': body.description,
        'lessons': [l.model_dump() for l in body.lessons],
        'invited_emails': [e.lower().strip() for e in body.invited_emails],
        'created_by': user['email'],
        'created_at': datetime.now(timezone.utc).isoformat(),
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }
    await db.courses.insert_one(dict(doc))
    return {k: v for k, v in doc.items() if k != '_id'}


@api.put('/admin/courses/{course_id}')
async def update_course(course_id: str, body: CourseIn, user=Depends(require_admin)):
    update = {
        'title': body.title.strip(),
        'description': body.description,
        'lessons': [l.model_dump() for l in body.lessons],
        'invited_emails': [e.lower().strip() for e in body.invited_emails],
        'updated_at': datetime.now(timezone.utc).isoformat(),
    }
    res = await db.courses.update_one({'course_id': course_id}, {'$set': update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail='Curso no encontrado')
    doc = await db.courses.find_one({'course_id': course_id}, {'_id': 0})
    return doc


@api.delete('/admin/courses/{course_id}')
async def delete_course(course_id: str, user=Depends(require_admin)):
    res = await db.courses.delete_one({'course_id': course_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail='Curso no encontrado')
    return {'ok': True}


# =========================================================================
# ADMIN MANAGEMENT (list users, invite admin)
# =========================================================================

class AdminInvite(BaseModel):
    email: EmailStr


@api.get('/admin/users')
async def list_users(user=Depends(require_admin)):
    cur = db.users.find({}, {'_id': 0}).sort('created_at', -1)
    users = await cur.to_list(1000)
    invites = await db.admin_invites.find({}, {'_id': 0}).to_list(500)
    return {'users': users, 'pending_admin_invites': invites}


@api.post('/admin/invite-admin')
async def invite_admin(body: AdminInvite, user=Depends(require_admin)):
    email = body.email.lower().strip()
    existing = await db.users.find_one({'email': email}, {'_id': 0})
    if existing:
        await db.users.update_one({'email': email}, {'$set': {'role': 'admin'}})
        return {'ok': True, 'message': f'{email} promovido a admin'}
    await db.admin_invites.update_one(
        {'email': email},
        {'$set': {'email': email, 'invited_at': datetime.now(timezone.utc).isoformat(), 'invited_by': user['email']}},
        upsert=True,
    )
    return {'ok': True, 'message': f'Invitación creada para {email} (será admin al iniciar sesión)'}


@api.post('/admin/users/{user_id}/role')
async def set_user_role(user_id: str, role: Literal['admin', 'user'], user=Depends(require_admin)):
    res = await db.users.update_one({'user_id': user_id}, {'$set': {'role': role}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail='Usuario no encontrado')
    return {'ok': True}


# =========================================================================
# HYMNAL (public read, admin write)
# =========================================================================

@api.get('/hymns/sections')
async def list_sections():
    counts = {}
    for h in HYMNS:
        counts[h['section']] = counts.get(h['section'], 0) + 1
    return [{'letter': s['letter'], 'name': s['name'], 'count': counts.get(s['letter'], 0)} for s in SECTIONS]


@api.get('/hymns')
async def list_hymns(q: Optional[str] = None, section: Optional[str] = None):
    results = HYMNS
    if section:
        results = [h for h in results if h['section'] == section.upper()]
    if q:
        nq = normalize(q.strip())
        if nq:
            results = [h for h in results if nq in h['_norm_title'] or nq in h['_norm_id']]
    return [
        {
            'id': h['id'], 'section': h['section'], 'section_name': h['section_name'],
            'number': h['number'], 'title': h['title'],
            'has_chorus': any(b['type'] == 'chorus' for b in h['blocks']),
        }
        for h in results
    ]


@api.get('/hymns/{hymn_id}')
async def get_hymn(hymn_id: str):
    h = HYMN_BY_ID.get(hymn_id.upper())
    if not h:
        raise HTTPException(status_code=404, detail='Himno no encontrado')
    return {
        'id': h['id'], 'section': h['section'], 'section_name': h['section_name'],
        'number': h['number'], 'title': h['title'], 'blocks': h['blocks'], 'refs': h.get('refs', []),
    }


class BlockIn(BaseModel):
    type: Literal['stanza', 'chorus']
    label: str = Field(..., min_length=1, max_length=40)
    lines: List[str] = Field(default_factory=list)


class HymnUpdate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    blocks: List[BlockIn] = Field(default_factory=list)


def _persist_hymnal() -> None:
    if HYMNAL_PATH.exists():
        stamp = datetime.utcnow().strftime('%Y%m%d_%H%M%S_%f')
        shutil.copy2(HYMNAL_PATH, BACKUPS_DIR / f'hymnal_{stamp}.json')
        backups = sorted(BACKUPS_DIR.glob('hymnal_*.json'))
        for old in backups[:-20]:
            old.unlink(missing_ok=True)
    payload = [{k: v for k, v in h.items() if not k.startswith('_')} for h in HYMNS]
    tmp = HYMNAL_PATH.with_suffix('.json.tmp')
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    tmp.replace(HYMNAL_PATH)


@api.put('/admin/hymns/{hymn_id}')
async def update_hymn(hymn_id: str, body: HymnUpdate, user=Depends(require_admin)):
    h = HYMN_BY_ID.get(hymn_id.upper())
    if not h:
        raise HTTPException(status_code=404, detail='Himno no encontrado')
    with _FILE_LOCK:
        h['title'] = body.title.strip()
        h['blocks'] = [b.model_dump() for b in body.blocks]
        h['_norm_title'] = normalize(h['title'])
        _persist_hymnal()
    return {
        'id': h['id'], 'section': h['section'], 'section_name': h['section_name'],
        'number': h['number'], 'title': h['title'], 'blocks': h['blocks'], 'refs': h.get('refs', []),
    }


# =========================================================================
# SERMONS (placeholder — needs YouTube API key)
# =========================================================================

@api.get('/sermons')
async def list_sermons():
    """Devuelve sermones cacheados. Vacío hasta configurar YouTube API."""
    docs = await db.sermons.find({}, {'_id': 0}).sort('published_at', -1).to_list(50)
    settings = await db.youtube_settings.find_one({'_singleton': True}, {'_id': 0})
    return {
        'enabled': bool(settings and settings.get('api_key')),
        'sermons': docs,
    }


# =========================================================================
# ROOT
# =========================================================================

@api.get('/')
async def root():
    return {'app': 'IBR Vida Nueva', 'hymns': len(HYMNS)}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.on_event('shutdown')
async def _close():
    client.close()
