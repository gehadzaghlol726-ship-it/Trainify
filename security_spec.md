# Trainify Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **WhatsApp Link Isolation:** `course_private/{courseId}` holds `whatsappGroupLink` and MUST NEVER be readable by unauthenticated visitors, pending/rejected applicants, or students enrolled in other courses. Only `admin`, `support`, or a verified student with `enrollments/{uid}_{courseId}.status == 'approved'` can `get` it.
2. **Admin & Internal Isolation:** `tasks/{taskId}` and `evaluations/{evaluationId}` are strictly isolated from students. Only committee staff (`admin`, `instructor`, `support`, `hse`) can access `tasks`, and only `admin` can access `evaluations`.
3. **PII Isolation (`users/{uid}`):** User emails and WhatsApp numbers are readable only by the document owner (`uid == request.auth.uid`), `admin`, or `support`. No blanket `isSignedIn()` list or get is allowed.
4. **No Self-Assigned Privileges:** Users creating their own `/users/{uid}` document MUST only specify `role == 'student'`, and cannot escalate `role` or `isActive` on update.
5. **Enrollment Integrity & State Machine:** Students may only create an enrollment under their own verified UID with `status == 'pending'` for an existing course (`exists(/databases/$(database)/documents/courses/$(courseId))`), and cannot self-approve (`pending -> approved`) or modify `reviewedByUid`. Once `approved` or `rejected` (terminal review states), only `admin` may modify the record.
6. **Temporal Integrity & Path Hardening:** Every `create` requires `createdAt == request.time` (and `updatedAt == request.time` where applicable), every `update` preserves immutable IDs/owners/timestamps and validates `updatedAt == request.time`, and every single-document path ID passes `isValidId()` (`^[a-zA-Z0-9_-]+$`, max 128/260 chars).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Self-Escalation:** Student creates `/users/{uid}` with `{ role: "admin" }` -> **DENIED**.
2. **Shadow Field Injection:** Student creates `/enrollments/{uid}_frontend` with extra `{ isApprovedByHack: true }` -> **DENIED** (`keys().hasOnly(...)`).
3. **Unverified Email Bypass:** User with `email_verified: false` attempts to create `/enrollments/{uid}_frontend` -> **DENIED**.
4. **WhatsApp Link Leak (Pending Student):** Student with `enrollments/{uid}_frontend.status == 'pending'` attempts `get /course_private/frontend` -> **DENIED**.
5. **Student Self-Approval:** Student attempts `update /enrollments/{uid}_frontend` changing `{ status: 'approved' }` -> **DENIED**.
6. **Cross-Student PII Read:** Student A attempts `get /users/studentB` or `list /users` -> **DENIED**.
7. **Student Reading Internal Tasks:** Student attempts `get /tasks/task1` or `list /tasks` -> **DENIED**.
8. **Student Reading Evaluations:** Student or Instructor attempts `get /evaluations/eval1` -> **DENIED**.
9. **Orphaned Enrollment:** Student creates `/enrollments/{uid}_nonexistent` where course does not exist -> **DENIED** (`exists(...)` check).
10. **Fake Timestamp Injection:** Client submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> **DENIED**.
11. **Oversized ID Poisoning:** Attacker requests `/courses/${'a'.repeat(500)}` or `/enrollments/bad$id` -> **DENIED** (`isValidId()`).
12. **Terminal State Mutation:** Student tries to overwrite an already `rejected` enrollment back to `pending` -> **DENIED**.
