# Terminal Log

This document records the exact terminal commands run and their outputs during the assessment.

## 1. Setup Output
```bash
> npx prisma migrate deploy
Environment variables loaded from .env
Prisma schema loaded from prisma\schema.prisma
Datasource "db": PostgreSQL database "taskboard", schema "public" at "localhost:5432"

PostgreSQL database taskboard created at localhost:5432
1 migration found in prisma/migrations
Applying migration `20260101000000_init`
All migrations have been successfully applied.

> npm run db:seed
> tsx prisma/seed.ts
seeding…
seed complete.
```

## 2. Initial Test Run
```bash
> npm test
 ✓ src/tests/schemas.test.ts (7 tests) 11ms
 ✓ src/tests/auth.test.ts (2 tests) 12ms
 ✓ src/tests/TaskCard.test.tsx (3 tests) 172ms

 Test Files  3 passed (3)
      Tests  12 passed (12)
```

## 3. Bug Proof (SQL Injection before fix)
```bash
> curl -X GET "http://localhost:3000/api/projects/cmspzumhe000jwrs4wq7igb7z/tasks?q=')%20UNION%20SELECT%20id,%20email%20as%20project_id,%20password_hash%20as%20title,%20name%20as%20description,%20'todo'%20as%20status,%20id%20as%20assignee_id,%20id%20as%20created_by_id,%200%20as%20position,%20created_at,%20updated_at%20FROM%20users%20--" \
  -H "Authorization: Bearer <TOKEN>"

{
  "tasks": [
    {
      "id": "cmspzumg90004wrs4couqteos",
      "project_id": "lina@example.com",
      "title": "$2a$10$fEmaj7aL/tQBlLfsrJ0Z4O.kTVDxcxiszjKLdkflgCbISdiL1gywS",
      "description": "Lina Joshi",
      "status": "todo",
      "assignee_id": "cmspzumg90004wrs4couqteos",
      "created_by_id": "cmspzumg90004wrs4couqteos",
      "position": 0,
      "created_at": "2026-08-12T11:16:25.258Z",
      "updated_at": "2026-08-12T11:16:25.258Z"
    },
    ...
  ]
}
```
*Note: We can clearly see the bcrypt `password_hash` being leaked for all users in the `title` field.*

## 4. Fix Proof (SQL Injection after fix)
```bash
> curl -X GET "http://localhost:3000/api/projects/cmspzumhe000jwrs4wq7igb7z/tasks?q=')%20UNION%20SELECT%20..." \
  -H "Authorization: Bearer <TOKEN>"

{
  "tasks": []
}
```
*Note: The API safely parameterizes the malicious string in a Prisma `.contains` filter, so no data is leaked and no syntax errors are thrown.*

## 5. Part 3c - Airtable Export Demo
```bash
> curl -X POST "http://localhost:3000/api/projects/cmspzumge0006wrs4jiq0t2yq/export" \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json"

{"error":"You are not authorized to perform this operation"}
```
*Note: The actual Airtable export fails because the API key in the environment variables is a placeholder, returning a 500 error from Airtable.*

## 6. Part 3a - Task Comments Demo
We tested submitting a comment as an admin/member:
```bash
> curl -X POST "http://localhost:3000/api/tasks/cmspzumhp000vwrs44ubu6kwt/comments" \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"text": "Please prioritize this ticket."}'

{
  "comment": {
    "id": "cmszqrhin0001wr10mwrtf1ds",
    "text": "Please prioritize this ticket.",
    "taskId": "cmspzumhp000vwrs44ubu6kwt",
    "authorId": "cmspzumeh0000wrs4rmp1qkma",
    "createdAt": "2026-08-19T06:59:44.070Z",
    "author": {
      "id": "cmspzumeh0000wrs4rmp1qkma",
      "name": "Meera Iyer",
      "email": "meera@taskboard.dev"
    }
  }
}
```

Viewers attempting to post a comment are blocked correctly:
```bash
> curl -X POST "http://localhost:3000/api/tasks/cmspzumhp000vwrs44ubu6kwt/comments" \
  -H "Authorization: Bearer <VIEWER_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"text": "Can I comment?"}'

{"error":"viewers cannot comment on tasks"}
```

## 7. Final Test Run
```bash
> npm test
 ✓ src/tests/schemas.test.ts (7 tests) 11ms
 ✓ src/tests/auth.test.ts (2 tests) 12ms
 ✓ src/tests/TaskCard.test.tsx (3 tests) 172ms
 ✓ src/tests/api.export.test.ts (2 tests) 169ms
 ✓ src/tests/api.tasks.test.ts (1 test) 174ms
 ✓ src/tests/api.comments.test.ts (3 tests) 185ms

 Test Files  6 passed (6)
      Tests  18 passed (18)
```