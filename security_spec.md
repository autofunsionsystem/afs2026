# ClientFinder — Security Specification & Data Invariants

## 1. Data Invariants
1. **Default Deny**: Every Firestore path is denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Identity for Mutations**: Creating, updating, or deleting `customerCompanies` requires an authenticated Firebase user with `request.auth.token.email_verified == true`.
3. **Row-Level Isolation**: Every `customerCompanies` document has an immutable `ownerId` matching the creator's UID (`request.auth.uid`). Only the creator or an admin (`22153083@st.hcmuaf.edu.vn` with verified email or present in `/admins/{uid}`) may read (`get`/`list`), update, or delete the document.
4. **No Self-Assigned Privileges**: Users cannot write to `/admins/{userId}` or attach arbitrary role fields (`role`, `isAdmin`, `permissions`) to `/users/{userId}` or `/customerCompanies/{companyId}`.
5. **Immutable Audit Fields**: `ownerId`, `ownerEmail`, and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Strict Schema & Bounds**: All strings have explicit `.size()` bounds; `company_name` is required (`1..200` chars); coordinates are either `null` or valid WGS-84 numbers (`latitude` in `[-90, 90]`, `longitude` in `[-180, 180]`); all document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars.
7. **Server Geocoding Auth**: Express endpoints `/api/geocode` and `/api/geocode-batch` verify Firebase ID tokens (`Authorization: Bearer <token>`) using `firebase-admin` `verifyIdToken` before forwarding sanitized address queries strictly to `https://nominatim.openstreetmap.org/search`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read** of `/customerCompanies` → `PERMISSION_DENIED`.
2. **Cross-user get** of another user's `/customerCompanies/{id}` by a non-admin → `PERMISSION_DENIED`.
3. **Unscoped list** without `where('ownerId', '==', uid)` by a non-admin → `PERMISSION_DENIED`.
4. **Identity spoofing on create**: setting `ownerId` to another user's UID → `PERMISSION_DENIED`.
5. **Email spoofing on admin check**: token email matches admin email but `email_verified == false` → `PERMISSION_DENIED`.
6. **Shadow field injection on create**: adding `isVerified: true` or `role: "admin"` → `PERMISSION_DENIED`.
7. **Shadow field injection on update**: updating `company_name` together with `isAdmin: true` → `PERMISSION_DENIED`.
8. **Value poisoning**: setting `company_name` to empty string, >200 chars, or a number/object → `PERMISSION_DENIED`.
9. **Coordinate poisoning**: setting `latitude: 999` or `longitude: "106.7"` → `PERMISSION_DENIED`.
10. **Immutable field hijack**: modifying `ownerId`, `ownerEmail`, or `createdAt` during update → `PERMISSION_DENIED`.
11. **Fake client timestamp**: submitting a past/future `Date` for `createdAt` or `updatedAt` instead of `request.time` → `PERMISSION_DENIED`.
12. **Privilege escalation**: creating or writing `/admins/{uid}` from the client SDK → `PERMISSION_DENIED`.
