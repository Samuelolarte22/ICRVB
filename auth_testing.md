# Auth Testing Notes — Emergent Google Auth
- First-login bootstrap: when the `users` collection has no admin, the first user authenticated becomes admin automatically.
- Subsequent users are created with role="user". They cannot access /dashboard or /cursos invitations until an admin invites them.
- Session cookie name: `session_token`. httpOnly + Secure + SameSite=None, expires in 7 days.
- Test endpoints:
  - GET /api/auth/me with Bearer header or session_token cookie → returns user info + role.
  - POST /api/auth/session with `X-Session-ID` header (from Emergent redirect fragment) → sets cookie, returns user.
  - POST /api/auth/logout → clears cookie + deletes session row.
- Admin-only routes: /api/admin/* — require role=="admin".
- Courses: /api/courses lists only courses where user.email is in invited_emails (or all if admin).
