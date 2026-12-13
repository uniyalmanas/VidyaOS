import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { VidyaLogo, Reveal } from '../ui';
import { AuthCard } from './AuthCard';
import { getVisualAsset } from '../../lib/visualAssets';
import { fadeUp, fadeUpLg, tDefault, tFast, tSoftSpring } from '../../lib/motion';
import {
  ShieldCheck,
  CheckCircle2,
  TrendingUp,
  CreditCard,
  Smartphone,
  ArrowLeft,
  Sparkles,
  Users
} from 'lucide-react';

interface LoginPageProps {
  onOpenRegister?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onOpenRegister }) => {
  const { navigate } = useRouter();
  const { setShowLoginModal } = useAuth();

  useEffect(() => {
    setShowLoginModal(false);
  }, [setShowLoginModal]);

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-y-auto bg-[linear-gradient(180deg,#F5F5F7_0%,#F8F9FA_100%)] dark:bg-[linear-gradient(180deg,#000000_0%,#0D0D0F_100%)] text-[#202124] dark:text-[#E8EAED] flex flex-col font-['Inter',system-ui,sans-serif]">
      {/* Top Mobile Bar */}
      <motion.header
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={tFast}
        className="lg:hidden border-b border-[#DADCE0] dark:border-[#3C4043] bg-white/90 dark:bg-[#1E1F20]/90 px-4 py-2.5 flex items-center justify-between backdrop-blur-xl"
      >
        <VidyaLogo size="sm" badgeText="PORTAL SIGN IN" />
        <button
          onClick={() => navigate('/')}
          className="text-xs font-semibold text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#202124] dark:hover:text-white flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>
      </motion.header>

      {/* Main Dual-Column Grid */}
      <main className="flex-1 min-h-0 min-w-0 grid grid-cols-1 lg:grid-cols-12 max-w-7xl mx-auto w-full">
        {/* Left Side: Product Showcase (Visible on lg+) */}
        <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between gap-4 min-h-0 h-full p-6 xl:p-8 bg-white/60 dark:bg-[#101113]/70 border-r border-[#DADCE0] dark:border-[#3C4043]/60 relative overflow-hidden backdrop-blur-sm">
          <div className="absolute inset-x-10 top-0 h-44 bg-[radial-gradient(circle_at_top,_rgba(37,99,235,0.08),_transparent_70%)] pointer-events-none"></div>
          {/* Soft saffron orb (decorative, very low contrast so text stays readable) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(234,88,12,0.12),transparent_65%)] blur-3xl animate-float"
          ></div>

          {/* Top Brand & Back Button */}
          <div className="space-y-3 relative z-10 shrink-0">
            <Reveal variant="fade" delay={0.03}>
              <button
                onClick={() => navigate('/')}
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#E65100] dark:hover:text-[#FFD54F] transition cursor-pointer group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition" />
                <span>Back to VidyaOS Home</span>
              </button>
            </Reveal>

            <div>
              <Reveal variant="up" delay={0.06}>
                <VidyaLogo size="lg" badgeText="INSTITUTE OS" />
              </Reveal>
              <Reveal variant="up-lg" delay={0.12}>
                <h1 className="text-2xl xl:text-[28px] font-extrabold font-google-sans text-slate-900 dark:text-white mt-3 leading-[1.15] tracking-[-0.03em]">
                  Operating System for{' '}
                  <span className="bg-gradient-to-r from-[#1A73E8] via-[#4F46E5] to-[#E65100] dark:from-[#60A5FA] dark:via-[#818CF8] dark:to-[#FBBF24] bg-clip-text text-transparent">
                    Coaching, JEE/NEET &amp; Govt Exam Institutes
                  </span>
                </h1>
              </Reveal>
              <Reveal variant="up" delay={0.2}>
                <p className="text-xs xl:text-sm text-slate-600 dark:text-[#9AA0A6] mt-2 max-w-xl leading-relaxed">
                  Empowering Indian coaching institutes with a calmer, faster, and more reliable daily workflow for admin, faculty, students, and parents.
                </p>
              </Reveal>
            </div>
          </div>

          {/* Classroom Photography Showcase */}
          <Reveal variant="up" delay={0.26} className="relative z-10 flex-1 min-h-[200px] max-h-[340px] flex flex-col">
            <div className="relative h-full w-full rounded-2xl overflow-hidden border border-[#DADCE0] dark:border-[#3C4043] shadow-md group">
              <img
                src={getVisualAsset('classroom-mentoring')}
                alt="Indian coaching institute classroom mentoring"
                className="w-full h-full object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-105"
                onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white">Built for Indian Coaching &amp; Exam-Prep Institutes</div>
                  <div className="text-xs text-slate-200 mt-0.5">Trusted by Directors, Teachers &amp; Parents</div>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 shrink-0 shadow-sm">
                  Session 2026–27
                </span>
              </div>
            </div>
          </Reveal>

          {/* Bottom 3 Value Pillars */}
          <div className="grid grid-cols-3 gap-3 relative z-10 shrink-0">
            <Reveal variant="up" delay={0.3}>
              <div className="h-full flex flex-col gap-1.5 p-3 rounded-xl bg-white/85 dark:bg-[#1E1F20]/85 backdrop-blur-sm border border-[#DADCE0] dark:border-[#3C4043] shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">0% Commission UPI Counter</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Direct UPI to your bank account.</p>
              </div>
            </Reveal>

            <Reveal variant="up" delay={0.34}>
              <div className="h-full flex flex-col gap-1.5 p-3 rounded-xl bg-white/85 dark:bg-[#1E1F20]/85 backdrop-blur-sm border border-[#DADCE0] dark:border-[#3C4043] shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">30s Attendance &amp; Alerts</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Notify parents instantly on WhatsApp.</p>
              </div>
            </Reveal>

            <Reveal variant="up" delay={0.38}>
              <div className="h-full flex flex-col gap-1.5 p-3 rounded-xl bg-white/85 dark:bg-[#1E1F20]/85 backdrop-blur-sm border border-[#DADCE0] dark:border-[#3C4043] shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">Tests, Marks &amp; Reports</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">Automated ranks &amp; percentiles.</p>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Right Side: Sign-In Engine Card */}
        <div className="min-w-0 min-h-0 lg:col-span-6 xl:col-span-5 flex items-center justify-center p-3 sm:p-4 lg:p-5 lg:overflow-y-auto relative">
          {/* Ambient indigo/saffron orbs (decorative; low alpha keeps contrast high) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-24 -left-16 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(79,70,229,0.16),transparent_65%)] blur-3xl animate-float" />
            <div
              className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(234,88,12,0.14),transparent_65%)] blur-3xl animate-float"
              style={{ animationDelay: '1.6s' }}
            />
            <div className="absolute top-1/4 left-1/3 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(79,70,229,0.10),transparent_65%)] blur-3xl animate-gradient-pan" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ ...tSoftSpring, delay: 0.03 }}
            className="w-full min-w-0 max-w-full sm:max-w-md bg-white/90 dark:bg-[#1E1F20]/90 rounded-[24px] shadow-[0_24px_70px_rgba(0,0,0,0.08)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.36)] border border-black/[0.06] dark:border-white/[0.08] p-4 space-y-2 backdrop-blur-xl relative z-10"
          >
            <div className="text-center space-y-0.5">
              <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                transition={{ ...tDefault, delay: 0.08 }}
                className="flex justify-center mb-1"
              >
                <VidyaLogo size="sm" />
              </motion.div>
              <motion.h2
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                transition={{ ...tDefault, delay: 0.13 }}
                className="text-base sm:text-lg font-bold font-google-sans text-slate-900 dark:text-white"
              >
                Sign In to Your Workspace
              </motion.h2>
              <motion.p
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                transition={{ ...tDefault, delay: 0.18 }}
                className="text-[11px] text-slate-500 dark:text-slate-400"
              >
                Access your Center Admin, Faculty, Student, or Parent Console
              </motion.p>
            </div>

            {/* Auth Engine Card */}
            <AuthCard
              onSuccess={() => {}}
              onOpenRegister={onOpenRegister}
              isModal={false}
            />

            {/* Privacy & Cloud SLA */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...tDefault, delay: 0.36 }}
              className="text-center pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500 flex items-center justify-center space-x-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#188038]" />
              <span>Secured by Firebase Auth & Google Cloud Platform</span>
            </motion.div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
