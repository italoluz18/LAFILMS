import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

interface UnauthorizedScreenProps {
  email: string;
  reason?: 'not_listed' | 'paused' | 'unverified';
  onRetry: () => void;
}

export function UnauthorizedScreen({ email, reason, onRetry }: UnauthorizedScreenProps) {
  return (
    <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-neutral-200 rounded-xl p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl overflow-hidden border border-neutral-200 bg-[#0A313B] p-1.5 shrink-0 flex items-center justify-center">
            <img
              src="/assets/aistudio/image_687bdcc1.png"
              alt="LA FILMS"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="font-display-serif text-xl font-semibold text-neutral-900 block leading-none">
              LA FILMS
            </span>
            <span className="text-xs text-neutral-500 mt-1 block">Acesso controlado</span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 mb-4">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
          <div className="text-xs leading-relaxed">
            {reason === 'paused' ? (
              <>
                O acesso do e-mail <strong className="font-semibold">{email}</strong> está
                temporariamente pausado pelo administrador do sistema.
              </>
            ) : reason === 'unverified' ? (
              <>
                Sua conta precisa estar com o e-mail verificado para acessar o sistema.
              </>
            ) : (
              <>
                O e-mail <strong className="font-semibold">{email}</strong> ainda não foi autorizado
                pelo administrador para operar um painel individual.
              </>
            )}
          </div>
        </div>

        <p className="text-xs text-neutral-600 leading-relaxed mb-6">
          Cada usuário autorizado possui seu próprio painel individual e isolado. Solicite a
          liberação do seu e-mail ao administrador e clique em verificar novamente.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0D3B46] rounded-lg hover:bg-[#092A32] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Verificar novamente</span>
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </div>
  );
}
