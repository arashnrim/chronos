import { Button } from "@components/ui/Button";
import { Spinner } from "@components/ui/Spinner";

export const LoadErrorNotice = ({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry: () => void;
}) => (
  <div className="flex min-w-0 flex-1 items-center gap-3">
    {/* The text changes during a retry, so a repeated failure is announced. */}
    <p
      role="alert"
      className={`text-sm text-balance ${isRetrying ? "text-muted-foreground" : "text-destructive"}`}
    >
      {isRetrying
        ? "Trying again, wait ah..."
        : "Cannot load attendance, die liao"}
    </p>
    <Button
      variant="outline"
      size="sm"
      onClick={onRetry}
      disabled={isRetrying}
      focusableWhenDisabled
    >
      {isRetrying && <Spinner aria-hidden="true" />}
      Retry
    </Button>
  </div>
);
