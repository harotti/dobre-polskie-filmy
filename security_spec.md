# Security Specification — Dobre polskie filmy (Per-User Checklists)

## 1. Data Invariants

1. Each checklist document at `/userLists/{userId}` belongs strictly to a single authenticated, email-verified user (`request.auth.uid == userId`).
2. `ownerId` MUST match both `userId` and `request.auth.uid` on create and remain immutable on update.
3. No unauthenticated user or non-owner can read, create, update, or delete another user's checklist.
4. No user can execute a `list` query against `/userLists` to enumerate users or lists.
5. `watchedIds` is strictly bounded to at most 211 elements (matching the 211-movie catalog); empty lists are valid, and non-empty lists validate `watchedIds[0]` is an integer within `1..211`.
6. `displayName` is bounded to 100 characters.
7. `createdAt` and `updatedAt` must equal server `request.time` on create; `createdAt` is immutable and `updatedAt` must equal `request.time` on update.
8. Unknown / shadow fields are rejected on create (`hasAll` + `hasOnly`) and on update (`affectedKeys().hasOnly(...)`).
9. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
10. No PII (`email`, `phone`, `address`) is stored in `/userLists/{userId}`.

## 2. "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)

1. **Unauthenticated read/write**: GET or SET `/userLists/alice` with `auth = null`.
2. **Unverified email write**: SET `/userLists/alice` with `auth = { uid: 'alice', email_verified: false }`.
3. **Cross-user read**: GET `/userLists/alice` with `auth = { uid: 'bob', email_verified: true }`.
4. **Cross-user write / identity spoofing**: SET `/userLists/alice` with `ownerId: 'alice'` by `bob`.
5. **OwnerId mismatch in body**: SET `/userLists/alice` with `{ ownerId: 'bob', ... }` by `alice`.
6. **Collection enumeration**: LIST `/userLists` by any authenticated user.
7. **Shadow / ghost field on create**: SET `/userLists/alice` including `isAdmin: true`.
8. **Shadow / ghost field on update**: UPDATE `/userLists/alice` changing `role: 'admin'`.
9. **Immutable field tampering**: UPDATE `/userLists/alice` changing `ownerId` or `createdAt`.
10. **Client-forged timestamp**: SET or UPDATE `/userLists/alice` with `updatedAt: Timestamp('2020-01-01')` instead of `request.time`.
11. **Oversized `watchedIds` array / bad element type**: SET `/userLists/alice` with 212 elements or `watchedIds: ['not-an-int']`.
12. **ID poisoning & oversized `displayName`**: SET `/userLists/bad$id` or `displayName` of 101+ characters.
