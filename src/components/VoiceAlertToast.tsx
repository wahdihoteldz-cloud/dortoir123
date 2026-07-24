import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX, Clock, AlertTriangle, Play, X, ShieldAlert } from 'lucide-react';
import { Guest } from '../types';

export interface OverdueAlertItem {
  guest: Guest;
  expectedCheckOutMillis: number;
  roomLabel: string;
  notifKey: string;
}

interface VoiceAlertToastProps {
  alerts: OverdueAlertItem[];
  hotelSettings: any;
  onDismiss: () => void;
  playBuzzerSound: () => void;
}

export const VoiceAlertToast: React.FC<VoiceAlertToastProps> = ({
  alerts,
  hotelSettings,
  onDismiss,
  playBuzzerSound,
}) => {
  const INITIAL_COUNTDOWN = 7;
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_COUNTDOWN);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const alertsRef = useRef(alerts);

  useEffect(() => {
    alertsRef.current = alerts;
  }, [alerts]);

  // Sound chime on initial display and preload voices
  useEffect(() => {
    playBuzzerSound();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      const handleVoicesChanged = () => {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          window.speechSynthesis.getVoices();
        }
      };
      window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
      return () => {
        if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.onvoiceschanged === handleVoicesChanged) {
          window.speechSynthesis.onvoiceschanged = null;
        }
      };
    }
  }, []);

  // Countdown timer effect
  useEffect(() => {
    if (hasStarted || isSpeaking) return;

    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          startVoiceAlert();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [hasStarted, isSpeaking]);

  const handleStopAlert = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    onDismiss();
  };

  const startVoiceAlert = () => {
    setHasStarted(true);
    if (timerRef.current) clearInterval(timerRef.current);

    const activeAlerts = alertsRef.current;
    if (
      typeof window === 'undefined' ||
      !window.speechSynthesis ||
      hotelSettings?.enableVoiceAlert === false ||
      activeAlerts.length === 0
    ) {
      onDismiss();
      return;
    }

    try {
      window.speechSynthesis.cancel();

      const style = hotelSettings?.voiceAlertStyle || 'style1';
      const genderConfig = hotelSettings?.voiceAlertGender || 'default';

      let intro = 'تنبيه انتهاء الإقامة: انتهت فترة إقامة النزلاء التالية أسماؤهم: ';
      let outro = '. يرجى تسوية الدفع وتمديد الإقامة أو تسليم المكان.';

      if (style === 'style2') {
        intro = 'تنبيه هام من الاستقبال: انتهت فترة إقامة النزلاء التالية أسماؤهم: ';
        outro = '. يرجى التوجه للاستقبال لتسوية الدفع وتمديد الإقامة أو تسليم الغرف.';
      } else if (style === 'style3') {
        intro = 'نداء من إدارة الفندق: انتهت مدة حجز النزلاء التالية أسماؤهم: ';
        outro = '. يرجى دفع الرصيد المستحق لتمديد الإقامة أو إخلاء المكان.';
      }

      // Group & order guests sequentially by room/seat label
      const formattedItems = activeAlerts.map((item) => {
        const g = item.guest;
        const name = `${g.firstNameAr || ''} ${g.lastNameAr || ''}`.trim() || 'النزيل';
        let loc = item.roomLabel;
        if (!loc.includes('غرفة') && !loc.includes('مرقد') && !loc.includes('مقعد')) {
          loc = `في الغرفة رقم ${loc}`;
        } else {
          loc = `في ${loc}`;
        }
        return `النزيل ${name} ${loc}`;
      });

      const speechText = `${intro}${formattedItems.join('، و')}${outro}`;
      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.lang = 'ar-SA';
      utterance.rate = 0.9;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const arabicVoices = voices.filter(
        (v) => v.lang.startsWith('ar') || v.lang.includes('ar')
      );

      let selectedGender: 'male' | 'female' | 'default' = genderConfig;
      if (style === 'style2' && selectedGender === 'default') {
        selectedGender = 'female';
      }

      if (arabicVoices.length > 0) {
        if (selectedGender === 'female') {
          const femaleVoice =
            arabicVoices.find(
              (v) =>
                v.name.toLowerCase().includes('female') ||
                v.name.toLowerCase().includes('leila') ||
                v.name.toLowerCase().includes('hoda') ||
                v.name.toLowerCase().includes('muna') ||
                v.name.toLowerCase().includes('laila') ||
                v.name.toLowerCase().includes('zira') ||
                v.name.toLowerCase().includes('lila') ||
                v.name.toLowerCase().includes('sana') ||
                v.name.toLowerCase().includes('yasmin') ||
                v.name.toLowerCase().includes('mary') ||
                v.name.toLowerCase().includes('zeina')
            ) || arabicVoices[0];
          utterance.voice = femaleVoice;
        } else if (selectedGender === 'male') {
          const maleVoice =
            arabicVoices.find(
              (v) =>
                v.name.toLowerCase().includes('male') ||
                v.name.toLowerCase().includes('naeem') ||
                v.name.toLowerCase().includes('tarik') ||
                v.name.toLowerCase().includes('mehdi')
            ) ||
            arabicVoices[1] ||
            arabicVoices[0];
          utterance.voice = maleVoice;
        } else {
          const defaultArVoice =
            arabicVoices.find((v) => v.default) || arabicVoices[0];
          utterance.voice = defaultArVoice;
        }
      }

      utterance.onend = () => {
        setIsSpeaking(false);
        onDismiss();
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        onDismiss();
      };

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.error('Speech synthesis error:', err);
      setIsSpeaking(false);
      onDismiss();
    }
  };

  if (!alerts || alerts.length === 0) return null;

  const progressPercent = (secondsLeft / INITIAL_COUNTDOWN) * 100;

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] w-[92%] max-w-lg transition-all duration-300 animate-in fade-in slide-in-from-top-4">
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 border border-rose-500/40 shadow-2xl shadow-rose-950/40 backdrop-blur-xl p-4 sm:p-5 text-white">
        {/* Animated Background Pulse */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-rose-500/10 rounded-full blur-2xl pointer-events-none animate-pulse"></div>

        {/* Top Progress Bar */}
        {!hasStarted && !isSpeaking && (
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-rose-500 to-red-600 transition-all duration-1000 ease-linear"
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center shrink-0">
              {isSpeaking ? (
                <Volume2 className="w-5 h-5 text-rose-400 animate-pulse" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-amber-400 animate-bounce" />
              )}
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-black text-rose-200 leading-tight">
                تنبيه انتهاء فترة الإقامة
              </h4>
              <p className="text-[11px] text-slate-400 font-medium">
                {isSpeaking
                  ? 'جاري تشغيل التنبيه الصوتي الآن...'
                  : `منبه صوتي مجدول (${alerts.length} نزيل مستحق)`}
              </p>
            </div>
          </div>

          <button
            onClick={handleStopAlert}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="إغلاق التنبيه"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* List of Expired Guests */}
        <div className="max-h-36 overflow-y-auto space-y-1.5 mb-4 pr-1 text-xs">
          {alerts.map((item, idx) => (
            <div
              key={item.notifKey + idx}
              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-800/60 border border-slate-700/50"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded text-[11px] shrink-0">
                  {item.roomLabel}
                </span>
                <span className="font-semibold text-slate-200 truncate">
                  {item.guest.firstNameAr} {item.guest.lastNameAr}
                </span>
              </div>
              <span className="text-[10px] text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded font-mono shrink-0">
                انتهت الإقامة
              </span>
            </div>
          ))}
        </div>

        {/* Status / Timer Banner */}
        {!hasStarted && !isSpeaking && (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 animate-spin text-amber-400" />
              <span>سيتم تشغيل التنبيه الصوتي خلال:</span>
            </div>
            <span className="font-mono font-black text-sm text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded">
              00:0{secondsLeft}
            </span>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={handleStopAlert}
            className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/40 text-rose-200 font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <VolumeX className="w-4 h-4" />
            إيقاف التنبيه الصوتي
          </button>

          {!isSpeaking && (
            <button
              onClick={startVoiceAlert}
              className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/30 transition-all active:scale-[0.98]"
            >
              <Play className="w-4 h-4 fill-white" />
              تشغيل الآن
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
