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
      <Skeleton className="h-64 bg-stone-200" />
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
      {error} <Button onClick={retry}>Retry</Button>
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
