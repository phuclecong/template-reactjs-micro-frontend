import { Skeleton } from "@workspace/ui/components/skeleton"

/**
 * Building blocks shared by the Host's and each Remote's page skeletons.
 * Dimensions use inline styles rather than one-off Tailwind utilities so a
 * skeleton adds no CSS to the render-blocking stylesheet.
 */
export type BarProps = {
  height: number
  width: number
}

export function Bar({ height, width }: BarProps) {
  return <Skeleton style={{ height, width }} />
}

/** Announces a loading surface to assistive technology without visual copy. */
export function LoadingAnnouncement({ label }: { label: string }) {
  return (
    <div role="status" className="sr-only">
      {label}
    </div>
  )
}
