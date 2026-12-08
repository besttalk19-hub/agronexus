import { connection, NextResponse, type NextRequest } from "next/server";
import { listAuditLogs } from "@/lib/services/store";
import type { AuditEntityType, UserRole } from "@/types/agronexus";

const VALID_ENTITIES: AuditEntityType[] = [
  "auth",
  "organization",
  "commodity",
  "order",
  "surplus",
  "inventory",
  "catalog",
  "mock_control",
];

const VALID_ROLES: UserRole[] = ["buyer", "supplier", "admin"];

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const entityParam = params.get("entityType");
  const roleParam = params.get("actorRole");
  const limitParam = params.get("limit");

  const entityType =
    entityParam && VALID_ENTITIES.includes(entityParam as AuditEntityType)
      ? (entityParam as AuditEntityType)
      : undefined;

  const actorRole =
    roleParam && VALID_ROLES.includes(roleParam as UserRole)
      ? (roleParam as UserRole)
      : undefined;

  const limit = limitParam ? Number(limitParam) : undefined;

  const logs = await listAuditLogs({
    entityType,
    actorRole,
    limit: Number.isFinite(limit) ? limit : undefined,
  });

  return NextResponse.json({ total: logs.length, logs }, { status: 200 });
}
