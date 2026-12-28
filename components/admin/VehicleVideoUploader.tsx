
"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { Film, Trash2, Upload } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";

const MAX_VIDEO_SIZE = 50 * 1024 * 1024;

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

type VehicleVideoUploaderProps = {
  currentVideoUrl?: string | null;
  selectedVideo: File | null;
  onVideoChange: (file: File | null) => void;
  onRemoveCurrent: () => void;
};

export function VehicleVideoUploader({
  currentVideoUrl,
  selectedVideo,
  onVideoChange,
  onRemoveCurrent,
}: VehicleVideoUploaderProps) {
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!selectedVideo) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(selectedVideo);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedVideo]);

  function handleFileChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    setError("");

    const file = event.target.files?.[0];

    if (!file) return;

    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      setError("Please select an MP4, WebM or MOV video.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_VIDEO_SIZE) {
      setError("The video must not exceed 50MB.");
      event.target.value = "";
      return;
    }

    onVideoChange(file);
    event.target.value = "";
  }

  function removeSelectedVideo() {
    onVideoChange(null);
    setError("");
  }

  const videoToPreview = previewUrl || currentVideoUrl;

  return (
    <div>
      {videoToPreview ? (
        <div className="overflow-hidden border border-black/10 bg-black">
          <video
            key={videoToPreview}
            src={videoToPreview}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full object-contain"
          />
        </div>
      ) : (
        <div className="flex aspect-video flex-col items-center justify-center border border-dashed border-black/15 bg-white/20 text-center">
          <Film size={28} strokeWidth={1.2} className="text-black/30" />
          <p className="mt-4 text-[9px] uppercase tracking-[0.2em] text-black/40">
            No vehicle video selected
          </p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 bg-[#090b0d] px-5 py-3 text-[9px] uppercase tracking-[0.16em] text-white hover:opacity-80">
          <Upload size={13} />
          {selectedVideo || currentVideoUrl
            ? "Replace video"
            : "Choose video"}

          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {selectedVideo && (
          <button
            type="button"
            onClick={removeSelectedVideo}
            className="inline-flex items-center gap-2 border border-black/10 px-4 py-3 text-[9px] uppercase tracking-[0.16em] text-black/60 hover:border-black"
          >
            <Trash2 size={13} />
            Cancel selection
          </button>
        )}

        {!selectedVideo && currentVideoUrl && (
          <button
            type="button"
            onClick={onRemoveCurrent}
            className="inline-flex items-center gap-2 border border-red-900/15 px-4 py-3 text-[9px] uppercase tracking-[0.16em] text-red-700 hover:border-red-700"
          >
            <Trash2 size={13} />
            Remove video
          </button>
        )}
      </div>

      {selectedVideo && (
        <p className="mt-3 text-xs text-black/50">
          Selected: {selectedVideo.name}
        </p>
      )}

      {error && (
        <p className="mt-3 text-xs text-red-700">
          {error}
        </p>
      )}

      <p className="mt-4 text-[8px] uppercase tracking-[0.14em] text-black/35">
        MP4, WebM or MOV · Maximum 50MB · One video per vehicle
      </p>
    </div>
  );
}



const VIDEO_BUCKET = "vehicle-videos";

export async function uploadVehicleVideo(
  vehicleId: string,
  file: File
): Promise<{ success: boolean; videoUrl?: string; error?: string }> {
  const supabase = createSupabaseBrowserClient();

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      throw new Error("Please log in again before uploading.");
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!extension) {
      throw new Error("Invalid video filename.");
    }

    const filePath = `${vehicleId}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(VIDEO_BUCKET)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from(VIDEO_BUCKET)
      .getPublicUrl(filePath);

    return {
      success: true,
      videoUrl: data.publicUrl,
    };
  } catch (error) {
    console.error("Vehicle video upload failed:", error);

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Video upload failed.",
    };
  }
}

export async function deleteVehicleVideo(
  videoUrl: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createSupabaseBrowserClient();

  try {
    const marker = `/storage/v1/object/public/${VIDEO_BUCKET}/`;
    const markerIndex = videoUrl.indexOf(marker);

    if (markerIndex === -1) {
      throw new Error("Invalid vehicle video URL.");
    }

    const filePath = decodeURIComponent(
      videoUrl.substring(markerIndex + marker.length)
    );

    const { error } = await supabase.storage
      .from(VIDEO_BUCKET)
      .remove([filePath]);

    if (error) {
      throw error;
    }

    return { success: true };
  } catch (error) {
    console.error("Vehicle video deletion failed:", error);

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Video deletion failed.",
    };
  }
}
