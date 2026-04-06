import type { HTMLAttributes } from "react"
import { cn } from "@/lib/utils"

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-2xl bg-[linear-gradient(110deg,rgba(104,79,48,0.08),rgba(104,79,48,0.16),rgba(104,79,48,0.08))] bg-[length:200%_100%]",
        className,
      )}
      {...props}
    />
  )
}

