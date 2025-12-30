import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import { getDriveClient } from "@/lib/google-drive";

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.accessToken) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const fileId = searchParams.get('fileId');

        if (!fileId) {
            return new NextResponse("File ID required", { status: 400 });
        }

        const drive = getDriveClient(session.accessToken);

        // Get metadata first to check mimeType
        try {
            // Get file stream
            const response = await drive.files.get(
                { fileId: fileId, alt: 'media' },
                { responseType: 'stream' }
            );

            // Forward headers
            const headers = new Headers();
            if (response.headers['content-type']) {
                headers.set('Content-Type', response.headers['content-type'] as string);
            }
            if (response.headers['content-length']) {
                headers.set('Content-Length', response.headers['content-length'] as string);
            }
            headers.set('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour

            return new NextResponse(response.data as any, {
                status: response.status,
                headers,
            });

        } catch (err: any) {
            console.error(`Proxy error for ${fileId}:`, err.message);
            return new NextResponse("Failed to fetch image", { status: 404 });
        }

    } catch (error: any) {
        console.error("Proxy handler error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
