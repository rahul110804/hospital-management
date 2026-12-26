# Authentication Features Implementation Plan

## Overview
Implement three authentication features professionally without breaking existing functionality:
1. **Change Password** - For logged-in users to change their password
2. **Email Verification at Sign-up** - Verify email ownership before account activation
3. **MFA (TOTP)** - For Admin and Doctor roles only

---

## 1. Database Schema Changes (prisma/schema.prisma)

### New Models
- **EmailVerificationToken** - For email verification tokens (similar to PasswordResetToken)

### Existing Fields (already in schema)
- User.mfaEnabled (Boolean) - Already exists
- User.mfaSecret (String?) - Already exists
- User.emailVerifiedAt (DateTime?) - Already exists

---

## 2. Backend Implementation

### A. Email Verification
- **Controller**: `emailVerification.controller.js`
  - `sendVerificationEmail` - Send verification email on registration
  - `verifyEmail` - Verify token from email link
  - `resendVerification` - Resend verification email
- **Routes**: `/api/auth/verify-email`, `/api/auth/verify-email/resend`
- **Email Template**: `verificationEmail` in mailTemplates.js

### B. Change Password (Logged-in Users)
- **Controller**: `changePassword.controller.js` (new, separate from reset)
  - `changePassword` - Requires current password + new password
- **Routes**: `/api/auth/change-password` (protected, rate limited)
- **Validation**: Current password required, new password different from current

### C. MFA (TOTP) for Admin & Doctor
- **Controller**: `mfa.controller.js`
  - `setupMfa` - Generate secret + QR code (returns otpauth URL)
  - `verifyMfa` - Verify TOTP code during setup/login
  - `disableMfa` - Disable MFA (requires password + TOTP)
  - `generateBackupCodes` - Generate recovery codes
- **Routes**: `/api/auth/mfa/*` (protected)
- **Login Flow Update**: After password check, if user is admin/doctor with MFA enabled → require TOTP
- **Dependencies**: `otplib` for TOTP, `qrcode` for QR generation

---

## 3. Frontend Implementation

### A. Email Verification Page
- **Page**: `client/src/pages/auth/VerifyEmail.jsx`
- Verify token from URL fragment (like reset password)
- Show success/error states
- Auto-redirect to login on success

### B. Change Password Page
- **Page**: `client/src/pages/auth/ChangePassword.jsx` (for logged-in users)
- **Access**: In user portal (patient/doctor/admin settings)
- Current password + new password + confirm

### C. MFA Pages
- **MFASetup.jsx** - QR code + TOTP input for initial setup
- **MFAVerify.jsx** - TOTP input during login (for admin/doctor)
- **MFASettings.jsx** - Manage MFA (view status, disable, backup codes)

### D. AuthContext Updates
- Add `mfaRequired` state
- Add `verifyMfa` method
- Handle MFA challenge during login

---

## 4. Integration Points

### Login Flow (auth.controller.js)
```javascript
// After password verification:
if ((user.role === 'admin' || user.role === 'doctor') && user.mfaEnabled) {
  // Don't create session yet, return mfaRequired: true
  return res.json({ mfaRequired: true, userId: user.id });
}
```

### Session Creation
- Only create session after MFA verification (for admin/doctor with MFA)
- Or immediately for patients / users without MFA

### Middleware
- `protect` middleware stays same (checks access token)
- MFA is verified at login time, not per-request

---

## 5. Security Considerations

- **Rate limiting**: All new endpoints rate limited
- **CSRF**: Protected by existing csrfGuard
- **Audit logging**: All auth actions logged
- **Token security**: Email verification tokens in URL fragment (never sent to server)
- **Backup codes**: Generated once, shown once, hashed in DB
- **MFA Secret**: Never exposed after setup, only QR code shown once
- **Password change**: Requires current password, invalidates all sessions

---

## 6. File Creation Order

1. `server/prisma/schema.prisma` - Add EmailVerificationToken model
2. `server/src/services/mailTemplates.js` - Add verificationEmail
3. `server/src/controllers/emailVerification.controller.js` - New
4. `server/src/controllers/changePassword.controller.js` - New
5. `server/src/controllers/mfa.controller.js` - New
6. `server/src/routes/auth.routes.js` - Add new routes
7. `server/src/middleware/rateLimit.js` - Add new limiters
4. `client/src/pages/auth/VerifyEmail.jsx` - New
5. `client/src/pages/auth/ChangePassword.jsx` - New
6. `client/src/pages/auth/MFASetup.jsx` - New
7. `client/src/pages/auth/MFAVerify.jsx` - New
8. `client/src/pages/auth/MFASettings.jsx` - New
9. `client/src/context/AuthContext.jsx` - Update for MFA
10. `client/src/App.jsx` - Add new routes
11. `server/package.json` - Add otplib, qrcode dependencies
12. Run prisma migrate