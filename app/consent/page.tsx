import { Suspense } from "react";

import { ConsentClient } from "./consent-client";

export default function ConsentPage() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
        <ConsentClient />
      </Suspense>
    </div>
  );
}