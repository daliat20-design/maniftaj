# Security Specification — מה נפתח? (בין לבין)

## Data Invariants
1. Public visitors can read `/sessions/{sessionId}` metadata and counts, and can never list or read `/registrations` or `/admins`.
2. A registration in `/registrations/{registrationId}` must have `registrationId == sessionId + '_' + normalizedPhone` and must be created atomically alongside `/phone_locks/{registrationId}` and a +1 increment to `registeredCount` (if below quota) or `waitlistCount` (if full) on `/sessions/{sessionId}`.
3. Public registration creation cannot set `paidAmount != 0`, cannot set `paymentStatus == 'שולם'`, cannot inject ghost fields, and must use server `request.time` for `createdAt`.
4. `/phone_locks` cannot be listed (`allow list: if false`) and cannot be updated (`allow update: if false`).
5. Only verified admins (`daliat20@gmail.com` or verified emails present in `/admins/{email}`) can read, list, update, or delete `/registrations`, manage `/admins`, or edit session configuration fields (`dateLabel`, `timeLabel`, `location`, `priceNis`, `quota`, `payboxUrl`).

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Public `list` on `/registrations` -> DENIED.
2. Public `get` on `/registrations/age_45_60_0501234567` -> DENIED.
3. Public `list` on `/phone_locks` -> DENIED.
4. Public `create` on `/registrations` with `paidAmount: 50` or `paymentStatus: 'שולם'` -> DENIED.
5. Public `create` on `/registrations` with ghost field `isAdmin: true` -> DENIED.
6. Public `create` on `/registrations` with spoofed `createdAt` not matching `request.time` -> DENIED.
7. Public `create` on `/registrations` without matching atomic counter increment on `/sessions/{sessionId}` -> DENIED.
8. Public `update` on `/sessions/age_45_60` changing `payboxUrl` or `priceNis` -> DENIED.
9. Unauthenticated or non-admin `create` on `/admins/attacker@example.com` -> DENIED.
10. Unverified email spoofing (`email: 'daliat20@gmail.com'`, `email_verified: false`) reading `/registrations` -> DENIED.
11. Oversized string (> maxLength) in `firstName` or document ID > 128 chars -> DENIED.
12. Public `delete` on `/registrations/{id}` or `/phone_locks/{id}` -> DENIED.
