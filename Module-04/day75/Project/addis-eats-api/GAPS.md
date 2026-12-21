# Addis Eats — Known Gaps

These entries describe current limitations, why they remain, their impact, and the planned point for addressing them. They are not claims that the current course-stage implementation is broken. Every entry records why the limitation remains and when it should be reconsidered.

## 1. No persistent database

- **What is missing:** PostgreSQL-backed persistence for users, restaurants, dishes, orders, and support messages.
- **Why:** The current course stage uses in-memory repository implementations behind repository interfaces.
- **What it affects:** Records are reset when the application process restarts; uploaded files are stored separately on the local filesystem.
- **When:** Module 5 introduces database-backed repositories.

## 2. No per-device session revocation

- **What is missing:** The ability to revoke one selected device's refresh-token session while keeping other devices logged in.
- **Why:** The current authentication implementation stores one refresh-token hash per user, not a separate hash for each device or session.
- **What it affects:** `POST /auth/logout` clears the user's stored refresh-token hash. This invalidates refresh-token use for the account, including other devices. The access token is not immediately revoked and remains valid until it expires, for up to 15 minutes.
- **When:** Revisit when authentication is extended to store and manage separate sessions. The current Day72 logout behavior is intentional for this course stage.

## 3. Rate-limit counters are not shared across application instances

- **What is missing:** A shared/distributed storage backend for throttling counters.
- **Why:** The current `ThrottlerModule` uses its default in-process storage.
- **What it affects:** Separate application instances would maintain separate counters rather than one shared limit.
- **When:** Revisit as part of a later deployment/scaling requirement.

## 4. Orphan-file cleanup has no recorded large-volume load test

- **What is missing:** Evidence that the scheduled orphan-file sweep has been measured with a large upload directory.
- **Why:** The current implementation provides the weekly scheduled job and cleanup logic, but the repository does not include a load-test report for this operation.
- **What it affects:** Its runtime and resource use with a much larger file collection have not been established.
- **When:** Revisit when the storage volume and deployment environment are defined.

## 5. Comprehensive automated integration tests are not yet present

- **What is missing:** A broad automated test suite covering the feature modules and their interactions.
- **Why:** The current course stage uses the Postman/Newman collection and a small existing e2e test. The dedicated testing module comes later.
- **What it affects:** Some cross-module behaviors are verified through Postman workflows rather than a comprehensive automated suite. Postman assertions do not replace a complete unit or integration test suite.
- **When:** Module 6 introduces the dedicated testing work.

## 6. Support messages are not linked to authenticated users

- **What is missing:** `SupportMessage` does not store a `userId`, and support-message submission and listing remain public.
- **Why:** The current support workflow permits a message to be submitted without signing in. Changing it to an authenticated, user-owned resource would change the existing support workflow and is not required by the Day73 acceptance criteria.
- **What it affects:** Support messages cannot be queried or authorized by their submitting account.
- **When:** Revisit only when the support-message ownership workflow defined.

## 7. Refund status has no transition

- **What is missing:** `REFUNDED` exists in the order status type and seed data, but no transition enters or leaves that status.
- **Why:** The current capstone records payment method information but does not implement payment settlement or a refund workflow.
- **What it affects:** An order cannot move into `REFUNDED` through the status endpoint.
- **When:** Revisit when payment/refund behavior is included in the course scope.

## 8. Staff-assisted order creation is not implemented

- **What was considered:** Allowing staff to place orders either under the staff account or on behalf of a customer.
- **Decision:** Keep `POST /orders` customer-only. Staff receives 403.
- **Why:** The two proposed approaches have unresolved ownership and customer-attribution drawbacks.
- **What it affects:** Staff cannot create an order for a customer through the API.
- **When:** Reconsider when this functionality is requested and how the customer owner is identified.
