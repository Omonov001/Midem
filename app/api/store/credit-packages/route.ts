import { NextResponse } from "next/server";
import { CREDIT_PACKAGES } from "@/config/credit-packages";

export const dynamic = "force-dynamic";

export async function GET() {
  const coins = CREDIT_PACKAGES.filter((item) => item.active).map(
    ({ id, credits, price, currency }) => ({
      id,
      credits,
      price,
      currency,
    }),
  );

  return NextResponse.json(
    {
      success: true,
      coins,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
