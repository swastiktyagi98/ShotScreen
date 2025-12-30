import { google } from "googleapis";

export const getDriveClient = (accessToken: string) => {
    const oauth2Client = new google.auth.OAuth2();
    oauth2Client.setCredentials({ access_token: accessToken });
    return google.drive({ version: "v3", auth: oauth2Client });
};

export const getOrCreateFolder = async (drive: any, folderName: string) => {
    try {
        // Search for existing folder
        const searchRes = await drive.files.list({
            q: `mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`,
            fields: 'files(id, name)',
            spaces: 'drive',
        });

        if (searchRes.data.files?.length > 0) {
            console.log(`Found existing folder '${folderName}': ${searchRes.data.files[0].id}`);
            return searchRes.data.files[0].id;
        }

        // Create if not exists
        console.log(`Creating new folder '${folderName}'...`);
        const createRes = await drive.files.create({
            requestBody: {
                name: folderName,
                mimeType: 'application/vnd.google-apps.folder',
            },
            fields: 'id',
        });

        console.log(`Created folder '${folderName}': ${createRes.data.id}`);
        return createRes.data.id;
    } catch (error) {
        console.error("Error in getOrCreateFolder:", error);
        throw error;
    }
};
