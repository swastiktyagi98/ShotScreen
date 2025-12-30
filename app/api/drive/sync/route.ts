import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import { getDriveClient, getOrCreateFolder } from "@/lib/google-drive";

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const session = await auth();

        if (!session?.accessToken) {
            return NextResponse.json(
                { error: "Not authenticated" },
                { status: 401 }
            );
        }

        const drive = getDriveClient(session.accessToken);
        const folderId = await getOrCreateFolder(drive, 'Shot Screen');

        // List files in the folder
        const response = await drive.files.list({
            q: `'${folderId}' in parents and trashed=false`,
            fields: 'files(id, name, webViewLink, webContentLink, thumbnailLink, createdTime, mimeType)',
            orderBy: 'createdTime desc',
            pageSize: 100, // Limit to 100 for now
        });

        const files = response.data.files || [];

        return NextResponse.json({
            success: true,
            files: files,
        });

    } catch (error: any) {
        console.error("Sync error:", error);
        return NextResponse.json(
            { error: error.message || "Failed to sync files" },
            { status: 500 }
        );
    }
}
