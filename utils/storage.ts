import { openDB } from 'idb';

const DB_NAME = 'shotscreen-db';
const STORE_NAME = 'captures';

export const initDB = async () => {
    return openDB(DB_NAME, 1, {
        upgrade(db) {
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'timestamp' });
            }
        },
    });
};

export const saveCaptureToDB = async (capture: any) => {
    const db = await initDB();

    // Check for duplicates if driveFileId exists
    if (capture.driveFileId) {
        const allCaptures = await db.getAll(STORE_NAME);
        const exists = allCaptures.some((c: any) => c.driveFileId === capture.driveFileId);
        if (exists) {
            console.log('Skipping duplicate capture:', capture.fileName);
            return;
        }
    }

    await db.put(STORE_NAME, capture);
};

export const getCapturesFromDB = async () => {
    const db = await initDB();
    return await db.getAll(STORE_NAME);
};

export const deleteCaptureFromDB = async (timestamp: number) => {
    const db = await initDB();
    await db.delete(STORE_NAME, timestamp);
};
