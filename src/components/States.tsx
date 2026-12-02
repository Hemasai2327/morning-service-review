import { Skeleton } from "./ui/skeleton";
import { Alert } from "./ui/alert";
import { Button } from "./ui/controls";
import { Card } from "./ui/card";
export function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading review">
      <div className="stats">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-28 bg-stone-200" />
        ))}
      </div>
      <section aria-hidden="true">
        <Skeleton className="mb-3 h-7 w-48 bg-stone-200" />
        <Skeleton className="h-28 bg-stone-200" />
      </section>
      <section aria-hidden="true">
        <Skeleton className="mb-3 h-7 w-48 bg-stone-200" />
        <Skeleton className="h-8 w-2/3 bg-stone-200" />
      </section>
      <Skeleton className="h-80 bg-stone-200" />
    </div>
  );
}
export function ErrorState({
  error,
  retry,
}: {
  error: string;
  retry: () => void;
}) {
  return (
    <Alert>
      <strong>Couldn’t load this part of the review.</strong>{" "}
      <span>{error}</span> <Button onClick={retry}>Retry</Button>
    </Alert>
  );
}
export function EmptyState({ reset }: { reset: () => void }) {
  return (
    <Card>
      No services match. <Button onClick={reset}>Clear filters</Button>
    </Card>
  );
}
