import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@components/ui/Button";
import { Input } from "@components/ui/Input";
import { Spinner } from "@components/ui/Spinner";
import { IconHandStop } from "@tabler/icons-react";
import { useRef, useState, type SubmitEvent } from "react";

type SignInStatus =
  | "idle"
  | "submitting"
  | "incorrect"
  | "failed"
  | "cookiesBlocked";

const errorMessages: Partial<Record<SignInStatus, string>> = {
  incorrect: "Doesn't look right leh, check your password and try again.",
  failed: "Alamak, couldn't check your password. Wait a while, then try again.",
  cookiesBlocked:
    "Password correct, but your browser seems to be blocking cookies leh. Allow cookies for this site, then try again.",
};

export const AuthPopup = ({
  cookiesBlocked = false,
  onSignedIn,
}: {
  cookiesBlocked?: boolean;
  onSignedIn: () => void;
}) => {
  const [status, setStatus] = useState<SignInStatus>(
    cookiesBlocked ? "cookiesBlocked" : "idle",
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const errorMessage = errorMessages[status];
  const isSubmitting = status === "submitting";

  const signIn = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    // Read from the form, as password managers may not trigger change events.
    const password = new FormData(event.currentTarget).get("password");
    setStatus("submitting");
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);

    if (response?.ok) {
      onSignedIn();
      return;
    }
    setStatus(response?.status === 401 ? "incorrect" : "failed");
    inputRef.current?.focus();
    inputRef.current?.select();
  };

  return (
    // Without an onOpenChange handler, Escape cannot dismiss the dialog.
    <Dialog.Root open disablePointerDismissal>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm" />
        <Dialog.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-y-auto px-6 py-12">
          <Dialog.Popup
            initialFocus={inputRef}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center text-card-foreground shadow-2xl outline-none sm:p-10"
          >
            <IconHandStop
              aria-hidden="true"
              className="mx-auto mt-4 mb-4 h-16 w-16 text-destructive"
            />
            <Dialog.Title className="text-3xl font-bold">
              Halt! Who goes there?
            </Dialog.Title>
            <Dialog.Description className="mt-4 text-muted-foreground">
              Just enter the password to continue. Get it right and you're set
              for 30 days, don't need to keep typing.
            </Dialog.Description>
            <form method="post" onSubmit={signIn} className="mt-6 text-left">
              <label htmlFor="password" className="text-sm font-medium">
                Password
              </label>
              <Input
                ref={inputRef}
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                readOnly={isSubmitting}
                aria-invalid={status === "incorrect"}
                aria-describedby={errorMessage ? "password-error" : undefined}
                className="mt-2 h-10"
              />
              {errorMessage && (
                <p
                  id="password-error"
                  role="alert"
                  className="mt-2 text-sm text-destructive"
                >
                  {errorMessage}
                </p>
              )}
              <Button
                type="submit"
                size="lg"
                className="mt-6 w-full"
                disabled={isSubmitting}
              >
                {isSubmitting && <Spinner aria-hidden="true" />}
                {isSubmitting ? "Checking, wait ah..." : "Let me in leh"}
              </Button>
            </form>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
