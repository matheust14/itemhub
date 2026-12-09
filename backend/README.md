# ItemHub Security API

Java 21 / Spring Boot 3 API that verifies Firebase ID tokens, checks the current
Firestore user profile on every request, authorizes the ItemHub roles, and owns
sensitive writes and their audit records. The React app remains on Vercel.

## Run locally

1. Install JDK 21 and Maven 3.9+.
2. Set `FIREBASE_PROJECT_ID` and `FIREBASE_STORAGE_BUCKET`.
3. Use Application Default Credentials (`gcloud auth application-default login`)
   or set `FIREBASE_SERVICE_ACCOUNT_JSON` to a secret-managed service-account JSON
   value. Do not put a service-account key in this repository.
4. Set `FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`.
5. Run `mvn spring-boot:run` from `backend/`, or `mvn -f backend/pom.xml spring-boot:run`
   from the repository root.

The API listens on port 8080. With no Firebase credentials, the process can start
for local tests, but authenticated API operations return a generic 503 response.

## Authentication and authorization

Send the Firebase ID token as `Authorization: Bearer <ID_TOKEN>`. The API calls
`FirebaseAuth.verifyIdToken(token, true)`, requires a verified email, then reads
`users/{uid}` from Firestore on each request. The current profile, not a stale
token claim, is authoritative for account status and role. A changed or blocked
profile takes effect on the next request; role changes also update claims and
revoke refresh tokens.

Roles match the existing app: `VIEWER`, `USER`, `MODERATOR`, `ADMIN`,
`SUPER_ADMIN`. Unknown roles fail closed to `VIEWER`.

## Endpoints

All endpoints below except health require a valid Bearer token and an approved,
active account. Access requests additionally allow verified users whose account
is pending or rejected.

| Method and path | Minimum permission |
|---|---|
| `GET /actuator/health` | Public, health only |
| `GET /api/auth/me` | Verified email |
| `POST /api/request-access` | Verified email; pending/rejected allowed |
| `POST /api/login-event` | `VIEW` |
| `POST /api/items` | `CREATE` |
| `PUT /api/items/{id}` | `EDIT` |
| `DELETE /api/items/{id}` | `DELETE` |
| `POST /api/items/{id}/movements` | `EDIT` |
| `POST /api/items/{id}/image` | `CREATE` or `EDIT`; multipart `file`, max 5 MB |
| `POST /api/categories`, `PUT/DELETE /api/categories/{id}` | `MANAGE_TAXONOMY` |
| `POST /api/locations`, `PUT/DELETE /api/locations/{id}` | `MANAGE_TAXONOMY` |
| `POST /api/approve-access`, `POST /api/reject-access` | `APPROVE_USERS` |
| `POST /api/set-role`, `POST /api/set-blocked` | `MANAGE_PERMISSIONS` |
| `POST /api/remove-user` | `REMOVE_USERS` (`SUPER_ADMIN`) |
| `GET /api/admin/audit` | `VIEW_AUDIT` |
| `POST /api/audit/export` | `VIEW_AUDIT` |
| `GET /api/dashboard?days=7\|30\|365` | `VIEW` |
| `POST /api/ai/stock-analysis` | `VIEW`, limited to 5 requests/minute |
| `GET /api/reports/inventory?pageSize=100&cursor=...` | `VIEW` |
| `POST /api/admin/reset` | `SUPER_ADMIN` |
| `POST /api/clear-audit-logs` | `CLEAR_AUDIT`, returns 409 by design |
| `GET /api/users/{uid}` | Own profile or `MANAGE_PERMISSIONS` |

JSON errors have `code`, a generic/user-safe `message`, and `correlationId`.
Validation errors return 400, invalid/revoked tokens 401, insufficient permission
403, missing resources 404, conflicts 409, oversized bodies 413, and rate limits
429 with `Retry-After`. For example:

```http
POST /api/items
Authorization: Bearer <ID_TOKEN>
Content-Type: application/json

{"name":"Cabo USB","code":"CABO-01","categoryId":"cat-1","locationId":"loc-1","quantity":12,"minQuantity":2,"unit":"un"}
```

```json
{"code":"invalid_request","message":"Revise os dados enviados e tente novamente.","correlationId":"..."}
```

The API rejects unknown JSON properties and bounds page sizes. Audit documents
are written only by the server, include actor/action/resource, UTC server time,
IP and user-agent, and are append-only. Clearing audit history is deliberately
disabled; use a retention/export process outside the application.
JSON request bodies are limited to 1 MiB and multipart uploads to 6 MiB total
(individual images remain limited to 5 MiB).

## AI stock analysis

The dashboard offers an on-demand analysis through `POST /api/ai/stock-analysis`.
It accepts `{"periodDays":7}`, `{"periodDays":30}`, or `{"periodDays":365}` and
requires the same server-side `VIEW` permission as the dashboard. The endpoint is
limited to five requests per minute per user and IP. It reuses the server's
dashboard aggregates and validates the model's structured response before returning
it; it cannot execute inventory changes.

In production, the frontend calls the Vercel serverless function at
`POST /api/ai/stock-analysis`. That function forwards the Firebase ID token and
App Check token to this API's protected `GET /api/dashboard` endpoint, then sends
only the returned aggregate metrics to Gemini. The Java API remains the authority
for authentication, current profile status, and `VIEW` permission; no Firebase
service-account credential is needed in Vercel for this integration.

Configure these Vercel project environment variables for Production (and Preview
if desired):

| Variable            | Value                                                                  |
| ------------------- | ---------------------------------------------------------------------- |
| `GEMINI_API_KEY`    | Secret key created in Google AI Studio; do not prefix with `VITE_`     |
| `GEMINI_MODEL`      | `gemini-3.8-flash` (optional; this is the default)                     |
| `JAVA_API_BASE_URL` | The Java API origin, e.g. `https://YOUR_CLOUD_RUN_URL`, without `/api` |

`JAVA_API_BASE_URL` should match the existing `VITE_API_BASE_URL` value. Vercel
keeps `GEMINI_API_KEY` server-side; it is not embedded in the frontend bundle.
This setup does not require Secret Manager or a new Google Cloud billing setup.
Gemini Free Tier availability and quotas are account/model-dependent, and the
existing Java API still needs to be deployed and reachable for dashboard data.

For local development, the dashboard calls the Java AI endpoint directly. Set
`GEMINI_API_KEY` in the local backend process environment and optionally
`GEMINI_MODEL`; `.env.example` lists the variable names but contains no
credentials. Never commit the key.

Only aggregate totals, status counts, category labels/counts and daily movement
counts are sent to Google's Gemini API. Item records/IDs, user details, audit
events, credentials and images are not included. Category labels are user-managed
text, so review your privacy notice and Google's API data-use terms before
production use. AI output is advisory and displayed as text; users should verify
the underlying dashboard figures before acting. Provider quotas and free-tier
availability are controlled by Google and can change.

To enable in production: create a Gemini API key in Google AI Studio, add
`GEMINI_API_KEY`, `GEMINI_MODEL`, and `JAVA_API_BASE_URL` to the Vercel project
environment, then redeploy the frontend so the serverless function is published.
Verify the Java API's `/actuator/health` and invoke the analysis from the
dashboard. Do not expose the Gemini key through a `VITE_` variable.

## Firebase and real-time reads

Approved-user reads/listeners for inventory, users/access requests, notifications,
and audit remain direct in Firestore so existing live UI updates continue. The
client cannot create, update, or delete inventory, movements, taxonomy, access
requests, protected user fields, audit records, or Storage objects. Those writes
must use this API. Calculator history remains a per-user direct write.

The Java service account needs only the required Firebase Authentication, Firestore,
and Storage permissions. Storage rules require the Storage↔Firestore integration.
Enable Firebase App Check for the web app and enforce it for Firebase client
services. API App Check enforcement should be enabled after the front-end sends
the App Check token in `X-Firebase-AppCheck`.

## Docker and Cloud Run

Build locally with `docker build -t itemhub-security-api backend` and run with
Cloud Run's attached service account / local ADC. The multi-stage image runs as a
non-root user and exposes only health. See `cloudrun-service.yaml` for the Cloud
Run template. Configure the runtime service account with least-privilege
Firebase/Storage IAM, set exact `FRONTEND_ORIGINS`, and use Secret Manager for
any future external integration secrets. Do not set a service-account key in Cloud Run; use
Application Default Credentials.

On Vercel configure the public build variable
`VITE_API_BASE_URL=https://YOUR_CLOUD_RUN_SERVICE_URL`, then redeploy the frontend.
The value is an origin (without `/api`). Vercel's existing handlers can be used
while deploying the Java service, but all ItemHub write paths require the Java
API once the tightened Firebase Rules are deployed.

## Deployment and manual security checks

1. Create a dedicated service account and grant narrowly scoped Firebase
   Authentication, Firestore, and Storage roles; do not download a key for Cloud
   Run. For local development, use ADC or a key stored outside the repository.
2. New access requests create a Firestore notification for the live admin UI; no
   user details are sent to an external email provider.
3. Enable App Check with reCAPTCHA Enterprise or reCAPTCHA v3, register the
   production Vercel domain, then enforce it for Auth/Firestore/Storage.
4. Rotate any service-account key through IAM/Secret Manager; never commit it.
5. Build/push the Docker image, deploy the Cloud Run service using the attached
   service account, verify `/actuator/health`, and set the service URL in Vercel.
6. Manually test missing/invalid/revoked tokens, unverified/pending/blocked/
   removed users, each role, self-role changes, last-admin protection, item CRUD,
   upload MIME spoofing, audit pagination/immutability, 429 responses, and both
   localhost and production CORS origins.

The included tests exercise role authorization, authentication rejection,
request validation, HTML sanitization, rate limits, audit-event construction,
and Firebase Rules that deny direct client writes to protected collections.
They are a unit/rules baseline rather than full Firebase Admin integration
tests. This baseline does not provide a distributed rate limit store; the
in-memory limiter is per Cloud Run instance. Use a shared
Redis/Memorystore limiter and monitoring/alerting before high-volume production.
