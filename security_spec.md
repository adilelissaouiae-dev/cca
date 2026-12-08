# Security Specification — Club Shabab Assilah

## 1. Data Invariants
1. **Default-Deny Catch-All**: All Firestore document paths are denied by default (`/{document=**}`) unless explicitly permitted by a matching rule.
2. **Public Catalog Collections (`matches`, `standings`, `players`, `ageGroups`, `news`, `gallery`, `personalities`, and `/settings/watermark`)**: Readable by anyone (`get` with valid ID, `list` on catalog collections; `/settings` restricts `get` to `watermark` only with `list` denied), writable (`create`, `update`, `delete`) ONLY by a verified Administrator (`email_verified == true` and bootstrapped admin email or `/admins/{uid}` document).
3. **Private PII Collections (`registrations`, `messages`) & Split Status Tracker (`registrationTrackers`)**:
   - `registrations`: Allow public `create` ONLY with strict schema validation, forced initial status (`'قيد المراجعة'`), absence of admin-only fields (`trialDate`, `adminNote`), verified `applicantUid == request.auth.uid` if present, server-verified `createdAt == request.time`, and atomic `existsAfter(/registrationTrackers/{referenceCode})` sync. Only admins or the authenticated applicant (`isVerifiedUser() && existing().applicantUid == request.auth.uid`) may `get` or `list` their own registrations. Admin updates are restricted to `['status', 'trialDate', 'adminNote']` while preserving immutable `id`, `createdAt`, and `applicantUid`.
   - `registrationTrackers`: Zero-PII status tracker keyed by `referenceCode` (`^ACA-2026-[0-9]{4,6}$`). Contains NO PII (`playerName`, `guardianName`, `phone`, `notes`, `applicantUid` are forbidden). Supports single-document `get` by valid code (no public `list` scraping); public `create` requires forced initial `'قيد المراجعة'` status and atomic `existsAfter(/registrations/{registrationId})`. Only admin may `list`, `update`, or `delete`.
   - `messages`: Allow public `create` ONLY with strict schema validation, forced `'جديد'` status, and server-verified `createdAt == request.time`. Strict admin-only read/update/delete.
4. **Admin Registry (`/admins/{uid}`)**: Readable only by the matching signed-in user or a verified admin; `create` enforces `createdAt == request.time`; `update` preserves immutable `createdAt` and restricts mutable keys to `['email', 'role']`; `email` must match `^[^\s@]+@[^\s@]+\.[^\s@]+$`. Only the bootstrapped admin can delete admin entries.
5. **Path & ID Hardening**: Every document ID must match `^[a-zA-Z0-9_-]+$` and be `<= 128` characters.
6. **Media, Watermark & Coordinate Validation**:
   - `portrait` (in `players` and `personalities`), `image` / `images[0]` (in `news` and `gallery`), and `logoUrl` (in `/settings/watermark`) are validated both client-side (`isSafeImageUrl` / `sanitizeImageUrl`) and in Firestore rules (`isSafeImageUrl`) to permit only `https://`, `http://`, non-protocol-relative `/` paths, or raster base64 data URIs (`jpeg`, `jpg`, `png`, `webp`, `gif`), blocking `javascript:`, `vbscript:`, `data:text/html`, and `data:image/svg+xml`.
   - Uploaded photos bake the configured club protection watermark logo directly into exported pixel buffers (`compressAndWatermarkImageFile`), and `ResilientImage` enforces live right-click/drag protection plus corner logo overlays.
   - `pitchCoords` on `players` is strictly bounded to keys `['x', 'y']` with numeric coordinates in `[0, 100]`.
   - External hyperlinks (e.g., Google Calendar `htmlLink`) are validated with `isSafeExternalUrl` (`http:`/`https:` only).
7. **Client Cache & Anti-Spam Protections**:
   - `localStorage` and `BroadcastChannel` payloads are sanitized on read/apply (`sanitizeCachedValue`) to strip `__proto__`, `constructor`, and `prototype` keys and scrub unsafe media URLs.
   - Public forms (`AcademyNewsSection`, `AcademyRegistrationPortal`, `ContactModal`) enforce hidden honeypot bot traps, field `maxLength` attributes matching `firebase-blueprint.json`, and client-side sliding-window + cooldown rate limiting (`20s` cooldown, max `3` submissions per `10` minutes).
   - Destructive admin reset (`resetAllData`) and gallery clear actions require explicit two-step confirmation.

## 2. Adversarial Payloads ("Dirty Dozen+")
1. Non-admin / non-owner reading `/registrations` (list without `applicantUid == uid` filter or get of another user's doc) -> `PERMISSION_DENIED`
2. Non-admin reading `/messages` (list or get) -> `PERMISSION_DENIED`
3. Public user listing `/registrationTrackers` -> `PERMISSION_DENIED`
4. Public user creating registration with `status: "مقبول"`, `trialDate`, or `adminNote` -> `PERMISSION_DENIED`
5. Public user creating registration with spoofed `applicantUid` (`!= request.auth.uid`) -> `PERMISSION_DENIED`
6. Public user creating `/registrations/{id}` without atomic `/registrationTrackers/{code}` or vice versa -> `PERMISSION_DENIED`
7. Public user creating tracker with PII field (`phone` or `playerName`) -> `PERMISSION_DENIED`
8. Unverified email matching admin (`email_verified: false`) attempting write -> `PERMISSION_DENIED`
9. Non-admin writing to `/admins/{uid}` to grant themselves admin role -> `PERMISSION_DENIED`
10. Admin updating `/admins/{uid}` with modified `createdAt` -> `PERMISSION_DENIED`
11. Admin or attacker writing `javascript:alert(1)` or `data:image/svg+xml;base64,...` to `players.portrait`, `news.image`, or `gallery.image` -> Rejected by client & `PERMISSION_DENIED` in Firestore rules
12. Writing arbitrary nested payload to `players.pitchCoords` (`{ extra: 1 }`) or out-of-range coordinates (`x: 999`) -> `PERMISSION_DENIED`
13. Public user submitting malformed `referenceCode` (`ACA-2026-BAD`) or oversized `message` (> 2000 chars) -> `PERMISSION_DENIED`
14. Oversized document ID (> 128 chars) or invalid characters -> `PERMISSION_DENIED`
15. Non-admin updating or deleting `/registrationTrackers/{code}` or `/registrations/{id}` -> `PERMISSION_DENIED`
