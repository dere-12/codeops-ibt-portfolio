# Addis Eats Backend API Testing Report (Day51–Day65)

## Introduction

This report organizes API test cases for the Addis Eats backend from Day51 through Day65. The tests are grouped by functionality and security area. Postman is used to send requests and inspect HTTP responses.

The Addis Eats backend runs locally at `http://localhost:3000`. This is the local server address used by Postman when the NestJS application is running on the same computer. The versioned REST API uses `http://localhost:3000/api/v1` as its API base URL, so the endpoint paths in this report begin with `/api/v1`. For example, the restaurants collection is available at `http://localhost:3000/api/v1/restaurants`.

**Local API base URL:** `http://localhost:3000/api/v1`

Uploaded images are served separately from the versioned REST API. The static-file base URL is `http://localhost:3000/static`; restaurant images are served under `/static/restaurants/`, and dish images are served under `/static/dishes/`. These static URLs are used to retrieve uploaded images, while the `/api/v1` URLs are used to interact with API endpoints.

**Static-file base URL:** `http://localhost:3000/static`

For endpoints that require authentication, Postman requests use a Bearer access token belonging to an account with the required role or resource ownership. IDs and uploaded filenames shown in examples refer to records or files available in the running application; use the actual values returned by the application when they differ.

This report documents selected HTTP endpoint tests performed through Postman. Checks that call an application service directly without sending an HTTP request, such as invoking `NotificationsService.orderPlaced()` twice to verify idempotency, are separate from the Postman endpoint test cases and are not included here.

## 1. Authentication

### Successful customer registration

**URL:** `POST — http://localhost:3000/api/v1/auth/register`

**Expected Result:** `201 Created`. A new customer account is created and the response returns the customer's public details without exposing the password or password hash.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Successful customer registration](screenshots/customer-registration-success.png)

### Duplicate email registration

**URL:** `POST — http://localhost:3000/api/v1/auth/register`

**Expected Result:** `409 Conflict`. The application rejects an email address that is already registered.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Duplicate email registration](screenshots/duplicate-email-registration.png)

### Successful customer login

**URL:** `POST — http://localhost:3000/api/v1/auth/login`

**Expected Result:** `200 OK`. The response contains an access token and a refresh token for valid credentials.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Successful customer login](screenshots/customer-login-success.png)

### Login with incorrect credentials

**URL:** `POST — http://localhost:3000/api/v1/auth/login`

**Expected Result:** `401 Unauthorized`. The application rejects incorrect credentials and does not issue tokens.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Login with incorrect credentials](screenshots/login-invalid-credentials.png)

### Successful refresh-token rotation

**URL:** `POST — http://localhost:3000/api/v1/auth/refresh`

**Expected Result:** `200 OK`. A valid refresh token is accepted and a new access/refresh token pair is returned. The previous refresh token is no longer valid.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Successful refresh-token rotation](screenshots/refresh-token-success.png)

### Reuse of an old refresh token

**URL:** `POST — http://localhost:3000/api/v1/auth/refresh`

**Expected Result:** `401 Unauthorized`. Reusing the refresh token that was replaced during rotation is rejected.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Old refresh token rejected](screenshots/old-refresh-token-rejected.png)

### Retrieve the authenticated user

**URL:** `GET — http://localhost:3000/api/v1/auth/me`

**Expected Result:** `200 OK`. The response returns the identity and roles of the user represented by the valid access token.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Retrieve authenticated user](screenshots/get-authenticated-user.png)

## 2. Resource API Testing

### Restaurants

#### Get all restaurants

**URL:** `GET — http://localhost:3000/api/v1/restaurants`

**Expected Result:** `200 OK`. The response contains a paginated restaurant collection with `items`, `total`, `limit`, and `offset`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get all restaurants](screenshots/get-all-restaurants.png)

#### Get restaurant by ID

**URL:** `GET — http://localhost:3000/api/v1/restaurants/1`

**Expected Result:** `200 OK`. The response returns the restaurant with ID `1`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get restaurant by ID](screenshots/get-restaurant-by-id.png)

#### Create a restaurant

**URL:** `POST — http://localhost:3000/api/v1/restaurants`

**Expected Result:** `201 Created`. A restaurant is created from valid data and the response includes the created restaurant. A valid access token is required.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Create a restaurant](screenshots/create-restaurant.png)

#### Create a restaurant - Failed

**URL:** `POST — http://localhost:3000/api/v1/restaurants`

**Expected Result:** `401 Unauthorized`. A restaurant is created only by staff members. A valid access token is required.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Create a restaurant](screenshots/create-restaurant-failed.png)

### Dishes

#### Get all dishes

**URL:** `GET — http://localhost:3000/api/v1/dishes`

**Expected Result:** `200 OK`. The response contains a paginated dish collection with `items`, `total`, `limit`, and `offset`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get all dishes](screenshots/get-all-dishes.png)

#### Get dish by ID

**URL:** `GET — http://localhost:3000/api/v1/dishes/1`

**Expected Result:** `200 OK`. The response returns the dish with ID `1`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get dish by ID](screenshots/get-dish-by-id.png)

#### Create a dish

**URL:** `POST — http://localhost:3000/api/v1/dishes`

**Expected Result:** `201 Created`. A valid dish is created for the restaurant identified in the request. Use the access token of the owner of that restaurant.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Create a dish](screenshots/create-dish-success.png)

#### Create a dish - Failed

**URL:** `POST — http://localhost:3000/api/v1/dishes`

**Expected Result:** `201 Created`. Only restaurant users may create dishes for their restaurant. Use the access token of the owner of that restaurant.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Create a dish](screenshots/create-dish-failed.png)

#### Get all dishes belonging to a restaurant

**URL:** `GET — http://localhost:3000/api/v1/restaurants/1/dishes`

**Expected Result:** `200 OK`. The response contains the dishes belonging to restaurant `1` in a paginated collection.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get restaurant dishes](screenshots/get-restaurant-dishes.png)

#### Get a specific dish from a restaurant

**URL:** `GET — http://localhost:3000/api/v1/restaurants/1/dishes/1`

**Expected Result:** `200 OK`. The response returns the requested dish only when it belongs to restaurant `1`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get a dish from a restaurant](screenshots/get-dish-from-restaurant.png)

### Orders

#### Get all orders for the authenticated customer

**URL:** `GET — http://localhost:3000/api/v1/orders`

**Expected Result:** `200 OK`. The response contains the orders visible to the authenticated customer. A customer should see their own orders, not every customer's orders. The response is paginated.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get customer orders](screenshots/get-customer-orders.png)

#### Get all orders - Failed

**URL:** `GET — http://localhost:3000/api/v1/orders`

**Expected Result:** `401 Unauthorized`. Authenticated users only can see orders.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get customer orders](screenshots/get-customer-orders-failed.png)

#### Get order by ID

**URL:** `GET — http://localhost:3000/api/v1/orders/1`

**Expected Result:** `200 OK` when the authenticated user is allowed to view order `1` (for example, its customer, assigned courier, or staff). Orders not visible to the user are not disclosed.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get order by ID](screenshots/get-order-by-id.png)

#### Create an order

**URL:** `POST — http://localhost:3000/api/v1/orders`

**Expected Result:** `201 Created`. A valid customer order is saved. The server calculates `totalSantim` from the selected dishes and quantities. The response includes the created order and its calculated total.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Create an order](screenshots/create-order-success.png)

#### Update order status

**URL:** `PATCH — http://localhost:3000/api/v1/orders/6/status`

**Expected Result:** `200 OK`. An assigned courier or staff member can make an allowed status transition. For this example, order `6` is seeded as `PREPARING` and assigned to courier ID `3`; changing it to `ON_THE_WAY` should succeed.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Update order status](screenshots/update-order-status.png)

#### Cancel a pending order

**URL:** `DELETE — http://localhost:3000/api/v1/orders/5`

**Expected Result:** `204 No Content`. The customer who owns the pending order can cancel it. The endpoint changes the order status to `CANCELLED`; it does not delete the order record.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Cancel an order](screenshots/cancel-order.png)

### Restaurant Orders

#### Get orders belonging to a restaurant

**URL:** `GET — http://localhost:3000/api/v1/restaurants/1/orders`

**Expected Result:** `200 OK`. The restaurant owner of restaurant `1` or a staff user can retrieve that restaurant's orders. Use the appropriate access token.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get restaurant orders](screenshots/get-restaurant-orders.png)

## 3. File Uploads & Static File Serving

### Upload a restaurant image

**URL:** `POST — http://localhost:3000/api/v1/restaurants/1/image`

**Expected Result:** `201 Created`. A restaurant owner uploading for their own restaurant, or a staff user, can upload a valid JPEG, PNG, or WebP image using the multipart form-data field named `file`. The response contains the updated restaurant image URLs.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Upload restaurant image](screenshots/upload-restaurant-image.png)

### Upload a dish image

**URL:** `POST — http://localhost:3000/api/v1/dishes/1/image`

**Expected Result:** `201 Created`. The owner of the restaurant offering the dish, or a staff user, can upload a valid JPEG, PNG, or WebP image using the multipart form-data field named `file`. The response contains the updated dish image URLs.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Upload dish image](screenshots/upload-dish-image.png)

### Reject an unsupported image format

**URL:** `POST — http://localhost:3000/api/v1/restaurants/1/image`

**Expected Result:** `422 Unprocessable Entity`. A file that is not an accepted JPEG, PNG, or WebP image is rejected.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject unsupported image](screenshots/reject-unsupported-image.png)

### Reject an image larger than 2 MB

**URL:** `POST — http://localhost:3000/api/v1/dishes/1/image`

**Expected Result:** `413 Payload Too Large`. An uploaded image that exceeds the 2 MB limit is rejected.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject image larger than 2 MB](screenshots/reject-image-over-2mb.png)

### Reject PHP disguised as JPEG

**URL:** `POST — http://localhost:3000/api/v1/dishes/1/image`

**Expected Result:** `422 Unprocessable Entity`. An uploaded image contains php file but declared as image/jpeg is rejected.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject image larger than 2 MB](screenshots/php-disguised-as-jpeg.png)

### Reject upload to another restaurant's resource

**URL:** `POST — http://localhost:3000/api/v1/restaurants/2/image`

**Expected Result:** `404 Not Found`. A restaurant owner who does not own restaurant `2` cannot upload or replace its image. The owner of restaurant `1` should be used for this test.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject upload to another restaurant](screenshots/reject-other-restaurant-image-upload.png)

### Reject upload to another restaurant's dish

**URL:** `POST — http://localhost:3000/api/v1/dishes/3/image`

**Expected Result:** `404 Not Found`. A restaurant owner cannot upload an image for a dish belonging to another restaurant. In the seed data, dish `3` belongs to restaurant `2`, while the test owner owns restaurant `1`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject upload to another restaurant's dish](screenshots/reject-other-restaurant-dish-image-upload.png)

### Retrieve an uploaded restaurant image

**URL:** `GET — http://localhost:3000/static/restaurants/<image-filename>.webp`

**Expected Result:** `200 OK`. The uploaded restaurant image is served as an image. Replace `<image-filename>` with the filename or URL returned by the upload operation.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get uploaded restaurant image](screenshots/get-uploaded-restaurant-image.png)

### Retrieve an uploaded dish image

**URL:** `GET — http://localhost:3000/static/dishes/<image-filename>.webp`

**Expected Result:** `200 OK`. The uploaded dish image is served as an image. Replace `<image-filename>` with the filename or URL returned by the upload operation.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Get uploaded dish image](screenshots/get-uploaded-dish-image.png)

## 4. API Security & Protection

### Attempt to enumerate other customers' orders

**URL:** `GET — http://localhost:3000/api/v1/orders/{{orderId}}`

**Expected Result:** `404 Not Found` for an order that belongs to another customer. The Day63 security exercise attempted order IDs `1–500`; an authenticated customer should not be able to discover other customers' orders. Use a customer access token and a representative order ID belonging to another customer, or use the original Postman collection-runner test.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Order enumeration protection](screenshots/order-enumeration-protection.png)

### Reject privilege escalation during registration

**URL:** `POST — http://localhost:3000/api/v1/auth/register`

**Expected Result:** `400 Bad Request`. Registration with an unexpected property such as `"roles": ["staff"]` is rejected. A customer must not be able to assign themselves a privileged role.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject registration role escalation](screenshots/reject-registration-role-escalation.png)

### Exceed the login rate limit with repeated incorrect credentials

**URL:** `POST — http://localhost:3000/api/v1/auth/login`

**Expected Result:** The first five incorrect login attempts return `401 Unauthorized`. The sixth attempt within the 15-minute window returns `429 Too Many Requests` and includes a `Retry-After` header.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Login rate limit exceeded](screenshots/login-rate-limit-exceeded.png)

### Reject an oversized JSON request body

**URL:** `POST — http://localhost:3000/api/v1/auth/register`

**Expected Result:** `413 Payload Too Large`. A JSON request body of approximately 5 MB is rejected because the configured request-body limit is 1 MB.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject oversized JSON body](screenshots/reject-oversized-json-body.png)

### Reject access to a protected endpoint without a token

**URL:** `GET — http://localhost:3000/api/v1/auth/me`

**Expected Result:** `401 Unauthorized`. A protected endpoint cannot be accessed without a valid Bearer access token.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject request without token](screenshots/reject-request-without-token.png)

### Reject an expired access token

**URL:** `GET — http://localhost:3000/api/v1/auth/me`

**Expected Result:** `401 Unauthorized`. An expired access token is rejected.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject expired access token](screenshots/reject-expired-access-token.png)

### Disable Swagger documentation in production

**URL:** `GET — http://localhost:3000/docs`

**Expected Result:** `404 Not Found` when the application is started with `NODE_ENV=production`. Swagger documentation is configured only for non-production environments. Restart the application in production mode for this check.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Swagger disabled in production](screenshots/swagger-disabled-in-production.png)

### Reject a CORS preflight from an unapproved origin

**URL:** `OPTIONS — http://localhost:3000/api/v1/restaurants`

**Expected Result:** The response must not grant the unapproved origin access; in particular, it must not return an `Access-Control-Allow-Origin` header authorizing that origin. Send an `Origin` header for a domain not listed in `CORS_ORIGINS`, along with `Access-Control-Request-Method: GET`. Postman can show the response headers, but unlike a browser it does not enforce CORS restrictions itself.

**Postman Test Result Screenshot:**

![Screenshot placeholder — CORS preflight from an unapproved origin](screenshots/cors-unapproved-origin.png)

### Verify that an internal error does not expose sensitive details

**URL:** _Use the exact method and endpoint from the Day63 Postman request that triggered the internal server error. The endpoint is not identified in `SECURITY.md` and must be filled in from the original Postman test._

**Expected Result:** `500 Internal Server Error` with the standard error response. The response must not expose a stack trace, source-code paths, or internal implementation details.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Internal error response](screenshots/internal-error-response.png)

### Reject a customer attempting a restaurant-only operation

**URL:** `POST — http://localhost:3000/api/v1/dishes`

**Expected Result:** `403 Forbidden`. A customer account without the `restaurant` or `staff` role cannot create a dish. Use a valid request body and a customer access token so the role restriction is the part being tested.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject customer dish creation](screenshots/reject-customer-dish-creation.png)

### Reject a restaurant owner accessing another restaurant's orders

**URL:** `GET — http://localhost:3000/api/v1/restaurants/2/orders`

**Expected Result:** `404 Not Found`. A restaurant owner associated with restaurant `1` cannot retrieve orders belonging to restaurant `2`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject access to another restaurant's orders](screenshots/reject-other-restaurant-orders.png)

### Day63 check: Customer attempts to cancel an order that cannot be cancelled

**URL:** `DELETE — http://localhost:3000/api/v1/orders/1`

**Expected Result:** The Day63 `SECURITY.md` records `403 Forbidden` for this exercise. **Recheck this case against the current Day65 project before finalizing the expected result:** the current implementation can return `409 Conflict` when the customer owns an order that is not `PENDING`, or `404 Not Found` when the order is not owned by that customer. Use the same account and order conditions as the original Day63 test when repeating it.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Customer order cancellation security](screenshots/customer-order-cancellation-security.png)

### Exceed the global API rate limit

**URL:** `GET — http://localhost:3000/api/v1/restaurants`

**Expected Result:** `429 Too Many Requests` after the configured limit of 300 requests within 60 seconds is exceeded. The response should include a `Retry-After` header when supplied by the throttler.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Global API rate limit](screenshots/global-api-rate-limit.png)

## 5. Validation & Error Handling

### Reject an order with invalid request data

**URL:** `POST — http://localhost:3000/api/v1/orders`

**Expected Result:** `400 Bad Request`. Invalid or missing required order fields are rejected by request validation.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject invalid order data](screenshots/reject-invalid-order-data.png)

### Reject an order from a closed restaurant

**URL:** `POST — http://localhost:3000/api/v1/orders`

**Expected Result:** `409 Conflict`. The order is rejected when the selected restaurant is closed. In the seed data, restaurant `3` is closed; use a dish belonging to that restaurant to reach the closed-restaurant check.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject order from closed restaurant](screenshots/reject-order-from-closed-restaurant.png)

### Reject a dish that does not belong to the selected restaurant

**URL:** `POST — http://localhost:3000/api/v1/orders`

**Expected Result:** `422 Unprocessable Entity`. The order is rejected when a selected dish belongs to a different restaurant's menu. For example, select restaurant `1` and dish `7`, which belongs to restaurant `4` in the seed data.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject dish from another restaurant](screenshots/reject-dish-from-another-restaurant.png)

### Reject an invalid order status value

**URL:** `PATCH — http://localhost:3000/api/v1/orders/6/status`

**Expected Result:** `400 Bad Request`. A status value that is not one of the supported order statuses is rejected by validation.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject invalid order status](screenshots/reject-invalid-order-status.png)

### Reject an invalid order-status transition

**URL:** `PATCH — http://localhost:3000/api/v1/orders/1/status`

**Expected Result:** `409 Conflict`. A valid status value is still rejected when the transition is not allowed. For example, order `1` is seeded as `PREPARING`; attempting to move it directly to `DELIVERED` is not an allowed transition. Use a staff access token for this test.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Reject invalid status transition](screenshots/reject-invalid-status-transition.png)

### Verify the standard resource-not-found error response

**URL:** `GET — http://localhost:3000/api/v1/restaurants/999`

**Expected Result:** `404 Not Found`. The response follows the standard error format and includes `statusCode`, `message`, `path`, `timestamp`, and `requestId`.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Standard not found error](screenshots/standard-not-found-error.png)

## 6. Email & Notifications

### Create an order and generate its confirmation email

**URL:** `POST — http://localhost:3000/api/v1/orders`

**Expected Result:** `201 Created`. Order creation succeeds. In development, `ConsoleMailerService` logs a masked recipient and the email subject, then saves the rendered HTML email under `tmp/mail/`. The subject includes the restaurant name and order total. Open the generated HTML file in a browser to inspect its content. No real email is sent in development.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Order confirmation generated](screenshots/order-confirmation-generated.png)

### Verify order creation when the email provider fails

**URL:** `POST — http://localhost:3000/api/v1/orders`

**Expected Result:** `201 Created` even when the deliberately broken mailer throws an error. The email failure is logged, but it does not change the successful order response. This test temporarily selects `BrokenMailerService`; restore the normal `MailModule` provider after the exercise check.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Order created during email failure](screenshots/order-created-during-email-failure.png)

## 7. System, Health & Request Tracking

### Check API health

**URL:** `GET — http://localhost:3000/api/v1/health`

**Expected Result:** `200 OK`. The public health endpoint returns `{ "ok": true }` and does not require an access token.

**Postman Test Result Screenshot:**

![Screenshot placeholder — API health check](screenshots/api-health-check.png)

### Retrieve the API welcome message

**URL:** `GET — http://localhost:3000/api/v1`

**Expected Result:** `200 OK`. The API returns its welcome message. Use a valid Bearer access token because this route is not marked public in the current application.

**Postman Test Result Screenshot:**

![Screenshot placeholder — API welcome message](screenshots/api-welcome-message.png)

### Open Swagger API documentation in development

**URL:** `GET — http://localhost:3000/docs`

**Expected Result:** `200 OK`. Swagger UI is available when the application is running in a non-production environment.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Swagger API documentation](screenshots/swagger-api-documentation.png)

### Verify request ID propagation

**URL:** `GET — http://localhost:3000/api/v1/health`

**Expected Result:** `200 OK`. Send a custom `X-Request-ID` request header, for example `postman-day65-001`. The response includes the same value in its `X-Request-ID` header.

**Postman Test Result Screenshot:**

![Screenshot placeholder — Request ID propagation](screenshots/request-id-propagation.png)

## Conclusion

This report brings together the selected Addis Eats backend tests covered from Day51 through Day65. The test cases examine the main API resources, authentication and access controls, file uploads, request validation, error handling, rate limiting, email notifications, and basic system operations. Together, these checks provide evidence of how the backend responds to normal requests and to invalid or unauthorized actions. The Postman screenshots attached to each test case record the observed responses for the tests that have been executed.
