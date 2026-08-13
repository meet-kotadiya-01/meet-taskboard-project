# How to Test the Completed Assignment

This document explains how to test the fixes and features added during this assessment.

## 1. Setup & Starting the Application
1. Ensure your `.env` file has your PostgreSQL credentials and Airtable credentials.
2. Run `npm install` (new dependencies like `date-fns` and `airtable` were added).
3. If your Next.js server was already running, **restart it** (`Ctrl + C` then `npm run dev`) so that the newly generated Prisma client and `.env` variables are picked up!
4. Run `npm test` to verify that all 18 unit/integration tests pass perfectly.

## 2. Testing the SQL Injection Fix (Part 1 & 2)
We found and fixed a critical SQL Injection vulnerability in `GET /api/projects/:id/tasks`. 
To manually test:
1. Try to search tasks on the Project page using malicious strings like `') UNION SELECT`.
2. Notice that the server no longer errors out or leaks data. The search safely escapes the string.
3. Our automated tests in `src/tests/api.tasks.test.ts` also prove that the endpoint is secure.

## 3. Testing Task Comments (Part 3a)
1. Navigate to http://localhost:3000/dashboard and open a project (e.g., "Q3 Launch").
2. Click on any task card to open the **Task Details** modal.
3. At the bottom of the modal, you will see a new **Comments** section.
4. Type a message and click **"post comment"**. It will appear instantly with your name and a relative timestamp (e.g., "just now").
5. The comments are append-only. There are no API routes or UI buttons to edit or delete them, fulfilling the audit trail requirement.
6. The authorization rules are enforced: if you log in as a viewer (`dev@example.com`), the comment box will not appear, and API requests will be rejected with a `403 Forbidden` error.

## 4. Testing Airtable Bulk Export (Part 3c)
1. Open a project on the dashboard.
2. In the top right corner of the project header, click the **"Export to Airtable"** button.
3. The UI will show a loading state while it batches the tasks and pushes them to your Airtable base using the official SDK.
4. An alert will pop up showing: `Exported! Created: X, Updated: 0, Errors: 0`.
5. Open your Airtable base to verify that all tasks are populated.
6. Click **"Export to Airtable"** a second time. The alert will show: `Created: 0, Updated: X, Errors: 0` because our backend uses a smart matching algorithm to upsert records gracefully without creating duplicates.
