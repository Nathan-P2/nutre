import { CheckCircle2, Compass, Smartphone, Sparkles, X } from 'lucide-react';

interface IosInstallGuideSheetProps {
  open: boolean;
  onClose: () => void;
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

export function IosInstallGuideSheet({ open, onClose }: IosInstallGuideSheetProps) {
  if (!open) return null;

  const standalone = isRunningStandalone();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="nutre-sheet w-full max-w-[430px] max-h-[88dvh] overflow-y-auto px-5 pt-3 pb-safe sheet-up"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Instalar Nutre na Tela de Início do iPhone"
      >
        <div className="w-10 h-1 rounded-full bg-[var(--muted)]/35 mx-auto mb-3.5" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-[16px] bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-white shadow-sm shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[var(--text)] leading-tight">
                Instalar no iPhone 17 Pro
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                Tela cheia nativa + modo offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)] shrink-0 nutre-press"
            aria-label="Fechar guia"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {standalone && (
          <div className="mb-4 rounded-2xl bg-[var(--accent-soft)] px-3.5 py-3 flex items-center gap-2.5 text-[13px] text-[var(--accent)]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-semibold">
              Você já está usando o Nutre instalado na Tela de Início!
            </span>
          </div>
        )}

        <div className="space-y-4 pb-6">
          {/* Clean Tonal Grouped Steps (Zero Heavy Borders) */}
          <div className="rounded-[20px] bg-[var(--surface-2)] overflow-hidden">
            {/* Step 1 */}
            <div className="nutre-inset-row nutre-inset-row-icon px-4 py-3.5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
                <Compass className="w-[18px] h-[18px]" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--water)]">
                  Passo 1
                </p>
                <p className="text-[14.5px] font-semibold text-[var(--text)] mt-0.5">
                  Abra este link no Safari
                </p>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                  No iOS, a instalação oficial como app na Tela de Início funciona pelo{' '}
                  <strong className="text-[var(--text)]">Safari</strong>.
                </p>
              </div>
            </div>

            {/* Step 2: Authentic iOS Safari Share Icon */}
            <div className="nutre-inset-row nutre-inset-row-icon px-4 py-3.5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[18px] h-[18px]"
                  aria-hidden="true"
                >
                  <path d="M12 3v12" />
                  <path d="m8 7 4-4 4 4" />
                  <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--water)]">
                  Passo 2
                </p>
                <p className="text-[14.5px] font-semibold text-[var(--text)] mt-0.5">
                  Toque em Compartilhar
                </p>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                  Na barra inferior do Safari, toque no ícone de{' '}
                  <strong className="text-[var(--text)]">quadrado com seta para cima</strong>.
                </p>
              </div>
            </div>

            {/* Step 3: Authentic Add to Home Screen Icon */}
            <div className="nutre-inset-row nutre-inset-row-icon px-4 py-3.5 flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[18px] h-[18px]"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="4" />
                  <path d="M12 8v8" />
                  <path d="M8 12h8" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--accent)]">
                  Passo 3
                </p>
                <p className="text-[14.5px] font-semibold text-[var(--text)] mt-0.5">
                  Adicionar à Tela de Início
                </p>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed mt-0.5">
                  Role o menu, toque em{' '}
                  <strong className="text-[var(--text)]">Adicionar à Tela de Início</strong> e
                  confirme em <strong className="text-[var(--text)]">Adicionar</strong>.
                </p>
              </div>
            </div>
          </div>

          {/* Note */}
          <div className="rounded-2xl bg-[var(--accent-soft)] px-4 py-3 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <p className="text-[12.5px] text-[var(--text)] leading-relaxed">
              Depois, abra o <strong className="text-[var(--accent)]">Nutre</strong> pelo ícone na
              Tela de Início: ele abre sem barra do Safari, funciona offline e guarda tudo no
              iPhone.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-[16px] bg-[var(--accent-solid)] text-white font-semibold text-[15px] nutre-press"
          >
            Entendi!
          </button>
        </div>
      </div>
    </div>
  );
}
