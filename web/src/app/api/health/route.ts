import { connection, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/services/supabase";

export async function GET() {
  await connection();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        storageMode: "local-memory",
        ok: true,
      },
      { status: 200 }
    );
  }

  try {
    const sb = getSupabaseAdminClient();
    const { error } = await sb
      .from("mock_simulation_state")
      .select("id")
      .limit(1);

    if (error) {
      return NextResponse.json(
        {
          storageMode: "supabase",
          ok: false,
          error: error.message,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        storageMode: "supabase",
        ok: true,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        storageMode: "supabase",
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Gagal memeriksa koneksi Supabase.",
      },
      { status: 503 }
    );
  }
}
