import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { embedPassages } from "@/lib/ai/embeddings";
import { DAILY_LIMIT_MESSAGE, refundAiQuota, spendAiQuota } from "@/lib/db/aiQuota";
import { createDocument, listDocuments } from "@/lib/db/documents";
import { splitIntoPassages } from "@/lib/documents/chunk";
import { UnusableDocumentError, readPdf } from "@/lib/documents/readPdf";
import { MAX_DOCUMENTS, MAX_PDF_BYTES } from "@/lib/inputLimits";

export const maxDuration = 120;

const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) return refuse("Please sign in to see your notes.", 401);
    return NextResponse.json({ documents: await listDocuments(userId) });
  } catch (error) {
    console.error("Error in list documents API:", error);
    return refuse("Failed to load your notes.", 500);
  }
}

/** Body: form data with a PDF in "file". Only its text is stored, not the file. */
export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return refuse("Please sign in to upload notes.", 401);

    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) return refuse("Choose a PDF file first.");
    if (file.size > MAX_PDF_BYTES) {
      return refuse(`The file is too large. The limit is ${MAX_PDF_BYTES / 1024 / 1024} MB.`);
    }
    if ((await listDocuments(userId)).length >= MAX_DOCUMENTS) {
      return refuse(`You can keep ${MAX_DOCUMENTS} files. Delete one to upload another.`);
    }

    // Check the file before it counts towards the daily limit
    const pages = await readPdf(new Uint8Array(await file.arrayBuffer()));
    const passages = splitIntoPassages(pages);
    if (passages.length === 0) return refuse("This PDF has too little text to practice with.");

    if (!(await spendAiQuota(userId, "document"))) return refuse(DAILY_LIMIT_MESSAGE, 429);
    try {
      const vectors = await embedPassages(passages.map(({ content }) => content));
      const name = file.name.replace(/\.pdf$/i, "").trim().slice(0, 120) || "Untitled";
      return NextResponse.json({
        document: await createDocument(userId, name, pages.length, passages, vectors),
      });
    } catch (error) {
      await refundAiQuota(userId, "document");
      throw error;
    }
  } catch (error) {
    if (error instanceof UnusableDocumentError) return refuse(error.message);
    console.error("Error in upload document API:", error);
    return refuse("The file could not be processed. Please try again.", 500);
  }
}
