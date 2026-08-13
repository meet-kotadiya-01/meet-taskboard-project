# Code Review

## 1. SQL Injection in Task Search
**File:** `src/app/api/projects/[id]/tasks/route.ts`
**Line:** 27-34
**Category:** Security
**Severity:** Critical
**Description:** The search endpoint interpolates user input `q` directly into a raw SQL query using `prisma.$queryRawUnsafe()`. This allows attackers to execute arbitrary SQL commands to extract sensitive data, modify tables, or bypass authentication entirely.
**Recommended Fix:** Use Prisma's strongly-typed querying with `findMany` and `contains` filters (which automatically parameterize inputs), or use Prisma's safe `$queryRaw` with template literals.

**Proof of Bug (Extracting User Passwords):**
```bash
curl -X GET "http://localhost:3000/api/projects/cmspzumhe000jwrs4wq7igb7z/tasks?q=')%20UNION%20SELECT%20id,%20email%20as%20project_id,%20password_hash%20as%20title,%20name%20as%20description,%20'todo'%20as%20status,%20id%20as%20assignee_id,%20id%20as%20created_by_id,%200%20as%20position,%20created_at,%20updated_at%20FROM%20users%20--" \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```
**Response (shows bcrypt hashes):**
```json
{
  "tasks": [
    {
      "id": "cmspzumg90004wrs4couqteos",
      "project_id": "lina@example.com",
      "title": "$2a$10$fEmaj7aL/tQBlLfsrJ0Z4O.kTVDxcxiszjKLdkflgCbISdiL1gywS",
      "description": "Lina Joshi",
      "status": "todo",
      ...
    }
  ]
}
```

## 2. Broken Object Level Authorization (BOLA/IDOR) on Task Update
**File:** `src/app/api/tasks/[id]/route.ts`
**Line:** 16-38
**Category:** Security
**Severity:** Critical
**Description:** The `PATCH /api/tasks/:id` endpoint checks if a user is authenticated but completely fails to check if the user is a member of the project or has the `canEditTasks` permission. Any authenticated user can modify or reassign any task in any project across the entire application by guessing or enumerating its ID.
**Recommended Fix:** Fetch the existing task to identify its `projectId`, then call `getProjectMembership(user.id, existing.projectId)` and enforce `canEditTasks(membership.role)` before allowing the update, exactly as is done in the `DELETE` endpoint in the same file.

## 3. Missing Email Uniqueness Constraint in Database Schema
**File:** `prisma/schema.prisma`
**Line:** 25
**Category:** Data Integrity
**Severity:** High
**Description:** The `User` model defines an `email` field but lacks the `@unique` constraint. While the registration API (`api/auth/register`) checks for existing emails using `findFirst`, concurrent registration requests could result in multiple users being created with the exact same email address, breaking login logic (which uses `findFirst` to pick the first match).
**Recommended Fix:** Add `@unique` to the `email` field in the Prisma schema (`email String @unique`) and create a new migration to enforce the unique index at the database level.

## 4. Massive Data Overfetching (Performance Degradation)
**File:** `src/app/api/projects/route.ts`
**Line:** 13-18
**Category:** Performance
**Severity:** High
**Description:** When listing a user's projects, the query includes `tasks: true`. This causes Prisma to fetch every single task across all projects just so the API can return a simple `taskCount` (via `m.project.tasks.length`). As the number of tasks grows, this will cause severe performance degradation, memory bloat, and database strain.
**Recommended Fix:** Instead of pulling all full task records from the database, use Prisma's `_count` feature to aggregate the count on the database side: `include: { _count: { select: { tasks: true } } }` and map `taskCount` to `m.project._count.tasks`.
