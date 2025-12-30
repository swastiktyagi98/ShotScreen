import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { getDriveClient, getOrCreateFolder } from "@/lib/google-drive";

// For App Router, we need to export maxDuration or dynamic settings if needed
// But sizeLimit for App Router is handled differently, often via request.formData() itself in newer Next.js
// However, standard Next.js config might still apply or we need to handle streaming better.
// In App Router, request.formData() should handle larger files if not restricted by server config.
// Let's force dynamic to prevent static generation issues with auth
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
    try {
        const session = await auth();

        if (!session?.accessToken) {
            console.error("Upload attempt without access token");
            return NextResponse.json(
                { error: "Not authenticated. Please sign in with Google." },
                { status: 401 }
            );
        }

        const formData = await request.formData();
        const file = formData.get("file") as File;
        const fileName = formData.get("fileName") as string || file.name;

        if (!file) {
            console.error("Upload attempt without file");
            return NextResponse.json(
                { error: "No file provided" },
                { status: 400 }
            );
        }

        console.log(`Starting upload for: ${fileName}, Size: ${file.size} bytes, Type: ${file.type}`);

        // Create OAuth2 client with access token
        const drive = getDriveClient(session.accessToken);

        // Get or Create Folder
        const folderId = await getOrCreateFolder(drive, 'Shot Screen');

        // Convert File to buffer
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Create readable stream from buffer
        const bufferStream = Readable.from(buffer);

        // Upload file to Google Drive
        const response = await drive.files.create({
            requestBody: {
                name: fileName,
                parents: [folderId], // Save to "Shot Screen" folder
            },
            media: {
                mimeType: file.type,
                body: bufferStream,
            },
            fields: 'id, webViewLink, webContentLink',
        });

        console.log("Upload successful:", response.data);

        return NextResponse.json({
            success: true,
            file: {
                id: response.data.id,
                name: response.data.name,
                webViewLink: response.data.webViewLink,
                webContentLink: response.data.webContentLink,
            },
        });
    } catch (error: any) {
        console.error("Drive upload error details:", error);
        return NextResponse.json(
            { error: error.message || "Failed to upload file" },
            { status: 500 }
        );
    }
}
