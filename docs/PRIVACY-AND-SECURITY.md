# Privacy and security

## Data collected

| Data | Why | Required |
| --- | --- | --- |
| Name | Display | Yes |
| Username | Sign-in and identity | Yes |
| Age | Starting difficulty | Yes |
| Date of birth | Computes age automatically | No |
| Avatar | Personalisation | Defaults |
| PIN | Light protection on shared devices, stored as a salted scrypt hash | No |
| Quiz attempts and answers | Reports and personalisation | Yes |

Not collected: email, phone, address, school, photos, location. No ads, no third-party analytics, no public profiles, no leaderboards, no chat.

Advice for families (shown in the profile form): use a username that is not the child's full name.

## Controls in place

- Correct answers stay on the server until a child answers.
- Every quiz read and write is scoped to the signed-in kid. Other kids get 404.
- Session cookie is httpOnly, SameSite=Lax, HMAC-signed, `secure` in production.
- Sign-in returns the same error for unknown user and wrong PIN.
- Input validated with Zod. SQL uses parameters only.
- No sign-in page lists profiles, so names are not exposed.

## Known gaps before any public launch

1. **No guardian account or consent flow.** The India DPDP Act, 2023 and Rules require verifiable parental consent for children's data. Add a guardian account and consent record (`kid_profile.guardian_id` is reserved) and get a compliance review.
2. **No rate limiting** on sign-in. A 4-digit PIN can be guessed. Add throttling and lockout.
3. **No data export or deletion** screens. Deleting a profile cascades to its attempts at the database level, but there is no UI.
4. **No retention policy** for old attempts.
5. Profiles without a PIN can be opened by anyone who knows the username.
6. Run behind HTTPS and set a strong `SESSION_SECRET`. Rotating it signs everyone out.
7. Add security headers and a CSRF review when guardian accounts and cross-site flows are introduced.
