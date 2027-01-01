import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { strings } from '@/config/strings';
import type { OwnerBusinessProfile } from '@/types/dashboard';

export interface AddressValue {
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
}

/** Only edited parts are sent, because any address field makes the backend geocode again. */
export function changedAddress(
  value: AddressValue,
  saved: Pick<OwnerBusinessProfile, keyof AddressValue>,
): Partial<AddressValue> {
  const keys = Object.keys(value) as Array<keyof AddressValue>;
  return Object.fromEntries(
    keys
      .filter((key) => value[key].trim() !== (saved[key] ?? ''))
      .map((key) => [key, value[key].trim()]),
  );
}

export function AddressFields({
  idPrefix,
  value,
  onChange,
}: {
  idPrefix: string;
  value: AddressValue;
  onChange: (patch: Partial<AddressValue>) => void;
}) {
  const field = (key: keyof AddressValue) => ({
    id: `${idPrefix}-${key}`,
    value: value[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange({ [key]: event.target.value }),
  });

  return (
    <>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-addressLine1`}>{strings.owner.addressLine1Label}</Label>
        <Input {...field('addressLine1')} placeholder={strings.owner.addressLine1Placeholder} minLength={3} maxLength={255} required />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-addressLine2`}>{strings.owner.addressLine2Label}</Label>
        <Input {...field('addressLine2')} maxLength={255} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-city`}>{strings.owner.cityLabel}</Label>
        <Input {...field('city')} minLength={2} maxLength={100} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-state`}>{strings.owner.stateLabel}</Label>
          <Input {...field('state')} minLength={2} maxLength={10} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-postalCode`}>{strings.owner.postalCodeLabel}</Label>
          <Input {...field('postalCode')} placeholder={strings.owner.postalCodePlaceholder} minLength={5} maxLength={20} required />
        </div>
      </div>
    </>
  );
}
