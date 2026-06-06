# Security Specification

## Data Invariants
1. A user can only access the app if their email is in the `authorized_users` list and `active` is true.
2. A user's device synchronization record (`user_devices/{userId}`) can only be created once per user (the first device used).
3. Once a device is linked to a user, it cannot be changed from the client.

## Dirty Dozen Payloads

1. **Identity Spoofing**: Attempt to create a `user_devices` record for another user ID.
2. **Authorization Bypass**: Attempt to read the `authorized_users` collection without being logged in.
3. **Privilege Escalation**: Attempt to add oneself to `authorized_users` collection.
4. **Hardware Binding Bypass**: Attempt to update an existing `user_devices` record with a new `deviceId`.
5. **PII Leak**: Attempt to list all authorized users and their emails.
6. **Device Hijacking**: Attempt to read another user's device ID.
7. **Orphaned Record**: Attempt to create a device record without a corresponding authenticated user.
8. **Shadow Field Injection**: Attempt to create an authorized user entry with `isAdmin: true` if such field existed.
9. **Deletion Attack**: Attempt to delete the `authorized_users` whitelist.
10. **Modification Attack**: Attempt to set `active: true` on a disabled user account.
11. **Resource Exhaustion**: Attempt to write extremely large strings into `deviceName`.
12. **Bypass Verification**: Attempt to access data with an unverified email (if configured).

## Test Cases (To be verified by rules)
- `get /authorized_users/{userEmail}`: Only allowed if `auth.token.email == userEmail`.
- `create /user_devices/{userId}`: Only allowed if `auth.uid == userId` AND `!exists(/user_devices/{userId})`.
- `update /user_devices/{userId}`: Only allowed if `auth.uid == userId` AND `incoming().deviceId == existing().deviceId` (immutable deviceId).
- `list /authorized_users`: Denied for everyone (privacy).
