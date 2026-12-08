import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import {
  claimSurplusListing,
  createSurplusListing,
  listSurplusListings,
} from "@/lib/services/store";
import type { SurplusStatus } from "@/types/agronexus";

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const statusParam = params.get("status");
  const commodityId = params.get("commodityId") ?? undefined;
  const region = params.get("region") ?? undefined;

  const status =
    statusParam && ["tersedia", "terjual"].includes(statusParam)
      ? (statusParam as SurplusStatus)
      : undefined;

  const listings = await listSurplusListings({ status, commodityId, region });

  return NextResponse.json(
    { total: listings.length, listings },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "create" | "claim";
      listingId?: string;
      buyerOrgId?: string;
      buyerName?: string;
      sellerOrgId?: string;
      sellerName?: string;
      region?: string;
      commodityId?: string;
      commodityName?: string;
      grade?: string;
      volumeTon?: number;
      normalPricePerKg?: number;
      surplusPricePerKg?: number;
      validUntil?: string;
    };

    const actor = await getActorFromSession();

    // Mode 1: Ajukan pembelian surplus yang tersedia
    if (body.action === "claim" || body.listingId) {
      if (!body.listingId) {
        return NextResponse.json(
          { error: 'Field "listingId" wajib diisi untuk pembelian surplus.' },
          { status: 400 }
        );
      }

      const buyerOrgId = body.buyerOrgId || actor?.orgId || "org-buyer-makmur";
      const result = await claimSurplusListing(
        body.listingId,
        { buyerOrgId, buyerName: body.buyerName || actor?.orgName },
        actor
      );

      return NextResponse.json(
        {
          message: `Pembelian surplus berhasil diajukan dan tercatat sebagai ${result.purchaseOrder.poNumber}.`,
          listing: result.listing,
          purchaseOrder: result.purchaseOrder,
        },
        { status: 200 }
      );
    }

    // Mode 2: Publikasikan listing surplus baru
    if (
      !body.commodityId ||
      !body.volumeTon ||
      !body.normalPricePerKg ||
      !body.surplusPricePerKg ||
      !body.validUntil
    ) {
      return NextResponse.json(
        {
          error:
            "Field commodityId, volumeTon, normalPricePerKg, surplusPricePerKg, dan validUntil wajib diisi.",
        },
        { status: 400 }
      );
    }

    const sellerOrgId = body.sellerOrgId || actor?.orgId || "org-sup-blitar";
    const listing = await createSurplusListing(
      {
        sellerOrgId,
        sellerName: body.sellerName || actor?.orgName,
        region: body.region,
        commodityId: body.commodityId,
        commodityName: body.commodityName,
        grade: body.grade || "Grade A",
        volumeTon: Number(body.volumeTon),
        normalPricePerKg: Number(body.normalPricePerKg),
        surplusPricePerKg: Number(body.surplusPricePerKg),
        validUntil: body.validUntil,
      },
      actor
    );

    return NextResponse.json(
      {
        message: "Listing Bursa Surplus berhasil dipublikasikan.",
        listing,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memproses transaksi Bursa Surplus.";
    const status = message.includes("tidak ditemukan")
      ? 404
      : message.includes("sudah terjual")
        ? 409
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
