# Addis Eats API

Addis Eats is the NestJS backend for the Mesob House food-delivery application. It provides a versioned REST API for restaurants, dishes, customer orders, authentication and authorization, image uploads, email notifications, support-message triage, background jobs, and real-time updates.

## 1. Requirements

- Node.js 22.23.4 and npm. The project uses NVM to manage Node.js versions.
- Redis reachable at the host and port configured in `.env` (defaults: `127.0.0.1:6379`). BullMQ and Redis idempotency marks use Redis.
- Git, for cloning the repository and reviewing project changes.
- SMTP credentials only when `NODE_ENV=production`. In development, generated email HTML is saved under `tmp/mail/` instead of being sent through SMTP.

On Ubuntu, start the installed Redis service with:

```bash
sudo systemctl start redis-server
redis-cli ping
```

The expected Redis response is `PONG`. Keep Redis running while using the API.

## 2. Getting started

### 2.1 Clone and enter the project

Clone the repository, then enter the directory containing `package.json`:

```bash
git clone <repository-url>
cd addis-eats-api
```

### 2.2 Configure environment variables

Create your local environment file:

```bash
cp .env.example .env
```

Generate two different secrets:

```bash
openssl rand -base64 32
openssl rand -base64 32
```

Put the first value in `JWT_ACCESS_SECRET` and the second in `JWT_REFRESH_SECRET`. The values must be different, and each must contain at least 32 characters.

Review the remaining values in `.env`:

- `NODE_ENV` should be `development` for local work.
- `PORT` controls the API port (default `3000`).
- `REDIS_HOST` and `REDIS_PORT` identify the Redis server.
- `CORS_ORIGINS` lists browser origins allowed to access the API and its WebSocket namespace. Add your local frontend origin when it differs from the configured value.
- `APP_URL` is the public application URL used in links in notification emails.
- `UPLOAD_DIR` is the local directory used to store uploaded images.
- SMTP values are required only in production.
- `OPENAI_API_KEY` is optional; the project uses its configured fallback service when no key is supplied.

Do not commit `.env`. It contains local secrets and credentials. Commit `.env.example` only; it contains placeholder values.

### 2.3 Install dependencies

Install the exact dependency versions from the lockfile:

```bash
npm ci
```

### 2.4 Start Redis and seed the project

Make sure Redis is running and responds with `PONG`, then run:

```bash
npm run seed
```

The seed command builds the TypeScript project and prepares the demonstration data through the repository interfaces. The application also has baseline in-memory seed data. Because the current repositories are in memory, records created or changed during a run are lost when the API process restarts. Run the seed command when you need to prepare the demonstration data again.

### 2.5 Start the API

```bash
npm run start:dev
```

The API listens on the configured `PORT` (default `3000`). Stop the development server with `Ctrl+C`.

## 3. Development accounts and demonstration data

The following seeded accounts are intended for local development and course demonstrations only. Do not use these accounts or passwords in production.

| Email                   | Password              | Role                                |
| ----------------------- | --------------------- | ----------------------------------- |
| `customer@mesob.test`   | `Customer123!`        | Customer                            |
| `customer2@mesob.test`  | `Customer123!`        | Customer                            |
| `staff@mesob.test`      | `Staff123!`           | Staff                               |
| `courier@mesob.test`    | `Courier123!`         | Courier                             |
| `restaurant@mesob.test` | `MesobRestaurant123!` | Restaurant account for restaurant 1 |

The two customer accounts are used for ownership checks. The restaurant account is associated with restaurant 1. The seed data also includes restaurants, dishes, orders, and a support message for exercising the API.

If the account passwords in your local seed configuration have been changed, use the actual local values instead of the examples above.

## 4. Verify the API with Postman and Newman

The maintained Postman collection is:

```text
postman/addis-eats.postman_collection.json
```

The local environment template is:

```text
postman/local.postman_environment.example.json
```

Create a local copy:

```bash
cp postman/local.postman_environment.example.json postman/local.postman_environment.json
```

Import the collection and the copied environment into Postman. Select the local environment and enter the development account passwords in the matching password variables. Do not commit the local environment file because it can contain passwords and access tokens.

The collection is organised into these folders:

- `00 Setup`
- `01 Restaurants`
- `02 Orders`
- `03 Access control`
- `04 Security`
- `05 Async`
- `06 Dishes`
- `07 Authentication`
- `08 System & Health`
- `09 Event Loop & Workers`

Run the login requests in `00 Setup` to obtain fresh tokens before testing requests that require authentication. Some requests save values such as created resource IDs in the selected Postman environment. Save the environment after running setup requests when the collection or supporting scripts need those values on disk.

Run the API collection with Newman:

```bash
npm run test:api
```

The command runs the collection and generates an HTML report at:

```text
reports/api-tests.html
```

Keep the API running while Newman sends requests. The terminal output is the authoritative result for the current collection run; do not rely on an earlier report after changing the collection.

## 5. API documentation and OpenAPI export

When the application is running in a non-production environment, Swagger UI is available at:

```text
http://localhost:3000/docs
```

The versioned API base path is `/api/v1`. The health endpoint is `/api/v1/health`.

Export the OpenAPI specification with:

```bash
npm run openapi:export
```

Run the command with `.env` configured and Redis available. The export command starts the application in export mode, writes `openapi.json` in the project root, and closes the application.

After export:

1. Open `http://localhost:3000/docs` when the regular development server is running.
2. Check that routes are grouped under meaningful tags and have operation summaries.
3. Check request fields and examples, success responses, documented failure responses, and Bearer authentication on protected routes.
4. Import `openapi.json` into Postman as a separate collection, for example `Addis Eats API — OpenAPI review`.
5. Compare the generated collection with the maintained `Addis Eats API` collection.

Keep the existing manually organised Postman collection. It contains the requests and assertions used by Newman. Do not replace it with the generated OpenAPI collection or remove its tests during documentation review.

## 6. Architecture overview

The application follows a Controller → Service → Repository structure:

- **Controller:** receives HTTP requests, reads route parameters and request data, and returns responses.
- **Service:** coordinates application rules and operations.
- **Repository:** provides access to the data used by a service. The current implementations are in memory.

Repository implementations are registered through NestJS providers using the `useClass` pattern.

The main feature modules include authentication, orders, restaurants, dishes, support, and background jobs. Supporting modules provide configuration, storage, mail, Redis, notifications, and other shared services.

`AppModule` registers the feature modules and the global request pipeline. The pipeline includes throttling, JWT authentication, role authorization, request logging, timeout handling, exception formatting, and request validation. Middleware assigns or accepts a request ID so related HTTP and background-job log entries can be correlated.

The project also uses:

- **BullMQ and Redis** for queued work such as order-status notifications, support triage, and maintenance jobs.
- **EventEmitter2** to publish application events without making the service depend directly on each event consumer.
- **WebSockets** to deliver live order-status and restaurant-scoped dish updates.
- **Pino** for structured application logs.
- **Swagger/OpenAPI** to describe the HTTP API.

The diagrams and detailed module relationships are maintained in `DESIGN.md`.

## 7. Project documentation

Read the project documents in this order when learning the application:

| File                   | Purpose                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `DESIGN.md`            | Data model, API contract, architecture, module relationships, event flow, and technical decisions. |
| `GAPS.md`              | Known limitations, their impact, and when they may be addressed.                                   |
| `SECURITY.md`          | Security configuration, Day63 checks, and the Day73 security re-run.                               |
| `AUDIT.md`             | Project inventory, source-audit notes, and authorization-matrix instructions.                      |
| `docs/api-standard.md` | API response shape, status codes, headers, and conventions.                                        |
| `demo.md`              | Day74 eight-step demonstration guide, expected results, fallback, and rehearsal record.            |
