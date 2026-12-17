import { NextRequest, NextResponse } from "next/server";
import { getActiveIdentity } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CHIP_ARTIFACTS_BUCKET } from "@/lib/supabase/config";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const identity = await getActiveIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || id.length > 100) {
    return NextResponse.json({ error: "Invalid chip id." }, { status: 400 });
  }

  if (identity.backend === "supabase" && identity.supabase) {
    const { data: chip, error } = await identity.supabase
      .from("generated_chips")
      .select("top_module, gds_storage_path, gds_base64")
      .eq("id", id)
      .eq("user_id", identity.user.id)
      .maybeSingle();

    if (error || !chip) {
      return NextResponse.json({ error: "Chip artifact not found." }, { status: 404 });
    }

    const safeName = String(chip.top_module || "chip").replace(/[^a-zA-Z0-9_-]/g, "_");

    if (chip.gds_storage_path) {
      const { data: blob, error: dlErr } = await identity.supabase.storage
        .from(CHIP_ARTIFACTS_BUCKET)
        .download(chip.gds_storage_path);
      if (!dlErr && blob) {
        const arr = await blob.arrayBuffer();
        return new NextResponse(arr, {
          status: 200,
          headers: {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": `attachment; filename="${safeName}.gds"`,
            "Cache-Control": "private, no-store",
          },
        });
      }
    }

    if (chip.gds_base64) {
      const buf = Buffer.from(chip.gds_base64, "base64");
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${safeName}.gds"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    return NextResponse.json({ error: "No GDSII binary available for this artifact." }, { status: 404 });
  }

  // Local SQLite fallback
  const db = getDb();
  const row = db
    .prepare("SELECT top_module, gds_base64 FROM generated_chips WHERE id = ? AND user_id = ?")
    .get(id, identity.user.id) as { top_module: string; gds_base64: string } | undefined;

  if (!row || !row.gds_base64) {
    return NextResponse.json({ error: "Chip artifact not found." }, { status: 404 });
  }

  const safeName = String(row.top_module || "chip").replace(/[^a-zA-Z0-9_-]/g, "_");
  const buf = Buffer.from(row.gds_base64, "base64");
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safeName}.gds"`,
      "Cache-Control": "private, no-store",
    },
  });
}
