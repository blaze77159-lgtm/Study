# EDU MASTER — Security Specification

## 1. Data Invariants
1. **Admin Authority**: Administrator privileges are verified exclusively via `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` OR verified bootstrap email `khedangorai70@gmail.com` (`request.auth.token.email_verified == true`). Client-submitted `role` fields can never escalate privileges.
2. **PII Isolation**: User profile documents (`users/{userId}`) containing email and phone are readable and writable solely by the owning user or an administrator.
3. **Free vs Paid Enrollment**: Students can self-create an enrollment (`enrollments/{courseId}_{uid}`) only when the referenced course exists, is `published`, and has `price == 0`. Paid and manual enrollments require `isAdmin()`.
4. **Exam Integrity**: Question prompts (`tests/{testId}/questions/{questionId}`) never contain answer keys. Correct answers live in `tests/{testId}/answerKeys/{questionId}` and are readable only by `isAdmin()` or after the student's `testAttempts/{testId}_{uid}` exists with `status == 'submitted'`.
5. **Terminal Exam Submission**: Once `testAttempts/{attemptId}.status` is `'submitted'`, students cannot modify or delete the attempt.
6. **Temporal Integrity**: Creation and update timestamps must equal `request.time`.
7. **Empty-Safe Validation**: All string, array, and ID lengths are strictly bounded; shadow/unknown keys are rejected via `hasOnly()`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Role Escalation**: Student registers at `users/{uid}` with `{"role": "admin", "status": "active"}` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Student updates `users/{uid}` with `{"displayName": "A", "isVerified": true}` -> `PERMISSION_DENIED`.
3. **Cross-User PII Read**: Student A runs `get(/users/studentB)` -> `PERMISSION_DENIED`.
4. **Unverified Admin Email Spoof**: Caller with `email: "khedangorai70@gmail.com"` and `email_verified: false` attempts to list `users` -> `PERMISSION_DENIED`.
5. **Free Self-Enroll on Paid Course**: Student creates `enrollments/{paidCourseId}_{uid}` with `{"source": "free", "amountPaid": 0}` -> `PERMISSION_DENIED`.
6. **Answer Key Peek**: Student reads `tests/{testId}/answerKeys/{qId}` before submitting attempt -> `PERMISSION_DENIED`.
7. **Post-Submit Answer Tamper**: Student updates `testAttempts/{testId}_{uid}` after `status == 'submitted'` -> `PERMISSION_DENIED`.
8. **Course Creation by Student**: Student creates `courses/hack1` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Caller writes to `courses/` with 200-char or symbol-injected ID -> `PERMISSION_DENIED`.
10. **Blanket User List**: Student lists `/users` without admin rights -> `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Student creates `personalNotes/n1` with backdated `createdAt` -> `PERMISSION_DENIED`.
12. **Payment Spoof**: Student creates `payments/p1` with `{"status": "paid", "amount": 0}` -> `PERMISSION_DENIED`.
