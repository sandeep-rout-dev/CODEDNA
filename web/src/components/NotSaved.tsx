import { useState } from "react";

/** For a class the browser could not store. It works, but only in this tab. */
export function NotSaved({ onRetry }: { onRetry(): Promise<void> }) {
  const [tried, setTried] = useState(false);
  return (
    <div className="notice bad not-saved" role="alert">
      <div>
        <p><strong>This class is not saved.</strong> The browser has no room for it, so it is kept only until you close
          this tab. Use Save to file on the class page to keep it, or delete classes you no longer need. They are listed in Batch Check.</p>
        {tried && <p>There is still no room.</p>}
      </div>
      <button type="button" onClick={() => { setTried(false); void onRetry().then(() => setTried(true)); }}>Try to save again</button>
    </div>
  );
}
