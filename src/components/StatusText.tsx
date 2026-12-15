import { CheckCircle2, Clock, Film, CircleAlert } from 'lucide-react';
import type { DeliveryStatus, PaymentStatus } from '../types';

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  if (status === 'Pago') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Pago</span>
      </span>
    );
  }
  if (status === 'Entrada Paga') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Entrada Paga</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
      <CircleAlert className="w-3.5 h-3.5 shrink-0" />
      <span>Pendente</span>
    </span>
  );
}

export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  if (status === 'Entregue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Entregue</span>
      </span>
    );
  }
  if (status === 'Em edição') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Film className="w-3.5 h-3.5 shrink-0" />
        <span>Em edição</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>A fazer</span>
    </span>
  );
}
