# Addis Eats — Known Gaps

These entries describe current limitations, why they remain, their impact, and the planned point for addressing them. They are not claims that the current course-stage implementation is broken.

## 1. No persistent database

- **What is missing:** PostgreSQL-backed persistence for users, restaurants, dishes, orders, and support messages.
- **Why:** The current course stage uses in-memory repository implementations behind repository interfaces.
- **What it affects:** Records are reset when the application process restarts; uploaded files are stored separately on the local filesystem.
- **When:** Module5 introduces database-backed repositories.

## 2. No global logout endpoint

- **What is missing:** An API endpoint that lets a user revoke every active login session.
- **Why:** The current authentication implementation supports access and refresh tokens but does not expose a global logout operation.
- **What it affects:** A user cannot explicitly revoke all sessions through one API request.
- **When:** Revisit when the authentication/session scope is extended; this is not added as an unrequested Day70 feature.

## 3. Rate-limit counters are not shared across application instances

- **What is missing:** A shared/distributed storage backend for throttling counters.
- **Why:** The current `ThrottlerModule` uses its default in-process storage.
- **What it affects:** Separate application instances would maintain separate counters rather than one shared limit.
- **When:** Revisit as part of a later deployment/scaling requirement.

## 4. Orphan-file cleanup has no recorded large-volume load test

- **What is missing:** Evidence that the scheduled orphan-file sweep has been measured with a large upload directory.
- **Why:** The current implementation provides the weekly scheduled job and cleanup logic, but the uploaded repository does not include a load-test report for this operation.
- **What it affects:** Its runtime and resource use with a much larger file collection have not been established.
- **When:** Revisit when the storage volume and deployment environment are defined.

## 5. Comprehensive automated integration tests are not yet present

- **What is missing:** A broad automated test suite covering the feature modules and their interactions.
- **Why:** The current course stage uses the Postman/Newman collection and a small existing e2e test; the dedicated testing module comes later.
- **What it affects:** Some cross-module behaviors are verified through manual/Postman workflows rather than a complete automated suite.
- **When:** Module6 introduces the dedicated testing work.
