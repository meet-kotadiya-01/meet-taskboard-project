import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, unauthorized, forbidden, notFound, getProjectMembership, canEditTasks } from "@/lib/auth";
import Airtable from "airtable";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  const user = await getCurrentUser(req);
  if (!user) return unauthorized();

  const { id: projectId } = await params;

  const membership = await getProjectMembership(user.id, projectId);
  if (!membership) return forbidden("you are not a member of this project");
  
  if (!canEditTasks(membership.role)) {
    return forbidden("viewers cannot export tasks");
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      tasks: {
        include: {
          assignee: { select: { name: true, email: true } },
          createdBy: { select: { name: true, email: true } }
        }
      }
    }
  });

  if (!project) return notFound("project not found");

  if (!process.env.AIRTABLE_API_KEY || !process.env.AIRTABLE_BASE_ID || !process.env.AIRTABLE_TABLE_NAME) {
    return NextResponse.json({ error: "airtable not configured" }, { status: 500 });
  }

  const base = new Airtable({ apiKey: process.env.AIRTABLE_API_KEY }).base(process.env.AIRTABLE_BASE_ID);
  const table = base(process.env.AIRTABLE_TABLE_NAME);

  try {
    // 1. Fetch existing records to know whether to create or update
    const existingRecords = await table.select({
      fields: ["Task ID"]
    }).all();

    const existingMap = new Map<string, string>();
    for (const record of existingRecords) {
      const taskId = record.get("Task ID");
      if (typeof taskId === "string") {
        existingMap.set(taskId, record.getId());
      }
    }

    const toCreate: any[] = [];
    const toUpdate: any[] = [];

    for (const t of project.tasks) {
      const fields = {
        "Task ID": t.id,
        "Title": t.title,
        "Description": t.description || "",
        "Status": t.status,
        "Assignee": t.assignee?.name || "unassigned",
        "Created By": t.createdBy.name,
        "Project": project.name,
        "Position": t.position
      };

      const existingId = existingMap.get(t.id);
      if (existingId) {
        toUpdate.push({ id: existingId, fields });
      } else {
        toCreate.push({ fields });
      }
    }

    // Helper to process batches with retry
    async function processBatch(method: "create" | "update", items: any[]) {
      const chunks = [];
      for (let i = 0; i < items.length; i += 10) chunks.push(items.slice(i, i + 10));

      let successCount = 0;
      let errorCount = 0;

      for (const chunk of chunks) {
        let retries = 3;
        let success = false;
        while (retries > 0 && !success) {
          try {
            if (method === "create") {
              await table.create(chunk);
            } else {
              await table.update(chunk);
            }
            success = true;
            successCount += chunk.length;
          } catch (err: any) {
            // Transient errors usually have a 429 or 500 status code
            if (err.statusCode === 429 || err.statusCode >= 500) {
              retries--;
              if (retries > 0) {
                // Wait before retrying (exponential backoff)
                await new Promise(res => setTimeout(res, (4 - retries) * 1000));
              } else {
                errorCount += chunk.length;
              }
            } else {
              // Permanent error (e.g. 400 bad request, 403 forbidden)
              errorCount += chunk.length;
              break;
            }
          }
        }
      }
      return { successCount, errorCount };
    }

    const createResult = await processBatch("create", toCreate);
    const updateResult = await processBatch("update", toUpdate);

    return NextResponse.json({ 
      success: true, 
      created: createResult.successCount, 
      updated: updateResult.successCount,
      errors: createResult.errorCount + updateResult.errorCount
    });

  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Airtable export failed" }, { status: 500 });
  }
}
