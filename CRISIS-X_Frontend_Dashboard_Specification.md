# CRISIS-X Frontend Dashboard Specification

## 1. Project Overview

**CRISIS-X** is an emergency operations dashboard for an Autonomous
Crisis Resource Allocation Engine. It helps crisis coordinators
understand a simulated disaster, monitor survivor sectors and supply
depots, review resource shortages, and inspect recommendations produced
by the allocation engine.

The frontend is a decision-support interface. It must make the situation
easy to understand at a glance and make every important action
discoverable. It should not pretend that simulated data is live
emergency intelligence.

### Primary goals

-   Give operators one clear overview of the current crisis.
-   Show where survivor sectors, depots, threats, and blocked routes are
    located.
-   Make resource availability and unmet demand easy to compare.
-   Let users create and modify disaster scenarios.
-   Present optimization results in a transparent, explainable way.
-   Show how allocations change when conditions change.
-   Provide a polished, responsive interface suitable for a project
    demonstration.

## 2. Users and Main Workflow

The main user is a crisis coordinator or evaluator exploring a simulated
disaster scenario.

Typical workflow:

1.  Open the command dashboard.
2.  Review the overall crisis status and critical alerts.
3.  Open the map to inspect sectors, depots, threat zones, and routes.
4.  Review sector needs and depot inventories.
5.  Run the resource allocation engine.
6.  Inspect allocations, unmet demand, route choices, and explanations.
7.  Change a condition, such as blocking a route or increasing demand.
8.  Re-run allocation and compare the new result with the previous
    result.
9.  Review analytics and export a summary report.

## 3. Overall Application Layout

Use a desktop-first command-center layout that also works on tablets and
mobile screens.

### Persistent navigation

A left sidebar on desktop should contain:

-   **Overview** -- main command dashboard.
-   **Crisis Map** -- geographical view of sectors, depots, routes, and
    threats.
-   **Sectors** -- survivor-sector list and detailed sector information.
-   **Resources** -- depot inventory and resource availability.
-   **Allocations** -- optimization runs and distribution results.
-   **Simulation** -- controls for changing crisis conditions.
-   **Analytics & Reports** -- performance charts and report generation.
-   **Settings** -- scenario configuration and application preferences.

On smaller screens, collapse the sidebar into a drawer or compact
navigation menu.

### Top bar

The top bar should include:

-   Product name and logo: **CRISIS-X**.
-   Current scenario name.
-   Scenario status: Draft, Running, or Completed.
-   Last simulation update time.
-   Notifications or active alerts.
-   User/profile menu if authentication is implemented.

Show a clear **SIMULATION MODE** indicator whenever the application is
using generated or sample data.

## 4. Visual Design Direction

### Style

Use a professional emergency-operations aesthetic. The interface should
feel analytical, calm, and readable rather than like a game or a
science-fiction movie prop.

Suggested direction:

-   Dark navy or charcoal application background.
-   Slightly lighter cards and panels.
-   High-contrast text.
-   Restrained use of status colors.
-   Thin borders and subtle shadows.
-   Consistent spacing and typography.
-   Clear data labels and units.

### Status colors

Use colors consistently:

-   **Red:** Critical shortage, blocked route, severe threat.
-   **Amber:** Warning, approaching shortage, elevated threat.
-   **Green:** Sufficient resources, accessible route, resolved alert.
-   **Blue:** Informational data, selected items, system activity.
-   **Grey:** Inactive, unavailable, or neutral information.

Do not communicate status using color alone. Include text labels or
icons for accessibility.

### Components

Create reusable components for:

-   Metric cards.
-   Status badges.
-   Alert rows.
-   Data tables.
-   Filter bars.
-   Charts and chart legends.
-   Map markers and map popups.
-   Confirmation dialogs.
-   Empty, loading, and error states.
-   Toast notifications.

## 5. Main Dashboard: Overview

The Overview page is the main command-center screen. It should answer
four questions immediately:

1.  How severe is the current crisis?
2.  How many people and sectors are affected?
3.  Which resources are running low?
4.  What needs attention first?

### A. KPI cards

Display a row or responsive grid of metric cards:

-   **Survivors affected** -- total population across all active
    sectors.
-   **Active sectors** -- number of sectors in the scenario.
-   **Critical sectors** -- number of sectors with critical needs or
    access issues.
-   **Available resources** -- summary of inventory, with a way to
    inspect individual resource types.
-   **Unmet demand** -- quantity or percentage of demand not currently
    satisfied.
-   **Active threats** -- count of active threat events.

Each card should have a clear label, value, unit, and optional
comparison with the previous simulation run. Do not show fabricated
percentages or trends.

### B. Crisis map preview

Show a large map panel with:

-   Survivor-sector markers.
-   Supply-depot markers.
-   Threat-zone overlays.
-   Blocked or risky routes.
-   A legend explaining all symbols.
-   A button or link to open the full Crisis Map.

Selecting a sector should reveal a short summary: population, severity,
resource shortages, and access status.

### C. Critical alerts

Show the most important alerts first, for example:

-   Sector S3 has a critical medical shortage.
-   Route R2 is blocked.
-   Depot D1 has insufficient water inventory for current demand.
-   Sector S5 is at risk of running out of water.

Each alert should include severity, affected entity, concise
explanation, and a link to the relevant detail page.

### D. Resource overview

Use compact horizontal bars or small charts to show available versus
required quantities for:

-   Water (litres).
-   Medical supplies (use a clearly defined unit, such as kits or
    units).
-   Power (kWh or another defined unit).

Keep units consistent throughout the application.

### E. Recent activity

Show a chronological feed of meaningful events:

-   Allocation run completed.
-   Threat level changed.
-   Route blocked or reopened.
-   Inventory updated.
-   Scenario demand modified.

Each activity item should have a timestamp and source, such as
"Simulation event" or "Optimization engine".

## 6. Crisis Map Page

The map is a major part of the demonstration. It should help users
understand the spatial relationship between survivors, depots, and
threats.

### Map contents

-   **Survivor sectors:** markers or shaded polygons. Use severity to
    indicate priority.
-   **Supply depots:** distinct warehouse or depot icons.
-   **Routes:** lines between depots and sectors, with accessible,
    risky, or blocked states.
-   **Threat zones:** semi-transparent circles or polygons.
-   **Optional drone routes:** only if drone delivery is included in the
    simulation.

Use React Leaflet with OpenStreetMap tiles, subject to the tile
provider's usage policy.

### Map interactions

-   Click a sector to open its details.
-   Click a depot to inspect its inventory.
-   Toggle layers for sectors, depots, routes, and threats.
-   Filter by resource shortage or severity.
-   Fit the map to all active scenario entities.
-   Show a legend and map attribution.

### Map side panel

When an entity is selected, display:

**For a sector** - Sector ID and name. - Population. - Severity level. -
Access status. - Current stock by resource. - Demand by resource. -
Unmet demand. - Latest allocation received.

**For a depot** - Depot ID and name. - Inventory by resource. - Dispatch
capacity, if modelled. - Connected or reachable sectors. - Current
availability status.

The map must have a useful fallback if map tiles fail to load. Core
sector and depot information should remain accessible in lists or
tables.

## 7. Sectors Page

The Sectors page manages survivor areas.

### Sector table

Recommended columns:

-   Sector ID.
-   Sector name.
-   Population.
-   Severity.
-   Access status.
-   Water status.
-   Medical status.
-   Power status.
-   Overall priority.
-   Last updated.

### Filters and search

Allow filtering by:

-   Critical, High, Medium, or Low severity.
-   Accessible or inaccessible.
-   Specific resource shortage.
-   Search by sector ID or name.

### Sector detail view

Selecting a sector should open a detail page or side panel with:

-   Population and severity.
-   Resource demand.
-   Current stock.
-   Incoming allocation.
-   Unmet demand.
-   Access and threat information.
-   Allocation history.

Provide create, edit, and delete actions only if the scenario editor
supports them. Use confirmation dialogs for destructive actions.

## 8. Resources Page

The Resources page provides inventory visibility.

### Inventory summary

Show total stock by resource type across all depots:

-   Water.
-   Medical supplies.
-   Power or fuel, depending on the chosen model.

### Depot inventory table

Recommended columns:

-   Depot ID.
-   Depot name.
-   Water stock.
-   Medical stock.
-   Power stock.
-   Storage or dispatch capacity, if modelled.
-   Status.

### Inventory actions

Users should be able to:

-   Inspect a depot.
-   Update stock in simulation mode.
-   Add or remove inventory.
-   View inventory change history.
-   See which allocations consume stock.

Validate that stock cannot become negative. Clearly distinguish physical
inventory from quantities already reserved or dispatched.

## 9. Allocations Page

This page presents the output of the optimization engine. It is one of
the most important pages in the application.

### Run allocation action

Provide a clear **Run Allocation** button. Before running, show the
selected scenario and the current input status. Disable the action while
a run is in progress.

The frontend should send the current scenario inputs to the backend. The
backend, not the browser, should perform the optimization.

### Allocation results

Display:

-   Optimization run ID.
-   Run timestamp.
-   Solver status, such as Optimal, Feasible, or Infeasible.
-   Total available supply.
-   Total demand.
-   Total allocated quantity.
-   Total unmet demand.
-   Allocation cost or objective value, if returned by the solver.

### Allocation table

Recommended columns:

-   Depot.
-   Destination sector.
-   Resource type.
-   Quantity allocated.
-   Route status.
-   Distance or travel cost.
-   Risk cost.
-   Priority or reason.

Allow filtering by sector, depot, and resource type.

### Unmet demand

Show what could not be delivered and why. Possible reasons include:

-   Insufficient total inventory.
-   Depot dispatch capacity reached.
-   No safe or permitted route.
-   Demand exceeds available supply.

Do not hide unmet demand. It is a key result of a constrained allocation
problem.

### Decision explanation

For each important allocation, show a concise explanation based on
actual solver inputs and outputs. For example:

"Sector S2 received 600 litres of water because it had high demand, a
critical severity score, and an accessible route from Depot D1."

The explanation must be derived from the actual result. Do not let a
language model invent allocations or claim that a constraint was binding
unless the backend provides that information.

## 10. Simulation Page

The Simulation page allows evaluators to change the disaster scenario
and observe how the system responds.

### Scenario controls

Support controls such as:

-   Increase or decrease population in a sector.
-   Increase water, medical, or power demand.
-   Reduce inventory at a depot.
-   Increase or decrease sector severity.
-   Block or reopen a route.
-   Increase threat level in an area.
-   Add a new emergency event.

Use sliders, number inputs, dropdowns, and switches where appropriate.
Show the current value and valid range.

### Simulation workflow

1.  Load a baseline scenario.
2.  Make one or more changes.
3.  Display a clear "Scenario modified" state.
4.  Allow the user to run optimization again.
5.  Save the new run as a separate result.
6.  Compare the new result with the baseline.

Provide **Reset Scenario** and **Restore Baseline** actions. Confirm
before discarding unsaved changes.

### Important distinction

The simulation should clearly label generated events and data. Do not
imply that changing a simulated threat represents a real-world sensor
alert.

## 11. Analytics & Reports Page

This page helps users evaluate the quality of an allocation run.

### Recommended charts

-   Demand versus allocation by resource.
-   Unmet demand by sector.
-   Resource distribution by depot.
-   Sector priority versus allocation.
-   Inventory remaining after dispatch.
-   Allocation cost or travel distance by run.
-   Before-and-after comparison of optimization runs.

### Performance indicators

Possible metrics include:

-   Demand satisfaction rate.
-   Percentage of critical demand satisfied.
-   Total unmet demand.
-   Resource utilization.
-   Total travel distance or transport cost.
-   Number of sectors with critical shortages remaining.

Define every metric clearly. For example:

**Demand satisfaction rate** = allocated demand / total demand × 100.

If some resource types use different units, calculate satisfaction
separately by resource type rather than adding litres, medical kits, and
kWh together.

### Report export

Allow users to export a scenario summary containing:

-   Scenario details.
-   Sector and depot summary.
-   Resource availability.
-   Optimization result and solver status.
-   Allocation table.
-   Unmet demand.
-   Key alerts.
-   Comparison with the previous run.

## 12. Settings Page

Keep settings limited for the MVP:

-   Scenario name and description.
-   Default resource units.
-   Severity labels and thresholds.
-   Simulation parameters.
-   API connection status.
-   Theme preference, if supported.

Optimization weights and penalties should be configurable only if the
backend exposes validated settings. Explain what changing a weight does.

## 13. Frontend Data Models

Use shared TypeScript interfaces so components agree on the data
structure.

Example:

``` ts
type ResourceType = "water" | "medical" | "power";

type Severity = "low" | "medium" | "high" | "critical";

interface Sector {
  id: string;
  name: string;
  population: number;
  severity: Severity;
  latitude: number;
  longitude: number;
  accessible: boolean;
  demand: Record<ResourceType, number>;
  stock: Record<ResourceType, number>;
}

interface Depot {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  inventory: Record<ResourceType, number>;
}

interface Allocation {
  depotId: string;
  sectorId: string;
  resource: ResourceType;
  quantity: number;
  routeStatus: "accessible" | "risky" | "blocked";
  explanation?: string;
}

interface AllocationRun {
  id: string;
  createdAt: string;
  status: "optimal" | "feasible" | "infeasible" | "error";
  allocations: Allocation[];
  unmetDemand: Record<string, number>;
  objectiveValue?: number;
}
```

The backend and frontend should agree on the final API schema before
integration. Treat the example types as a starting point, not a
substitute for API validation.

## 14. Backend API Integration

Suggested API endpoints:

  Method   Endpoint                    Purpose
  -------- --------------------------- --------------------------
  GET      `/api/scenarios`            List scenarios
  GET      `/api/scenarios/{id}`       Get scenario details
  POST     `/api/scenarios`            Create a scenario
  GET      `/api/sectors`              Get survivor sectors
  GET      `/api/depots`               Get supply depots
  GET      `/api/resources`            Get inventory
  PATCH    `/api/sectors/{id}`         Update sector data
  PATCH    `/api/depots/{id}`          Update depot inventory
  POST     `/api/simulation/events`    Apply a simulation event
  POST     `/api/allocations/run`      Run optimization
  GET      `/api/allocations/{id}`     Get an allocation result
  GET      `/api/analytics/{run_id}`   Get metrics for a run

Use a configurable environment variable for the backend base URL, for
example:

`NEXT_PUBLIC_API_BASE_URL`

Do not put secret keys in variables prefixed with `NEXT_PUBLIC_`. Those
variables are exposed to the browser.

## 15. Loading, Empty, and Error States

Every page that loads backend data must handle:

-   Loading state: show skeletons or a clear progress indicator.
-   Empty state: explain that no data exists and provide a useful next
    action.
-   Error state: show a readable error and a retry action.
-   Stale data: show when the data was last updated.
-   Optimization in progress: prevent duplicate submissions and show
    progress.
-   Infeasible optimization: explain that the current constraints cannot
    all be satisfied.

Never silently replace failed backend data with mock data. If demo mode
is enabled, label it clearly.

## 16. Responsive Design and Accessibility

-   Desktop: full sidebar, dashboard grid, large map.
-   Tablet: compact sidebar and two-column cards.
-   Mobile: drawer navigation, stacked cards, horizontally scrollable
    data tables.
-   Use semantic headings and accessible form labels.
-   Ensure keyboard navigation for menus and dialogs.
-   Provide text alternatives for map symbols and chart summaries.
-   Maintain sufficient contrast.
-   Do not rely only on red/green color distinctions.

## 17. Deployment Requirements

### Frontend on Vercel

-   Deploy the Next.js application.
-   Configure the backend API base URL.
-   Configure production environment variables.
-   Test all routes after deployment.
-   Check browser console and network errors.

### Backend

Deploy the FastAPI service separately, for example on Render or another
Python-compatible host.

-   Configure CORS to allow the Vercel frontend domain.
-   Add health-check endpoint, such as `/health`.
-   Store database credentials as server-side secrets.
-   Set appropriate request timeouts.
-   Validate all incoming data.

### Database

Use Supabase PostgreSQL if persistent scenarios and allocation history
are needed.

Suggested tables:

-   `scenarios`
-   `sectors`
-   `depots`
-   `routes`
-   `threat_events`
-   `simulation_events`
-   `allocation_runs`
-   `allocations`

For a quick first demo, local JSON fixtures can be used before database
integration.

## 18. MVP Build Order

Build in this order to avoid spending time polishing screens that do not
yet have working data.

### Stage 1: Visible prototype

-   [ ] Application shell and sidebar.
-   [ ] Overview dashboard with mock data.
-   [ ] Crisis map with sample sectors and depots.
-   [ ] Sectors table and detail panel.
-   [ ] Resources inventory page.

### Stage 2: Working application

-   [ ] FastAPI connection.
-   [ ] Scenario and sector data loading.
-   [ ] Depot inventory loading.
-   [ ] Run allocation action.
-   [ ] Allocation results table.
-   [ ] Unmet demand display.

### Stage 3: Differentiating features

-   [ ] Simulation controls.
-   [ ] Threat and route updates.
-   [ ] Re-optimization after changes.
-   [ ] Before-and-after comparison.
-   [ ] Explainable allocation decisions.
-   [ ] Analytics and report export.

### Stage 4: Deployment and polish

-   [ ] Responsive design.
-   [ ] Loading and error states.
-   [ ] Input validation.
-   [ ] Vercel deployment.
-   [ ] Backend deployment.
-   [ ] End-to-end demonstration test.

## 19. Acceptance Criteria

The frontend is ready for demonstration when a user can:

1.  Open the application and identify the current scenario.
2.  View all survivor sectors and supply depots.
3.  Inspect resource availability and shortages.
4.  View sectors, depots, routes, and threats on the map.
5.  Modify a simulated crisis condition.
6.  Run the allocation engine.
7.  View allocations and unmet demand.
8.  Understand why important allocation decisions were made.
9.  Introduce a new threat and run optimization again.
10. Compare results before and after the change.
11. View meaningful analytics.
12. Complete the workflow on the deployed application.

------------------------------------------------------------------------

## 20. Instructions for Google Antigravity

Use this specification as the frontend source of truth.

**Development rules:**

1.  Inspect the existing repository before making changes.
2.  Build one page or feature at a time.
3.  Use reusable components and shared TypeScript interfaces.
4.  Keep API calls in a dedicated service layer.
5.  Keep mock data separate from production API data.
6.  Do not invent backend responses or hardcode optimization results
    into UI components.
7.  Do not implement the optimization algorithm in the frontend.
8.  Preserve working features when adding new modules.
9.  Run linting, type checking, and builds after significant changes.
10. Do not mark a feature complete until its primary user workflow has
    been tested.

**First implementation task:**

Build the application shell, navigation sidebar, top bar, and Overview
dashboard using realistic mock data. Then implement the Crisis Map,
Sectors, and Resources pages. Do not connect the backend until these
screens and their navigation work correctly.

**Final design principle:** CRISIS-X should look and behave like a
serious emergency operations decision-support platform. Prioritize
clarity, traceability, and functional workflows over decorative
animations or unnecessary visual complexity.
