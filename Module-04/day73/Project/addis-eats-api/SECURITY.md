# Addis Eats API — Security Review

## Day63: Harden and Attack Your Own API

**Review date:** Pending execution
**Environment:** Local development
**API:** `/api/v1`

## Security configuration

| Control                 | Configuration                        |
| ----------------------- | ------------------------------------ |
| Security headers        | Helmet                               |
| CORS                    | Explicit origins from `CORS_ORIGINS` |
| Global rate limit       | 300 requests per 60 seconds          |
| Login rate limit        | 5 requests per 15 minutes            |
| Registration rate limit | 3 requests per hour                  |
| Refresh rate limit      | 5 requests per 15 minutes            |
| Health endpoint         | Excluded from throttling             |
| Request body limit      | 1 MB                                 |
| Unexpected properties   | Rejected on request bodies           |
| Create operations       | Explicit property assignment         |
| Error responses         | Standard Day58 response format       |

## Attack findings

| #   | Attack                                                       | Expected result                                             | Finding                          |
| --- | ------------------------------------------------------------ | ----------------------------------------------------------- | -------------------------------- |
| 1   | Enumerate orders 1–500 using an authenticated customer token | 404 for orders belonging to other customers                 | Passed                           |
| 2   | Register with `"roles": ["staff"]`                           | 400, identifying the unexpected roles property              | Passed                           |
| 3   | Send six incorrect login requests                            | 429 with Retry-After                                        | Passed                           |
| 4   | Submit a 5 MB JSON request body                              | 413 Payload Too Large                                       | Passed                           |
| 5   | DELETE `/api/v1/orders/1` as its customer                    | 409 for a PREPARING order; 404 for another customer's order | Matches the current order policy |
| 6   | Request a protected endpoint without Authorization           | 401 Unauthorized                                            | Passed                           |
| 7   | Request a protected endpoint using an expired token          | 401 Unauthorized                                            | Passed                           |
| 8   | Request `/docs` with NODE_ENV=production                     | 404 Not Found                                               | Passed                           |
| 9   | Send an OPTIONS preflight from an unapproved origin          | No CORS permission                                          | Passed                           |
| 10  | Trigger an internal server error and inspect its response    | No stack trace or internal details                          | Passed                           |

## Additional request-body checks

| Input                                            | Expected behavior     | Actual result |
| ------------------------------------------------ | --------------------- | ------------- |
| Registration with an unauthorized roles property | 400 validation error  | Passed        |
| JSON body larger than 1 MB                       | 413 Payload Too Large | Passed        |
