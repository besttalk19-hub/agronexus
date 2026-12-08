import { connection, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/services/auth";
import { listOrganizations } from "@/lib/services/store";

export async function GET() {
  await connection();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 200 }
    );
  }

  const orgs = await listOrganizations();
  const organization = orgs.find((o) => o.id === user.orgId) ?? null;

  return NextResponse.json(
    {
      authenticated: true,
      user,
      organization,
    },
    { status: 200 }
  );
}
