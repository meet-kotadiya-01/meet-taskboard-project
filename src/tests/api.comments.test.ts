import { describe, it, expect, beforeAll } from "vitest";
import { GET, POST } from "../app/api/tasks/[id]/comments/route";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import { signToken } from "../lib/jwt";

describe("Task Comments API", () => {
  let adminToken: string;
  let viewerToken: string;
  let taskId: string;

  beforeAll(async () => {
    // Find a task in a project where we have both an admin and a viewer
    const project = await prisma.project.findFirst({
      include: {
        memberships: { include: { user: true } },
        tasks: true
      },
      where: {
        memberships: {
          some: { role: "viewer" }
        }
      }
    });

    if (!project || project.tasks.length === 0) {
      throw new Error("No suitable project/task found for testing comments");
    }

    taskId = project.tasks[0].id;
    const adminUser = project.memberships.find(m => m.role === "admin")?.user;
    const viewerUser = project.memberships.find(m => m.role === "viewer")?.user;

    if (!adminUser || !viewerUser) throw new Error("Missing roles");

    adminToken = signToken({ userId: adminUser.id, email: adminUser.email });
    viewerToken = signToken({ userId: viewerUser.id, email: viewerUser.email });
  });

  it("should allow admin to post a comment", async () => {
    const req = new NextRequest(`http://localhost:3000/api/tasks/${taskId}/comments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${adminToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ text: "Test comment by admin" })
    });

    const res = await POST(req, { params: Promise.resolve({ id: taskId }) });
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.comment.text).toBe("Test comment by admin");
  });

  it("should not allow viewer to post a comment", async () => {
    const req = new NextRequest(`http://localhost:3000/api/tasks/${taskId}/comments`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${viewerToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ text: "Test comment by viewer" })
    });

    const res = await POST(req, { params: Promise.resolve({ id: taskId }) });
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.error).toMatch(/viewers cannot comment/);
  });

  it("should allow viewer to read comments", async () => {
    const req = new NextRequest(`http://localhost:3000/api/tasks/${taskId}/comments`, {
      headers: {
        Authorization: `Bearer ${viewerToken}`
      }
    });

    const res = await GET(req, { params: Promise.resolve({ id: taskId }) });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.comments)).toBe(true);
    expect(data.comments.length).toBeGreaterThan(0);
    expect(data.comments[0].text).toBe("Test comment by admin");
  });
});
