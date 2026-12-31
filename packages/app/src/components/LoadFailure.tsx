// The note in the place of a list that could not load: what went wrong, and "Try again".
import { Button } from "@orc-alchemy/ui";

export function LoadFailure({ problem, onRetry, className = "" }: { problem: string; onRetry: () => void; className?: string }) {
  return (
    <div className={`grid justify-items-start gap-2.5 ${className}`}>
      <p role="alert">{problem}</p>
      <Button className="max-[719px]:min-h-10" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
