# Day70 — Integration Audit

This audit records the actual source inspection for the Day69 Addis Eats project. The `Before` values were measured before the Day70 changes. The `After` values were measured after the changes using `starter/audit.sh`. Grep results are candidates for review; a non-zero count is not automatically a defect.

## Application inventory

| Concern        | What exists                                                                                                | Since         | Owned by                                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Resources      | Restaurants, dishes, orders, users, and support messages                                                   | Days55–67     | `src/restaurants/`, `src/dishes/`, `src/orders/`, `src/users/`, `src/support/`, including `src/support/support.seed.ts` |
| Validation     | DTO validation, global request validation pipe, and WebSocket message validation                           | Days58–66     | `src/common/pipes/`, `src/*/dto/`, `src/orders/orders.gateway.ts`                                                       |
| Errors         | Central exception filter and domain-specific resource/order/dish/restaurant errors                         | Day58 onward  | `src/common/filters/`, `src/common/errors/`, feature `*.errors.ts` files                                                |
| Logging        | Pino request logging, request IDs, logging interceptor, and event-loop monitoring                          | Days59–60, 68 | `src/app.module.ts`, `src/common/interceptors/`, `src/common/middleware/`, `src/common/monitoring/`                     |
| Documentation  | Swagger, exported OpenAPI, and the API standard                                                            | Days57, 69    | `src/main.ts`, `openapi.json`, `docs/api-standard.md`                                                                   |
| Authentication | Argon2 password hashes, JWT access/refresh tokens, and global JWT guard                                    | Day61         | `src/auth/`, `src/users/`                                                                                               |
| Authorization  | Role decorator/guard, order policy, restaurant ownership, dish ownership, and the Day73 route/role matrix  | Days62, 73    | `src/common/decorators/`, `src/common/guards/`, `src/common/policies/`, `src/dishes/guards/`, `scripts/authz-matrix.sh` |
| Security       | Helmet, CORS, throttling, request body limits, upload validation, and file type checks                     | Days63–64     | `src/main.ts`, `src/app.module.ts`, `src/common/storage/`, `src/restaurants/`, `src/dishes/`                            |
| Storage        | Local filesystem storage behind a storage token/interface                                                  | Day64         | `src/common/storage/`                                                                                                   |
| Notifications  | Console/file mailer, SMTP mailer, notification service, BullMQ queue and processor                         | Days65, 68    | `src/common/mail/`, `src/notifications/`                                                                                |
| Real-time      | Authenticated order WebSocket gateway and room-based status updates                                        | Day66         | `src/orders/orders.gateway.ts`, `src/common/ws/`, `src/shared/events.ts`                                                |
| AI             | AI service interface, fake implementation, optional OpenAI implementation, prompts, and evaluation command | Day67         | `src/common/ai/`, `src/support/`, `prompts/`                                                                            |
| Jobs           | BullMQ worker, Redis idempotency marks, and weekly orphan-file cleanup                                     | Day68         | `src/jobs/`, `src/notifications/`, `src/common/redis/`, `src/maintenance/`                                              |
| Tests          | Day69 Postman collection/Newman command, existing e2e smoke test, and Day73 authorization matrix           | Days69, 73    | `postman/`, `package.json`, `test/`, `scripts/authz-matrix.sh`                                                          |

## Module dependency graph

The application module imports `AuthModule`, `RestaurantsModule`, `DishesModule`, `OrdersModule`, `SupportModule`, and `JobsModule`. Supporting module relationships are described in the README. The following graph represents the feature-module imports.

An arrow means that the module at the beginning imports the module at the end.

```mermaid
graph TD
    AppModule --> AuthModule
    AppModule --> OrdersModule
    AppModule --> RestaurantsModule
    AppModule --> DishesModule
    AppModule --> SupportModule
    AppModule --> JobsModule

    AuthModule --> UsersModule

    OrdersModule --> AuthModule
    OrdersModule --> RestaurantsModule
    OrdersModule --> DishesModule
    OrdersModule --> UsersModule
    OrdersModule --> MailModule
    OrdersModule --> NotificationsQueueModule

    DishesModule --> RestaurantsModule
    DishesModule --> StorageModule

    RestaurantsModule --> StorageModule

    SupportModule --> AiModule
    SupportModule --> NotificationsQueueModule

    JobsModule --> RedisMarksModule
    JobsModule --> MaintenanceModule
    JobsModule --> NotificationsQueueModule
    JobsModule --> OrdersModule
    JobsModule --> SupportModule

    MaintenanceModule --> StorageModule
    MaintenanceModule --> DishesModule
    MaintenanceModule --> NotificationsQueueModule
    MaintenanceModule --> RestaurantsModule

    classDef main fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    class AppModule main
```

**Additional infrastructure modules imported directly by AppModule:**

- ConfigModule
- BullModule
- ScheduleModule
- ServeStaticModule
- ThrottlerModule
- EventEmitterModule
- LoggerModule

These are framework and infrastructure modules rather than feature modules.

## Twelve audit rows

| Check                                      |       Before |        After | Note                                                                                                                                                                               |
| ------------------------------------------ | -----------: | -----------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `process.env` outside `src/config/`        |           12 |            0 | Runtime environment reads were moved to `ConfigService`; the Socket.IO origin callback reads environment configuration only from `src/config/`, after `ConfigModule` validates it. |
| `localhost` in source                      |            1 |            0 | Removed the implicit localhost WebSocket-origin fallback. Add local browser origins explicitly to `CORS_ORIGINS`.                                                                  |
| TODO / FIXME / XXX                         |            0 |            0 | No matches before or after.                                                                                                                                                        |
| `console.log` in source                    |           11 |            0 | The AI evaluation CLI now writes normal output with `process.stdout.write`; the unused scratch entry point was removed.                                                            |
| `ApiKeyGuard`                              |            0 |            0 | No obsolete API-key guard found.                                                                                                                                                   |
| `ForbiddenException`                       |            0 |            0 | No direct usage found; ownership denials use the documented not-found behavior.                                                                                                    |
| `NotFoundException`                        |            4 |            4 | Retained in the dish and restaurant ownership guards; these are intentional 404 responses.                                                                                         |
| `HttpException` outside exception filters  |            0 |            0 | No matches before or after.                                                                                                                                                        |
| `santim`, `/ 100`, `toFixed(2)` candidates |           10 |           10 | Reviewed as candidates. Money remains integer santim; ETB display formatting uses the existing shared helper.                                                                      |
| `forwardRef`                               |            0 |            0 | No circular module reference workaround found.                                                                                                                                     |
| Route access review                        |    26 routes |    26 routes | Reviewed the 26 OpenAPI operations. Authentication is global by default; explicitly public endpoints use `@Public()`. The root welcome route remains protected.                    |
| DTO validation review                      | 18 DTO files | 18 DTO files | Reviewed the DTO files and the request validation pipe. Whitelisting is enabled; request bodies reject undeclared properties.                                                      |

**Important:** Grep counts represent matching source lines, not necessarily defects. Each non-zero result must be inspected before deciding whether a change is required. |

## Audit command

The audit helper is located at:

`scripts/audit.sh`

Run the following commands from the Addis Eats project root:

```bash
chmod +x scripts/audit.sh
./scripts/audit.sh
```

The helper searches the source code for the ten automated checks.

The first ten rows are searchable source checks. The final two checks require manual review and are documented here. Re-run the script after future source changes and update this table if the counts change.

## Day73 — Authorization matrix

The Day73 helper checks the API's route access rules using the actual local application and the four seeded account types. It is separate from `starter/audit.sh`: `audit.sh` searches source code for audit candidates, while `authz-matrix.sh` sends HTTP requests and checks the status codes returned by the running API.

### What the matrix checks

The matrix contains nine routes and five caller types, for **45 route/role combinations**:

- Customer
- Courier
- Restaurant owner
- Staff
- Unauthenticated caller (no token)

The script also runs **seven additional ownership/privacy checks**. These check cases such as a customer reading another customer's order, a restaurant owner updating another restaurant's dish, and an unassigned courier accessing an order.

The script keeps order creation customer-only. A staff request to `POST /orders` is expected to return `403 Forbidden`, in line with the current Addis Eats design decision.

### Prerequisites

Before running the matrix:

Start the API in a separate terminal and leave it running:

```bash
npm run start:dev
```

### Prepare the Postman environment

The script reads the environment JSON file directly. It does not read the temporary values held only inside the Postman application, so save the environment after running the login requests.

In the collection's `00 Setup` folder, run all four login requests:

1. `Log in as customer` — saves `accessToken`.
2. `Log in as staff` — saves `staffToken`.
3. `Log in as restaurant owner` — saves `restaurantToken`.
4. `Log in as courier` — saves `courierToken`.

After all four requests succeed, save the selected Postman environment so the latest tokens are written to `postman/local.postman_environment.json`. Never commit this local environment file because it contains credentials and access tokens.

The script also reads these resource variables from that file:

| Variable                  | Current seeded value | Purpose                                        |
| ------------------------- | -------------------: | ---------------------------------------------- |
| `restaurantId`            |                  `1` | Restaurant used by the matrix                  |
| `dishId`                  |                  `1` | Dish owned by restaurant 1                     |
| `preparingOrderId`        |                  `1` | Customer 1's own PREPARING order               |
| `strangerOrderId`         |                  `2` | Order belonging to a different customer        |
| `pendingOrderId`          |                  `5` | Customer 1's own PENDING order                 |
| `courierPreparingOrderId` |                  `6` | PREPARING order assigned to the seeded courier |
| `foreignDishId`           |                  `3` | Dish belonging to another restaurant           |

These values match the current `src/orders/seed-orders.ts`, dish seed, and uploaded local Postman environment. If the seed data or environment changes later, update the environment IDs to match the current fixtures before running the script.

The token variable names must remain `accessToken`, `staffToken`, `restaurantToken`, and `courierToken`, unless the script is updated to use different names.

### Run the matrix

Run these commands from the Addis Eats project root (the folder containing `package.json`):

```bash
chmod +x scripts/authz-matrix.sh
./scripts/authz-matrix.sh
```

`chmod +x` is needed once to mark the file as executable. The script reads `postman/local.postman_environment.json` by default. If a different environment file is intentionally used, set `POSTMAN_ENVIRONMENT_FILE` before running it.

The script checks that the API base URL uses a local host, confirms that the API is responding, and verifies that the required tokens and IDs are present. It then asks for confirmation before sending the test requests. Read the warning and type `y` to continue. Any other response cancels the run.

### Expected output

The result summary should contain:

- Matrix: `45/45 passed (0 failed)`
- Extra ownership checks: `7/7 passed (0 failed)`
- Overall: `52/52 passed (0 failed)`

Each request is printed as `PASS` or `FAIL`, with the expected and actual HTTP status shown for failures. The script exits with status `0` only when all 45 matrix cells ran and all 52 checks passed. A failed or incomplete run exits with a non-zero status. Record actual results; do not change expected status codes just to make a failed run pass.

### Important side effects

This is an active API check, not a read-only source audit. It changes the local in-memory test data and exercises the existing notification flow:

- It creates two test orders and then cancels both.
- It changes seeded order `1` from `PREPARING` to `ON_THE_WAY` using the staff account.
- It changes seeded order `6` from `PREPARING` to `ON_THE_WAY` using the assigned courier.
- It changes seeded order `5` from `PENDING` to `PREPARING` using the restaurant owner.
- It calls `POST /auth/logout` for the customer, courier, restaurant, and staff accounts. This clears their stored refresh-token hashes, so log in again in Postman before using refresh-token requests.
- Order creation invokes the existing order-confirmation notification path. The status changes enqueue background notification jobs when Redis is available. Depending on the configured mailer, test emails may be sent or logged. Run the matrix only with the local development mail configuration and test accounts, not production mail settings.

The restaurant-image checks intentionally send no image file. An authorized restaurant owner or staff request should reach the handler and return `400`; the check does not replace an image. The dish update check submits the dish's existing name and price, so it does not intentionally change the dish.

### Restore the local test data after the run

The current repositories are in-memory. `InMemoryOrderRepository` loads `ORDERS_SEED` when the API process starts. After the matrix has completed:

1. Stop the API with `Ctrl+C`.
2. Start it again:

   ```bash
   npm run start:dev
   ```

   This recreates the in-memory repositories from their seed data and restores the original order states. It also removes the two temporary orders from the running application's in-memory data.

3. Run the four `00 Setup` login requests again and save the Postman local environment. The matrix cleared the four accounts' stored refresh-token hashes.
4. Confirm the API and Postman requests are back to the expected local starting state before continuing with other verification.

Do not rerun the matrix immediately against the already-modified in-memory data. Restart the API first so the order fixtures return to their seeded states.
