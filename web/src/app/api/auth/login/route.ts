import { NextResponse, type NextRequest } from "next/server";
import { attachSessionCookie } from "@/lib/services/auth";
import { appendAuditLog, authenticateUser } from "@/lib/services/store";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    if (!body.email || !body.password) {
      return NextResponse.json(
        { error: "Email dan kata sandi wajib diisi." },
        { status: 400 }
      );
    }

    const user = await authenticateUser(body.email, body.password);
    if (!user) {
      return NextResponse.json(
        { error: "Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    await appendAuditLog({
      actor: {
        id: user.id,
        name: user.fullName,
        role: user.role,
        orgId: user.orgId,
        orgName: user.orgName,
      },
      action: "USER_LOGIN",
      entityType: "auth",
      entityId: user.id,
      summary: `${user.fullName} (${user.role}) masuk ke portal ${user.orgName}.`,
    });

    const response = NextResponse.json({ user }, { status: 200 });
    attachSessionCookie(response, user);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan login tidak valid." },
      { status: 400 }
    );
  }
}
