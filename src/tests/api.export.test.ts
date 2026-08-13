import { describe, it, expect, beforeAll, vi } from "vitest";
import { POST } from "../app/api/projects/[id]/export/route";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import { signToken } from "../lib/jwt";
import { airtable } from "../lib/airtable-mock";

// Mock the real airtable module using the mock provided in the assessment
vi.mock("airtable", () => {
  return {
    default: vi.fn().mockImplementation(() => {
      return {
        base: vi.fn().mockReturnValue((tableName: string) => {
          return {
            select: vi.fn().mockReturnValue({
              all: vi.fn().mockResolvedValue(
                airtable.__getRecords().map(r => ({
                  getId: () => r.id,
                  get: (field: string) => r.fields[field]
                }))
              )
            }),
            create: vi.fn().mockImplementation(async (records) => {
              for (const r of records) {
                await airtable.create({ id: r.fields["Task ID"] as string, fields: r.fields });
              }
            }),
            update: vi.fn().mockImplementation(async (records) => {
              for (const r of records) {
                await airtable.update(r.id, r.fields);
              }
            })
          };
        })
      };
    })
  };
});

describe("POST /api/projects/[id]/export", () => {
  let token: string;
  let projectId: string;

  beforeAll(async () => {
    const project = await prisma.project.findFirst({
      include: { memberships: { include: { user: true } } },
      where: { memberships: { some: { role: "admin" } } }
    });
    if (!project) throw new Error("No suitable project found");
    projectId = project.id;
    const admin = project.memberships.find(m => m.role === "admin")?.user;
    if (!admin) throw new Error("No admin");
    token = signToken({ userId: admin.id, email: admin.email });

    process.env.AIRTABLE_API_KEY = "test_key";
    process.env.AIRTABLE_BASE_ID = "test_base";
    process.env.AIRTABLE_TABLE_NAME = "Tasks";
  });

  it("should successfully export tasks to mock Airtable", async () => {
    airtable.__reset();
    
    const req = new NextRequest(`http://localhost:3000/api/projects/${projectId}/export`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    const res = await POST(req, { params: Promise.resolve({ id: projectId }) });
    const data = await res.json();
    
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(airtable.__getRecordCount()).toBeGreaterThan(0);
  });

  it("should gracefully handle multiple runs by updating existing records", async () => {
    const previousCount = airtable.__getRecordCount();
    
    const req = new NextRequest(`http://localhost:3000/api/projects/${projectId}/export`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    const res = await POST(req, { params: Promise.resolve({ id: projectId }) });
    const data = await res.json();
    
    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    
    // Count should be exactly the same since records were updated, not duplicated
    expect(airtable.__getRecordCount()).toBe(previousCount);
    expect(data.updated).toBeGreaterThan(0);
    expect(data.created).toBe(0);
  });
});
