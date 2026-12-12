import { connection, NextResponse, type NextRequest } from "next/server";
import { getActorFromSession } from "@/lib/services/auth";
import {
  createPurchaseOrder,
  listPurchaseOrders,
  updatePurchaseOrder,
  type UpdatePurchaseOrderPayload,
} from "@/lib/services/store";
import type {
  BuyerDeliveryPreference,
  PurchaseOrderStatus,
} from "@/types/agronexus";

const VALID_STATUSES: PurchaseOrderStatus[] = [
  "diajukan",
  "dikonfirmasi",
  "dikirim",
  "diterima",
  "dievaluasi",
];

export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const statusParam = params.get("status");
  const buyerOrgId = params.get("buyerOrgId") ?? undefined;
  const supplierOrgId = params.get("supplierOrgId") ?? undefined;
  const commodityId = params.get("commodityId") ?? undefined;

  const status =
    statusParam && VALID_STATUSES.includes(statusParam as PurchaseOrderStatus)
      ? (statusParam as PurchaseOrderStatus)
      : undefined;

  const orders = await listPurchaseOrders({
    status,
    buyerOrgId,
    supplierOrgId,
    commodityId,
  });

  return NextResponse.json({ total: orders.length, orders }, { status: 200 });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      buyerOrgId?: string;
      buyerName?: string;
      supplierOrgId?: string;
      supplierName?: string;
      commodityId?: string;
      commodityName?: string;
      grade?: string;
      volumeTon?: number;
      pricePerKg?: number;
      targetDate?: string;
      requestedMethod?: BuyerDeliveryPreference;
      buyerLogisticsNote?: string;
    };

    const actor = await getActorFromSession();
    const buyerOrgId = body.buyerOrgId || actor?.orgId || "org-buyer-makmur";

    if (
      !body.supplierOrgId ||
      !body.commodityId ||
      !body.volumeTon ||
      !body.pricePerKg ||
      !body.targetDate
    ) {
      return NextResponse.json(
        {
          error:
            "Field supplierOrgId, commodityId, volumeTon, pricePerKg, dan targetDate wajib diisi.",
        },
        { status: 400 }
      );
    }

    const order = await createPurchaseOrder(
      {
        buyerOrgId,
        buyerName: body.buyerName || actor?.orgName,
        supplierOrgId: body.supplierOrgId,
        supplierName: body.supplierName,
        commodityId: body.commodityId,
        commodityName: body.commodityName,
        grade: body.grade || "Grade A",
        volumeTon: Number(body.volumeTon),
        pricePerKg: Number(body.pricePerKg),
        targetDate: body.targetDate,
        requestedMethod: body.requestedMethod,
        buyerLogisticsNote: body.buyerLogisticsNote,
      },
      actor
    );

    return NextResponse.json(
      {
        message: `Purchase Order ${order.poNumber} berhasil diajukan.`,
        order,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membuat Purchase Order.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as UpdatePurchaseOrderPayload;

    if (!body.id) {
      return NextResponse.json(
        { error: 'Field "id" Purchase Order wajib diisi.' },
        { status: 400 }
      );
    }

    const actor = await getActorFromSession();
    const order = await updatePurchaseOrder(body, actor);

    return NextResponse.json(
      {
        message: `Purchase Order ${order.poNumber} berhasil diperbarui (status: ${order.status}).`,
        order,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memperbarui Purchase Order.";
    const status = message.includes("tidak ditemukan") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
