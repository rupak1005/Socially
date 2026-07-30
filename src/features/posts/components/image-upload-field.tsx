"use client";

import Image from "next/image";
import { XIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { UploadDropzone } from "@/lib/uploadthing";
import { cn } from "@/lib/utils";

/**
 * Image attachment field.
 *
 * Fixes in the preview state, all of which were visible bugs:
 *   - The container was `size-40` while the image inside it was `size-20`, so the preview
 *     occupied a 160px box with an 80px image in the corner and a 160px-wide invisible
 *     hit area, and the remove button was positioned against the empty box rather than
 *     the image.
 *   - `<img>` with no dimensions; now `next/image` with an explicit box.
 *   - Three `console.log` calls left in, shipping upload responses to every user's console.
 *   - The error message told the user to "Check the browser console for more details",
 *     which is not an instruction a user can act on.
 *
 * On `ufsUrl`: UploadThing v7 deprecated `file.url` in favour of `file.ufsUrl`. The
 * original read `res[0].url`, which still works but is scheduled for removal and returns
 * the legacy `utfs.io` host rather than the app-scoped one.
 */

interface ImageUploadFieldProps {
  readonly value: string | null;
  readonly onChange: (url: string | null) => void;
}

const PREVIEW_SIZE = 160;

export function ImageUploadField({ value, onChange }: ImageUploadFieldProps) {
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (value) {
    return (
      <div className="relative w-fit">
        <Image
          src={value}
          alt="Attached image preview"
          width={PREVIEW_SIZE}
          height={PREVIEW_SIZE}
          className="size-40 rounded-lg border bg-muted object-cover"
        />
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => {
            onChange(null);
            setError(null);
          }}
          aria-label="Remove attached image"
          className="absolute top-1.5 right-1.5 size-7 rounded-full shadow-e2"
        >
          <XIcon className="size-3.5" aria-hidden />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <UploadDropzone
        endpoint="postImage"
        // `config.mode="auto"` starts the upload on file selection instead of requiring a
        // second click on an "Upload" button, which users reliably miss.
        config={{ mode: "auto" }}
        onUploadBegin={() => {
          setIsUploading(true);
          setError(null);
        }}
        onClientUploadComplete={(files) => {
          setIsUploading(false);
          const uploaded = files.at(0);

          if (!uploaded?.ufsUrl) {
            setError("The upload finished but no image came back. Please try again.");
            return;
          }

          onChange(uploaded.ufsUrl);
        }}
        onUploadError={(uploadError: Error) => {
          setIsUploading(false);
          // Surface the service's message when it is useful (size and type limits are the
          // common cases and are actionable), with a generic fallback.
          setError(uploadError.message || "That image couldn't be uploaded. Please try another.");
        }}
        className={cn(
          "rounded-lg border border-dashed border-border transition-colors hover:border-ring/60",
          "ut-label:text-sm ut-label:text-foreground ut-label:font-medium",
          "ut-allowed-content:text-muted-foreground ut-allowed-content:text-xs",
          "ut-button:bg-primary ut-button:text-primary-foreground ut-button:text-xs ut-button:h-8",
          "ut-uploading:opacity-70",
        )}
      />

      {/* `role="alert"` so an upload failure is announced immediately — the user is
          waiting on this specific outcome. */}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {isUploading ? (
        <p aria-live="polite" className="text-xs text-muted-foreground">
          Uploading…
        </p>
      ) : null}
    </div>
  );
}
