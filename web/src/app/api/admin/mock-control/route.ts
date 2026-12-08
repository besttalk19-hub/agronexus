import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import {
  getMockSimulationState,
  updateMockSimulationState,
} from "@/lib/services/store";

export async function GET() {
  await connection();
  const state = await getMockSimulationState();
  return NextResponse.json({ state }, { status: 200 });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      extremeWeatherActive?: boolean;
      priceSpikeActive?: boolean;
      reset?: boolean;
    };

    const actor = await getActorFromSession();
    const state = await updateMockSimulationState(
      {
        extremeWeatherActive: body.extremeWeatherActive,
        priceSpikeActive: body.priceSpikeActive,
        reset: body.reset,
      },
      actor
    );

    return NextResponse.json(
      {
        message: body.reset
          ? "Simulasi Mock API dikembalikan ke kondisi normal."
          : "Status simulasi Mock API berhasil diperbarui.",
        state,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Payload kontrol simulasi tidak valid." },
      { status: 400 }
    );
  }
}
