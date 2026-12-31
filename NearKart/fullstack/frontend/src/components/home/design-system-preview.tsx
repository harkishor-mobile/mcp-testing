'use client';

import { Bell, Calendar, MoreHorizontal, Sparkles, Trash2 } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Skeleton, Spinner } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatDurationMinutes, formatUsdFromCents } from '@/lib/formatters';

export function DesignSystemPreview() {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [selectedCategory, setSelectedCategory] = React.useState('skincare');

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="brand">NK-9 Foundation</Badge>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground">
            Design System &amp; Accessible Primitives
          </h2>
          <p className="mt-1.5 text-sm text-secondary">
            Light &amp; Dark tokens, keyboard-accessible Radix UI primitives, reduced-motion animations, and toast notifications.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => toast.success('Booking preference saved.')}>
            <Bell className="h-4 w-4" aria-hidden="true" />
            Success Toast
          </Button>
          <Button size="sm" variant="outline" onClick={() => toast.error('Unable to reach server. Please retry.')}>
            Error Toast
          </Button>
        </div>
      </div>

      <Tabs defaultValue="components" className="w-full">
        <TabsList>
          <TabsTrigger value="components">Interactive</TabsTrigger>
          <TabsTrigger value="feedback">Alerts &amp; States</TabsTrigger>
          <TabsTrigger value="summary">Checkout Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="components">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Dialogs, Sheets &amp; Menus</CardTitle>
                <CardDescription>
                  Focus trapping, Escape key handling, and smooth CSS transitions honoring prefers-reduced-motion.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="primary">Open Dialog</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Quick Service Preview</DialogTitle>
                      <DialogDescription>
                        Accessible modal primitive with keyboard focus trap and Escape dismissal.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2 py-2">
                      <Label htmlFor="nk-preview-note">Optional booking note</Label>
                      <Input id="nk-preview-note" placeholder="e.g. Sensitive skin preference" />
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setDialogOpen(false)}>
                        Close
                      </Button>
                      <Button
                        onClick={() => {
                          setDialogOpen(false);
                          toast.success('Dialog action confirmed.');
                        }}
                      >
                        Save Note
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline">Open Sheet</Button>
                  </SheetTrigger>
                  <SheetContent>
                    <SheetTitle>Filter Studios</SheetTitle>
                    <SheetDescription>
                      Slide-over drawer foundation for mobile search filters and navigation.
                    </SheetDescription>
                    <div className="mt-4 flex flex-col gap-3">
                      <Label>Category</Label>
                      <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                        <SelectTrigger aria-label="Choose category">
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="skincare">Facials &amp; Skincare</SelectItem>
                          <SelectItem value="hair">Hair Salon &amp; Styling</SelectItem>
                          <SelectItem value="massage">Massage Therapy</SelectItem>
                          <SelectItem value="nails">Nail Care</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </SheetContent>
                </Sheet>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="secondary" size="icon" aria-label="More actions">
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => setConfirmOpen(true)}>
                      Confirm Action
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-danger focus:text-danger"
                      onSelect={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete Service
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost">Hover Tooltip</Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Prices display in USD; scheduling uses America/Chicago.
                  </TooltipContent>
                </Tooltip>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inputs, Selects &amp; Badges</CardTitle>
                <CardDescription>
                  Consistent sizing (44px touch targets), borders, and readable contrast across both themes.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="nk-cat-select">Service category</Label>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger id="nk-cat-select">
                      <SelectValue placeholder="Choose category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="skincare">Facials &amp; Skincare</SelectItem>
                      <SelectItem value="hair">Hair Salon &amp; Styling</SelectItem>
                      <SelectItem value="massage">Massage Therapy</SelectItem>
                      <SelectItem value="nails">Nail Care</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="brand">Confirmed</Badge>
                  <Badge variant="accent">Top Rated</Badge>
                  <Badge variant="success">Active</Badge>
                  <Badge variant="warning">Pending Payment</Badge>
                  <Badge variant="danger">Cancelled</Badge>
                  <Badge variant="info">Auto-completed</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="feedback">
          <div className="grid gap-4 md:grid-cols-2">
            <Alert variant="success" title="Booking confirmed">
              Your reservation confirmation has been sent via email.
            </Alert>
            <Alert variant="error" title="Payment declined">
              Your card was not charged. Please try another payment method.
            </Alert>
            <Alert variant="warning" title="Cancellation window">
              Cancelling within 24 hours of your appointment may not qualify for a refund.
            </Alert>
            <Alert variant="info" title="Time zone notice">
              All Greater Austin appointment times are displayed in America/Chicago.
            </Alert>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Loading &amp; Skeletons</CardTitle>
                  <Spinner label="Loading studios" />
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </CardContent>
            </Card>

            <EmptyState
              icon={<Calendar className="h-5 w-5" aria-hidden="true" />}
              title="No upcoming appointments"
              description="When you book a beauty or wellness studio in Greater Austin, your schedule will appear here."
              action={<Button variant="outline">Explore Studios</Button>}
            />
          </div>
        </TabsContent>

        <TabsContent value="summary">
          <Card className="max-w-md shadow-nk-md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <Badge variant="accent">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Display Preview Only
                </Badge>
                <span className="text-xs text-muted">USD ($)</span>
              </div>
              <CardTitle className="mt-2">Signature Hydrating Facial</CardTitle>
              <CardDescription>{formatDurationMinutes(60)} · Greater Austin, TX</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex items-center justify-between text-secondary">
                <span>Service price</span>
                <span className="tabular-nums text-foreground">{formatUsdFromCents(9500)}</span>
              </div>
              <div className="flex items-center justify-between text-secondary">
                <span>Platform fee (MVP)</span>
                <span className="tabular-nums text-foreground">{formatUsdFromCents(0)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3 font-semibold text-foreground">
                <span>Estimated total</span>
                <span className="tabular-nums">{formatUsdFromCents(9500)}</span>
              </div>
              <p className="text-xs text-muted leading-relaxed">
                Authoritative booking totals are always calculated on the backend. Tax treatment remains pending legal/accounting validation (ADR-02).
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm action"
        description="Are you sure you want to continue with this action?"
        confirmLabel="Yes, Continue"
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success('Action confirmed.');
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Deactivate service?"
        description="Deactivating your last active service will automatically pause your studio listing. Existing confirmed bookings remain intact."
        confirmLabel="Deactivate"
        destructive
        onConfirm={() => {
          setDeleteOpen(false);
          toast.success('Service deactivation confirmed (demo).');
        }}
      />
    </section>
  );
}
