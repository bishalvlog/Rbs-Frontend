import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { ProfilePhotoPicker } from './ProfilePhotoPicker';

describe('ProfilePhotoPicker', () => {
  it('offers an upload but no remove when there is no picture', () => {
    renderWithProviders(<ProfilePhotoPicker name="Hari Thapa" onUpload={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Upload picture' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('removes an existing picture', async () => {
    const onRemove = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(
      <ProfilePhotoPicker
        name="Hari Thapa"
        photoUrl="/api/v1/public/user-photos/1/2/x"
        onUpload={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByRole('button', { name: 'Change picture' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('refuses a file that is not a picture before opening the cropper', async () => {
    renderWithProviders(<ProfilePhotoPicker name="Hari Thapa" onUpload={vi.fn()} onRemove={vi.fn()} />);
    const input = screen.getByLabelText('Upload picture', { selector: 'input' });
    await userEvent.upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }), { applyAccept: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
