"use client";

import { EditIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { z } from "zod";

import { PendingButton } from "@/components/common/pending-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateProfile } from "@/features/users/api/user.actions";
import type { UserProfile } from "@/features/users/model/user";
import {
  BIO_MAX_LENGTH,
  LOCATION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  updateProfileInput,
  WEBSITE_MAX_LENGTH,
} from "@/features/users/model/user.schema";
import { notifyError, notifySuccess } from "@/lib/toast";
import type { FieldErrors } from "@/server/action/result";

/**
 * Edit-profile form.
 *
 * Validation runs client-side against the *same* schema the server enforces, so the two
 * cannot disagree — the client parse is purely for immediate feedback, and the server parse
 * inside `defineAction` remains the authority. Field-level errors returned by the server are
 * rendered inline rather than flattened into a toast, because a toast cannot point at which
 * of four inputs is wrong.
 *
 * The original had no validation at all, closed the dialog only on `result.success` (and did
 * nothing whatsoever on failure — no message, dialog left open with no explanation), and
 * built its payload by iterating `Object.entries` into a `FormData`, which meant a renamed
 * state key silently stopped being submitted.
 */

interface EditProfileDialogProps {
  readonly profile: UserProfile;
}

interface FormState {
  name: string;
  bio: string;
  location: string;
  website: string;
}

export function EditProfileDialog({ profile }: EditProfileDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<FormState>({
    name: profile.name ?? "",
    bio: profile.bio ?? "",
    location: profile.location ?? "",
    website: profile.website ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSaving, startSaving] = useTransition();

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    // Clear the field's error as soon as the user edits it: an error message that persists
    // while you are fixing the problem reads as unresponsive.
    if (fieldErrors[key]) {
      setFieldErrors((current) => {
        const { [key]: _removed, ...rest } = current;
        return rest;
      });
    }
  };

  const handleSubmit = () => {
    const parsed = updateProfileInput.safeParse(form);

    if (!parsed.success) {
      // `z.flattenError` is Zod 4's replacement for the deprecated `error.flatten()`.
      setFieldErrors(z.flattenError(parsed.error).fieldErrors);
      return;
    }

    startSaving(() => {
      void updateProfile(parsed.data).then((result) => {
        if (!result.ok) {
          if (result.error.fieldErrors) setFieldErrors(result.error.fieldErrors);
          notifyError(result.error);
          return;
        }

        setFieldErrors({});
        setIsOpen(false);
        notifySuccess("Profile updated");
      });
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <EditIcon className="size-4" aria-hidden />
          Edit profile
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            This information is public. Leave a field empty to remove it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <Field
            id="profile-name"
            label="Name"
            errors={fieldErrors.name}
            counter={{ length: form.name.length, max: NAME_MAX_LENGTH }}
          >
            <Input
              id="profile-name"
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="Your name"
              autoComplete="name"
            />
          </Field>

          <Field
            id="profile-bio"
            label="Bio"
            errors={fieldErrors.bio}
            counter={{ length: form.bio.length, max: BIO_MAX_LENGTH }}
          >
            <Textarea
              id="profile-bio"
              value={form.bio}
              onChange={(event) => update("bio", event.target.value)}
              placeholder="A sentence or two about you"
              rows={3}
              className="resize-none"
            />
          </Field>

          <Field
            id="profile-location"
            label="Location"
            errors={fieldErrors.location}
            counter={{ length: form.location.length, max: LOCATION_MAX_LENGTH }}
          >
            <Input
              id="profile-location"
              value={form.location}
              onChange={(event) => update("location", event.target.value)}
              placeholder="Where you're based"
            />
          </Field>

          <Field id="profile-website" label="Website" errors={fieldErrors.website}>
            <Input
              id="profile-website"
              // `type="url"` gets the right mobile keyboard; validation stays with the schema
              // because the browser's own URL validation rejects `example.com`, which we accept.
              type="url"
              inputMode="url"
              value={form.website}
              onChange={(event) => update("website", event.target.value)}
              placeholder="example.com"
              maxLength={WEBSITE_MAX_LENGTH}
            />
          </Field>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={isSaving}>
              Cancel
            </Button>
          </DialogClose>
          <PendingButton isPending={isSaving} pendingLabel="Saving profile" onClick={handleSubmit}>
            Save changes
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Labelled form field with inline errors.
 *
 * `aria-describedby` wires the error to the input so it is announced on focus, and
 * `role="alert"` announces it on appearance. The original used bare `<Label>` elements with
 * no `htmlFor`, so clicking a label did not focus its input and screen readers announced
 * every field as unlabelled.
 */
function Field({
  id,
  label,
  errors,
  counter,
  children,
}: {
  readonly id: string;
  readonly label: string;
  readonly errors?: readonly string[];
  readonly counter?: { length: number; max: number };
  readonly children: React.ReactNode;
}) {
  const hasError = errors !== undefined && errors.length > 0;
  const isNearLimit = counter ? counter.length > counter.max * 0.8 : false;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <Label htmlFor={id} className="text-xs font-medium">
          {label}
        </Label>
        {counter && isNearLimit ? (
          <span
            className={
              counter.length > counter.max
                ? "text-xs text-destructive tabular-nums"
                : "text-xs text-muted-foreground tabular-nums"
            }
          >
            {counter.max - counter.length}
          </span>
        ) : null}
      </div>

      <div aria-describedby={hasError ? `${id}-error` : undefined}>{children}</div>

      {hasError ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}
