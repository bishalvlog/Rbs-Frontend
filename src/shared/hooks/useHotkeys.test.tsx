import { fireEvent, render } from '@testing-library/react';
import { useHotkeys } from './index';

function Page({ onPay, dialogOpen }: { onPay: () => void; dialogOpen: boolean }) {
  useHotkeys({ F8: onPay });
  return dialogOpen ? (
    <div role="dialog" data-state="open">
      PIN
    </div>
  ) : null;
}

describe('useHotkeys (QA-7)', () => {
  it('runs page hotkeys normally', () => {
    const onPay = vi.fn();
    render(<Page onPay={onPay} dialogOpen={false} />);
    fireEvent.keyDown(window, { key: 'F8' });
    expect(onPay).toHaveBeenCalledOnce();
  });

  it('ignores page hotkeys while a modal dialog is open', () => {
    const onPay = vi.fn();
    render(<Page onPay={onPay} dialogOpen />);
    fireEvent.keyDown(window, { key: 'F8' });
    expect(onPay).not.toHaveBeenCalled();
  });
});
