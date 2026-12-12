import { NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import { saveCommodityHistoricalData } from "@/lib/services/store";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      commodityId?: string;
      mode?: "csv" | "prototype_seed";
      csvText?: string;
    };

    const commodityId = body.commodityId?.trim();
    const mode = body.mode === "prototype_seed" ? "prototype_seed" : "csv";

    if (!commodityId) {
      return NextResponse.json(
        { error: 'Field "commodityId" wajib diisi.' },
        { status: 400 }
      );
    }

    if (mode === "csv" && (!body.csvText || !body.csvText.trim())) {
      return NextResponse.json(
        {
          error:
            "Konten CSV kosong. Pilih file .csv dengan header date,actual_price,demand_ton,supply_ton (minimal 14 baris).",
        },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const result = await saveCommodityHistoricalData(
      {
        commodityId,
        mode,
        csvText: body.csvText,
      },
      actor
    );

    return NextResponse.json(
      {
        message:
          mode === "prototype_seed"
            ? `Data simulasi prototipe (${result.historyCount} hari historis + ${result.forecastCount} hari proyeksi) berhasil diisi untuk "${result.commodity.name}".`
            : `Berhasil memproses ${result.historyCount} baris data CSV historis dan menghitung ${result.forecastCount} hari proyeksi untuk "${result.commodity.name}" (MAE Rp ${result.metrics.mae.toLocaleString("id-ID")}/kg).`,
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses data historis komoditas.";
    const status = message.includes("tidak ditemukan") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
