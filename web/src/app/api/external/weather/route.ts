import { connection, NextResponse, type NextRequest } from "next/server";
import { getWeatherFeeds } from "@/lib/services/store";

export async function GET(request: NextRequest) {
  await connection();
  const region = request.nextUrl.searchParams.get("region") ?? undefined;
  const data = await getWeatherFeeds(region);

  return NextResponse.json(
    {
      source: "AgroNexus Mock BMKG Regional Feed (Jawa Timur)",
      extremeWeatherActive: data.simulation.extremeWeatherActive,
      updatedAt: data.simulation.updatedAt,
      feeds: data.feeds,
    },
    { status: 200 }
  );
}
