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

The API has **28 operations across 23 path patterns**. Day72 added `POST /auth/logout` and `PATCH /dishes/:id`; Day74 completes their generated documentation. Run `npm run openapi:export` after a source change, then review and commit the regenerated `openapi.json`. The Day69 Postman collection was extended with the later authentication, ownership, dish-update, and order-transition workflows; keep those requests and assertions rather than replacing the maintained collection when importing OpenAPI. The global throttle can also return 429; authentication routes have additional strict limits.

**API-standard audit:** all collection routes use `Page<T>`; order cancellation and logout return 204 with no body; role failures use 403 while ownership/privacy failures use 404; and dish/order prices and totals use santim. Resource-creating operations return a `Location` header when the endpoint defines a stable resource URI, such as order, restaurant, and dish creation. Registration and support submission return their accepted resource details in the response body. Image-upload operations return the updated parent-resource representation; they do not currently set a `Location` header. The root route is protected by JWT and is documented with the Bearer authentication scheme. `GET /restaurants/:restaurantId/dishes` already exists; it is not a missing endpoint. Order creation remains customer-only: `POST /orders` uses `@Roles('customer')`, so staff receives 403.

## 4. Architecture

### Layer diagram

```mermaid
flowchart TD
    A[HTTP / WebSocket<br/>Controllers and gateways] --> B[Application<br/>Services] --> C[Domain<br/>Types, policies, status rules] --> D[Infrastructure<br/>Repositories and technical adapters]
```

The intended dependency direction is downward. Controllers translate transport input/output; services coordinate use cases; domain rules express application decisions; framework-dependent providers are kept at the application boundary, and infrastructure sits behind contracts. The project follows Controller -> Service -> Repository. Repository interfaces currently use in-memory implementations registered with `useClass`; Module 5 will replace these with database-backed providers. `OrderPolicy` is a NestJS-injectable authorization provider registered in `OrdersModule` with the `useClass` provider pattern and used by `OrderPolicyGuard`.

### NestJS module graph (current design)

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

`AppModule` also configures Config, BullMQ, Schedule, static-file serving, throttling, EventEmitter, and Pino. `JobsModule` provides both `NotificationsProcessor` and `NotificationsListener`: the listener consumes order-confirmed and order-status events and adds jobs to the existing notifications queue; the processor handles those jobs. `OrdersGateway` consumes the same order-status event for live order-room updates and also consumes dish-update events for restaurant rooms. The module graph shows NestJS imports; the layer diagram shows architectural responsibilities. They answer different questions. This graph reflects `src/app.module.ts` and the feature `*.module.ts` files.

### Order and dish event flow

The order-creation flow uses the request correlation ID from the HTTP request. `OrdersService` saves the order, logs `order created`, and emits `order.confirmed` with the order ID, a unique confirmation `eventId`, and `reqId`. `NotificationsListener` uses the unique event ID for the BullMQ job ID and copies both IDs into the job data. `NotificationsProcessor` uses the event ID for the Redis sent marker, sends the confirmation email, and logs job completion with the original `reqId`. The unique event ID prevents a reused in-memory order ID from colliding with an older completed job or Redis marker. If Redis is unavailable when the job is enqueued, the existing direct-email fallback uses the same event ID for in-process duplicate protection so order creation can continue (Day68 decision).

Order-status changes remain a separate flow: `OrdersService` emits `order.status.changed`; `OrdersGateway` handles live order-room updates, while `NotificationsListener` queues the customer notification. Successful dish changes emit `dish.updated`; `OrdersGateway` sends the update only to the room for that dish's `restaurantId`.

```mermaid
flowchart TD
    OC[OrdersService saves new order] --> OCE[order.confirmed event with eventId and reqId]
    OCE --> NL[NotificationsListener]
    NL --> NQ[BullMQ notifications queue]
    NQ --> NP[NotificationsProcessor]
    NP --> NS[NotificationsService sends confirmation email]
    NP --> NC[Background job completed log with reqId]
    OS[OrdersService saves order status] --> OE[order.status.changed]
    OE --> OG[OrdersGateway]
    OG --> OR["order:{id} room - live status update"]
    OE --> NL2[NotificationsListener]
    NL2 --> NQ
    DS[DishesService saves dish update] --> DE[dish.updated]
    DE --> DG[OrdersGateway]
    DG --> RR["restaurant:{id} room - dish update"]
```

## 5. Cross-cutting concerns

| Concern        | Mechanism                                                               | One sentence for the document                                                                                                                                                                      |
| -------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication | Global `JwtAuthGuard`; `@Public()` opts out                             | A valid access token is required unless a route is public.                                                                                                                                         |
| Authorization  | `RolesGuard`, `@Roles()`, ownership guards, `OrderPolicy`, `DishPolicy` | Roles restrict routes; policies and ownership checks restrict individual resources.                                                                                                                |
| Validation     | Global `RequestValidationPipe`                                          | Bodies are transformed and reject undeclared fields; DTO validators check input rules.                                                                                                             |
| Errors         | Global `AllExceptionsFilter`                                            | Errors share one JSON response shape; structured server-error logs include the request ID, error message, stack, and cause when available.                                                                                                                     |
| Logging        | Pino structured logs, request IDs, redaction, logging interceptor      | The `http request received`, `order created`, `http response sent`, `order confirmation job queued`, and `Background job completed` records share `reqId`; credentials and contact fields are redacted.                                                                                                          |
| Configuration  | Global `ConfigModule` with Joi                                          | Required environment values are validated at startup; invalid configuration stops boot.                                                                                                            |
| Rate limiting  | 300/minute global; strict 5/15 minutes; registration 3/hour             | General traffic is limited, with tighter authentication and registration limits.                                                                                                                   |
| Async work     | BullMQ/Redis jobs, EventEmitter2, WebSocket                             | Order confirmation and order-status notifications use the existing retryable queue; support triage and orphan cleanup are also queued; live order and restaurant updates use WebSocket rooms. |

There is no server-side cache (public restaurant/dish reads set `Cache-Control: max-age=60`). `/health` is a liveness response, not a dependency-readiness check. Event-loop delay is measured every 10 seconds and logged at `debug` level; normal `info` output does not include the recurring measurements. There is no metrics export or distributed tracing.

## 6. Decisions

- **D1 - Integer santim.** Context: floating-point ETB can round inaccurately. Decision: store and calculate money as integer santim. Consequence: money fields and DTOs use santim; formatting happens at the display boundary. Status: accepted.
- **D2 - 404 for hidden resources.** Context: 403 can reveal that another user's resource exists. Decision: ownership failures return 404; role/action failures may return 403. Consequence: callers cannot distinguish a missing resource from one hidden by ownership; logs keep denial context. Status: accepted.
- **D3 - Repository interfaces.** Context: services should not depend on a storage engine. Decision: services use repository contracts; current providers use in-memory classes through `useClass`. Consequence: Module 5 can replace providers, but current records reset on restart. Status: accepted for this course stage.
- **D4 - Queue retryable background work.** Context: important jobs may fail temporarily. Decision: BullMQ/Redis retries queued jobs (five attempts with exponential backoff); events/WebSockets push status changes. Order confirmation and order-status notifications are enqueued on the existing notifications queue. Every order-confirmation event has a unique `eventId`, which is used for the job ID and Redis sent marker so a reused in-memory order ID cannot collide with an earlier confirmation. The originating HTTP `reqId` is carried separately for log correlation. If Redis is unavailable while enqueueing an order-confirmation job, the existing direct-email fallback allows order creation to continue. Consequence: successfully enqueued confirmation jobs are durable and retryable; the fallback applies only when enqueueing is unavailable. Status: updated and implemented on Day74.
- **D5 - No payment integration.** Context: this capstone focuses on the core ordering workflow. Decision: no payment gateway in this module. Consequence: orders record `CASH` or `TELEBIRR` but do not charge or settle payments. Status: accepted; out of scope.
- **D6 - Account-level refresh-token logout.** Context: the current authentication model stores one refresh-token hash per user. Decision: `POST /auth/logout` clears that stored hash. Consequence: refresh-token use is invalidated for the account, but individual device sessions cannot be revoked independently; an already-issued access token remains valid until expiry. Status: accepted for this course stage; per-device revocation remains a gap.
- **D7 - Controlled dish updates.** Context: a dish belongs to one restaurant. Decision: `PATCH /dishes/:id` accepts only `name` and `priceSantim`; it does not accept `available` or `restaurantId`. Consequence: a restaurant can update its own dish but cannot transfer it to another restaurant through this endpoint. Status: accepted.
- **D8 - Centralized order transitions.** Context: status rules should be visible in one place and should identify the permitted actor. Decision: `src/orders/transitions.ts` defines the allowed next status and role for each transition. Consequence: the service checks the transition table, while ownership checks ensure restaurant and courier actions apply to their own orders. Status: accepted.
- **D9 - Customer-only order creation.** Context: staff-assisted order creation raises unresolved questions about who owns the order and how the intended customer is identified. Decision: keep `POST /orders` restricted to customers; staff receives 403. Consequence: `customerId` continues to come from the authenticated customer, and the existing order-ownership rules remain unchanged. Status: accepted; revisit staff order creation is decided.
- **D10 - Separate consumers for order-status events.** Context: a status change may need both an immediate live update and work that can be processed separately. Decision: `OrdersService` emits `order.status.changed`; `OrdersGateway` handles live updates, while `NotificationsListener` enqueues a job on the existing notifications queue. Consequence: the service does not depend directly on the gateway or queue processor. Status: Day73 implementation.
- **D11 - Restaurant-scoped dish-update events.** Context: restaurant users need to receive live information when one of their dishes changes. Decision: after a successful name or price update, `DishesService` emits `dish.updated` with the dish and restaurant identifiers; `OrdersGateway` sends the event to `restaurant:{id}`. Consequence: unrelated restaurant rooms do not receive the update. Status: Day73 implementation.

## 7. Known divergences

**No unresolved design divergences remain at the end of Day74.** Earlier Day70–Day73 differences were either implemented or documented as deferred limitations in `GAPS.md`. Day74 reconciled the remaining documentation differences as follows:

- The protected root route now has `@ApiBearerAuth()` and an explicit 401 response; the generated OpenAPI document uses the named JWT Bearer scheme.
- The `order.confirmed` event carries a unique `eventId` for job/marker idempotency and the originating `reqId` for log correlation. The listener adds both IDs to the BullMQ job; the processor logs the same `reqId` on completion. The unique event ID prevents collisions when in-memory order IDs are reused. D4 describes the queued confirmation and Redis-unavailable direct-email fallback.
- `Location` is used by resource-creation endpoints that expose a stable resource URI, such as order, restaurant, and dish creation. Registration and support submission return their accepted resource details in the response body; the API does not require a separate `Location` header for every HTTP 201 response.
- The Postman collection is a maintained workflow and verification collection. It contains assertions for selected response contracts and important flows; the design does not require every manual request to have a separate assertion script.
- `OrderPolicy` remains a NestJS-injectable authorization provider used by `OrderPolicyGuard`. The architecture diagram describes responsibilities; it does not claim every policy class is framework-independent.

Support-message ownership, payment processing, per-device refresh-token revocation, and the other deferred limitations remain documented in `GAPS.md`.