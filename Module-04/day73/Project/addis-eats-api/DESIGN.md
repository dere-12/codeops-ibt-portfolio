# Addis Eats - Design

## 1. Purpose and scope

Addis Eats is the NestJS backend for the Mesob House food-delivery application. Its versioned REST API supports accounts and JWT authentication, restaurants, dishes, orders, image uploads, support-message triage, background jobs, email notifications, and real-time order-status updates. This document records the intended data model, API contract, architecture, cross-cutting concerns, technical decisions, and verified differences between the design and current code.

**Out of scope:** PostgreSQL persistence is deferred to Module 5; current repositories use in-memory data that resets when the process restarts. Payment gateway integration, downloadable receipts, and customer account deletion are outside this capstone. `paymentMethod` and `telebirrPhone` only record the selected method; they do not process a charge. Server-side caching, exported application metrics, and distributed tracing are also not implemented in this course stage.

## 2. Data model

The ER diagram shows the intended relational model for Module 5. It includes the six core entities and their relationships.

```mermaid
erDiagram
    USER ||--o{ FOOD_ORDER : places
    USER ||--o{ FOOD_ORDER : courier
    USER ||--o| RESTAURANT : owns
    RESTAURANT ||--o{ DISH : offers
    RESTAURANT ||--o{ FOOD_ORDER : receives
    FOOD_ORDER ||--|{ ORDER_LINE : contains
    DISH ||--o{ ORDER_LINE : selected
    USER ||--o{ SUPPORT_MESSAGE : submits
```

**Understanding Each Relationship**

- **User — places — FoodOrder:** One user can place zero or many orders, but each order belongs to exactly one customer.

- **User — courier — FoodOrder:** One user can be assigned to zero or many orders as a courier, but each order can have zero or one assigned courier. Courier assignment is optional because an order can exist before a courier is assigned.

- **User — owns — Restaurant:** One user can own zero or one restaurant, while each restaurant belongs to exactly one user.

- **Restaurant — offers — Dish:** One restaurant can offer zero or many dishes, but each dish belongs to exactly one restaurant.

- **Restaurant — receives — FoodOrder:** One restaurant can receive zero or many orders, but each order belongs to exactly one restaurant.

- **FoodOrder — contains — OrderLine:** One order must contain one or more order lines, but each order line belongs to exactly one order.

- **Dish — selected — OrderLine:** One dish can appear in zero or many order lines, but each order line refers to exactly one dish.

- **User — submits — SupportMessage:** One user can submit zero or many support messages, but each support message belongs to exactly one user.

`courierId` is optional because an order can exist before a courier is assigned. The many side holds the foreign key. Delete behavior and database constraints will be decided in Module 5. **Current representation:** repositories are in-memory. `Order.dishes` is an array of snapshots (`name`, `priceSantim`, `quantity`): it preserves the ordered name and price, but does not retain `dishId` as a separate OrderLine record. Module 5 must map these snapshots to order-line rows without deriving historical prices from today's dish catalogue. The User-to-SupportMessage link is the intended model; the current message type has no `userId` (Section 7).

### Invariants and enforcement

| Invariant                                     | Current enforcement                                                                                                                             |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| An order has at least one line                | `src/orders/dto/create-order.dto.ts` - `@ArrayNotEmpty()`                                                                                       |
| Every quantity is an integer of at least 1    | Same DTO - `OrderLineDto` uses `@IsInt()` and `@Min(1)`                                                                                         |
| `totalSantim` equals line prices × quantities | `src/orders/orders.service.ts` - `create()` and `priceOrder()` calculate it; clients do not submit it                                           |
| Every dish belongs to the order's restaurant  | `src/orders/orders.service.ts` - `create()` checks each dish's `restaurantId`                                                                   |
| Status uses an allowed forward transition     | `src/orders/transitions.ts` defines allowed next statuses and permitted roles; `OrdersService.updateStatus()` enforces the transition           |
| A cancelled order cannot become delivered     | Same transition map - `CANCELLED` has no outgoing transition                                                                                    |
| A registered email is unique                  | `src/auth/auth.service.ts` - `register()` normalizes and checks email before creating a user; Module 5 still needs a database unique constraint |
| A restaurant can edit only its own dishes     | `DishPolicy` checks the dish's restaurant ownership; staff can manage dishes                                                                    |
| A dish update changes only supported fields   | `UpdateDishDto` accepts optional `name` and `priceSantim`; it does not accept `available` or `restaurantId`                                     |
| Logout invalidates the stored refresh token   | `AuthService.logout()` clears the user's stored refresh-token hash                                                                              |

Module 5 should add foreign keys for user, restaurant, dish, order, and order-line references, plus a database check for positive line quantities. Service checks remain useful for clear client errors; database constraints protect stored data too.

### Order status machine

The six rows separate customer and restaurant actors for the shared `PENDING -> CANCELLED` move. `DELIVERED` and `CANCELLED` are terminal. A refund is a separate concept, not a transition in this workflow.

| Current    | Next       | Allowed actor |
| ---------- | ---------- | ------------- |
| PENDING    | PREPARING  | Restaurant    |
| PENDING    | CANCELLED  | Customer      |
| PENDING    | CANCELLED  | Restaurant    |
| PREPARING  | ON_THE_WAY | Courier       |
| PREPARING  | CANCELLED  | Restaurant    |
| ON_THE_WAY | DELIVERED  | Courier       |

Any unlisted transition returns `409 Conflict`. `src/orders/transitions.ts` is the central transition table: each entry specifies the next status and the roles allowed to perform it. Restaurant actions are also checked against the order's restaurant; courier actions are checked against the assigned courier. Staff can bypass the transition-role lookup.

### Entity, table, and response mapping

No database tables exist yet. The table column describes the intended Module 5 storage shape.

| Field                                       | Current entity                         | Intended table                                       | Response DTO                                       |
| ------------------------------------------- | -------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| User `id`, `email`, `roles`, `restaurantId` | `src/users/user.types.ts`              | `users`                                              | Returned by `UserDto`                              |
| User `passwordHash`, `refreshHash`          | `User`                                 | `users`                                              | Never returned                                     |
| Order IDs, `status`, `totalSantim`          | `src/orders/order.types.ts`            | `orders`                                             | Returned by `OrderDto`                             |
| Order dishes                                | `Order.dishes[]` snapshots             | `order_lines` with dish reference and captured price | `OrderDto.dishes[]`                                |
| Restaurant/Dish image keys                  | Internal `imageKey` and image metadata | Keys/metadata; file bytes in storage                 | Hidden; DTOs return `imageUrl` and `imageThumbUrl` |

Money uses integer santim (`priceSantim`, `totalSantim`); 25,000 santim is 250 ETB. Formatting ETB is for display only.

## 3. API contract

All routes use the `/api/v1` prefix. Collections return `{ items, total, limit, offset }` (`Page<T>`); single-resource routes return their response DTO. “JWT” means a valid access token is required. Ownership failures may return 404 so callers cannot discover another user's resource.

| Route                                       | Method | Auth                                                          | Success                           | Refuses with                 |
| ------------------------------------------- | ------ | ------------------------------------------------------------- | --------------------------------- | ---------------------------- |
| `/`                                         | GET    | JWT                                                           | 200 welcome string                | 401                          |
| `/health`                                   | GET    | Public                                                        | 200 `{ ok: true }`                | —                            |
| `/block/sync`                               | GET    | Public                                                        | 200 `CsvSummary`                  | 400                          |
| `/block/worker`                             | GET    | Public                                                        | 200 `CsvSummary`                  | 400                          |
| `/auth/register`                            | POST   | Public                                                        | 201 `UserDto`                     | 400, 409, 429                |
| `/auth/login`                               | POST   | Public                                                        | 200 `TokenPairDto`                | 401, 429                     |
| `/auth/refresh`                             | POST   | Public                                                        | 200 `TokenPairDto`                | 401, 429                     |
| `/auth/me`                                  | GET    | JWT                                                           | 200 `UserDto`                     | 401                          |
| `/auth/logout`                              | POST   | JWT                                                           | 204, no body                      | 401                          |
| `/restaurants`                              | GET    | Public                                                        | 200 `Page<RestaurantListItemDto>` | 400                          |
| `/restaurants/:id`                          | GET    | Public                                                        | 200 `RestaurantDto`               | 400, 404                     |
| `/restaurants`                              | POST   | JWT                                                           | 201 `RestaurantDto`               | 400, 401                     |
| `/restaurants/:restaurantId/image`          | POST   | Restaurant owner or staff                                     | 201 `RestaurantDto`               | 400, 401, 403, 404, 413, 422 |
| `/dishes`                                   | GET    | Public                                                        | 200 `Page<DishDto>`               | 400                          |
| `/dishes/:id`                               | GET    | Public                                                        | 200 `DishDto`                     | 400, 404                     |
| `/dishes`                                   | POST   | Restaurant owner                                              | 201 `DishDto`                     | 400, 401, 403, 404           |
| `/dishes/:id`                               | PATCH  | Dish's restaurant owner or staff                              | 200 `DishDto`                     | 400, 401, 403, 404           |
| `/dishes/:id/image`                         | POST   | Dish's restaurant owner or staff                              | 201 `DishDto`                     | 400, 401, 403, 404, 413, 422 |
| `/restaurants/:restaurantId/dishes`         | GET    | Public                                                        | 200 `Page<DishDto>`               | 400, 404                     |
| `/restaurants/:restaurantId/dishes/:dishId` | GET    | Public                                                        | 200 `DishDto`                     | 400, 404                     |
| `/orders`                                   | GET    | Customer, courier, or staff                                   | 200 `Page<OrderDto>`              | 400, 401, 403                |
| `/orders/:id`                               | GET    | Read policy: owner, assigned courier, or staff                | 200 `OrderDto`                    | 400, 401, 403, 404           |
| `/orders`                                   | POST   | Customer                                                      | 201 `OrderDto`                    | 400, 401, 403, 404, 409, 422 |
| `/orders/:id/status`                        | PATCH  | Restaurant account for that order, assigned courier, or staff | 200 `OrderDto`                    | 400, 401, 403, 404, 409      |
| `/orders/:id`                               | DELETE | Customer (own pending order) or staff                         | 204, no body; sets `CANCELLED`    | 400, 401, 403, 404, 409      |
| `/restaurants/:restaurantId/orders`         | GET    | Restaurant account for it, or staff                           | 200 `Page<OrderDto>`              | 400, 401, 403, 404           |
| `/support-messages`                         | POST   | Public in current code                                        | 201 `SupportMessageAcceptedDto`   | 400                          |
| `/support-messages/:id`                     | GET    | Public                                                        | 200 `SupportMessageStatusDto`     | 400, 404                     |

The Day71 controllers and exported `openapi.json` contained **26 operations across 22 path patterns**. Day72 adds `POST /auth/logout` and `PATCH /dishes/:id`, bringing the intended API to **28 operations across 23 path patterns**. Refresh `openapi.json` after the route changes. The Day69 Postman collection contained 51 requests; Day72 adds the courier login, dish update and ownership checks, restaurant order-transition workflow, logout, and refresh-after-logout coverage. Existing requests should be updated rather than duplicated. The global throttle can also return 429; authentication routes have additional strict limits.

**API-standard audit:** all collection routes use `Page<T>`; order cancellation and logout return 204 with no body; role failures use 403 while ownership/privacy failures use 404; and dish/order prices and totals use santim. Restaurant, dish, and order creation set a `Location` header, but registration, support submission, and image-upload responses do not. The protected root route still lacks `@ApiBearerAuth()` and is incorrectly shown as public (Section 7). `GET /restaurants/:restaurantId/dishes` already exists; it is not a missing endpoint. Order creation remains customer-only: `POST /orders` uses `@Roles('customer')`, so staff receives 403.

## 4. Architecture

### Layer diagram

```mermaid
flowchart TD
    A[HTTP / WebSocket<br/>Controllers and gateways] --> B[Application<br/>Services] --> C[Domain<br/>Types, policies, status rules] --> D[Infrastructure<br/>Repositories and technical adapters]
```

The intended dependency direction is downward. Controllers translate transport input/output; services coordinate use cases; domain rules should not depend on HTTP or NestJS; infrastructure sits behind contracts. The project follows Controller -> Service -> Repository. Repository interfaces currently use in-memory implementations registered with `useClass`; Module 5 will replace these with database-backed providers. A current framework dependency in `OrderPolicy` is recorded in Section 7.

### NestJS module graph (Day73 design)

```mermaid
graph TD
    AppModule --> AuthModule & OrdersModule & RestaurantsModule & DishesModule & SupportModule & JobsModule
    AuthModule --> UsersModule
    OrdersModule --> AuthModule & RestaurantsModule & DishesModule & UsersModule & MailModule & NotificationsQueueModule
    DishesModule --> RestaurantsModule & StorageModule
    RestaurantsModule --> StorageModule
    SupportModule --> AiModule & NotificationsQueueModule
    JobsModule --> RedisMarksModule & MaintenanceModule & NotificationsQueueModule & OrdersModule & SupportModule
    MaintenanceModule --> StorageModule & DishesModule & NotificationsQueueModule & RestaurantsModule
```

`AppModule` also configures Config, BullMQ, Schedule, static-file serving, throttling, EventEmitter, and Pino. `JobsModule` is intended to provide both `NotificationsProcessor` and `NotificationsListener`: the listener consumes order-status events and adds jobs to the existing notifications queue; the processor handles those jobs. `OrdersGateway` consumes the same order-status event for live order-room updates and also consumes dish-update events for restaurant rooms. The module graph shows NestJS imports; the layer diagram shows architectural responsibilities. They answer different questions. This graph reflects `src/app.module.ts` and the feature `*.module.ts` files.

### Day73 event flow

The following diagram describes the intended Day73 event flow. The event producers save their changes before emitting events. Separate consumers handle live delivery and queued notification work.

```mermaid
flowchart TD
    OS[OrdersService saves order status] --> OE[order.status.changed]
    OE --> OG[OrdersGateway]
    OG --> OR["order:{id} room - live status update"]
    OE --> NL[NotificationsListener]
    NL --> NQ[BullMQ notifications queue]
    NQ --> NP[NotificationsProcessor]
    NP --> NS[NotificationsService sends customer email]
    DS[DishesService saves dish update] --> DE[dish.updated]
    DE --> DG[OrdersGateway]
    DG --> RR["restaurant:{id} room - dish update"]
```

`OrdersService` does not call the gateway or queue directly. It emits `order.status.changed`; the gateway and listener respond independently. `DishesService` emits `dish.updated` after a successful name or price change; the gateway sends it only to the room for that dish's `restaurantId`.

## 5. Cross-cutting concerns

| Concern        | Mechanism                                                               | One sentence for the document                                                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | Global `JwtAuthGuard`; `@Public()` opts out                             | A valid access token is required unless a route is public.                                                                                                                                         |
| Authorization  | `RolesGuard`, `@Roles()`, ownership guards, `OrderPolicy`, `DishPolicy` | Roles restrict routes; policies and ownership checks restrict individual resources.                                                                                                                |
| Validation     | Global `RequestValidationPipe`                                          | Bodies are transformed and reject undeclared fields; DTO validators check input rules.                                                                                                             |
| Errors         | Global `AllExceptionsFilter`                                            | Errors share one JSON shape: status, message, path, timestamp, and request ID.                                                                                                                     |
| Logging        | Pino, request IDs, redaction, logging interceptor                       | Requests are logged with an ID and duration; credentials and contact fields are redacted.                                                                                                          |
| Configuration  | Global `ConfigModule` with Joi                                          | Required environment values are validated at startup; invalid configuration stops boot.                                                                                                            |
| Rate limiting  | 300/minute global; strict 5/15 minutes; registration 3/hour             | General traffic is limited, with tighter authentication and registration limits.                                                                                                                   |
| Async work     | BullMQ/Redis jobs, EventEmitter2, WebSocket                             | Support triage and orphan cleanup are queued/retryable; order-status events feed live order updates and a queued customer notification; dish-update events are sent to the owning restaurant room. |

There is no server-side cache (public restaurant/dish reads set `Cache-Control: max-age=60`). `/health` is a liveness response, not a dependency-readiness check. Event-loop delay is logged, but there is no metrics export or distributed tracing. Order-confirmation email is called directly from `OrdersService.create()`, not enqueued as a durable BullMQ job (D4 and Section 7).

## 6. Decisions

- **D1 - Integer santim.** Context: floating-point ETB can round inaccurately. Decision: store and calculate money as integer santim. Consequence: money fields and DTOs use santim; formatting happens at the display boundary. Status: accepted.
- **D2 - 404 for hidden resources.** Context: 403 can reveal that another user's resource exists. Decision: ownership failures return 404; role/action failures may return 403. Consequence: callers cannot distinguish a missing resource from one hidden by ownership; logs keep denial context. Status: accepted.
- **D3 - Repository interfaces.** Context: services should not depend on a storage engine. Decision: services use repository contracts; current providers use in-memory classes through `useClass`. Consequence: Module 5 can replace providers, but current records reset on restart. Status: accepted for this course stage.
- **D4 - Queue retryable background work.** Context: important jobs may fail temporarily. Decision: BullMQ/Redis retries queued jobs (five attempts with exponential backoff); events/WebSockets push status changes. Consequence: support triage and orphan cleanup are queued; order-confirmation email is still called directly and has no durable queue guarantee. Status: accepted with that known divergence.
- **D5 - No payment integration.** Context: this capstone focuses on the core ordering workflow. Decision: no payment gateway in this module. Consequence: orders record `CASH` or `TELEBIRR` but do not charge or settle payments. Status: accepted; out of scope.
- **D6 - Account-level refresh-token logout.** Context: the current authentication model stores one refresh-token hash per user. Decision: `POST /auth/logout` clears that stored hash. Consequence: refresh-token use is invalidated for the account, but individual device sessions cannot be revoked independently; an already-issued access token remains valid until expiry. Status: accepted for this course stage; per-device revocation remains a gap.
- **D7 - Controlled dish updates.** Context: a dish belongs to one restaurant. Decision: `PATCH /dishes/:id` accepts only `name` and `priceSantim`; it does not accept `available` or `restaurantId`. Consequence: a restaurant can update its own dish but cannot transfer it to another restaurant through this endpoint. Status: accepted.
- **D8 - Centralized order transitions.** Context: status rules should be visible in one place and should identify the permitted actor. Decision: `src/orders/transitions.ts` defines the allowed next status and role for each transition. Consequence: the service checks the transition table, while ownership checks ensure restaurant and courier actions apply to their own orders. Status: accepted.
- **D9 - Customer-only order creation.** Context: staff-assisted order creation raises unresolved questions about who owns the order and how the intended customer is identified. Decision: keep `POST /orders` restricted to customers; staff receives 403. Consequence: `customerId` continues to come from the authenticated customer, and the existing order-ownership rules remain unchanged. Status: accepted; revisit staff order creation is decided.
- **D10 - Separate consumers for order-status events.** Context: a status change may need both an immediate live update and work that can be processed separately. Decision: `OrdersService` emits `order.status.changed`; `OrdersGateway` handles live updates, while `NotificationsListener` enqueues a job on the existing notifications queue. Consequence: the service does not depend directly on the gateway or queue processor. Status: Day73 implementation.
- **D11 - Restaurant-scoped dish-update events.** Context: restaurant users need to receive live information when one of their dishes changes. Decision: after a successful name or price update, `DishesService` emits `dish.updated` with the dish and restaurant identifiers; `OrdersGateway` sends the event to `restaurant:{id}`. Consequence: unrelated restaurant rooms do not receive the update. Status: Day73 implementation.

## 7. Known divergences

The first three Day70 divergences were addressed during Day72. Support-message ownership and refund transitions are intentionally deferred and documented in [`GAPS.md`](./GAPS.md); they are not Day73 implementation requirements. The remaining entries have target days.

| #   | Intended design                                                           | Current code                                                                                                                                                                                 | Day      |
| --- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | ~~Users can revoke refresh-token use through `POST /auth/logout`.~~       | ~~`AuthController.logout()` calls `AuthService.logout()`, which clears the user's stored refresh-token hash. Access tokens remain valid until expiry; per-device revocation remains a gap.~~ | ~~72~~   |
| 2   | ~~Restaurants can edit their own dishes and prices.~~                     | ~~`PATCH /dishes/:id` uses `UpdateDishDto` and `DishPolicy`; only the dish's restaurant owner or staff can update it.~~                                                                      | ~~72~~   |
| 3   | ~~Restaurant actors can perform their allowed order-status transitions.~~ | ~~`PATCH /orders/:id/status` uses the centralized `TRANSITIONS` table and role/ownership checks; staff can bypass the transition-role lookup.~~                                              | ~~72~~   |
| 4   | ~~Each support message belongs to a user; submission is authenticated.~~  | ~~Current `SupportMessage` has no `userId`; both support routes use `@Public()`. This is deliberately deferred; see `GAPS.md`.~~                                                             | Deferred |
| 5   | ~~Refund is separate from order status.~~                                 | ~~`REFUNDED` is in `ORDER_STATUSES` and seed data, but has no incoming/outgoing transition. This is deliberately deferred; see `GAPS.md`.~~                                                  | Deferred |
| 6   | Order status changes also enqueue customer notifications.                 | The Day72 baseline emits `order.status.changed` for the gateway, but has no `NotificationsListener` or status-notification job.                                                              | 73       |
| 7   | Successful dish name/price changes notify the owning restaurant room.     | The Day72 `DishesService.update()` saves the dish but does not emit `dish.updated`; the gateway does not yet handle that event.                                                              | 73       |
| 8   | Order-status event payload supports both live updates and notifications.  | The Day72 payload contains `orderId`, `status`, and `at`; it does not yet include the transition and customer details needed by the proposed notification flow.                              | 73       |
| 9   | Protected routes are marked protected in OpenAPI.                         | `/` requires JWT at runtime but has no `@ApiBearerAuth()`, so OpenAPI shows it as public.                                                                                                    | 74       |
| 10  | Every successful create returns `Location`.                               | Registration, support submission, and image uploads return 201 without `Location`.                                                                                                           | 74       |
| 11  | Each Postman route request asserts its response contract.                 | Day72 adds request coverage and assertions for the new endpoints and selected regressions. Some existing success requests still need a complete response-assertion review.                   | 74       |
| 12  | The domain layer has no framework dependency.                             | `src/common/policies/order.policy.ts` imports NestJS `Injectable`.                                                                                                                           | 74       |
| 13  | Order-confirmation notification is a durable queued job.                  | `OrdersService.create()` calls `NotificationsService.orderPlaced()` directly; no enqueue call for `ORDER_CONFIRMED_JOB` was found.                                                           | 74       |
