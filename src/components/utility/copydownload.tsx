"use client";

import * as React from "react";
import { Button } from "@/components/ui/Button";

type Props = {
  copyKey: string; // unique key for your "copied" state
  content: string; // text to copy/download
  filename: string; // default filename
  onCopy: (text: string, key: string) => void;
  onDownload: (filename: string, content: string) => void;
  className?: string;
  copyLabel?: string; // override button label
  downloadLabel?: string; // override button label
};

export function CopyDownload({
  copyKey,
  content,
  filename,
  onCopy,
  onDownload,
  className = "",
  copyLabel = "Copy",
  downloadLabel = "Download .txt",
}: Props) {
  return (
    <div className={["flex items-center gap-3", className].join(" ")}>
      <Button variant="link" onClick={() => onCopy(content, copyKey)}>
        {copyLabel}
      </Button>
      <Button variant="link" onClick={() => onDownload(filename, content)}>
        {downloadLabel}
      </Button>
    </div>
  );
}
