# OutletPOS — Business Logic

The rules of the business, independent of technology. How they're implemented is in [`current-implementation.md`](./current-implementation.md); the tables are in [`../schema-design/`](../schema-design) ([public ERD](https://dbdiagram.io/d/6b0fc4136693da12cf1c8434)).

## 1. The business
A company runs a chain of **clothing stores (outlets)** from a central **HQ**:

> HQ builds the master catalog → assigns products to outlets (optionally with outlet-specific prices) → outlets keep their own stock and sell at the counter → HQ watches revenue and best-sellers across all outlets.

**Brief → OutletPOS terms.** The brief is written for food & beverage; the rules are the same for retail.

| Brief | OutletPOS |
|---|---|
| Master menu | Master catalog |
| Menu item | Product (one sellable unit, e.g. "Basic Tee M Black") |
| Assign menu items to outlets | Assign products to outlets |
| Top 5 selling items | Top 5 selling products |
| KDS (kitchen display) | In-store displays (stockroom pick screen, customer display) |

## 2. Who uses it
| Actor | Belongs to | Typical work |
|---|---|---|
| HQ Super Admin | HQ | everything, including HQ users and roles |
| Other HQ staff (e.g. merchandiser, auditor) | HQ | what their HQ role allows |
| Outlet Manager | one outlet | runs the outlet: staff, outlet roles, stock, sales oversight |
| Outlet staff (cashier, salesman…) | one outlet | what the manager's roles allow, typically POS + sales list |

- **One outlet per person.** Staff belong to exactly one outlet; HQ users belong to none.
- **HQ can see and act on any outlet, with the right permission.** HQ management (outlets, catalog assignment, reports, audit) needs only its own HQ permissions. Working *inside* an outlet from head office (selling, voiding, stock, staff) needs the outlet permission **and** `outlets.access`. Super Admin has `outlets.access` from the start; an HQ auditor or any other HQ role must be given it. Outlet staff never need it.

## 3. Roles & permissions
- **Permissions are a fixed list** of actions the system knows. Nobody can invent new ones.
  - **HQ actions:** manage HQ users, manage HQ roles, manage outlets, manage the catalog, assign products to outlets, view all reports, view the audit log.
  - **Outlet actions:** manage outlet staff, manage outlet roles, sell (POS), view sales, void sales, view catalog, view stock, adjust stock, view outlet reports, view outlet audit log.
- **Roles are named bundles of permissions**, created by people:
  - HQ roles are company-wide. Outlet roles belong to one outlet, so "Cashier" at one outlet and "Salesman" at another can grant the same access.
  - Outlet roles may only contain outlet actions. HQ roles may contain both.
- **System roles** are created automatically and can't be edited by managers:
  - **Super Admin:** all permissions.
  - **Outlet Manager:** created with every new outlet; holds all outlet permissions.
- **Rules:**
  1. HQ creates an outlet; its Outlet Manager role appears automatically. HQ then assigns one or more managers.
  2. A manager creates roles and staff **only in their own outlet**.
  3. A manager can grant **only permissions they hold themselves**, so nobody can escalate.
  4. Only HQ can make someone an Outlet Manager.
  5. A role can't be deleted while anyone has it.
  6. A user can't deactivate themselves.
  7. Removing a role or permission takes effect on the user's **next request**, not their next login.

## 4. Outlets
Outlets are **never deleted**; they move through a lifecycle so history stays intact.

| Status | Meaning | Staff can log in | Sales |
|---|---|---|---|
| `UPCOMING` | being set up: staff, catalog, stock | yes | no |
| `ACTIVE` | open for business | yes | yes |
| `TEMPORARILY_CLOSED` | renovation, holiday | yes (read-only) | no |
| `CLOSED` | permanently shut (final) | **no**; all sessions are ended | no |

Allowed moves: `UPCOMING → ACTIVE | CLOSED`, `ACTIVE ⇄ TEMPORARILY_CLOSED`, `ACTIVE | TEMPORARILY_CLOSED → CLOSED`.
Each outlet has a unique **name** (ignoring upper/lower case), a unique **code** (e.g. `GUL`) used as its receipt prefix, and a **slug** (e.g. `gulshan`) used in links. The slug is made from the name when the outlet is created and never changes, even if the outlet is renamed.

## 5. Catalog & pricing
- **HQ owns the master catalog.** Each product has a name, SKU, optional barcode, category and **base price**.
- **Products are never deleted**; they move through a lifecycle:

| Status | Meaning | Can be assigned | Sellable |
|---|---|---|---|
| `UPCOMING` | not launched yet | yes (stock can be pre-loaded) | no |
| `ACTIVE` | on sale | yes | yes |
| `INACTIVE` | temporarily withdrawn | yes | no |
| `DISCONTINUED` | retired (final) | no | **clearance only:** while that outlet still has stock; never restocked |

Allowed moves: `UPCOMING → ACTIVE | DISCONTINUED`, `ACTIVE ⇄ INACTIVE`, `ACTIVE | INACTIVE → DISCONTINUED`.

- **Assignment:** HQ decides which products each outlet carries. An outlet sees **only its assigned products**.
- **Price override:** HQ can set an outlet-specific price. **Effective price = override if set, otherwise the base price.**
- An outlet listing can be switched off for one outlet without touching the product elsewhere.
- **A product is sellable at an outlet when** the outlet is `ACTIVE`, the listing is on, and the product is `ACTIVE` (or `DISCONTINUED` with stock left).

## 6. Stock
- **Stock is kept per outlet, per product**, and only for products assigned to that outlet.
- **Stock can never go below zero.** A sale that would make it negative is refused.
- Stock changes come from **sales** (down), **voids** (back up) and **manual adjustments** by staff with the stock permission, e.g. +20 received or −2 damaged.
- Adjustments are **relative** ("+20", not "set to 35"), so they combine safely with sales happening at the same time.
- Each product at each outlet has a **low-stock threshold** (default 5). Crossing it raises **one** low-stock alert.

## 7. Selling
**A sale is recorded only after payment is collected** (cash taken, or the card terminal approved). A declined card never reaches the system.

1. The cashier builds a cart from the outlet's sellable products. Up to **5 carts can be put on hold** to serve the next customer.
2. On **Complete sale**, the system **in one all-or-nothing step**:
   - checks every product is sellable here and prices it **server-side** (the client never sends prices)
   - deducts stock for every line, **refusing the whole sale** if any line is short
   - issues the outlet's **next receipt number**
   - saves the sale and its lines.
3. If anything fails, **nothing** is saved: no stock change, no receipt number used.

**Guarantees:**
- **Receipt numbers are sequential per outlet** (`GUL-000001`, `GUL-000002`, …) with **no duplicates and no gaps**, even when several tills check out at the same instant.
- **No overselling:** if two tills sell the last unit at once, exactly one succeeds.
- **No double sales:** each checkout carries a unique key. A double-click or a network retry returns the **original** receipt instead of creating a second sale.
- **History is frozen:** each sale line keeps the price actually charged, so later price changes never alter past receipts or reports.
- Payment method is recorded (`CASH` or `CARD`).

## 8. Voids
- A completed sale can be **voided** by staff with the void permission, and a **reason is required**.
- Voiding **returns the stock** and marks the sale `VOIDED` with who and when.
- **The receipt number is never reused or deleted.** A voided sale can't be voided again.
- Voided sales are **excluded from revenue and best-seller reports**, but remain visible in sales history.

## 9. Reports
- **Revenue by outlet** for a date range: completed sales only. Outlets with no sales show 0.
- **Top 5 selling products per outlet**, ranked by units sold; revenue breaks ties.
- **Outlet summary:** a manager sees the same figures for their own outlet.
- **Business day** follows the company's time zone, not UTC. The reports count days in that business zone. The `from`/`to` day filters of the sales list and the audit log count days in the viewer's own time zone when the page sends it (`tz`, taken from the browser), so the day picked is the day the page shows, and in the business zone when it does not (a sale at 00:17 on 3 Dec in Dhaka is on 3 Dec).
- Reports may lag a sale by **milliseconds**; receipts and the sales list are always exact.
- Dashboards can be refreshed on demand for fully up-to-date numbers.

## 10. Audit & alerts
- **Every meaningful change is recorded** in an append-only audit log, with who did it, what, which outlet, and when. Examples:
  - sales and voids
  - stock adjustments
  - price and assignment changes
  - outlet and product status changes
  - user, role and permission changes.
- HQ sees the whole log; managers see their outlet's.
- **Low-stock alerts** and new sales can appear live on HQ and outlet screens.

## 11. Out of scope (documented, not built)
- **Payments:** integrated payment gateway (pending/declined states), partial refunds and exchanges.
- **Catalog:** sizes and colours as variants of one product.
- **Users:** people working across several outlets.
- **POS:** held carts shared between tills, a full offline POS with sync, and in-store displays.
- **Stock:** a stock-movement ledger beyond the audit log.

These are covered in the architecture documentation.
