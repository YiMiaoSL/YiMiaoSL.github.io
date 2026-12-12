"use client";

import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { apiFetch } from "@/lib/client";

export default function ImageUpload({ value, onChange, label = "图片地址", placeholder = "https://… 或 /uploads/…" }: { value: string; onChange: (value: string) => void; label?: string; placeholder?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File | undefined) {
    if (!file) return;
    setUploading(true); setError("");
    try {
      const form = new FormData(); form.append("file", file);
      const result = await apiFetch<{ url: string }>("/api/media", { method: "POST", body: form });
      onChange(result.url);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "上传失败"); }
    finally { setUploading(false); if (inputRef.current) inputRef.current.value = ""; }
  }

  return <div className="image-field">
    <div className="field-inline-label"><span>{label}</span>{value && <button type="button" className="text-button" onClick={() => onChange("")}><X size={13} />清除</button>}</div>
    <div className="image-input-row"><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /><button className="button button-secondary upload-button" type="button" disabled={uploading} onClick={() => inputRef.current?.click()}>{uploading ? <LoaderCircle className="spin" size={16} /> : <ImagePlus size={16} />}{uploading ? "上传中" : "上传"}</button></div>
    <input ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => upload(event.target.files?.[0])} />
    {error && <small className="field-error">{error}</small>}
    {value && <div className="image-preview" style={{ backgroundImage: `url("${value.replace(/["\\\n\r]/g, "")}")` }}><span>封面预览</span></div>}
  </div>;
}
