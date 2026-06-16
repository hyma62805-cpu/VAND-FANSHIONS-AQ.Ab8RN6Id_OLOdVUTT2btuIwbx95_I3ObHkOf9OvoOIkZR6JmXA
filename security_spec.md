# Firestore Security Specification

This document details the security specification, invariants, and testing vectors for the Vanguard Garments Firestore Database.

## 1. Data Invariants

- **User Profiles (`/users/{userId}`)**: 
  - A user profile can only be read or written by its owner (`request.auth.uid == userId`).
  - No public reads of PII details (e.g. email) are permitted. We use strict owner isolation.

- **Product Reviews (`/reviews/{reviewId}`)**:
  - Anyone can read reviews to see community evaluations.
  - Reviews can only be created by signed-in users.
  - The `userId` of the newly created review must match the authenticate client ID (`request.auth.uid`).
  - Once created, a review comment and rating cannot be modified by other users (only owner or admins).

- **Cart Items (`/users/{userId}/cart/{itemId}`)**:
  - Sub-collection items are private. Access is strictly bound to the authenticated owner (`request.auth.uid == userId`).
  - Modifying or reading other users' cart items is rejected.

- **Orders history (`/users/{userId}/orders/{orderId}`)**:
  - Orders are immutable history blocks. Once created, they cannot be updated or deleted.
  - Orders can only be read and created by the authenticated owner.

---

## 2. The "Dirty Dozen" Penetration Test Payloads

These 12 malicious payloads simulate attacks attempting to compromise resource identity and integrity:

1. **Self-Elevated Profile**: Attacker attempts to write a user profile for a different victim's user ID.
2. **Review Hijacker**: Attacker attempts to post a review under another user's authenticated user ID.
3. **Ghost Fields Review Injection**: Attacker attempts to write a review with additional system flags like `verified: true` but bypassing normal checks.
4. **Rating Exhaustion**: Attacker attempts to write an out-of-bounds rating value (e.g. `rating: 99`).
5. **PII Leakage Attempt**: Attacker tries to read all user profiles in the `/users` collection without filtering by their own user ID.
6. **Cart Poisoning**: Attacker attempts to add items to another user's active shopping cart.
7. **Negative Quantity Attack**: Attacker attempts to write a negative quantity (`quantity: -10`) inside the `/cart` collection.
8. **Malicious Order Hijack**: Attacker logs a fake completed order inside a victim's order history.
9. **Order Deletion/Clear**: Attacker attempts to clear/delete finalized orders in `/users/{userId}/orders/{orderId}`.
10. **Order Modification**: Attacker attempts to update the shipping details or decrease total cost on an already placed order.
11. **Review Spam Flood**: Attacker tries to inject extremely long characters into review feedback to cause resource exhaustion.
12. **Unauthenticated Spoof**: Unauthenticated client attempts to read private carts or post reviews.

---

## 3. Test Runner Design

While the live test engine resides within the Firestore emulator, here is the validation structure to guarantee all "Dirty Dozen" payloads yield `PERMISSION_DENIED`:

```ts
import { assertFails, assertSucceeds, initializeTestApp } from '@firebase/rules-unit-testing';

// Verification test block
describe('Fortress Rules Integrity', () => {
  it('prevents attacker from creating profile for another user', async () => {
    const maliciousApp = initializeTestApp({ projectId: 'coherent-optics-hv7sv', auth: { uid: 'attacker-123' } });
    await assertFails(maliciousApp.firestore().doc('users/victim-456').set({
      email: 'hacked@gmail.com'
    }));
  });

  it('prevents reviews with fake authors', async () => {
    const maliciousApp = initializeTestApp({ projectId: 'coherent-optics-hv7sv', auth: { uid: 'attacker-123' } });
    await assertFails(maliciousApp.firestore().doc('reviews/rev-999').set({
      userId: 'victim-456',
      rating: 5,
      comment: 'Excellent!'
    }));
  });
});
```
