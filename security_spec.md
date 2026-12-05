# Security Specification — Rumah Aksara Firestore Rules

## 1. Data Invariants
1. Public `members` documents never store `phone` or `email` PII; private contact details reside strictly in `members_private`, readable and writable only by verified administrators.
2. Any `membership_updates` submission created by a signed-in verified user must have `submitterUid == request.auth.uid`, initial `verificationStatus == 'Menunggu verifikasi'`, and `createdAt == request.time`.
3. Terminal statuses (`Disetujui`, `Ditolak`) on `membership_updates` cannot be modified by non-admin users.
4. `activity_logs` are append-only by admins and cannot be modified or deleted.
5. All document IDs match `^[a-zA-Z0-9_-]+$` and max 128 chars; all strings enforce `.size()` bounds.
6. Only verified-email users (`request.auth.token.email_verified == true`) can perform authenticated writes.
7. List queries on PII or user-owned collections (`members_private`, `membership_updates`, `contact_messages`, `activity_logs`) strictly enforce `resource.data` ownership or `isAdmin()` without relying on client filtering.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/members/mem_1`.
2. Verified user creating `/membership_updates/upd_1` with `submitterUid` set to another UID.
3. Verified user creating `/membership_updates/upd_1` with `verificationStatus: "Disetujui"` (state shortcut).
4. Verified user adding shadow field `isAdminApproved: true` on `/membership_updates/upd_1`.
5. Unverified email user (`email_verified: false`) claiming admin email to read `/members_private/mem_1`.
6. Non-admin reading `/members_private/mem_1`.
7. Non-admin listing `/membership_updates` without `submitterUid == request.auth.uid` filter.
8. Non-admin reading `/organization_content/draft_1` with `publicationStatus: "draft"`.
9. Oversized document ID (`> 128` chars) in `create /membership_updates/{id}`.
10. Oversized `message` string (`> 3000` chars) in `create /contact_messages/{id}`.
11. Client-forged `createdAt` timestamp not equal to `request.time`.
12. Modifying or deleting an existing `/activity_logs/{id}` entry.
