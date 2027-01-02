import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { deleteDocument } from "@/lib/db/documents";
import { isUuid } from "@/lib/utils/isUuid";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Please sign in to delete notes." }, { status: 401 });
    }

    const { id } = await params;
    if (!isUuid(id) || !(await deleteDocument(userId, id))) {
      return NextResponse.json({ error: "These notes do not exist anymore." }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in delete document API:", error);
    return NextResponse.json({ error: "The file could not be deleted. Please try again." }, { status: 500 });
  }
}
