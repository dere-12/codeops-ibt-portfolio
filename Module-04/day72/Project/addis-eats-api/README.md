# Addis Eats API (Mesob House)

Addis Eats is a NestJS backend for the Mesob House food-delivery application. It provides restaurant and dish resources, customer orders, authentication and role-based access, uploads, email notifications, support-message triage, background jobs, and real-time order updates.

## 1. Requirements

- Ubuntu 24.04 or another supported Linux/macOS/Windows environment.
- Node.js 22.23.4 and npm (the project is developed with NVM).
- Redis running and reachable at the host and port configured in `.env` (defaults: `127.0.0.1:6379`). BullMQ and the Redis idempotency service use it.
- SMTP credentials only when running with `NODE_ENV=production`. Development uses the local file-based mailer and writes messages to `tmp/mail/`.

## 2. Getting started

Clone the repository and enter the backend directory, then configure the environment:

```bash
cp .env.example .env
```

Generate two different secrets:

```bash
openssl rand -base64 32
openssl rand -base64 32
```

Paste the first result into `JWT_ACCESS_SECRET` and the second into `JWT_REFRESH_SECRET`. Both must be at least 32 characters and must not be the same. Review `CORS_ORIGINS` and add the origin of your local frontend when needed.

Install the locked dependencies:

```bash
npm ci
```

Start the local Redis service. On Ubuntu systems where Redis is installed as a system service:

```bash
sudo systemctl start redis-server
redis-cli ping
```

The expected Redis response is `PONG`.

The seed command applies the stable demonstration records through the repository interfaces. The in-memory repositories also load their baseline seed arrays when the API starts; records created during a run are lost when that process restarts.

Prepare the demonstration data and start the API:

```bash
npm run seed
npm run start:dev
```

The API uses the port configured by `PORT` (default `3000`). Stop the development server with `Ctrl+C`.

## 3. Accounts

These are development-only accounts created by the seed data. Do not reuse their passwords in production.

| Email                   | Password              | Role                      |
| ----------------------- | --------------------- | ------------------------- |
| `customer@mesob.test`   | `Customer123!`        | Customer                  |
| `customer2@mesob.test`  | `Customer123!`        | Customer                  |
| `staff@mesob.test`      | `Staff123!`           | Staff                     |
| `courier@mesob.test`    | `Courier123!`         | Courier                   |
| `restaurant@mesob.test` | `MesobRestaurant123!` | Restaurant (restaurant 1) |

There are two separate customer accounts so that ownership checks can be demonstrated. The restaurant account has only the restaurant role. The seed also provides a pending support message for the support-triage flow.

## 4. Testing

Build the backend:

```bash
npm run build
```

The primary API verification uses the Postman collection and Newman. Copy the example environment if you do not already have a local one:

```bash
cp postman/local.postman_environment.example.json postman/local.postman_environment.json
```

Fill in the account passwords and local environment values in Postman, start the API, and run:

```bash
npm run test:api
```

The command writes an HTML report to `reports/api-tests.html`.

## 5. API documentation

When the application is running in a non-production environment, Swagger UI is available at:

```text
http://localhost:3000/docs
```

The versioned API base path is `/api/v1`. The health endpoint is `/api/v1/health`. The exported OpenAPI specification is stored in `openapi.json` and can be refreshed with:

```bash
npm run openapi:export
```

## 6. Architecture

The application follows a Controller → Service → Repository structure. Controllers handle HTTP requests, services contain application logic, and repositories provide access to the current in-memory data.

`AppModule` imports the feature modules and configures the global request pipeline: throttling, JWT authentication, role authorization, logging, timeout handling, exception formatting, and request validation.

The main feature modules are `AuthModule`, `UsersModule`, `RestaurantsModule`, `DishesModule`, `OrdersModule`, `SupportModule`, and `JobsModule`. Supporting modules provide storage, mail, AI, Redis marks, notifications queues, and scheduled maintenance. A hand-drawn module dependency graph is part of the Day70 project evidence and should be photographed and committed under `docs/`.

## 7. Decisions

- Money values are stored as integer santim, not floating-point ETB values.
- API timestamps use ISO 8601 strings in UTC.
- Collection endpoints use the `Page<T>` shape documented in `docs/api-standard.md`.
- Ownership failures return `404 Not Found` to avoid revealing another user's resource.
- Request authentication is required by default; routes intended to be public use the `@Public()` decorator.
- Order-confirmation and support-triage work use the notifications queue. Development email output is written to `tmp/mail/`.
- In-memory repositories are retained for this course stage. Module5 introduces database-backed repository implementations.

## 8. Known gaps

See [`GAPS.md`](./GAPS.md) for the five prioritized limitations, their impact, and when they are expected to be addressed. Consistency checks and counts are recorded in [`AUDIT.md`](./AUDIT.md).
