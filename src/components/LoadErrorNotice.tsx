import { Button } from "@components/ui/Button";
import { Spinner } from "@components/ui/Spinner";

export const LoadErrorNotice = ({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry: () => void;
}) => (
  <div className="mb-3 flex items-center gap-3">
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
      className="h-11 px-4 lg:h-9"
      onClick={onRetry}
      disabled={isRetrying}
      focusableWhenDisabled
    >
      {isRetrying && <Spinner aria-hidden="true" />}
      Retry
    </Button>
  </div>
);
