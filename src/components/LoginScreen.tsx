import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { CalendarDays, Camera, CheckCircle2, DollarSign, Loader2 } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error(err);
      setError('Não foi possível concluir o login com Google. Tente novamente.');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col lg:flex-row">
      {/* Lado Esquerdo — Identidade LA FILMS */}
      <div className="lg:w-5/12 bg-[#0D3B46] text-white p-8 lg:p-12 flex flex-col justify-between gap-8">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl overflow-hidden border border-white/20 bg-[#0A313B] p-1.5 shrink-0 flex items-center justify-center">
            <img
              src="/assets/aistudio/image_687bdcc1.png"
              alt="Logo LA FILMS"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="font-display-serif text-2xl font-semibold tracking-wide block leading-none">
              LA FILMS
            </span>
            <span className="text-xs text-white/70 mt-1 block">
              Estúdio, Foto & Audiovisual
            </span>
          </div>
        </div>

        <div className="w-full max-w-[320px] mx-auto lg:mx-0">
          <div className="aspect-[854/1280] w-full rounded-2xl overflow-hidden border border-white/15 bg-[#0A313B]">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-15_at_09.54.08_7fb862c9.jpeg"
              alt="Equipe LA FILMS"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="mt-6 space-y-3 text-sm text-white/90">
            <div className="flex items-center gap-3">
              <CalendarDays className="w-4 h-4 text-teal-200 shrink-0" />
              <span>Agenda mensal, semanal e controle de entregas</span>
            </div>
            <div className="flex items-center gap-3">
              <Camera className="w-4 h-4 text-teal-200 shrink-0" />
              <span>Catálogo de pacotes personalizáveis por cliente</span>
            </div>
            <div className="flex items-center gap-3">
              <DollarSign className="w-4 h-4 text-teal-200 shrink-0" />
              <span>Entradas, saldos pendentes e faturamento mensal</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-white/55">
          Painel administrativo LA FILMS · Acesso sincronizado na nuvem
        </p>
      </div>

      {/* Lado Direito — Acesso */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl p-8">
          <h2 className="text-xl font-semibold text-neutral-900">Entrar no painel</h2>
          <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
            Conecte sua conta Google para acessar seus agendamentos, clientes e faturamento no
            computador ou celular.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="mt-6 w-full inline-flex items-center justify-center gap-3 px-5 py-3 rounded-lg bg-[#0D3B46] text-white text-sm font-medium hover:bg-[#092A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D3B46] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{loading ? 'Conectando...' : 'Entrar com Google'}</span>
          </button>

          <div className="mt-6 pt-5 border-t border-neutral-100 text-xs text-neutral-500 leading-relaxed">
            No primeiro acesso, o painel carrega automaticamente pacotes e atendimentos de exemplo
            para você testar e personalizar como quiser.
          </div>
        </div>
      </div>
    </div>
  );
}
