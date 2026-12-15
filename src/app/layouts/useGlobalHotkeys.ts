import { useNavigate } from 'react-router';
import { usePerm } from '@/shared/components/Can';
import { Perm } from '@/shared/constants/permissions';
import { useHotkeys } from '@/shared/hooks';

/** F2 opens a new takeaway order from anywhere (design: keyboard shortcuts). F4, F8 and F9 belong to the screens that own them. */
export function useGlobalHotkeys() {
  const navigate = useNavigate();
  const canOrder = usePerm(Perm.OrderCreate);
  useHotkeys({ F2: () => navigate('/orders/new?type=takeaway') }, canOrder);
}
