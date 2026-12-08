import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import { createCommodity, listCommodities } from "@/lib/services/store";

export async function GET() {
  await connection();
  const commodities = await listCommodities();
  return NextResponse.json(
    { total: commodities.length, commodities },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      code?: string;
      name?: string;
      unit?: string;
      grades?: string[];
      referencePricePerKg?: number;
      shelfLifeDays?: number;
    };

    if (
      !body.code ||
      !body.name ||
      body.referencePricePerKg === undefined ||
      body.shelfLifeDays === undefined
    ) {
      return NextResponse.json(
        {
          error:
            "Field code, name, referencePricePerKg, dan shelfLifeDays wajib diisi.",
        },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const commodity = await createCommodity(
      {
        code: body.code,
        name: body.name,
        unit: body.unit,
        grades: body.grades,
        referencePricePerKg: Number(body.referencePricePerKg),
        shelfLifeDays: Number(body.shelfLifeDays),
      },
      actor
    );

    return NextResponse.json(
      {
        message: `Komoditas "${commodity.name}" berhasil ditambahkan.`,
        commodity,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menambahkan komoditas.";
    const status = message.includes("sudah digunakan") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
