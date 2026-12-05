# Security Specification — KhataChallan Multi-Tenant SaaS

## 1. Data Invariants
1. **Tenant Isolation**: Every customer, challan, ledger entry, member, and activity log belongs strictly to `/businesses/{businessId}` and can only be accessed by active members of that exact business or the verified Super Admin (`motovlogershinestunt@gmail.com`).
2. **Master Gate Enforcement**: Access to any subcollection under `/businesses/{businessId}` requires the parent business document to exist and have `status == 'active'` (with Super Admin and Business Owner overrides for management/recovery). Revoking a member's `active` flag or suspending a business immediately blocks staff writes.
3. **No Self-Escalation**: Users cannot set `role: 'super_admin'` on `/users/{uid}` or promote themselves to `business_admin` inside `/businesses/{businessId}/members/{uid}`.
4. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
5. **Immutable Audit & Creation Fields**: `createdAt`, `createdByUid`, `businessId`, `ownerUid`, and `activityLogs` records are immutable after creation; timestamps strictly equal `request.time`.
6. **Bounded Arrays & Strings**: Every string has `.size() <= MAX` and arrays (`items <= 50`, `extraPayments <= 20`) are strictly bounded and validated.
7. **PII Isolation**: `/users/{uid}` and `/staffInvites/{inviteId}` restrict reads strictly to the owner, matching verified invitee email, business admin, or Super Admin.
8. **Challan Terminal State**: Cancelled challans (`status == 'cancelled'`) cannot be modified by non-admins.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Super Admin Escalation**: Regular user writes `{ role: "super_admin" }` to `/users/{theirUid}`. -> `PERMISSION_DENIED`.
2. **Cross-Tenant Read**: Member of Business A reads `/businesses/businessB/challans/ch1`. -> `PERMISSION_DENIED`.
3. **Cross-Tenant List Scraping**: Authenticated non-member lists `/businesses` or `/staffInvites` without ownership/email match. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Business admin creates a challan with extra ghost key `isVerified: true`. -> `PERMISSION_DENIED`.
5. **Email Spoofing**: Unverified token (`email_verified: false`) with Super Admin email attempts write on `/businesses`. -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Write to `/businesses/{150-char-invalid-id!@#}` or invalid `challanId`. -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Client sends backdated `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`.
8. **Suspended Tenant Write**: Staff of a `suspended` business attempts to create a challan. -> `PERMISSION_DENIED`.
9. **Unauthorized Staff Deletion**: Staff without `canDeleteChallan: true` attempts `delete` on a challan. -> `PERMISSION_DENIED`.
10. **Activity Log Tampering**: Staff or Business Admin attempts `update` or `delete` on `/businesses/{id}/activityLogs/{logId}`. -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Business Admin updates `challan.items` to a non-list or oversized list (`> 50` items) or oversized string (`> 300` chars). -> `PERMISSION_DENIED`.
12. **Terminal State Mutation**: Staff updates a `cancelled` challan back to `active`. -> `PERMISSION_DENIED`.
