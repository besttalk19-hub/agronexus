import { connection, NextResponse, type NextRequest } from "next/server";
import { getExternalCommodityPrices } from "@/lib/services/store";

export async function GET(request: NextRequest) {
  await connection();
  const commodityId =
    request.nextUrl.searchParams.get("commodityId") ?? undefined;
  const data = await getExternalCommodityPrices(commodityId);

  return NextResponse.json(
    {
      source: "AgroNexus Mock Panel Harga Pasar Komoditas",
      priceSpikeActive: data.simulation.priceSpikeActive,
      updatedAt: data.simulation.updatedAt,
      prices: data.prices,
    },
    { status: 200 }
  );
}
