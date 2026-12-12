import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import {
  createSupplierCatalog,
  listSupplierCatalogs,
  updateSupplierCatalog,
} from "@/lib/services/store";

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const supplierId = params.get("supplierId") ?? undefined;
  const commodityId = params.get("commodityId") ?? undefined;
  const region = params.get("region") ?? undefined;
  const grade = params.get("grade") ?? undefined;

  const catalogs = await listSupplierCatalogs({
    supplierId,
    commodityId,
    region,
    grade,
  });

  return NextResponse.json(
    { total: catalogs.length, catalogs },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      supplierId?: string;
      supplierName?: string;
      region?: string;
      distanceKm?: number;
      commodityId?: string;
      commodityName?: string;
      grade?: string;
      pricePerKg?: number;
      monthlyCapacityTon?: number;
      availableTon?: number;
    };

    const actor = await getActorFromSession();
    const supplierId = body.supplierId || actor?.orgId || "org-sup-blitar";

    if (
      !body.commodityId ||
      body.pricePerKg === undefined ||
      body.monthlyCapacityTon === undefined ||
      body.availableTon === undefined
    ) {
      return NextResponse.json(
        {
          error:
            "Field commodityId, pricePerKg, monthlyCapacityTon, dan availableTon wajib diisi.",
        },
        { status: 400 }
      );
    }

    const catalog = await createSupplierCatalog(
      {
        supplierId,
        supplierName: body.supplierName || actor?.orgName,
        region: body.region,
        distanceKm:
          body.distanceKm !== undefined ? Number(body.distanceKm) : undefined,
        commodityId: body.commodityId,
        commodityName: body.commodityName,
        grade: body.grade || "Grade A",
        pricePerKg: Number(body.pricePerKg),
        monthlyCapacityTon: Number(body.monthlyCapacityTon),
        availableTon: Number(body.availableTon),
      },
      actor
    );

    return NextResponse.json(
      {
        message: `Produk katalog ${catalog.commodityName} (${catalog.grade}) berhasil ditambahkan.`,
        catalog,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menambahkan produk katalog supplier.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id?: string;
      pricePerKg?: number;
      availableTon?: number;
      monthlyCapacityTon?: number;
      grade?: string;
    };

    if (!body.id) {
      return NextResponse.json(
        { error: 'Field "id" katalog supplier wajib diisi.' },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const catalog = await updateSupplierCatalog(
      body.id,
      {
        pricePerKg: body.pricePerKg,
        availableTon: body.availableTon,
        monthlyCapacityTon: body.monthlyCapacityTon,
        grade: body.grade,
      },
      actor
    );

    return NextResponse.json(
      {
        message: `Katalog ${catalog.commodityName} berhasil diperbarui.`,
        catalog,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memperbarui katalog supplier.";
    const status = message.includes("tidak ditemukan") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
