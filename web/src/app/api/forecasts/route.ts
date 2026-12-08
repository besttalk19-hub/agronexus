import { connection, NextResponse, type NextRequest } from "next/server";
import { getCommodityForecasts } from "@/lib/services/store";

export async function GET(request: NextRequest) {
  await connection();
  const commodityId =
    request.nextUrl.searchParams.get("commodityId") ?? undefined;

  const data = await getCommodityForecasts(commodityId);

  return NextResponse.json(
    {
      commodityId: commodityId ?? "all",
      priceSpikeActive: data.simulation.priceSpikeActive,
      updatedAt: data.simulation.updatedAt,
      historyDays: commodityId ? data.history.length : 60,
      forecastDays: commodityId ? data.forecasts.length : 30,
      history: data.history,
      forecasts: data.forecasts,
      metrics: data.metrics,
    },
    { status: 200 }
  );
}
