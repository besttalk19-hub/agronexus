import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import { listInventoryItems, updateInventoryItem } from "@/lib/services/store";
import type { InventoryStatus } from "@/types/agronexus";

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const orgId = params.get("orgId") ?? undefined;
  const commodityId = params.get("commodityId") ?? undefined;
  const statusParam = params.get("status");

  const status =
    statusParam &&
    ["aman", "perlu_restock", "kritis_susut"].includes(statusParam)
      ? (statusParam as InventoryStatus)
      : undefined;

  const evaluations = await listInventoryItems({ orgId, commodityId, status });
  const items = evaluations.map((e) => e.item);

  return NextResponse.json(
    {
      total: items.length,
      items,
      evaluations,
    },
    { status: 200 }
  );
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id?: string;
      currentStockTon?: number;
      dailyUsageTon?: number;
      leadTimeDays?: number;
      daysUntilSpoilage?: number;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: 'Field "id" inventori wajib diisi.' },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const evaluation = await updateInventoryItem(
      body.id,
      {
        currentStockTon: body.currentStockTon,
        dailyUsageTon: body.dailyUsageTon,
        leadTimeDays: body.leadTimeDays,
        daysUntilSpoilage: body.daysUntilSpoilage,
      },
      actor
    );

    return NextResponse.json(
      {
        message: `Stok ${evaluation.item.commodityName} berhasil diperbarui.`,
        item: evaluation.item,
        evaluation,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui inventori.";
    const status = message.includes("tidak ditemukan") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
