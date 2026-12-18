# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Default-Deny Catch-All**: No read or write is allowed on any Firestore path unless explicitly granted.
2. **PII Isolation (Leads)**: Prospective client leads (`/leads/{leadId}`) contain mobile numbers and business details. Public visitors may ONLY `create` a lead with `status == 'new'`, `consentGiven == true`, valid 10–15 digit phone format, and server timestamps (`request.time`). Public visitors can NEVER `get`, `list`, `update`, or `delete` leads.
3. **Admin RBAC Verification**: Admin privileges require `request.auth != null`, `request.auth.token.email_verified == true`, and either membership in `/admins/{uid}` or a verified bootstrapped owner email (`yadavankush58347@gmail.com` or `ay9480122@gmail.com`).
4. **Chatbot Config Integrity**: Public visitors can read `/settings/chatbot` and `/faqs/{faqId}` to render the widget and verified knowledge, but only verified admins can write or delete them.
5. **Append-Only Chat Logs**: Public visitors can append a validated `/chat_logs/{logId}` entry with strict size caps (`userMessage <= 600`, `assistantReply <= 2000`, `createdAt == request.time`), and can NEVER read, list, update, or delete any chat logs.
6. **Immutability & Anti-Update-Gap**: Lead `createdAt` and `source` are immutable after creation. Admin updates to `/leads/{leadId}` are restricted to allowed fields (`status`, `notes`, `updatedAt`) and validated by `isValidLeadUpdate()`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Lead Read/List**: Anonymous `list` or `get` on `/leads` -> `PERMISSION_DENIED`.
2. **Non-Admin Lead Read/Update**: Signed-in non-admin user attempts `get` or `update` on `/leads/{id}` -> `PERMISSION_DENIED`.
3. **Unverified Email Admin Spoof**: Token with admin email string but `email_verified: false` -> `PERMISSION_DENIED`.
4. **Lead Without Consent**: Create `/leads/{id}` with `consentGiven: false` -> `PERMISSION_DENIED`.
5. **Lead Status Bypass on Create**: Create `/leads/{id}` with `status: "converted"` instead of `"new"` -> `PERMISSION_DENIED`.
6. **Lead Shadow / Ghost Field Injection**: Create `/leads/{id}` containing extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Invalid Phone Format**: Create `/leads/{id}` with `phone: "abc123"` -> `PERMISSION_DENIED`.
8. **Resource Exhaustion / 1MB String**: Create `/leads/{id}` with `requirements` > 1000 chars or `leadId` > 128 chars -> `PERMISSION_DENIED`.
9. **Fake Timestamp Forgery**: Create `/leads/{id}` with client-chosen `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Public Chatbot Config Tampering**: Non-admin attempts `update` on `/settings/chatbot` -> `PERMISSION_DENIED`.
11. **Public Chat Log Scraping**: Non-admin attempts `list` or `get` on `/chat_logs` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Non-admin attempts `create` on `/admins/{uid}` -> `PERMISSION_DENIED`.
