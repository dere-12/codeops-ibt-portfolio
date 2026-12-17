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
| Authorization  | Role decorator/guard, order policy, restaurant ownership, and dish ownership                               | Day62         | `src/common/decorators/`, `src/common/guards/`, `src/common/policies/`, `src/dishes/guards/`                            |
| Security       | Helmet, CORS, throttling, request body limits, upload validation, and file type checks                     | Days63–64     | `src/main.ts`, `src/app.module.ts`, `src/common/storage/`, `src/restaurants/`, `src/dishes/`                            |
| Storage        | Local filesystem storage behind a storage token/interface                                                  | Day64         | `src/common/storage/`                                                                                                   |
| Notifications  | Console/file mailer, SMTP mailer, notification service, BullMQ queue and processor                         | Days65, 68    | `src/common/mail/`, `src/notifications/`                                                                                |
| Real-time      | Authenticated order WebSocket gateway and room-based status updates                                        | Day66         | `src/orders/orders.gateway.ts`, `src/common/ws/`, `src/shared/events.ts`                                                |
| AI             | AI service interface, fake implementation, optional OpenAI implementation, prompts, and evaluation command | Day67         | `src/common/ai/`, `src/support/`, `prompts/`                                                                            |
| Jobs           | BullMQ worker, Redis idempotency marks, and weekly orphan-file cleanup                                     | Day68         | `src/jobs/`, `src/notifications/`, `src/common/redis/`, `src/maintenance/`                                              |
| Tests          | Day69 Postman collection/Newman command and existing e2e smoke test                                        | Day69         | `postman/`, `package.json`, `test/`                                                                                     |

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

`starter/audit.sh`

Run the following commands from the Addis Eats project root:

```bash
chmod +x starter/audit.sh
./starter/audit.sh
```

The helper searches the source code for the ten automated checks.

The first ten rows are searchable source checks. The final two checks require manual review and are documented here. Re-run the script after future source changes and update this table if the counts change.
