import { Skeleton } from '@/components/ui/Feedback';

/**
 * Shown while the (app) layout does its per-request work — session lookup,
 * notifications, live programme data — which `force-dynamic` re-runs on
 * every navigation. Without this, that round-trip left the content area
 * blank until it resolved, which read as a flicker/white-screen on anything
 * slower than an instant response.
 *
 * Shaped like the real frame (sidebar + top bar + content) so swapping in
 * the actual page doesn't itself look like a layout jump.
 */
export default function AppLoading() {
  return (
    <div className="min-h-screen">
      <aside className="glass-panel fixed left-0 top-0 z-40 hidden h-screen w-[280px] flex-col gap-base border-y-0 border-l-0 border-r p-gutter shadow-md md:flex">
        <div className="mb-8 mt-2 flex items-center gap-3 px-2">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-xl" />
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-4">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </aside>

      <div className="md:pl-[280px]">
        <div className="flex h-20 items-center justify-between border-b border-outline-variant/30 px-gutter md:px-container-margin">
          <Skeleton className="h-10 w-full max-w-sm rounded-full" />
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        </div>
        <main className="mx-auto flex w-full max-w-content flex-col gap-6 px-gutter py-gutter md:px-container-margin md:py-container-margin">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </main>
      </div>
    </div>
  );
}
