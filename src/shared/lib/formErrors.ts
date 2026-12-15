import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { fieldErrors, isProblem } from '@/api/problem';
import { showProblem } from '@/shared/components/ProblemToast';

/**
 * Puts a 400 response's field errors next to the matching inputs (the API sends camelCase names);
 * anything else, or a field the form does not show, becomes a toast.
 */
export function applyServerErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown) {
  if (isProblem(error) && error.status === 400) {
    const errors = Object.entries(fieldErrors(error));
    const known = Object.keys(form.getValues());
    let shown = false;
    for (const [key, message] of errors) {
      const root = key.split(/[.[]/)[0] ?? key;
      if (known.includes(root)) {
        form.setError(key as Path<T>, { message });
        shown = true;
      }
    }
    if (shown) return;
  }
  showProblem(error);
}
