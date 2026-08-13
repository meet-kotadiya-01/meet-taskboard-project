import { describe, it, expect, beforeAll } from "vitest";
import { GET } from "../app/api/projects/[id]/tasks/route";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import { signToken } from "../lib/jwt";

describe("GET /api/projects/[id]/tasks", () => {
  let token: string;
  let projectId: string;

  beforeAll(async () => {
    // We assume the DB is seeded. Find a project and its admin.
    const project = await prisma.project.findFirst({
      include: {
        memberships: {
          include: { user: true }
        }
      }
    });
    if (!project) throw new Error("No project found for testing");

    projectId = project.id;
    const user = project.memberships[0].user;
    token = signToken({ userId: user.id, email: user.email });
  });

  it("should not be vulnerable to SQL injection", async () => {
    // Malicious payload that would attempt to extract data using UNION SELECT
    const maliciousQ = "') UNION SELECT id, email as project_id, password_hash as title, name as description, 'todo' as status, id as assignee_id, id as created_by_id, 0 as position, created_at, updated_at FROM users --";
    const req = new NextRequest(`http://localhost:3000/api/projects/${projectId}/tasks?q=${encodeURIComponent(maliciousQ)}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const res = await GET(req, { params: Promise.resolve({ id: projectId }) });
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data).toHaveProperty("tasks");
    
    // The query should just treat the malicious string as literal text and return no matching tasks
    // If it was vulnerable, it would return users from the database.
    expect(data.tasks.length).toBe(0);
    
    // Specifically ensure no passwords leaked
    const hasHash = data.tasks.some((t: any) => t.title && t.title.startsWith("$2a$"));
    expect(hasHash).toBe(false);
  });
});
