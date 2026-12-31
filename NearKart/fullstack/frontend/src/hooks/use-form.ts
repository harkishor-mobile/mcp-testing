'use client';

import * as React from 'react';
import { toFormErrors } from '@/lib/form-errors';

type FieldErrors<T> = Partial<Record<keyof T & string, string | undefined>>;

interface UseFormOptions<T extends Record<string, string>> {
  initialValues: T;
  validate: (values: T) => FieldErrors<T>;
  onSubmit: (values: T) => Promise<void>;
}

function focusFirstError(form: HTMLFormElement, errors: Record<string, string | undefined>) {
  const field = Array.from(form.elements).find(
    (element): element is HTMLInputElement =>
      element instanceof HTMLInputElement && Boolean(errors[element.name]),
  );
  field?.focus();
}

/** Small form state helper: validation, API error mapping, focus and double-submit protection. */
export function useForm<T extends Record<string, string>>({
  initialValues,
  validate,
  onSubmit,
}: UseFormOptions<T>) {
  const [values, setValues] = React.useState<T>(initialValues);
  const [errors, setErrors] = React.useState<FieldErrors<T>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const setValue = (name: keyof T & string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const reset = () => {
    setValues(initialValues);
    setErrors({});
    setFormError(null);
  };

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;

    const found = validate(values);
    setErrors(found);
    setFormError(null);
    if (Object.values(found).some(Boolean)) {
      focusFirstError(form, found);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (error) {
      const failure = toFormErrors(error, Object.keys(values));
      setErrors(failure.fields as FieldErrors<T>);
      setFormError(failure.message);
      focusFirstError(form, failure.fields);
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name: keyof T & string) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setValue(name, event.target.value),
  });

  return { values, formError, submitting, setValue, reset, handleSubmit, field };
}
