"use client";

import { useState } from "react";
import { UploadCloud } from "lucide-react";

import { cn } from "@/lib/utils";

const ACCEPT = ".xlsx,.xls,.csv";

export function FileDropzone({
  onFiles,
  id,
  multiple = false,
  label,
}: {
  onFiles: (files: File[]) => void;
  id: string;
  /** Accept several files at once (doorlock exports, one per room). */
  multiple?: boolean;
  label?: string;
}) {
  const [dragging, setDragging] = useState(false);

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length) onFiles(multiple ? files : files.slice(0, 1));
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-9 text-center transition-colors",
        dragging ? "border-teal bg-teal-soft" : "border-input hover:border-teal/60 bg-white"
      )}
    >
      <span className="bg-teal-soft text-teal flex size-10 items-center justify-center rounded-full">
        <UploadCloud className="size-5" />
      </span>
      <span className="text-ink text-[14px] font-semibold">
        {label ?? (multiple ? "Drop the Excel files here" : "Drop the Excel file here")} or{" "}
        <span className="text-teal underline">browse</span>
      </span>
      <span className="text-subtle text-[12.5px]">
        XLSX, XLS or CSV{multiple ? " · select all files at once (Ctrl+A) — one per room is fine" : ""}
      </span>
      <input
        id={id}
        type="file"
        accept={ACCEPT}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
    </label>
  );
}
