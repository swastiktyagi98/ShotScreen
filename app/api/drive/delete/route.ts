
import { auth } from "@/auth";
import { google } from "googleapis";
import { NextResponse } from "next/server";

export const runtime = 'nodejs';

export async function POST(req: Request) {
    const session = await auth();

    if (!session || !session.accessToken) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    try {
        const { fileId } = await req.json();

        if (!fileId) {
            return NextResponse.json({ error: "File ID is required" }, { status: 400 });
        }

        const oauth2Client = new google.auth.OAuth2();
        oauth2Client.setCredentials({ access_token: session.accessToken });

        const drive = google.drive({ version: "v3", auth: oauth2Client });

        await drive.files.delete({
            fileId: fileId,
        });

        return NextResponse.json({ success: true });

    } catch (error: any) {
        console.error("Drive delete error:", error);
        return NextResponse.json({ error: error.message || "Failed to delete from Drive" }, { status: 500 });
    }
}
