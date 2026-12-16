import { connection, NextResponse } from "next/server";
import { getAdminRevenueSummary } from "@/lib/services/store";

export async function GET() {
  await connection();
  try {
    const summary = await getAdminRevenueSummary();
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil ringkasan pendapatan biaya admin.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
