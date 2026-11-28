"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ConsentClient() {
  const searchParams = useSearchParams();

  const clientId = searchParams.get("client_id") ?? "";
  const scopeParam = searchParams.get("scope") ?? "";
  const scopes = scopeParam.split(" ").filter(Boolean);

  const [clientName, setClientName] = useState<string>(clientId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await authClient.$fetch(
          `/oauth2/public-client?client_id=${encodeURIComponent(clientId)}`,
          { method: "GET" },
        );
        const data = (res as { data?: { client_name?: string; name?: string } })?.data;
        const name = data?.client_name ?? data?.name;
        if (!cancelled && name) setClientName(name);
      } catch {
        // keep clientId fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  async function handleDecision(accept: boolean) {
    setLoading(true);
    setError(null);
    try {
      const oauthQuery = searchParams.toString();
      const res = await authClient.$fetch("/oauth2/consent", {
        method: "POST",
        body: { accept, oauth_query: oauthQuery },
      });
      const url = (res as { data?: { url?: string } })?.data?.url;
      if (url) {
        window.location.assign(url);
      } else {
        setError("No redirect URL returned.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Consent request failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Authorize application</CardTitle>
        <CardDescription>
          <span className="font-medium">{clientName || clientId}</span> is
          requesting access to your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Requested scopes:</p>
        <ul className="list-disc pl-5 text-sm">
          {scopes.length === 0 ? (
            <li>none</li>
          ) : (
            scopes.map((s) => <li key={s}>{s}</li>)
          )}
        </ul>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </CardContent>
      <CardFooter className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => handleDecision(false)}
          disabled={loading}
        >
          Deny
        </Button>
        <Button onClick={() => handleDecision(true)} disabled={loading}>
          Approve
        </Button>
      </CardFooter>
    </Card>
  );
}