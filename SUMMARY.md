# TaskBoard Assessment — Complete Implementation & Fix Summary

This document provides a detailed breakdown of the original project state, what issues were discovered, what changes were made, and how each requirement of the assessment specification has been fulfilled.

---

## 🛠️ Overview of Requirements & Status

| Assignment Requirement | Status | Summary of Action Taken |
| :--- | :---: | :--- |
| **Part 1 — Code Review** | ✅ **Completed** | Identified top 4 issues in `REVIEW.md` (SQLi, IDOR, Schema constraint, Overfetching) with curl proof. |
| **Part 2 — Fix #1 Critical Bug** | ✅ **Completed** | Patched raw SQL injection in `GET /api/projects/:id/tasks` using Prisma `findMany`. Added unit test `api.tasks.test.ts`. |
| **Part 3a — Task Comments** | ✅ **Completed** | Added `Comment` model, migration, GET/POST APIs, viewer role restriction, append-only enforcement, UI component, and tests. |
| **Part 3c — Airtable Export** | ✅ **Completed** | Implemented bulk export with official `airtable` SDK, batching, rate-limit retry logic, duplicate handling (upsert), UI trigger, and unit tests with `airtable-mock.ts`. |
| **Submission Logs & Testing** | ✅ **Completed** | Generated `TERMINAL_LOG.md` (setup output, curl proofs, test logs) and `HOW_TO_TEST.md`. |

---

## 🔍 Part 1: Code Review Summary (`REVIEW.md`)

Before making changes, we audited the codebase and identified 4 major issues prioritized by business impact:

1. **[CRITICAL] SQL Injection in Task Search (`src/app/api/projects/[id]/tasks/route.ts`)**
   - *Impact*: Raw query interpolation allowed extracting user password hashes via `q=') UNION SELECT ...`.
2. **[CRITICAL] Broken Object Level Authorization / IDOR (`src/app/api/tasks/[id]/route.ts`)**
   - *Impact*: `PATCH` method allowed any authenticated user to modify tasks across projects without checking membership.
3. **[HIGH] Missing Email Unique Constraint (`prisma/schema.prisma`)**
   - *Impact*: Allowed duplicate user registration under race conditions, breaking login lookups.
4. **[HIGH] Data Overfetching in Project List (`src/app/api/projects/route.ts`)**
   - *Impact*: Fetched all tasks across all projects just to compute `tasks.length`, causing memory/performance degradation.

---

## 🚨 Part 2: Fix #1 Critical Issue (SQL Injection)

### What Was Broken (Before Change):
In `src/app/api/projects/[id]/tasks/route.ts`, the endpoint used `prisma.$queryRawUnsafe()`:
```ts
// BEFORE (Vulnerable)
const tasks = await prisma.$queryRawUnsafe(`SELECT * FROM tasks WHERE project_id = '${projectId}' AND (title LIKE '%${q}%' OR description LIKE '%${q}%')`);
```
An attacker could pass a malicious `q` parameter to execute arbitrary SQL statements (e.g. leaking `password_hash` from the `users` table).

### What Was Fixed (After Change):
Replaced the unsafe raw SQL string interpolation with safe, parameterized Prisma ORM calls:
```ts
// AFTER (Secure)
const tasks = await prisma.task.findMany({
  where: {
    projectId,
    OR: [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ],
  },
  orderBy: { position: "asc" },
});
```

### Verification & Proofs:
- **Bug Proof (`curl` Before)**: Executing a `UNION SELECT` extracted bcrypt hashes in the `title` field.
- **Fix Proof (`curl` After)**: Executing the same `curl` returns an empty array `{"tasks": []}` as the query input is safely escaped.
- **Automated Test**: Created `src/tests/api.tasks.test.ts` which runs the exploit payload and asserts that no data is leaked.

---

## 💬 Part 3a: Task Comments Feature

### Requirements & Implementation:
1. **Schema & Migration**: Created `Comment` model in `prisma/schema.prisma` with relation to `Task` and `User`. Ran migration `20260812113000_add_comments`.
2. **API Routes (`/api/tasks/[id]/comments`)**:
   - `GET`: Returns chronological list of comments for a task including author details. Accessible by all project members.
   - `POST`: Allows posting a new comment. Checks membership and role (`viewer` cannot post, returns `403 Forbidden`).
3. **Append-Only Rule**: No `PUT`, `PATCH`, or `DELETE` routes were created, guaranteeing comments cannot be edited or deleted once posted.
4. **Frontend UI (`TaskComments.tsx`)**: Rendered inside `TaskDetail` modal with real-time query invalidation and role-based input visibility.
5. **Automated Tests (`src/tests/api.comments.test.ts`)**:
   - Tests admin commenting (201 Created).
   - Tests viewer blocked from commenting (403 Forbidden).
   - Tests viewer reading comments (200 OK).

---

## 📊 Part 3c: Airtable Bulk Export (Mandatory)

### Requirements & Implementation:
1. **Server Endpoint (`POST /api/projects/[id]/export`)**:
   - Checks project membership and enforces that `viewer` roles cannot trigger exports.
   - Fetches all project tasks with assignee and creator relations.
   - Uses the official `airtable` npm package.
2. **Graceful Re-runs / Upsert Logic**:
   - Fetches existing records from the target Airtable base to map `Task ID`.
   - Records already in Airtable are pushed to `table.update()`; new records are pushed to `table.create()`.
   - Running the export twice **will not create duplicate rows**.
3. **Error Handling & Rate Limits**:
   - Chunks export items into batches of 10 (Airtable's batch limit).
   - Implements exponential backoff retries for transient errors (429 Rate Limit / 5xx Server Errors).
   - Permanent errors (400 / 403) log error count without failing the entire batch export.
4. **UI Trigger**: Added an "Export to Airtable" button to the project page header (`src/app/projects/[id]/page.tsx`).
5. **Automated Tests (`src/tests/api.export.test.ts`)**:
   - Uses `src/lib/airtable-mock.ts` via Vitest module mocking to verify single and multiple export runs.

---

## 🧪 How to Verify Everything

1. **Run Unit & Integration Tests**:
   ```bash
   npm test
   ```
   *Result: All 18 tests across 6 test suites pass 100%.*

2. **Check Logs & Verification Files**:
   - `REVIEW.md`: Detailed code review report.
   - `TERMINAL_LOG.md`: Step-by-step output logs and curl proofs.
   - `HOW_TO_TEST.md`: Instructions to manually test Comments and Airtable Export in browser.
