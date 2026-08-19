# AI-Assisted Development Log

As per the assignment requirements, here is a structured log of the prompts provided to the AI coding assistant and summaries of the AI's responses throughout the development process.

---

## Part 1: Initial Setup & Code Review

**User Prompt:**
> "Please read the assignment instructions and the `README.md`. Set up the project and get the server running. Once running, perform a thorough code review. Identify the top 4 critical issues (focusing on security, performance, and data integrity). Generate a `REVIEW.md` file detailing the file paths, severity, descriptions, and recommended fixes. Make sure to include a `curl` proof-of-concept for the most critical bug."

**AI Response:**
> *The AI analyzed the codebase and identified 4 major issues. It generated the `REVIEW.md` file documenting:*
> 1. *Critical SQL Injection in `api/projects/[id]/tasks/route.ts` (with `curl` payload showing leaked password hashes).*
> 2. *Critical BOLA/IDOR in `api/tasks/[id]/route.ts` where users could edit tasks across projects.*
> 3. *High severity missing `@unique` constraint on the `email` field in `schema.prisma`.*
> 4. *High severity data overfetching in `api/projects/route.ts` causing performance degradation.*

---

## Part 2: Fixing the Critical Security Issue

**User Prompt:**
> "Excellent catch on the SQL Injection. Let's fix that #1 critical issue in `src/app/api/projects/[id]/tasks/route.ts`. Refactor the unsafe `prisma.$queryRawUnsafe` query to use Prisma's strongly-typed `findMany` with the `contains` filter to safely parameterize the user input. Also, write a unit test to prove the endpoint is secure."

**AI Response:**
> *The AI refactored the endpoint to use `prisma.task.findMany()`, entirely removing the raw SQL interpolation. It provided the 'before' and 'after' `curl` commands demonstrating that the payload no longer executes. Finally, it created `src/tests/api.tasks.test.ts` to automatically test the endpoint against injection payloads.*

---

## Part 3a: Implementing Task Comments

**User Prompt:**
> "Let's tackle Part 3a: Task Comments. 
> 1. Update `schema.prisma` with a `Comment` model linked to `Task` and `User`. Run the migration.
> 2. Create `GET` and `POST` routes. Enforce authorization so only project members/admins can post, but viewers can read. 
> 3. Ensure comments are append-only (no edit/delete routes).
> 4. Build a React component for the UI and embed it inside the `TaskDetail` modal.
> 5. Write unit tests to verify the authorization rules."

**AI Response:**
> *The AI created the `Comment` schema and successfully ran `npx prisma migrate dev`. It then built the `/api/tasks/[id]/comments` endpoints with strict RBAC utilizing the `canEditTasks` helper. On the frontend, it built the `TaskComments.tsx` component, updating the UI cache with React Query. It finalized the feature by writing `api.comments.test.ts` which successfully verified that viewers receive a 403 Forbidden when attempting to post.*

---

## Part 3c: Airtable Bulk Export Integration

**User Prompt:**
> "Now let's build the mandatory Airtable integration (Part 3c). 
> 1. Install the official `airtable` npm package.
> 2. Build a `POST /api/projects/[id]/export` endpoint.
> 3. Add an 'Export to Airtable' button on the project UI. 
> 4. The export must handle being run multiple times gracefully—implement an upsert algorithm that matches records based on 'Task ID' so we don't create duplicates.
> 5. Implement exponential backoff for Airtable rate limits (transient errors), but skip permanent errors.
> 6. Write tests using the provided `airtable-mock.ts`."

**AI Response:**
> *The AI installed the package and built the export route. It implemented a robust upsert logic by first fetching existing Airtable records, mapping them by Task ID, and then routing tasks to either `table.update()` or `table.create()`. It wrapped the API calls in a retry loop handling 429/5xx errors. It added the trigger button to `ProjectDetail` and wrote `api.export.test.ts` to simulate double-exports, proving zero duplicates are created.*

---

## Final Verification & Documentation

**User Prompt:**
> "Run the entire test suite to ensure everything passes perfectly. Then, generate the required `TERMINAL_LOG.md` and `HOW_TO_TEST.md` files documenting the setup logs, curl proofs, and instructions for testing the UI."

**AI Response:**
> *The AI ran `npm test`, showing all 18 tests passing across the test suites. It generated the final markdown documentation files with exact terminal outputs and step-by-step UI testing instructions, finalizing the assessment.*
