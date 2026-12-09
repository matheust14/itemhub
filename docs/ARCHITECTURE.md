# Architecture and module conventions

## Current application shape

ItemHub is a React 18 + TypeScript SPA built with Vite. React Router owns route
composition; Firebase Auth, Firestore, and Storage are accessed by the client.
Vite aliases `@` to `src`, and TypeScript exposes `@/core`, `@/shared`, and
`@/features`. The project remains on its current stack; this refactor does not
change runtime behavior or service contracts.

The current domain entry points are:

| Domain     | Public entry                       | Responsibility                                                    |
| ---------- | ---------------------------------- | ----------------------------------------------------------------- |
| Calculator | `src/features/calculator/index.ts` | Calculator screen, expression logic, and calculation history      |
| Dashboard  | `src/features/dashboard/index.ts`  | Dashboard screen, detail view, and charts                         |
| Items      | `src/features/items/index.ts`      | Item list/detail and stock-movement history                       |
| Users      | `src/features/users/index.ts`      | User administration, approval UI, and user-administration service |
| Taxonomy   | `src/features/taxonomy/index.ts`   | Category and location administration                              |
| Reports    | `src/features/reports/index.ts`    | Inventory report screen and export flow                           |
| Audit      | `src/features/audit/index.ts`      | Audit-log screen and export flow                                  |

`src/app/routes/AppRoutes.tsx` lazy-loads feature public entries; authentication,
permission, and status-screen guards are isolated in `RouteGuards.tsx`, leaving
the route composition file at 241 lines. The former
`src/routes/AppRoutes.tsx`, `src/layouts/DashboardLayout.tsx`, and
`src/App.tsx` remain compatibility re-exports. The old
`src/pages/OperationalPages.tsx` is also a compatibility re-export only; new
callers must use the app entry and feature barrels.

## Migration map

| Before                                                                           | After                      |
| -------------------------------------------------------------------------------- | -------------------------- |
| `src/App.tsx`, `src/routes/AppRoutes.tsx`, and `src/layouts/DashboardLayout.tsx` | `src/app/`                 |
| Login, registration, recovery, access-status, and MFA pages in `src/pages/`      | `src/features/auth/pages/` |
| Shared UI kit in `src/components/UI.tsx`                                         | `src/shared/components/`   |
| Shared application entity types in `src/services/api.ts`                         | `src/shared/types/`        |
| `src/pages/Calculator.tsx` and calculator helpers                                | `src/features/calculator/` |
| `src/pages/Dashboard.tsx` and dashboard detail                                   | `src/features/dashboard/`  |
| `src/pages/Items.tsx`, item details, and movement screen                         | `src/features/items/`      |
| Admin users, approvals, profile/settings pages, and `src/services/adminUsers.ts` | `src/features/users/`      |
| Category/location screen in `src/pages/OperationalPages.tsx`                     | `src/features/taxonomy/`   |
| Inventory report screen in `src/pages/OperationalPages.tsx`                      | `src/features/reports/`    |
| Audit-log screen in `src/pages/OperationalPages.tsx`                             | `src/features/audit/`      |
| Firebase config in the old Firebase module                                       | `src/core/firebase/`       |
| Scattered role policy                                                            | `src/core/security/`       |

## Dependency direction

The intended dependency direction is:

```text
src/app and src/routes -> feature public entries -> src/shared and src/core
src/core and src/shared -> no feature imports
```

Feature internals should use relative imports within their own feature. Other
features and the app should import only the feature's `index.ts` public entry.
ESLint enforces import ordering and disallows imports through feature
subdirectories. Firebase client configuration belongs in
`src/core/firebase`; permission policy belongs in `src/core/security`.

The app's current logo component, hooks, contexts, services, and PDF code still
include legacy top-level folders. `src/components/UI.tsx` remains a compatibility
facade, but application consumers now import the UI kit through
`@/shared/components`. Avoid expanding legacy folders: when changing one of
these areas, move the related code behind a domain or core public API and update
consumers in the same change.

## Where new code belongs

- **`src/core/config`**: environment/configuration parsing and application-wide
  constants that do not depend on a feature.
- **`src/core/firebase`**: Firebase initialization and SDK-specific client
  configuration. Domain reads/writes should be owned by the relevant feature
  service, not by a presentational component.
- **`src/core/security`**: role normalization, permission policy, and reusable
  permission guards/hooks.
- **`src/shared/components`, `hooks`, `utils`, `types`, `styles`**: reusable,
  domain-neutral building blocks and models shared across domains only.
- **`src/features/<domain>/pages` and `components`**: route-level composition
  and UI.
- **`src/features/<domain>/hooks`**: UI state orchestration and service calls.
- **`src/features/<domain>/services`**: Firebase or backend I/O and data
  conversion for that domain.
- **`src/features/<domain>/domain` and `types`**: pure business rules and
  domain models.
- **`tests`**: focused characterization and regression tests.

Every feature should expose a single `index.ts` barrel and keep implementation
details private. Do not import from another feature's `pages`, `services`,
`hooks`, or other internal directories.

## Gradual migration status

Completed slices include the source aliases and Firebase configuration
foundation; authentication, calculator, dashboard, items, users, taxonomy,
reports, and audit route modules; centralized permission policy; shared UI and
entity types; and feature entry points. Login, registration, password recovery,
profile, and settings are separate pages. Item forms, cards, and tables are
separate components; the shared UI kit is split into form, card, modal,
navigation, metadata, skeleton, and toast modules. The app shell's notification
panel, dashboard header/sidebar/mobile navigation, route metadata, and
pending-approval notification hook/service are also isolated.

The items page delegates search, taxonomy filters, sort, and view-mode controls
to `ItemsFilters`; loading, error, empty, and card/table results to
`ItemsListingResults`; and batch selection controls to `ItemsBulkActions`.
Item-list preferences and code generation are in the feature utility module,
while paginated subscriptions and loading/error state are coordinated by
`useItemsListing`; touch/long-press selection and swipe quick actions are
coordinated by `useItemsSelection`. Form draft state, validation, image preview,
and save handling are coordinated by `useItemForm`; persisted filters and
duplicate/delete actions are coordinated by `useItemsPageFilters` and
`useItemsManagementActions`; paging controls are isolated in `ItemsPagination`.
The items page is now 315 lines. Dashboard chart rendering is isolated in
`DashboardDetailCharts`, separate from dashboard data loading and aggregation.
Chart aggregation, date-range calculation, and detail-label selection are
isolated in dashboard hooks and utilities; the detail dialog is now 251 lines.
Calculator keypad/scientific controls and history presentation are split into
dedicated components, leaving calculator orchestration in its page.
Inventory report PDF/CSV generation and export state are coordinated by
`useReportExports`, separate from the report listing UI.
Dashboard subscriptions, loading/error state, metrics, and recent-activity
aggregation are coordinated by `useDashboardData`; the dashboard page is now
248 lines.
Dashboard detail queries, loading, and error state are coordinated in
`useDashboardDetailData`. The audit page also delegates filter controls to
`AuditLogFiltersPanel` and log-card rendering, change expansion, and target
links to `AuditLogCard`. User administration delegates role/status badges,
identity, and action/card presentation to `AdminUserPresentation`; shared role
labels and display formatting are held in `features/users/utils`. Access
approval data mapping, Firestore subscriptions, and pagination are separated
into the access-request service and `useAccessRequests` hook. Dashboard chart,
quick-access, and recent-activity presentation now live in `DashboardPanels`;
period/category controls and summary metrics for dashboard details are isolated
in `DashboardDetailControls`. Access-request result layouts/actions are separate
components, and approval decision requests are isolated in `accessDecisions`;
the approvals page is now 296 lines. User role/block/removal confirmations and
undo actions are in `useAdminUserActions`; responsive user result rendering is
isolated in `AdminUsersResults`.
Item details now delegate stock action controls, movement history, and the
movement modal to `ItemStockPanels`. PDF generation uses separate shared
branding and layout helpers in `src/lib/pdf/`, with the existing
`src/lib/pdfReport.ts` API kept as a compatibility facade. Audit summary cards,
log result lists, and the mobile filter sheet are also isolated components.
Category and location form state, confirmation flows, and CRUD actions are
coordinated by `useTaxonomyActions`; the taxonomy page is now 292 lines.
CSV/PDF audit exports and their audit-event recording are coordinated by
`useAuditExports`. Audit subscriptions, pagination, summary indicators, and
stale-filter protection are coordinated by `useAuditLogData`; the audit page
is now 275 lines.

Remaining coupling to address in follow-up slices:

- `src/services/api.ts` is still a large legacy facade for item, taxonomy,
  movement, audit, and backup operations.
- Item Firestore queries and writes now live in
  `src/features/items/services/items.ts`; stock-movement access is isolated in
  `stockMovements.ts`, shared data conversion in `itemMappers.ts`, and error/session
  helpers in `itemServiceUtils.ts`. The item service remains under 300 lines,
  while `src/services/items.ts` is a temporary bridge for the legacy store until
  item mutations are removed from `src/services/api.ts`.
- Authentication state remains in `src/contexts/AuthContext.tsx` and
  `src/hooks/useAuth.ts`; authentication and profile/settings screens have
  moved into their feature folders, but auth state/services have not. The
  approved-session inactivity timer is isolated in `src/hooks/useSessionInactivity.ts`.
- Firebase SDK imports remain in legacy service modules and the auth context;
  move each domain's reads/listeners behind its feature service incrementally.
- Large modules remain, including item administration, user administration,
  approvals, authentication state, and the legacy API facade. Split
  these by cohesive UI/service responsibilities when touching the corresponding
  domain. Dashboard detail, calculator, and route-composition pages are now
  below 300 lines; the dashboard layout itself is 232 lines after extracting
  its shell components.
- The new import rule protects feature-alias subpaths; relative cross-feature
  imports should still be reviewed during code review and must be replaced by
  public-barrel imports.

The following source files still exceed 300 lines (line counts measured after
the current extraction):

| Lines | File                                 |
| ----: | ------------------------------------ |
|   315 | `src/features/items/pages/Items.tsx` |
|   616 | `src/services/api.ts`                |
|   395 | `src/contexts/AuthContext.tsx`       |

Firebase SDK imports still exist in the authentication context, app layout,
core Firebase config, and legacy service modules (`access`, `api`, `audit`,
`auth`, `backend`, `claims`, and `mfa`). Item-domain SDK operations are now
under `src/features/items/services`; the next safe step is to extract the
remaining domains and then remove the item compatibility adapter.

## Validation and contribution workflow

Before opening a change, run:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
```

Run `npm run test:security:rules` when changing Firebase rules or repository
authorization. Keep moves and behavior-preserving changes in separate,
reviewable commits. Preserve route behavior, access checks, Firebase document
shapes, realtime subscriptions, and export behavior when extracting a domain.

## Manual regression checklist

Run on desktop and a mobile viewport (including touch interaction). Use
accounts with admin, editor, and viewer roles:

- Sign in, sign out, reload, and confirm the account returns to the same
  approved/pending/blocked state.
- Open the dashboard and every detail card; check chart data, filters, close
  button, outside click, Escape, and browser back.
- Open item list and details. Confirm role-appropriate create/edit/delete and
  stock movement controls, search, pagination, images, and realtime updates.
- Open category/location management and the movement history. Confirm
  unauthorized controls stay unavailable and existing data remains readable
  according to the assigned role.
- Generate an inventory PDF and CSV; for admin, also export and inspect audit
  logs and test user approval/role management. Confirm non-admin accounts
  cannot open protected admin routes directly.
- Check navigation, responsive drawer/sidebar, confirmations, toast messages,
  theme, and loading/error/empty states.
