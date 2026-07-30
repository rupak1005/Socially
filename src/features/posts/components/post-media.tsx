import Image from "next/image";

/**
 * Post image.
 *
 * The original was `<img src={post.image} className="w-full h-auto object-cover" />`, which
 * carried four problems, all of them user-visible:
 *
 *   1. No intrinsic dimensions, so the image had zero height until it loaded and then
 *      pushed everything below it down — a large CLS contribution on the app's primary
 *      screen, and the most common way a feed feels janky.
 *   2. No optimisation: the original upload was served at full resolution in its original
 *      format to every device, including phones rendering it at 380px wide.
 *   3. No lazy loading, so a feed of twenty posts fetched twenty full-size images at once.
 *   4. `object-cover` with `h-auto` does nothing (there is no fixed height to cover), so the
 *      declaration was cargo-culted.
 *
 * `next/image` with a fixed aspect container solves 1–3. The `sizes` value is not a guess:
 * it describes the actual measured column width at each breakpoint, which is what lets the
 * browser pick the right `srcset` candidate. Getting `sizes` wrong is the usual reason
 * `next/image` fails to help.
 */

interface PostMediaProps {
  readonly src: string;
  /** Used to build a meaningful alt text; the post's own body is the best available context. */
  readonly caption: string | null;
}

export function PostMedia({ src, caption }: PostMediaProps) {
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border bg-muted">
      <Image
        src={src}
        // Users cannot supply alt text, so we do not invent a description of pixels we
        // cannot see. The post body is the real caption; when there is none, the image is
        // the entire content and is announced as such.
        alt={caption ? `Image attached to: ${caption}` : "Image attached to this post"}
        fill
        sizes="(min-width: 1024px) 640px, (min-width: 640px) 90vw, 100vw"
        className="object-cover"
      />
    </div>
  );
}
