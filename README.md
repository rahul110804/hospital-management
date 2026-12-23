# MediSync HMS

**MediSync Hospital Management System** — a full-stack healthcare platform built with React + Express + Prisma + PostgreSQL (Supabase). Features role-based access for admins, doctors, and patients; cookie-based authentication with rotating refresh tokens; mandatory MFA/TOTP for clinical staff; email verification; handwritten prescription scanning via Cloudflare AI vision; appointment scheduling; billing/invoicing; and comprehensive audit logging.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture Overview](#architecture-overview)
- [Database Schema](#database-schema)
- [Authentication & Security](#authentication--security)
  - [Session Management](#session-management)
  - [MFA / TOTP (Admin & Doctor)](#mfa--totp-admin--doctor)
  - [Email Verification](#email-verification)
  - [Password Reset & Change Password](#password-reset--change-password)
- [Role-Based Access Control](#role-based-access-control)
- [Core Features](#core-features)
  - [Patient Management](#patient-management)
  - [Doctor Management](#doctor-management)
  - [Appointment Scheduling](#appointment-scheduling)
  - [Prescription Management](#prescription-management)
  - [Handwritten Prescription Scanning (OCR)](#handwritten-prescription-scanning-ocr)
  - [Billing & Invoicing](#billing--invoicing)
  - [Audit Logging](#audit-logging)
- [API Endpoints](#api-endpoints)
- [Frontend Pages & Routes](#frontend-pages--routes)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
- [Development Scripts](#development-scripts)
- [Project Structure](#project-structure)

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 19, Vite 6, React Router 7, TailwindCSS 4 |
| **Backend** | Express 5, Node.js 20+ |
| **Database** | PostgreSQL (Supabase), Prisma ORM |
| **Auth** | Cookie-based sessions, JWT access tokens, rotating refresh tokens, bcrypt (cost 12) |
| **MFA/TOTP** | `otplib` (RFC 6238), `qrcode` for QR generation |
| **Email** | Nodemailer (SMTP), HTML + text templates |
| **AI/OCR** | Cloudflare Workers AI (`@cf/meta/llama-3.2-11b-vision-instruct`) |
| **Validation** | Zod schemas on both client & server |
| **Security** | Helmet, CORS, express-rate-limit, audit logging, password strength validation, account lockout |
| **UI Components** | Custom accessible components (Button, Input, Select, Modal, Table, Toast via react-hot-toast) |
| **Icons** | Lucide React |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                           Client (React + Vite)                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌───────────┐  │
│  │   Admin     │  │  Doctor     │  │  Patient    │  │   Auth    │  │
│  │   Shell     │  │   Shell     │  │   Shell     │  │  Pages    │  │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └─────┬─────┘  │
│         │                │                │                │        │
│         └────────────────┼────────────────┼────────────────┘        │
│                          ▼                ▼                         │
│                   ┌─────────────────────────────────┐              │
│                   │      AuthContext (state)        │              │
│                   │  login, register, logout, mfa,  │              │
│                   │  changePassword, verifyEmail,   │              │
│                   │  sendVerification, resend...    │              │
│                   └──────────────┬──────────────────┘              │
│                                  │                                 │
│                    API calls (axios + cookie jar)                  │
└──────────────────────────────┼─────────────────────────────────────┘
                               │ HTTPS (cookies: HttpOnly, Secure, SameSite=Lax)
                               ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          Server (Express 5)                          │
│  ┌────────────┐ ┌──────────┐ ┌─────────┐ ┌────────┐ ┌───────────┐  │
│  │   Auth     │ │   MFA    │ │  Scan   │ │ Change │ │  Email    │  │
│  │ Controller │ │Controller│ │Controller│ │Password│ │Verification│ │
│  └─────┬──────┘ └────┬─────┘ └────┬────┘ └────┬───┘ └─────┬─────┘  │
│        │             │            │           │            │        │
│  ┌─────┴─────────────┴────────────┴───────────┴────────────┴────┐  │
│  │                    Middleware Layer                             │  │
│  │  cookieParser • helmet • cors • rateLimit • auditLog • auth    │  │
│  └────────────────────────────┬──────────────────────────────────┘  │
│                               │                                     │
│  ┌────────────────────────────┴──────────────────────────────────┐  │
│  │                    Prisma ORM → PostgreSQL (Supabase)          │  │
│  │  User, Session, Patient, Doctor, Appointment, Prescription,   │  │
│  │  PrescriptionScan, PrescriptionScanItem, RxAccuracy, Invoice, │  │
│  │  AuditLog, MfaBackupCode, EmailVerificationToken,             │  │
│  │  PasswordResetToken, RefreshToken                             │  │
│  └────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### Enums

```prisma
enum Role { admin, doctor, patient }
enum UserStatus { active, suspended, pending_verification }
enum AppointmentStatus { booked, completed, cancelled, no_show }
enum RxStatus { draft, verified, cancelled }
enum ScanStatus { draft, verified, failed }
enum InvoiceStatus { draft, issued, paid, voided, overdue }
enum PaymentMethod { cash, card, upi, insurance, other }
enum AuditAction {
  user_login, user_logout, user_register, user_failed_login,
  mfa_setup, mfa_verify, mfa_disable, mfa_backup_used,
  password_change, password_reset_request, password_reset_complete,
  email_verification_sent, email_verification_complete, email_verification_resend,
  admin_user_create, admin_user_update, admin_user_delete, admin_user_suspend,
  admin_role_change, admin_doctor_approve,
  patient_create, patient_update, patient_delete,
  doctor_create, doctor_update, doctor_delete, doctor_approve,
  appointment_create, appointment_update, appointment_cancel,
  prescription_create, prescription_update, prescription_delete,
  prescription_scan, prescription_scan_review,
  invoice_create, invoice_update, invoice_payment, invoice_void
}
```

### Core Models

| Model | Key Fields | Relations |
|-------|------------|-----------|
| **User** | id, email, passwordHash, name, phone, role, status, mfaEnabled, mfaSecret, mfaBackupCodesCount, emailVerified, emailVerifiedAt, passwordChangedAt, lastLoginAt, failedLoginAttempts, lockedUntil, createdAt, updatedAt | sessions[], patient?, doctor?, auditLogs[], mfaBackupCodes[], emailVerificationTokens[], passwordResetTokens[], refreshTokens[] |
| **Session** | id, userId, userAgent, ip, expiresAt, revokedAt, createdAt | user |
| **Patient** | id, userId (unique), dob, gender, bloodGroup, allergies, chronicConditions, emergencyContact, address, deletedAt | user, appointments[], prescriptions[], invoices[] |
| **Doctor** | id, userId (unique), specialization, licenseNumber, licenseExpiry, consultationFee, experienceYears, bio, qualification, clinicAddress, availableDays (Json), availableHours (Json), isApproved, approvedAt, approvedById, deletedAt | user, appointments[], prescriptions[], approvedBy |
| **Appointment** | id, patientId, doctorId, scheduledAt, durationMin, status, reason, notes, createdAt, updatedAt | patient, doctor |
| **Prescription** | id, patientId, doctorId, appointmentId?, diagnosis, notes, status, source (manual/ocr), verifiedByUserId?, verifiedAt?, imageUrl?, createdAt, updatedAt | patient, doctor, appointment?, items[], scans[] |
| **PrescriptionItem** | id, prescriptionId, name, dosage, frequency, duration, notes, ocrConfidence?, position | prescription |
| **PrescriptionScan** | id, prescriptionId, status, imageUrl?, provider, model, rawAiOutput?, patientNameMatch?, confidenceScore?, expiresAt | prescription, items[], accuracy? |
| **PrescriptionScanItem** | id, scanId, name, dosage, frequency, duration, notes, ocrConfidence?, position, needsReview, userConfirmed, editedByUser, originalName? | scan |
| **RxAccuracy** | id, scanId (unique), editedCount, addedCount, removedCount, matchRate | scan |
| **Invoice** | id, patientId, doctorId?, appointmentId?, amount, tax, discount, status, paymentMethod?, paymentRef?, issuedAt, dueAt, paidAt, notes, createdAt, updatedAt | patient, doctor?, appointment? |
| **AuditLog** | id, userId?, action, entity, entityId, metadata (Json), ip?, userAgent?, createdAt | user? |
| **MfaBackupCode** | id, userId, codeHash, usedAt?, createdAt | user |
| **EmailVerificationToken** | id, userId, tokenHash, expiresAt, usedAt?, createdAt | user |
| **PasswordResetToken** | id, userId, tokenHash, expiresAt, usedAt?, createdAt | user |
| **RefreshToken** | id, userId, tokenHash, expiresAt, revokedAt?, createdAt | user |

---

## Authentication & Security

### Session Management

- **Access Token**: Short-lived JWT (15 min) stored in memory on client, sent via `Authorization: Bearer` header
- **Refresh Token**: Long-lived (7 days), HttpOnly cookie, rotating (new token issued on each use, old revoked)
- **Session Record**: Server-side `Session` table tracks userAgent, IP, expiry, revocation
- **Logout**: Revokes current session + clears cookies; "Logout everywhere" revokes all sessions for user

**Cookies:**
```javascript
// Access token cookie (short-lived, for middleware convenience)
res.cookie('access_token', token, {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  maxAge: 15 * 60 * 1000 // 15 min
});

// Refresh token cookie (rotating)
res.cookie('refresh_token', token, {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
});
```

### MFA / TOTP (Admin & Doctor)

**Mandatory for:** `admin`, `doctor` roles  
**Optional for:** `patient` role

#### Setup Flow (First-time)
1. **GET `/api/mfa/setup`** → Returns `{ secret, otpauthUrl, qrCodeDataUrl, backupCodes[] }`
   - Generates 32-char base32 secret
   - Creates otpauth:// URI for authenticator apps
   - Generates QR code (PNG data URL)
   - **Does not enable MFA yet** — user must verify a code first

2. **POST `/api/mfa/verify`** with `{ code }` or `{ backupCode }`
   - Validates TOTP code (window ±1 step = 30s)
   - Or validates backup code (consumes it, marks used)
   - On success: enables MFA, stores secret, creates 10 backup codes (8-char hex, bcrypt hashed)
   - Returns `{ enabled: true, backupCodes[] }` (plaintext shown **once**)

#### Login Flow (MFA Required)
1. **POST `/api/auth/login`** with email/password
   - If user has MFA enabled & role ∈ {admin, doctor}: returns `{ mfaRequired: true, user: {...} }` (no tokens yet)
   - Otherwise: issues access + refresh tokens normally

2. **POST `/api/mfa/verify-login`** with `{ code }` or `{ backupCode }`
   - Validates code against user's stored secret
   - On success: issues access + refresh tokens, creates session record

#### Management (Authenticated User)
- **GET `/api/mfa/status`** → `{ enabled, backupCodesRemaining, lastUsedAt }`
- **POST `/api/mfa/disable`** with `{ password, code }` or `{ password, backupCode }`
  - Requires current password + valid TOTP/backup code
  - Clears secret, deletes all backup codes
- **POST `/api/mfa/backup-codes`** with `{ password }`
  - Generates 10 new backup codes, invalidates old ones
  - Returns new codes **once**

#### Security Details
- **TOTP**: RFC 6238, SHA-1, 30-second step, 6 digits, window ±1
- **Backup Codes**: 10 × 8-char hex, bcrypt(cost=10), single-use, consumed on use
- **Secret Storage**: Base32 in `User.mfaSecret` (not encrypted at rest — protect DB)
- **Rate Limiting**: 5 attempts per 15 min per IP on verify endpoints

### Email Verification

**Triggered at:** User registration (patient self-register)  
**Token TTL:** 15 minutes  
**Rate Limit:** 1 request per 60 seconds per user (cooldown)

#### Flow
1. **Register** → Creates user with `status: pending_verification`, `emailVerified: false`
2. **POST `/api/auth/email/send`** → Creates `EmailVerificationToken`, sends HTML email with link: `https://app.com/verify-email#token=<token>`
3. **User clicks link** → Frontend `VerifyEmail` page reads token from `window.location.hash`
4. **POST `/api/auth/email/verify`** with `{ token }`
   - Validates token hash, checks expiry
   - Marks `emailVerified: true`, `emailVerifiedAt: now`, `status: active`
   - Deletes token, logs audit
4. **Resend**: **POST `/api/auth/email/resend`** (respects 60s cooldown)

#### Email Templates
- **Verification**: Branded HTML + plain text, includes expiry notice, support contact
- **Password Reset**: Similar structure, 15-min TTL link
- **Password Changed**: Notification email (no link), sent after successful change
- **MFA Enabled/Disabled**: Notification emails

### Password Reset & Change Password

#### Forgot Password (Email-based Reset)
1. **POST `/api/auth/forgot-password`** with `{ email }`
   - Creates `PasswordResetToken` (15-min TTL), sends reset email
   - Always returns success (no user enumeration)
2. **POST `/api/auth/reset-password`** with `{ token, password, confirmPassword }`
   - Validates token, checks password strength
   - Updates `passwordHash`, `passwordChangedAt`, revokes **all sessions**, deletes token
   - Clears cookies, sends "password changed" notification email

#### Change Password (Authenticated)
**Page:** `/settings/change-password`  
**POST `/api/auth/change-password`** with `{ currentPassword, newPassword, confirmPassword }`
- Validates current password against bcrypt hash
- Enforces new password ≠ current password
- Enforces strength: 8+ chars, uppercase, lowercase, number, special char
- Updates `passwordHash`, `passwordChangedAt`, revokes **all sessions**
- Clears cookies, sends notification email, redirects to login

#### Password Strength Validation (Client & Server)
```javascript
// Regex: 8+ chars, at least 1 upper, 1 lower, 1 number, 1 special
/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{}|;':",./<>?]).{8,}$/
```

---

## Role-Based Access Control

| Feature | Admin | Doctor | Patient |
|---------|-------|--------|---------|
| **Dashboard** | System stats, user management | My appointments, patients, prescriptions | My appointments, prescriptions, invoices |
| **User Management** | Create/update/delete/suspend any user, role changes | — | — |
| **Doctor Approval** | Approve/reject doctor registrations | — | — |
| **Patient Management** | Full CRUD | View assigned patients only | Own profile only |
| **Appointments** | View all | Create (for patients), update own, view own | Book, view own, cancel own |
| **Prescriptions** | View all | Create (manual + scan), review scans, view own | View own (verified only) |
| **Prescription Scan (OCR)** | — | **Full access** (scan → review → verify) | — |
| **Billing/Invoices** | Full CRUD | View own patients' invoices | View own, pay |
| **Audit Logs** | View all, filter | — | — |
| **Settings** | Change password, MFA setup | Change password, MFA setup | Change password |
| **MFA** | **Mandatory** | **Mandatory** | Optional |

### Route Protection (Frontend)
```jsx
// App.jsx - role-based shells
<Route path="/admin/*" element={<AdminShell />}>
<Route path="/doctor/*" element={<DoctorShell />}>
<Route path="/patient/*" element={<PatientShell />}>
```

### Middleware (Backend)
```javascript
// requireAuth - validates access token, attaches req.user
// requireRole('admin', 'doctor') - checks req.user.role
// requireDoctorProfile - loads Doctor profile, attaches req.doctor
```

---

## Core Features

### Patient Management
- **Admin**: Full CRUD, search, filter by status, pagination
- **Doctor**: List assigned patients (via appointments), view details
- **Patient**: View/edit own profile (name, phone, DOB, gender, blood group, allergies, conditions, emergency contact, address)

### Doctor Management
- **Admin**: Create doctor profiles, approve/reject registrations, update details, suspend
- **Doctor**: View own profile, update availability (days/hours as JSON), bio, qualification, clinic address
- **Availability**: Stored as JSON arrays — `availableDays: ["mon","wed","fri"]`, `availableHours: {"start":"09:00","end":"17:00"}`

### Appointment Scheduling
- **Patient**: Book with available doctors (sees doctor's availability), cancel own
- **Doctor**: View upcoming/past appointments, mark completed/no-show, add notes
- **Admin**: View all, filter by status/doctor/patient/date range
- **Status Flow**: `booked` → `completed` | `cancelled` | `no_show`
- **Conflict Prevention**: Server-side validation prevents double-booking

### Prescription Management
- **Manual Entry**: Doctor creates prescription with diagnosis, medicines (name, dosage, frequency, duration, notes), advice
- **OCR Scan**: Handwritten photo → AI reading → doctor review → verified prescription
- **Status**: `draft` → `verified` | `cancelled`
- **Patient View**: Only `verified` prescriptions visible
- **Items**: Structured `PrescriptionItem` rows with position ordering

### Handwritten Prescription Scanning (OCR)

**Endpoint:** `POST /api/doctor/scan` (multipart: image + patientId)  
**Review:** `POST /api/doctor/scan/:scanId/review`  
**Model:** Cloudflare Workers AI `@cf/meta/llama-3.2-11b-vision-instruct`  
**Daily Limit:** 40 scans/doctor/day (configurable via `RX_SCAN_DAILY_LIMIT`)

#### Scan Flow
1. **Upload**: Doctor selects patient (must have appointment), uploads image (JPEG/PNG/WebP ≤8MB)
2. **Image Hardening**: Server strips EXIF, re-encodes, validates MIME
3. **AI Call**: Cloudflare vision model with structured JSON schema prompt
4. **Parsing**: Robust JSON extraction (handles fenced, trailing commas, Python-style dicts)
5. **Validation**: Zod schema coerces/clamps fields, caps confidence at 0.85
6. **Draft Creation** (single transaction):
   - `Prescription` (status: draft, source: ocr)
   - `PrescriptionScan` (status: draft, raw AI output stored)
   - `PrescriptionScanItem[]` (each medicine with `ocrConfidence`, `needsReview: confidence < 0.9`)
7. **Response**: Returns scan ID, AI reading, items with confidence flags

#### Review Flow (Doctor Verification)
1. **Frontend** displays: patient name comparison (AI vs actual), diagnosis, medicine table
2. **Low-confidence rows** (confidence < 0.9) highlighted, **must tick "Confirm"**
3. **Doctor** edits any field, confirms patient name, ticks all uncertain lines
4. **Submit Review** → Server validates:
   - Patient name confirmed
   - All `needsReview` items have `userConfirmed: true`
   - Diagnosis not placeholder
   - No duplicate lines
4. **Transaction** (atomic):
   - Marks `PrescriptionScan.status = verified`, stores `confidenceScore` (avg)
   - Updates `PrescriptionScanItem` (needsReview=false, userConfirmed=true, editedByUser flag)
   - **Replaces** `PrescriptionItem[]` with doctor's final version
   - Updates `Prescription` (status: verified, verifiedByUserId, verifiedAt, diagnosis, notes)
   - Creates/updates `RxAccuracy` (editedCount, addedCount, removedCount, matchRate%)
5. **Audit Log**: Full detail including accuracy metrics

#### Safety Features
- **Name Mismatch Detection**: Tokenizes names, filters titles (Mr/Mrs/Dr), flags zero overlap
- **Confidence Ceiling**: Model confidence capped at 0.85 → forces doctor review
- **Source of Truth**: Review reads from DB, never trusts client flags
- **Atomic Verification**: `updateMany(where: {status: 'draft'})` prevents double-verify
- **Accuracy Tracking**: `RxAccuracy` records edit/add/remove rates per scan
- **Expiry**: Scans auto-expire after 7 days (`expiresAt`)

### Billing & Invoicing
- **Invoice**: Patient, optional doctor/appointment, amount, tax, discount, status, payment method, reference
- **Status Flow**: `draft` → `issued` → `paid` | `voided` | `overdue`
- **Payment Methods**: cash, card, upi, insurance, other
- **Admin/Doctor**: Create, update, mark paid, void
- **Patient**: View own, see due/overdue

### Audit Logging
Every significant action writes an `AuditLog` entry:
- **Fields**: userId (nullable), action (enum), entity, entityId, metadata (JSON), ip, userAgent, createdAt
- **Coverage**: Auth (login, logout, register, failed login), MFA (setup, verify, disable, backup used), Password (change, reset), Email (sent, verified, resent), Admin (user/doctor CRUD, role change, approve), Patient/Doctor/Appointment/Prescription/Invoice CRUD, Scan (create, review)
- **Query**: Admin can filter by user, action, entity, date range

---

## API Endpoints

### Auth (`/api/auth`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/register` | Public | Register patient (sends verification email) |
| POST | `/login` | Public | Login (returns tokens or mfaRequired) |
| POST | `/refresh` | Public (cookie) | Rotate refresh token, issue new access token |
| POST | `/logout` | Required | Revoke current session, clear cookies |
| POST | `/logout-all` | Required | Revoke all sessions for user |
| GET | `/me` | Required | Current user profile |
| POST | `/forgot-password` | Public | Request password reset email |
| POST | `/reset-password` | Public | Reset password with token |
| POST | `/change-password` | Required | Change password (current + new) |
| POST | `/email/send` | Required | Send verification email |
| POST | `/email/verify` | Public | Verify email with token |
| POST | `/email/resend` | Required | Resend verification (60s cooldown) |

### MFA (`/api/mfa`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/setup` | Required (admin/doctor) | Generate secret, QR, backup codes |
| POST | `/verify` | Required | Verify code, enable MFA |
| POST | `/verify-login` | Public (after login) | Verify MFA at login, issue tokens |
| POST | `/disable` | Required | Disable MFA (password + code) |
| GET | `/status` | Required | MFA status + backup codes remaining |
| POST | `/backup-codes` | Required | Regenerate backup codes (password) |

### Admin (`/api/admin`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/users` | List users (paginated, filterable) |
| POST | `/users` | Create user (any role) |
| PATCH | `/users/:id` | Update user (role, status, etc.) |
| DELETE | `/users/:id` | Soft delete user |
| POST | `/users/:id/suspend` | Suspend/unsuspend |
| GET | `/doctors/pending` | List pending doctor approvals |
| POST | `/doctors/:id/approve` | Approve doctor |
| POST | `/doctors/:id/reject` | Reject doctor |
| GET | `/audit-logs` | Query audit logs (filters, pagination) |
| GET | `/stats` | Dashboard statistics |

### Doctor (`/api/doctor`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/patients` | My assigned patients |
| GET | `/appointments` | My appointments (filterable) |
| PATCH | `/appointments/:id` | Update status/notes |
| GET | `/prescriptions` | My prescriptions |
| POST | `/prescriptions` | Create manual prescription |
| POST | `/scan` | Scan prescription (multipart) |
| POST | `/scan/:scanId/review` | Review & verify scan |
| GET | `/profile` | My doctor profile |
| PATCH | `/profile` | Update profile/availability |

### Patient (`/api/patient`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/appointments` | My appointments |
| POST | `/appointments` | Book appointment |
| PATCH | `/appointments/:id/cancel` | Cancel own appointment |
| GET | `/prescriptions` | My verified prescriptions |
| GET | `/invoices` | My invoices |
| GET | `/profile` | My profile |
| PATCH | `/profile` | Update profile |

### Invoices (`/api/invoices`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | Admin/Doctor | List (filterable) |
| POST | `/` | Admin/Doctor | Create |
| GET | `/:id` | Admin/Doctor/Patient* | View (*own only) |
| PATCH | `/:id` | Admin/Doctor | Update |
| POST | `/:id/pay` | Admin/Doctor | Mark paid |
| POST | `/:id/void` | Admin | Void |

---

## Frontend Pages & Routes

### Auth Pages (Public)
| Route | Component | Description |
|-------|-----------|-------------|
| `/login` | `Login.jsx` | Email/password, "Forgot password" link, "Register" link |
| `/register` | `Register.jsx` | Patient registration (name, email, password, confirm, phone) |
| `/verify-email` | `VerifyEmail.jsx` | Reads token from URL hash, verifies, resend with 60s cooldown |
| `/mfa-verify` | `MFAVerify.jsx` | Login-time MFA (authenticator/backup codes), "Use backup code" toggle |
| `/forgot-password` | `ForgotPassword.jsx` | Email input for reset link |
| `/reset-password` | `ResetPassword.jsx` | Token from URL hash, new password + confirm, strength meter |

### Admin Shell (`/admin/*`)
| Route | Component | Description |
|-------|-----------|-------------|
| `/admin` | `AdminDashboard.jsx` | Stats cards, recent activity, quick actions |
| `/admin/users` | `UserManagement.jsx` | Table: search, filter role/status, paginate, CRUD modals |
| `/admin/doctors` | `DoctorManagement.jsx` | Pending approvals, approved list, approve/reject |
| `/admin/audit-logs` | `AuditLogs.jsx` | Filterable table (user, action, entity, date) |
| `/admin/settings` | `AdminSettings.jsx` | System settings placeholder |

### Doctor Shell (`/doctor/*`)
| Route | Component | Description |
|-------|-----------|-------------|
| `/doctor` | `DoctorDashboard.jsx` | Today's appointments, patient count, pending scans |
| `/doctor/appointments` | `Appointments.jsx` | Calendar/list view, status actions |
| `/doctor/patients` | `Patients.jsx` | Assigned patients, view details |
| `/doctor/prescriptions` | `Prescriptions.jsx` | List + create manual prescription |
| `/doctor/scan` | `ScanPrescription.jsx` | **OCR Flow**: upload → review → verify |
| `/doctor/profile` | `DoctorProfile.jsx` | Edit profile, availability (days/hours), bio |

### Patient Shell (`/patient/*`)
| Route | Component | Description |
|-------|-----------|-------------|
| `/patient` | `PatientDashboard.jsx` | Upcoming appointments, recent prescriptions, due invoices |
| `/patient/appointments` | `PatientAppointments.jsx` | Book new, view/cancel own |
| `/patient/prescriptions` | `PatientPrescriptions.jsx` | View verified prescriptions (read-only) |
| `/patient/invoices` | `PatientInvoices.jsx` | View invoices, payment status |
| `/patient/profile` | `PatientProfile.jsx` | Edit personal/medical info |

### Settings (Admin & Doctor)
| Route | Component | Description |
|-------|-----------|-------------|
| `/settings/change-password` | `ChangePassword.jsx` | Current/new/confirm, strength meter, show/hide toggles, logs out all sessions |
| `/settings/mfa-setup` | `MFASetup.jsx` | **If not enabled**: QR setup → verify → show backup codes. **If enabled**: status, disable, regenerate backup codes |

---

## Environment Variables

### Server (`.env` in `/server`)
```bash
# Database
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public"

# JWT
JWT_SECRET="your-256-bit-secret"
JWT_ACCESS_TTL="15m"
JWT_REFRESH_TTL="7d"

# Cookies
COOKIE_DOMAIN="localhost"  # or your domain
COOKIE_SECURE="true"       # false for local HTTP

# Email (Nodemailer SMTP)
SMTP_HOST="smtp.example.com"
SMTP_PORT="587"
SMTP_USER="noreply@example.com"
SMTP_PASS="your-smtp-password"
EMAIL_FROM="MediSync <noreply@example.com>"
APP_BASE_URL="http://localhost:5173"

# Cloudflare AI (Prescription Scanning)
CLOUDFLARE_ACCOUNT_ID="your-account-id"
CLOUDFLARE_API_KEY="your-api-token"
CLOUDFLARE_VISION_MODEL="@cf/meta/llama-3.2-11b-vision-instruct"
CLOUDFLARE_VISION_TIMEOUT="30000"  # ms

# Optional AI Tuning
CLOUDFLARE_JSON_MODE="on"           # off to disable JSON mode
CLOUDFLARE_MAX_CONFIDENCE="0.85"    # confidence ceiling
AI_DEBUG="true"                     # log raw AI output (dev only)

# Rate Limits
RX_SCAN_DAILY_LIMIT="40"            # scans per doctor per day

# Frontend URL (for CORS)
CLIENT_URL="http://localhost:5173"
```

### Client (`.env` in `/client`)
```bash
VITE_API_BASE_URL="http://localhost:4000/api"
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- PostgreSQL (local or Supabase)
- Cloudflare account with Workers AI enabled (for prescription scanning)
- SMTP server for emails

### Installation

```bash
# Clone
git clone <repo-url>
cd medisync-hms

# Server setup
cd server
cp .env.example .env   # edit with your values
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev            # starts on :4000

# Client setup (new terminal)
cd ../client
cp .env.example .env   # edit VITE_API_BASE_URL
npm install
npm run dev            # starts on :5173
```

### Database Seeding (Optional)
```bash
cd server
npx prisma db seed  # if seed script exists
```

### Production Build
```bash
# Server
cd server
npm run build   # if using TypeScript, else just start with node
npm start

# Client
cd client
npm run build   # outputs to dist/
# Serve dist/ with nginx, Vercel, Netlify, etc.
```

---

## Development Scripts

| Package | Script | Command |
|---------|--------|---------|
| **server** | `dev` | `nodemon src/index.js` |
| | `build` | `prisma generate && tsc` (if TS) |
| | `start` | `node dist/index.js` |
| | `prisma:studio` | `npx prisma studio` |
| | `prisma:migrate` | `npx prisma migrate dev` |
| | `db:push` | `npx prisma db push` |
| **client** | `dev` | `vite` |
| | `build` | `vite build` |
| | `preview` | `vite preview` |
| | `lint` | `eslint src --ext js,jsx` |

---

## Project Structure

```
medisync-hms/
├── client/                          # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── assets/                  # Static assets
│   │   ├── components/
│   │   │   ├── layout/              # DashboardLayout, shells
│   │   │   └── ui/                  # Reusable UI (Button, Input, Modal, Table, etc.)
│   │   ├── context/
│   │   │   └── AuthContext.jsx      # Complete auth state + methods
│   │   ├── hooks/                   # Custom hooks
│   │   ├── lib/
│   │   │   └── api.js               # Axios instance + interceptors
│   │   ├── pages/
│   │   │   ├── auth/                # Login, Register, VerifyEmail, MFAVerify, ForgotPassword, ResetPassword
│   │   │   ├── admin/               # Admin dashboard, users, doctors, audit, settings
│   │   │   ├── doctor/              # Doctor dashboard, appointments, patients, prescriptions, scan, profile
│   │   │   ├── patient/             # Patient dashboard, appointments, prescriptions, invoices, profile
│   │   │   └── settings/            # ChangePassword, MFASetup
│   │   ├── App.jsx                  # Routes + role-based shells
│   │   ├── main.jsx                 # Entry point
│   │   └── index.css                # Tailwind + global styles
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── tailwind.config.js
│
├── server/                          # Express + Prisma backend
│   ├── prisma/
│   │   └── schema.prisma            # Complete database schema
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js               # Validated env (zod)
│   │   │   └── prisma.js            # Prisma client singleton
│   │   ├── controllers/
│   │   │   ├── auth.controller.js   # Register, login, refresh, logout, me, forgot/reset/change password, email verification
│   │   │   ├── mfa.controller.js    # Setup, verify, disable, status, backup codes, verify-login
│   │   │   ├── changePassword.controller.js
│   │   │   ├── emailVerification.controller.js
│   │   │   ├── scan.controller.js   # OCR scan + review
│   │   │   ├── admin.controller.js
│   │   │   ├── doctor.controller.js
│   │   │   ├── patient.controller.js
│   │   │   └── invoice.controller.js
│   │   ├── middleware/
│   │   │   ├── auth.js              # requireAuth, requireRole, requireDoctorProfile
│   │   │   ├── audit.js             # Automatic audit logging
│   │   │   ├── rateLimit.js         # Express rate limiter
│   │   │   ├── upload.js            # Multer + image hardening (sharp)
│   │   │   └── validation.js        # Zod validation middleware
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── mfa.routes.js
│   │   │   ├── admin.routes.js
│   │   │   ├── doctor.routes.js
│   │   │   ├── patient.routes.js
│   │   │   └── invoice.routes.js
│   │   ├── services/
│   │   │   ├── mailer.js            # Nodemailer transport
│   │   │   ├── mailTemplates.js     # HTML + text email templates
│   │   │   └── cloudflareAi.js      # Prescription OCR (vision model)
│   │   ├── utils/
│   │   │   ├── http.js              # HttpError class
│   │   │   ├── audit.js             # audit() helper
│   │   │   ├── profiles.js          # doctorOf(), patientOf()
│   │   │   ├── validators.js        # firstError(), etc.
│   │   │   └── crypto.js            # token hashing, bcrypt wrappers
│   │   └── index.js                 # Express app entry
│   ├── package.json
│   └── .env.example
│
├── README.md                        # This file
└── CLAUDE.md                        # Agent instructions
```

---

## Key Implementation Details

### Prescription Scan Accuracy Metrics
The `RxAccuracy` model tracks AI vs Doctor agreement:
- **matchRate**: `% of original AI lines that survived unchanged` = `(originalCount - editedCount) / (originalCount + addedCount) × 100`
- **editedCount**: AI lines the doctor modified
- **addedCount**: New lines doctor added
- **removedCount**: AI lines doctor deleted

### Image Hardening (Security)
All uploaded images processed via `sharp`:
- Strip EXIF/metadata
- Re-encode to PNG (lossless) or JPEG (quality 90)
- Validate MIME matches buffer
- Max 8MB enforced client & server

### Rate Limiting
| Endpoint | Limit |
|----------|-------|
| Auth (login, register, forgot) | 10 req / 15 min / IP |
| MFA verify | 5 req / 15 min / IP |
| Email send/resend | 1 req / 60 sec / user |
| Scan | 40 / day / doctor (business logic) |
| General API | 100 req / 15 min / IP |

### Account Lockout
- 5 failed logins → `lockedUntil = now + 15 min`
- `failedLoginAttempts` reset on successful login
- Admin can unlock via user update

### Password Security
- bcrypt cost 12
- Minimum 8 chars, 1 upper, 1 lower, 1 number, 1 special
- New password ≠ current password
- Change password revokes all sessions (forces re-login everywhere)

---

## Security Checklist

- [x] HttpOnly, Secure, SameSite=Lax cookies
- [x] Rotating refresh tokens (reuse detection)
- [x] Short-lived access tokens (15 min)
- [x] bcrypt cost 12 for passwords
- [x] TOTP (RFC 6238) with backup codes
- [x] Mandatory MFA for clinical roles
- [x] Email verification at registration
- [x] Password reset tokens (15 min TTL, single-use)
- [x] Rate limiting on auth endpoints
- [x] Account lockout after failed attempts
- [x] Audit logging on all sensitive actions
- [x] Helmet security headers
- [x] CORS restricted to client origin
- [x] Zod validation on all inputs
- [x] SQL injection prevented (Prisma parameterized)
- [x] Image upload hardening (EXIF strip, re-encode)
- [x] No secrets in client bundle
- [x] Environment-based config (no hardcoded secrets)

---

## License

MIT License — see `LICENSE` file for details.

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/amazing-feature`)
3. Commit changes (`git commit -m 'feat: add amazing feature'`)
4. Push to branch (`git push origin feat/amazing-feature`)
5. Open a Pull Request

---

## Support

For issues, questions, or contributions, please open a GitHub issue or contact the maintainers.

---

*Built with ❤️ for modern healthcare management*