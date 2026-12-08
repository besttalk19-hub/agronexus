import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie } from "@/lib/services/auth";
import { registerOrganizationAccount } from "@/lib/services/store";
import type { OrganizationType, UserRole } from "@/types/agronexus";

const VALID_ORG_TYPES: OrganizationType[] = [
  "koperasi",
  "supplier",
  "distributor",
  "agroindustri",
  "manufaktur",
];

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      fullName?: string;
      role?: UserRole;
      orgName?: string;
      orgType?: OrganizationType;
      region?: string;
      documentSummary?: string;
      nibNumber?: string;
    };

    if (
      !body.email ||
      !body.password ||
      !body.fullName ||
      !body.orgName ||
      !body.region
    ) {
      return NextResponse.json(
        {
          error:
            "Field email, password, fullName, orgName, dan region wajib diisi.",
        },
        { status: 400 }
      );
    }

    const role: Extract<UserRole, "buyer" | "supplier"> =
      body.role === "supplier" ? "supplier" : "buyer";

    const orgType: OrganizationType =
      body.orgType && VALID_ORG_TYPES.includes(body.orgType)
        ? body.orgType
        : role === "supplier"
          ? "supplier"
          : "koperasi";

    const result = await registerOrganizationAccount({
      email: body.email,
      password: body.password,
      fullName: body.fullName,
      role,
      orgName: body.orgName,
      orgType,
      region: body.region,
      documentSummary:
        body.documentSummary ||
        "Dokumen legalitas usaha (NIB/NPWP/Akta) diunggah untuk verifikasi Admin.",
      nibNumber: body.nibNumber,
    });

    const response = NextResponse.json(
      {
        message:
          "Pendaftaran berhasil. Organisasi Anda telah masuk antrean verifikasi Admin.",
        user: result.user,
        organization: result.organization,
      },
      { status: 201 }
    );
    attachSessionCookie(response, result.user);
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memproses pendaftaran.";
    const status = message.includes("sudah terdaftar") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
