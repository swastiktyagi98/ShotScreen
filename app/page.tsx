'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { Camera, Video, Upload, Image as ImageIcon, Download, Loader2, UploadCloud, Copy, ExternalLink, Moon, Sun, Monitor, AlertCircle, Check, Key, LogOut, Square, Pause, Play, Lock, Trash2 } from 'lucide-react';
import { getCapturesFromDB, saveCaptureToDB, deleteCaptureFromDB } from '../utils/storage';

interface Capture {
    fileName: string;
    url: string;
    type: 'image' | 'video';
    timestamp: number;
    driveLink?: string;
    driveFileId?: string;
    uploadStatus?: 'uploading' | 'success' | 'error';
}

export default function Home() {
    const { data: session, status } = useSession();
    const [captures, setCaptures] = useState<Capture[]>([]);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
    const [isCameraRecording, setIsCameraRecording] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const cameraStreamRef = useRef<MediaStream | null>(null);
    const cameraRecorderRef = useRef<MediaRecorder | null>(null);
    const cameraChunksRef = useRef<Blob[]>([]);
    const videoRef = useRef<HTMLVideoElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Load captures from IndexedDB on mount
    useEffect(() => {
        const loadCaptures = async () => {
            try {
                const saved = await getCapturesFromDB();
                // Sort by timestamp descending
                setCaptures(saved.sort((a: Capture, b: Capture) => b.timestamp - a.timestamp));
            } catch (e) {
                console.error('Failed to load captures', e);
            }
        };
        loadCaptures();
    }, []);

    // Removed usage of LocalStorage effect


    // Sync with Google Drive on login
    useEffect(() => {
        const syncDrive = async () => {
            if (session?.accessToken) {
                try {
                    const res = await fetch('/api/drive/sync');
                    const data = await res.json();

                    if (data.success && data.files) {
                        const newCaptures: Capture[] = [];

                        // Get current existing IDs to prevent duplicates in State
                        const currentIds = new Set(captures.map(c => c.driveFileId).filter(Boolean));

                        for (const file of data.files) {
                            // Map Drive file to Capture
                            // Use Proxy URL for images to fix broken previews
                            const isImage = !file.mimeType?.startsWith('video');
                            const proxyUrl = isImage
                                ? `/api/drive/proxy?fileId=${file.id}`
                                : (file.thumbnailLink || file.webViewLink);

                            const capture: Capture = {
                                fileName: file.name,
                                url: proxyUrl,
                                type: isImage ? 'image' : 'video',
                                timestamp: new Date(file.createdTime).getTime(),
                                driveLink: file.webViewLink,
                                driveFileId: file.id,
                                uploadStatus: 'success'
                            };

                            // Save to DB (handles own duplicates)
                            await saveCaptureToDB(capture);

                            // Add to local state list if not already present
                            if (!currentIds.has(file.id)) {
                                newCaptures.push(capture);
                                currentIds.add(file.id);
                            }
                        }

                        if (newCaptures.length > 0) {
                            setCaptures(prev => {
                                // Merge and sort
                                const merged = [...prev, ...newCaptures];
                                return merged.sort((a, b) => b.timestamp - a.timestamp);
                            });
                            showToast(`Synced ${newCaptures.length} files from Drive`, 'success');
                        }
                    }
                } catch (error) {
                    console.error('Sync failed:', error);
                }
            }
        };

        // Delay slightly to ensure DB is ready or avoid race conditions
        if (session) {
            syncDrive();
        }
    }, [session]); // Depend on session to trigger on login

    // Toast timeout
    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
    };

    // Helper to convert Blob to Base64
    const blobToDataURL = (blob: Blob): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    };

    const addCapture = useCallback(async (fileName: string, blob: Blob, type: 'image' | 'video', shouldDownload: boolean = true) => {
        const url = await blobToDataURL(blob);
        const capture: Capture = {
            fileName,
            url,
            type,
            timestamp: Date.now(),
        };
        setCaptures(prev => [capture, ...prev]);
        saveCaptureToDB(capture); // Save to DB

        if (shouldDownload) {
            // Auto-download to local disk (still works with Data URL)
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showToast('Capture saved to gallery and downloaded!', 'success');
        } else {
            showToast('File added to gallery', 'success');
        }
    }, []);

    const uploadToDrive = async (capture: Capture, index: number) => {
        if (!session) {
            showToast('Please sign in to upload', 'error');
            return;
        }

        // Update status to uploading
        const newCaptures = [...captures];
        newCaptures[index] = { ...capture, uploadStatus: 'uploading' };
        setCaptures(newCaptures);

        try {
            // Fetch blob from URL
            const response = await fetch(capture.url);
            const blob = await response.blob();
            const file = new File([blob], capture.fileName, { type: blob.type });

            const formData = new FormData();
            formData.append('file', file);
            formData.append('fileName', capture.fileName);

            const uploadRes = await fetch('/api/drive/upload', {
                method: 'POST',
                body: formData,
            });

            const data = await uploadRes.json();

            if (!uploadRes.ok) {
                throw new Error(data.error || 'Upload failed');
            }

            // Update with success and link
            const newCapture = {
                ...capture,
                uploadStatus: 'success',
                driveLink: data.file.webViewLink,
                driveFileId: data.file.id
            } as Capture; // Explicit cast to match state type

            newCaptures[index] = newCapture;
            setCaptures(newCaptures);
            saveCaptureToDB(newCapture); // Update DB
            showToast('File uploaded to Drive successfully', 'success');

        } catch (error: any) {
            console.error('Upload error:', error);
            newCaptures[index] = { ...capture, uploadStatus: 'error' };
            setCaptures(newCaptures);
            showToast(error.message || 'Failed to upload to Drive', 'error');
        }
    };

    // Delete Capture (Local + Drive)
    const deleteCapture = async (index: number) => {
        const capture = captures[index];

        // If it has a Drive ID, delete from Drive first
        if (capture.driveFileId) {
            try {
                const res = await fetch('/api/drive/delete', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fileId: capture.driveFileId }),
                });

                if (!res.ok) {
                    console.error('Failed to delete from Drive');
                    showToast('Failed to delete from Drive, but removing locally', 'error');
                } else {
                    showToast('Deleted from gallery and Drive', 'success');
                }
            } catch (err) {
                console.error('Drive delete error', err);
            }
        }
        // User requested to ONLY show toast when deleting from Drive.
        // So we removed the 'else { showToast... }' block for local-only deletes.

        // Remove from local state
        const deletedCapture = captures[index];
        const newCaptures = captures.filter((_, i) => i !== index);
        setCaptures(newCaptures);
        deleteCaptureFromDB(deletedCapture.timestamp);
    };

    // Screenshot
    const captureScreenshot = async () => {
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: { mediaSource: 'screen' } as MediaTrackConstraints,
            });

            const video = document.createElement('video');
            video.srcObject = stream;
            video.play();

            video.onloadedmetadata = () => {
                const canvas = document.createElement('canvas');
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(video, 0, 0);

                canvas.toBlob((blob) => {
                    if (blob) {
                        const fileName = `screenshot_${Date.now()}.png`;
                        addCapture(fileName, blob, 'image', true);
                    }
                    stream.getTracks().forEach(track => track.stop());
                });
            };
        } catch (error) {
            console.error('Screenshot error:', error);
            showToast('Failed to capture screenshot. Please grant permission.', 'error');
        }
    };

    // Screen Recording
    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: true,
            });

            streamRef.current = stream;
            recordedChunksRef.current = [];

            const mediaRecorder = new MediaRecorder(stream, {
                mimeType: 'video/webm;codecs=vp9',
            });

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    recordedChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
                const fileName = `recording_${Date.now()}.webm`;
                addCapture(fileName, blob, 'video', true);
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorderRef.current = mediaRecorder;
            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);

            timerRef.current = setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);

        } catch (error) {
            console.error('Recording error:', error);
            showToast('Failed to start recording. Please grant permission.', 'error');
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }
        }
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        return `${mins}:${secs}`;
    };

    // Camera
    const openCamera = async (mode: 'photo' | 'video') => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: mode === 'video',
            });

            cameraStreamRef.current = stream;
            setCameraMode(mode);
            setIsCameraOpen(true);

            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
            }, 100);

        } catch (error) {
            console.error('Camera error:', error);
            showToast('Failed to access camera. Please grant permission.', 'error');
        }
    };

    const closeCamera = () => {
        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach(track => track.stop());
            cameraStreamRef.current = null;
        }
        setIsCameraOpen(false);
        setIsCameraRecording(false);
    };

    const capturePhoto = () => {
        if (videoRef.current) {
            const canvas = document.createElement('canvas');
            canvas.width = videoRef.current.videoWidth;
            canvas.height = videoRef.current.videoHeight;
            const ctx = canvas.getContext('2d');
            ctx?.drawImage(videoRef.current, 0, 0);

            canvas.toBlob((blob) => {
                if (blob) {
                    const fileName = `camera_photo_${Date.now()}.png`;
                    addCapture(fileName, blob, 'image', true);
                    closeCamera();
                }
            });
        }
    };

    const startCameraRecording = () => {
        if (cameraStreamRef.current) {
            cameraChunksRef.current = [];

            const recorder = new MediaRecorder(cameraStreamRef.current);

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    cameraChunksRef.current.push(event.data);
                }
            };

            recorder.onstop = () => {
                const blob = new Blob(cameraChunksRef.current, { type: 'video/webm' });
                const fileName = `camera_video_${Date.now()}.webm`;
                addCapture(fileName, blob, 'video', true);
                closeCamera();
            };

            cameraRecorderRef.current = recorder;
            recorder.start();
            setIsCameraRecording(true);
        }
    };

    const stopCameraRecording = () => {
        if (cameraRecorderRef.current) {
            cameraRecorderRef.current.stop();
            setIsCameraRecording(false);
        }
    };

    // Copy Link
    const copyLink = async (link: string) => {
        try {
            await navigator.clipboard.writeText(link);
            showToast('Link copied to clipboard! 📋', 'success');
        } catch (err) {
            showToast('Failed to copy link', 'error');
        }
    };

    // File Upload
    const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const blob = new Blob([file], { type: file.type });
            addCapture(file.name, blob, file.type.startsWith('video') ? 'video' : 'image', false);
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Download file locally
    const downloadLocally = (capture: Capture) => {
        const a = document.createElement('a');
        a.href = capture.url;
        a.download = capture.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    return (
        <main className="main-container">
            <div className="app-container">
                {/* Header */}
                <header className="header">
                    <div>
                        <h1>
                            <Camera className="icon" size={24} />
                            ShotScreen
                        </h1>
                        <p className="subtitle" style={{ textAlign: 'left', margin: 0 }}>Screen Capture & Recording</p>
                    </div>

                    {/* Auth Controls in Header */}
                    <div>
                        {status === 'loading' ? (
                            <div className="button outline" style={{ opacity: 0.7, pointerEvents: 'none' }}>Loading...</div>
                        ) : session ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div className="user-profile" style={{ margin: 0, padding: 0, background: 'none', border: 'none', boxShadow: 'none' }}>
                                    {session.user?.image && (
                                        <img
                                            src={session.user.image}
                                            alt="Profile"
                                            className="user-avatar"
                                            style={{ width: '32px', height: '32px' }}
                                        />
                                    )}
                                </div>
                                <button className="button danger button-icon-only" title="Sign Out" onClick={() => signOut()}>
                                    <LogOut className="icon" size={16} />
                                </button>
                            </div>
                        ) : (
                            <button className="button outline" onClick={() => signIn('google')} style={{ gap: '8px', minWidth: '150px', justifyContent: 'center' }}>
                                <svg className="google-icon" viewBox="0 0 24 24" width="16" height="16">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                </svg>
                                Sign In
                            </button>
                        )}
                    </div>
                </header>

                {/* Capture Controls Grid */}
                <div className="controls-grid">
                    {/* Screenshot Section */}
                    <section className="section">
                        <div>
                            <h2 className="section-title">
                                <Camera className="icon" size={20} />
                                Screenshot
                            </h2>
                            <p className="subtitle" style={{ marginBottom: '16px' }}>Capture entire screen instantly</p>
                        </div>
                        <button className="button" style={{ width: '100%' }} onClick={captureScreenshot}>
                            <Camera className="icon" size={16} style={{ marginRight: '8px' }} />
                            Capture Screenshot
                        </button>
                    </section>

                    {/* Screen Recording Section */}
                    <section className="section">
                        <div>
                            <h2 className="section-title">
                                <Video className="icon" size={20} />
                                Recording
                            </h2>
                            <p className="subtitle" style={{ marginBottom: '16px' }}>Record your screen with audio</p>
                        </div>
                        {!isRecording ? (
                            <button className="button danger" style={{ width: '100%' }} onClick={startRecording}>
                                <Video className="icon" size={16} style={{ marginRight: '8px' }} />
                                Start Recording
                            </button>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div className="timer-display" style={{ margin: 0, justifyContent: 'center' }}>
                                    <span className="recording-dot"></span>
                                    <span>{formatTime(recordingTime)}</span>
                                </div>
                                <button className="button danger" style={{ width: '100%' }} onClick={stopRecording}>
                                    <Square className="icon" size={16} style={{ marginRight: '8px' }} />
                                    Stop Recording
                                </button>
                            </div>
                        )}
                    </section>

                    {/* Camera Section */}
                    <section className="section">
                        <div>
                            <h2 className="section-title">
                                <Camera className="icon" size={20} />
                                Camera
                            </h2>
                            <p className="subtitle" style={{ marginBottom: '16px' }}>Take photos or record video</p>
                        </div>
                        <div className="button-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                            <button className="button secondary" onClick={() => openCamera('photo')}>
                                <Camera className="icon" size={16} style={{ marginRight: '8px' }} />
                                Photo
                            </button>
                            <button className="button secondary" onClick={() => openCamera('video')}>
                                <Video className="icon" size={16} style={{ marginRight: '8px' }} />
                                Video
                            </button>
                        </div>
                    </section>

                    {/* File Upload Section */}
                    <section className="section">
                        <div>
                            <h2 className="section-title">
                                <Upload className="icon" size={20} />
                                Upload
                            </h2>
                            <p className="subtitle" style={{ marginBottom: '16px' }}>Upload existing media files</p>
                        </div>
                        <input
                            ref={fileInputRef}
                            type="file"
                            className="file-input"
                            onChange={handleFileUpload}
                        />
                        <button className="button outline" style={{ width: '100%' }} onClick={() => fileInputRef.current?.click()}>
                            <UploadCloud className="icon" size={16} style={{ marginRight: '8px' }} />
                            Select File
                        </button>
                    </section>
                </div>

                {/* Gallery Section */}
                <section className="section">
                    <h2 className="section-title">
                        <ImageIcon className="icon" size={20} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                            <span>Recent Captures</span>
                            <span style={{ fontSize: '0.75em', color: 'var(--text-muted)', fontWeight: 'normal' }}>{captures.length} items</span>
                        </div>
                    </h2>
                    <div className="gallery">
                        {captures.length === 0 ? (
                            <p className="empty-gallery">No captures yet. Start capturing or upload a file.</p>
                        ) : (
                            captures.map((capture, index) => (
                                <div key={capture.timestamp + index} className="gallery-item">
                                    {capture.type === 'image' ? (
                                        <img
                                            src={capture.url}
                                            alt={capture.fileName}
                                            referrerPolicy="no-referrer"
                                            crossOrigin="use-credentials"
                                        />
                                    ) : (
                                        <video src={capture.url} muted />
                                    )}
                                    <p className="gallery-item-name">{capture.fileName}</p>

                                    <div className="gallery-item-actions">
                                        <button
                                            className="button secondary button-icon-only"
                                            title="Download"
                                            onClick={() => downloadLocally(capture)}
                                        >
                                            <Download size={14} />
                                        </button>

                                        {!capture.driveLink ? (
                                            <button
                                                className="button secondary button-icon-only"
                                                title="Upload to Drive"
                                                disabled={capture.uploadStatus === 'uploading'}
                                                onClick={() => uploadToDrive(capture, index)}
                                            >
                                                {capture.uploadStatus === 'uploading' ? (
                                                    <Loader2 className="animate-spin" size={14} />
                                                ) : (
                                                    <UploadCloud size={14} />
                                                )}
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    className="button secondary button-icon-only"
                                                    title="Copy Drive Link"
                                                    onClick={() => copyLink(capture.driveLink!)}
                                                >
                                                    <Copy size={14} />
                                                </button>
                                                <a
                                                    href={capture.driveLink}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="button secondary button-icon-only"
                                                    title="Open in Drive"
                                                >
                                                    <ExternalLink size={14} />
                                                </a>
                                            </>
                                        )}

                                        <button
                                            className="button danger button-icon-only"
                                            title="Delete"
                                            onClick={() => deleteCapture(index)}
                                            style={{ marginLeft: 'auto' }}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>

                                    {capture.uploadStatus === 'uploading' && (
                                        <div className="upload-status uploading">Uploading...</div>
                                    )}
                                    {capture.uploadStatus === 'error' && (
                                        <div className="upload-status error">Upload Failed</div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </section>

                {/* Camera Modal */}
                {isCameraOpen && (
                    <div className="modal-overlay" onClick={closeCamera}>
                        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                            <button className="close-btn" onClick={closeCamera}>
                                ✕
                            </button>
                            <video
                                ref={videoRef}
                                className="camera-preview"
                                autoPlay
                                playsInline
                                muted
                            />
                            <div className="camera-controls">
                                {cameraMode === 'photo' ? (
                                    <button className="button" onClick={capturePhoto}>
                                        📷 Capture Photo
                                    </button>
                                ) : !isCameraRecording ? (
                                    <button className="button danger" onClick={startCameraRecording}>
                                        ⏺ Start Recording
                                    </button>
                                ) : (
                                    <button className="button danger" onClick={stopCameraRecording}>
                                        ⏹ Stop Recording
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Toast Notification */}
                {toast && (
                    <div className={`toast ${toast.type}`}>
                        {toast.message}
                    </div>
                )}
            </div>
        </main>
    );
}
