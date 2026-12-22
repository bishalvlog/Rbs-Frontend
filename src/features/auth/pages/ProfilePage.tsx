import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { fieldErrors, isProblem } from '@/api/problem';
import { FormField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { ProfilePhotoPicker } from '@/shared/components/ProfilePhotoPicker';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Card, CardHeader, Switch } from '@/shared/components/ui/misc';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { homePath } from '../home';
import { useChangePassword, useChangePin } from '../hooks';
import { changePasswordSchema, changePinSchema, type ChangePasswordForm, type ChangePinForm } from '../schemas';
import { authApi } from '../api';

/** Change password and PIN, language and Nepali digits (/profile, any signed-in user). */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = useAuthStore((s) => s.user)!;
  const nepaliDigits = useUiStore((s) => s.nepaliDigits);
  const setNepaliDigits = useUiStore((s) => s.setNepaliDigits);
  const mustChange = params.get('mustChange') === '1' || user.mustChangePassword;

  const pwd = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const pin = useForm<ChangePinForm>({
    resolver: zodResolver(changePinSchema),
    defaultValues: { currentPassword: '', newPin: '', confirm: '' },
  });
  const changePassword = useChangePassword();
  const changePin = useChangePin();

  const savePassword = pwd.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      pwd.reset();
      notify.success(t('Password changed'));
      if (mustChange) {
        useAuthStore.getState().setUser({ ...(await authApi.me()), mustChangePassword: false });
        navigate(homePath(user), { replace: true });
      }
    } catch (e) {
      if (isProblem(e) && e.status === 400)
        Object.entries(fieldErrors(e)).forEach(([k, m]) => pwd.setError(k as keyof ChangePasswordForm, { message: m }));
      else showProblem(e);
    }
  });

  const savePin = pin.handleSubmit(async ({ currentPassword, newPin }) => {
    try {
      await changePin.mutateAsync({ currentPassword, newPin });
      pin.reset();
      notify.success(t('PIN changed'));
    } catch (e) {
      showProblem(e);
    }
  });

  const err = (m?: string) => (m ? t(m) : undefined);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title={t('My profile')} description={`${user.displayName} · ${t(user.role)} · ${user.outletName}`} />
      {mustChange && (
        <p className="rounded-input bg-warning-tint text-warning p-3 text-sm" role="alert">
          {t('Please choose a new password before you continue.')}
        </p>
      )}
      <Card>
        <CardHeader title={t('Profile picture')} />
        <div className="px-5 pb-5">
          <ProfilePhotoPicker
            name={user.displayName}
            photoUrl={user.photoUrl}
            onUpload={async (file) => useAuthStore.getState().setUser(await authApi.setPhoto(file))}
            onRemove={async () => useAuthStore.getState().setUser(await authApi.removePhoto())}
          />
        </div>
      </Card>
      <Card>
        <CardHeader title={t('Change password')} />
        <form onSubmit={(e) => void savePassword(e)} className="tablet:grid-cols-3 grid gap-4 p-4" noValidate>
          <FormField label={t('Current password')} error={err(pwd.formState.errors.currentPassword?.message)}>
            <Input type="password" autoComplete="current-password" {...pwd.register('currentPassword')} />
          </FormField>
          <FormField
            label={t('New password')}
            error={err(pwd.formState.errors.newPassword?.message)}
            hint={t('8+ characters with upper, lower case and a digit')}
          >
            <Input type="password" autoComplete="new-password" {...pwd.register('newPassword')} />
          </FormField>
          <FormField label={t('Confirm new password')} error={err(pwd.formState.errors.confirm?.message)}>
            <Input type="password" autoComplete="new-password" {...pwd.register('confirm')} />
          </FormField>
          <div className="tablet:col-span-3">
            <Button type="submit" loading={changePassword.isPending}>
              {t('Save password')}
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title={user.hasPin ? t('Change PIN') : t('Set a PIN')} />
        <form onSubmit={(e) => void savePin(e)} className="tablet:grid-cols-3 grid gap-4 p-4" noValidate>
          <FormField label={t('Password')} error={err(pin.formState.errors.currentPassword?.message)}>
            <Input type="password" autoComplete="current-password" {...pin.register('currentPassword')} />
          </FormField>
          <FormField
            label={t('New PIN')}
            error={err(pin.formState.errors.newPin?.message)}
            hint={t('Used for quick switch and manager approvals')}
          >
            <Input type="password" inputMode="numeric" maxLength={6} {...pin.register('newPin')} />
          </FormField>
          <FormField label={t('Confirm PIN')} error={err(pin.formState.errors.confirm?.message)}>
            <Input type="password" inputMode="numeric" maxLength={6} {...pin.register('confirm')} />
          </FormField>
          <div className="tablet:col-span-3">
            <Button type="submit" loading={changePin.isPending}>
              {t('Save PIN')}
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title={t('Language')} />
        <div className="space-y-4 p-4">
          <LanguageSwitch />
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={nepaliDigits} onCheckedChange={setNepaliDigits} />
            {t('Show amounts in Nepali digits when Nepali is selected')}
          </label>
        </div>
      </Card>
    </div>
  );
}
