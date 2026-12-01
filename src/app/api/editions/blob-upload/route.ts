import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
} from "@/lib/adminAuth";

/**
 * Generates short-lived Vercel Blob client upload tokens for authenticated admins
 * so large PDFs and page images upload directly to Vercel Blob, bypassing the
 * 4.5MB serverless function body limit.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const cookieStore = await cookies();
        const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
        const adminUser = verifyAdminSessionToken(token);
        if (!adminUser) {
          throw new Error("Admin authentication required");
        }

        return {
          allowedContentTypes: [
            "application/pdf",
            "image/webp",
            "image/png",
            "image/jpeg",
          ],
          maximumSizeInBytes: 250 * 1024 * 1024,
          allowOverwrite: true,
          addRandomSuffix: false,
        };
      },
      onUploadCompleted: async () => {
        // Metadata is persisted explicitly once all files finish uploading.
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Blob upload token failed" },
      { status: 400 }
    );
  }
}
