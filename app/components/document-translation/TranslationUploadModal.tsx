"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/app/components/shared/ToastProvider";
import { msg, E, errorCode } from "@/lib/errors";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestId: string;
  onSuccess: () => void;
}

export default function TranslationUploadModal({
  isOpen,
  onClose,
  requestId,
  onSuccess,
}: UploadModalProps) {
  const { showToast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // 🔴 GLOBAL FIX: prevent browser opening file in new tab
  useEffect(() => {
    const preventDefault = (e: DragEvent) => {
      e.preventDefault();
    };

    window.addEventListener("dragover", preventDefault);
    window.addEventListener("drop", preventDefault);

    return () => {
      window.removeEventListener("dragover", preventDefault);
      window.removeEventListener("drop", preventDefault);
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.type !== "application/pdf") {
      showToast(msg(E.UPLOAD_INVALID_PDF), "error");
      return;
    }

    setFile(selected);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (!droppedFile) return;

    if (droppedFile.type !== "application/pdf") {
      showToast(msg(E.UPLOAD_INVALID_PDF), "error");
      return;
    }

    setFile(droppedFile);
  };

  const handleSubmit = async () => {
    if (!file) return;

    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (notes) formData.append("adminNotes", notes);

      const response = await fetch(`/api/document-translation/${requestId}/upload-translation`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        showToast(`${msg(E.UPLOAD_FAILED)}`, "error");
        return;
      }

      setFile(null);
      setNotes("");
      onClose();
      onSuccess();

      showToast("Translated document uploaded successfully!", "success");
    } catch (error) {
      console.error("Translation upload failed:", error);
      showToast(`${msg(E.UPLOAD_NETWORK_ERROR)}`, "error");
    } finally {
      setUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/40 flex items-center justify-center z-50"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className="bg-surface-raised rounded-xl p-6 w-full max-w-md mx-4 shadow-xl">
        <h3 className="text-lg font-semibold text-strong mb-4">Upload Translated Document</h3>

        {/* Upload Area */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-default mb-2">
            Translated PDF File
          </label>

          <div
            onClick={() => document.getElementById("file-upload")?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-all ${
              isDragging ? "border-primary bg-primary/10" : "border-line-strong hover:border-primary/50"
            }`}
          >
            <input
              id="file-upload"
              type="file"
              accept=".pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {file ? (
              <div className="text-sm font-medium text-strong break-all">{file.name}</div>
            ) : (
              <div className="text-subtle">
                <span className="text-primary font-medium">Click to upload</span> or drag and drop
              </div>
            )}
          </div>
        </div>

        {/* Notes */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-default mb-2">
            Admin Notes (Optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add any notes about this translation..."
            className="w-full border border-line-strong rounded-lg p-3 bg-surface-raised text-strong min-h-[80px] focus:ring-2 focus:ring-primary focus:border-transparent"
            maxLength={500}
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-2">
          <Button variant="outline" onClick={onClose} disabled={uploading}>
            Cancel
          </Button>

          <Button onClick={handleSubmit} disabled={!file || uploading}>
            {uploading ? "Uploading..." : "Upload"}
          </Button>
        </div>
      </div>
    </div>
  );
}
