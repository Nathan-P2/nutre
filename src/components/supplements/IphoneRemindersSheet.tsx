import { useMemo, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  X,
  Zap,
} from 'lucide-react';
import type { NutreStore } from '../../store/useNutreStore';
import { downloadRoutineIcs, getIosShortcutsGuide } from '../../utils/icsExport';
import { BottomSheet, Collapsible, useNutreUI } from '../ui';

interface IphoneRemindersSheetProps {
  open: boolean;
  onClose: () => void;
  store: NutreStore;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function IphoneRemindersSheet({
  open,
  onClose,
  store,
}: IphoneRemindersSheetProps) {
  const { showToast } = useNutreUI();
  const [shortcutsExpanded, setShortcutsExpanded] = useState(false);
  const [copiedShortcuts, setCopiedShortcuts] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);

  const scheduledSummary = useMemo(() => {
    const active = store.supplements.filter((s) => s.enabled);
    const byTime = new Map<string, string[]>();
    for (const item of active) {
      const list = byTime.get(item.scheduledTime) ?? [];
      list.push(item.name);
      byTime.set(item.scheduledTime, list);
    }
    return Array.from(byTime.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, names]) => `${time} (${names.slice(0, 2).join(' + ')})`)
      .join(', ');
  }, [store.supplements]);

  const handleDownloadIcs = () => {
    downloadRoutineIcs(store.profile, store.supplements, store.todayLog.isTrainingDay);
    showToast({
      message: 'Calendário .ics baixado — abra no iPhone para importar',
      tone: 'success',
    });
  };

  const handleCopyShortcutsGuide = async () => {
    const rawGuide = getIosShortcutsGuide(store.profile, store.supplements);
    const sanitizedGuide = rawGuide.replace(
      /iPhone\s+\d+(?:\s+(?:Pro|Max|Plus|Mini|Air))*/gi,
      'iPhone',
    );

    const ok = await copyTextSafe(sanitizedGuide);
    if (ok) {
      setCopiedShortcuts(true);
      showToast({ message: 'Horários copiados para o app Atalhos', tone: 'success' });
      window.setTimeout(() => setCopiedShortcuts(false), 2000);
    } else {
      showToast({
        message: 'Copie os horários acima diretamente no app Atalhos',
        tone: 'info',
      });
    }
  };

  const handleTestNotification = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus(
        'No iPhone, notificações web funcionam após instalar o Nutre na Tela de Início (Safari → Compartilhar → Adicionar à Tela de Início). Para alarmes garantidos hoje, use o Calendário .ics ou Atalhos.',
      );
      return;
    }

    if (Notification.permission === 'denied') {
      setNotifStatus(
        'Notificações bloqueadas. Ative em Ajustes → Notificações → Nutre (quando instalado na Tela de Início), ou importe o Calendário .ics.',
      );
      return;
    }

    let permission: NotificationPermission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        setNotifStatus(
          'Não foi possível pedir permissão neste navegador. Instale na Tela de Início pelo Safari ou use o Calendário .ics.',
        );
        return;
      }
    }

    if (permission === 'granted') {
      try {
        new Notification('Nutre · Hora dos Suplementos', {
          body: 'Notificação ativa! Tudo certo para lembrar dos seus suplementos.',
          icon: '/icon-192.png',
        });
        setNotifStatus(
          'Notificação de teste disparada. Se não apareceu no topo, confira o modo Foco do iPhone.',
        );
      } catch {
        setNotifStatus(
          'Permissão concedida! No iOS, alertas em segundo plano funcionam melhor combinando o Calendário (.ics) ou o app Atalhos.',
        );
      }
    } else {
      setNotifStatus(
        'Permissão não concedida. O Calendário (.ics) e o app Atalhos funcionam sem depender do navegador.',
      );
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabel="Lembretes no iPhone"
      header={
        <div className="px-5 pb-3 pt-1 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[var(--text)]">
              Lembretes no iPhone
            </h2>
            <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
              Escolha o jeito mais prático para lembrar dos horários
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-11 h-11 -mr-1.5 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--muted)] shrink-0 nutre-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <div className="px-5 pb-6 space-y-4">
        <div className="nutre-inset-group bg-[var(--surface-2)]/45">
          {/* Row 1: Import to iPhone Calendar (.ics) */}
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="nutre-inset-row nutre-inset-row-icon w-full min-h-[60px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/70 transition-colors duration-150"
          >
            <span className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
              <CalendarPlus className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                  Calendário do iPhone (.ics)
                </p>
                <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-bold shrink-0">
                  Recomendado
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--muted)] mt-0.5">
                Importa alarmes diários de água e suplementos
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" aria-hidden="true" />
          </button>

          {/* Row 2: iOS Shortcuts Automation */}
          <div className="nutre-inset-row nutre-inset-row-icon">
            <button
              type="button"
              onClick={() => setShortcutsExpanded((prev) => !prev)}
              aria-expanded={shortcutsExpanded}
              className="w-full min-h-[60px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/70 transition-colors duration-150"
            >
              <span className="w-10 h-10 rounded-full bg-[var(--amber-soft)] text-[var(--amber)] flex items-center justify-center shrink-0">
                <Zap className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                  Automação no app Atalhos
                </p>
                <p className="text-[12.5px] text-[var(--muted)] mt-0.5">
                  3 passos para tocar no iPhone e Apple Watch
                </p>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[var(--muted)] shrink-0 transition-transform duration-200 ${
                  shortcutsExpanded ? 'rotate-180' : 'rotate-0'
                }`}
                aria-hidden="true"
              />
            </button>

            <Collapsible open={shortcutsExpanded}>
              <div className="pl-[68px] pr-4 pb-4 space-y-3">
                <ol className="space-y-2 text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  <li className="flex gap-2">
                    <span className="font-rounded font-bold text-[var(--amber)] shrink-0">1.</span>
                    <span>
                      Abra <strong className="text-[var(--text)]">Atalhos</strong> →{' '}
                      <strong className="text-[var(--text)]">Automação</strong> →{' '}
                      <strong className="text-[var(--text)]">+</strong> →{' '}
                      <strong className="text-[var(--text)]">Horário do Dia</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-rounded font-bold text-[var(--amber)] shrink-0">2.</span>
                    <span>
                      Crie seus alarmes diários ({scheduledSummary || '10:00, 14:00 e 17:00'}) em{' '}
                      <strong className="text-[var(--text)]">Executar Imediatamente</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-rounded font-bold text-[var(--amber)] shrink-0">3.</span>
                    <span>
                      Escolha a ação{' '}
                      <strong className="text-[var(--text)]">Mostrar Notificação</strong> — toca
                      todo dia mesmo com o Nutre fechado.
                    </span>
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={handleCopyShortcutsGuide}
                  className="min-h-[44px] px-4 rounded-full bg-[var(--surface-2)] text-[13px] font-semibold text-[var(--text)] inline-flex items-center gap-1.5 nutre-press"
                >
                  {copiedShortcuts ? (
                    <>
                      <Check className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                      <span className="text-[var(--accent)]">Horários copiados!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[var(--muted)]" aria-hidden="true" />
                      <span>Copiar horários</span>
                    </>
                  )}
                </button>
              </div>
            </Collapsible>
          </div>

          {/* Row 3: Test Browser Notification */}
          <div className="nutre-inset-row nutre-inset-row-icon">
            <button
              type="button"
              onClick={handleTestNotification}
              className="w-full min-h-[60px] px-4 py-3.5 flex items-center gap-3 text-left active:bg-[var(--surface-2)]/70 transition-colors duration-150"
            >
              <span className="w-10 h-10 rounded-full bg-[var(--water-soft)] text-[var(--water)] flex items-center justify-center shrink-0">
                <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-semibold text-[var(--text)] leading-snug">
                  Testar notificação no navegador
                </p>
                <p className="text-[12.5px] text-[var(--muted)] mt-0.5">
                  Verifica permissão web ou PWA instalado
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--muted)] shrink-0" aria-hidden="true" />
            </button>

            <Collapsible open={Boolean(notifStatus)}>
              <p className="pl-[68px] pr-4 pb-3.5 text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                {notifStatus}
              </p>
            </Collapsible>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
