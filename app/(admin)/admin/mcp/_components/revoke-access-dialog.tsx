"use client";

import { Loader2, ShieldOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { ReactNode, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { tryCatch } from "@/hooks/tryCatch";
import { revokeMcpClientAccess } from "../actions";

export function RevokeAccessDialog({
  clientId,
  clientName,
  children,
}: {
  clientId: string;
  clientName: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleRevoke() {
    startTransition(async () => {
      const { data: result, error } = await tryCatch(
        revokeMcpClientAccess(clientId)
      );

      if (error) {
        toast.error("Something went wrong.");
        return;
      }

      if (result.status === "error") {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children ?? (
          <Button variant="outline" size="xs">
            <ShieldOff className="size-3" />
            Revoke
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Revoke access for {clientName}</DialogTitle>
          <DialogDescription>
            This removes your consent and refresh tokens for this client.
            expire.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={handleRevoke}
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Revoking...
              </>
            ) : (
              "Revoke access"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
