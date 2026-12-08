import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import {
  listOrganizations,
  reviewOrganizationVerification,
} from "@/lib/services/store";
import type { OrganizationType, VerificationStatus } from "@/types/agronexus";

export async function GET(request: NextRequest) {
  await connection();
  const statusParam = request.nextUrl.searchParams.get("status");
  const typeParam = request.nextUrl.searchParams.get("type");

  const verificationStatus =
    statusParam && ["verified", "pending", "rejected"].includes(statusParam)
      ? (statusParam as VerificationStatus)
      : undefined;

  const type =
    typeParam &&
    [
      "koperasi",
      "supplier",
      "distributor",
      "agroindustri",
      "manufaktur",
    ].includes(typeParam)
      ? (typeParam as OrganizationType)
      : undefined;

  const organizations = await listOrganizations({ verificationStatus, type });
  const pendingCount = organizations.filter(
    (o) => o.verificationStatus === "pending"
  ).length;

  return NextResponse.json(
    {
      total: organizations.length,
      pendingCount,
      organizations,
    },
    { status: 200 }
  );
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      orgId?: string;
      decision?: "verified" | "rejected";
      rejectionReason?: string;
    };

    if (
      !body.orgId ||
      !body.decision ||
      !["verified", "rejected"].includes(body.decision)
    ) {
      return NextResponse.json(
        {
          error:
            'Field "orgId" dan "decision" ("verified" atau "rejected") wajib diisi.',
        },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const organization = await reviewOrganizationVerification(
      body.orgId,
      body.decision,
      actor,
      body.rejectionReason
    );

    return NextResponse.json(
      {
        message:
          body.decision === "verified"
            ? `Organisasi "${organization.name}" berhasil diverifikasi.`
            : `Organisasi "${organization.name}" ditolak.`,
        organization,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses verifikasi.";
    const status = message.includes("tidak ditemukan") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
