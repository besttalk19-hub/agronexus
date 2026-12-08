import { NextResponse } from "next/server";
import { clearSessionCookie, getActorFromSession } from "@/lib/services/auth";
import { appendAuditLog } from "@/lib/services/store";

export async function POST() {
  const actor = await getActorFromSession();
  if (actor) {
    await appendAuditLog({
      actor,
      action: "USER_LOGOUT",
      entityType: "auth",
      entityId: actor.id,
      summary: `${actor.name} keluar dari sesi AgroNexus.`,
    });
  }

  const response = NextResponse.json(
    { message: "Berhasil keluar dari sesi." },
    { status: 200 }
  );
  clearSessionCookie(response);
  return response;
}
