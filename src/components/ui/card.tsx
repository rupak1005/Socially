import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Card surfaces.
 *
 * The `panel` variant exists because this exact class string was copy-pasted into nine
 * components:
 *
 *   "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50"
 *
 * It had three problems beyond the duplication. It used `background` rather than `card`,
 * so cards were the same colour as the page and their borders did all the work. It applied
 * `z-50` to every card, which is why the stacking order across the app was accidental
 * rather than designed. And copies had drifted — some also carried `border-b`, which draws
 * a second border on an already-bordered box.
 *
 * `surface-panel` (see globals.css) now owns the translucency, including the
 * `@supports` fallback so browsers without `backdrop-filter` get an opaque surface instead
 * of an unreadable transparent one.
 */
const cardVariants = cva("flex flex-col rounded-xl border text-card-foreground", {
  variants: {
    variant: {
      /** Opaque. For content that sits on a plain background. */
      default: "bg-card shadow-e1",
      /** Translucent, blurred. For content layered over the ambient app background. */
      panel: "surface-panel shadow-e1",
      /** No chrome. For grouping without visually boxing. */
      ghost: "border-transparent bg-transparent",
    },
    padding: {
      default: "gap-6 py-6",
      compact: "gap-4 py-4",
      none: "gap-0 py-0",
    },
  },
  defaultVariants: { variant: "default", padding: "default" },
});

export type CardProps = React.ComponentProps<"div"> & VariantProps<typeof cardVariants>;

function Card({ className, variant, padding, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(cardVariants({ variant, padding, className }))}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-6", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  cardVariants,
};
