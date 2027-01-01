'use client';

import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { strings } from '@/config/strings';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';
import type { BookingView } from '@/types/booking';

export interface OwnerBookingAction {
  type: 'complete' | 'noShow' | 'cancel';
  booking: BookingView;
}

function dialogCopy({ type, booking }: OwnerBookingAction) {
  switch (type) {
    case 'complete':
      return {
        title: strings.owner.completeConfirmTitle,
        text: strings.owner.completeConfirmText,
        confirm: strings.owner.markCompleted,
      };
    case 'noShow':
      return {
        title: strings.owner.noShowConfirmTitle,
        text: strings.owner.noShowConfirmText,
        confirm: strings.owner.markNoShow,
      };
    case 'cancel':
      return {
        title: strings.owner.ownerCancelConfirmTitle,
        text:
          booking.status === 'PENDING_PAYMENT'
            ? strings.owner.ownerCancelPendingText
            : strings.owner.ownerCancelConfirmText,
        confirm: strings.owner.ownerCancelConfirm,
      };
  }
}

async function runAction({ type, booking }: OwnerBookingAction, reason: string): Promise<string> {
  if (type === 'complete') {
    await ownerApi.markCompleted(booking.id);
    return strings.owner.completedSuccess;
  }
  if (type === 'noShow') {
    await ownerApi.markNoShow(booking.id);
    return strings.owner.noShowSuccess;
  }
  const result = await ownerApi.cancelOwnerBooking(booking.id, reason);
  const refunding =
    result.paymentStatus === 'FINALIZING_AUTO_REFUND' ||
    ['REFUND_PENDING', 'REFUNDED'].includes(result.booking.payment?.status ?? '');
  return refunding
    ? strings.owner.ownerCancelRefundSuccess
    : strings.owner.ownerCancelSuccess;
}

/** Confirms one status change. The backend decides whether the transition is allowed. */
export function OwnerBookingActionDialog({
  action,
  onClose,
}: {
  action: OwnerBookingAction;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = React.useState('');
  const [working, setWorking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const copy = dialogCopy(action);

  const handleConfirm = async () => {
    setError(null);
    setWorking(true);
    try {
      toast.success(await runAction(action, reason));
      onClose();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setWorking(false);
      // Also after a failure: a rejected transition usually means the booking has changed.
      void queryClient.invalidateQueries({ queryKey: ['owner-bookings'] });
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !working && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pr-8">{copy.title}</DialogTitle>
          <DialogDescription>{copy.text}</DialogDescription>
        </DialogHeader>
        {error ? <Alert variant="error">{error}</Alert> : null}
        {action.type === 'cancel' ? (
          <div>
            <Label htmlFor="owner-cancel-reason">{strings.owner.ownerCancelReasonLabel}</Label>
            <textarea
              id="owner-cancel-reason"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={strings.owner.ownerCancelReasonPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            />
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={working} onClick={onClose}>
            {action.type === 'cancel' ? strings.owner.keepBooking : strings.common.cancel}
          </Button>
          <Button
            type="button"
            variant={action.type === 'cancel' ? 'danger' : 'primary'}
            isLoading={working}
            onClick={() => void handleConfirm()}
          >
            {copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
