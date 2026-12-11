import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  GraduationCap,
  MapPin,
  Moon,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  Users
} from 'lucide-react';
import { fetchPublicCenterBySlug } from '../../lib/firestoreService';
import { useRouter } from '../../context/RouterContext';
import { useTheme } from '../../context/ThemeContext';
import type { PublicCenterBatch, PublicCenterProfile } from '../../types';

interface InstituteStorefrontProps {
  slug: string;
}

export const InstituteStorefront: React.FC<InstituteStorefrontProps> = ({ slug }) => {
  const { navigate } = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [profile, setProfile] = useState<PublicCenterProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedBatch, setSelectedBatch] = useState<PublicCenterBatch | null>(null);
  const [enquirySubmitted, setEnquirySubmitted] = useState(false);
  const [enquiryName, setEnquiryName] = useState('');
  const [enquiryPhone, setEnquiryPhone] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicCenterBySlug(slug)
      .then(data => {
        if (active) setProfile(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#F8F9FA] dark:bg-[#0D0E11] text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <span>Loading academy storefront…</span>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 bg-[#F8F9FA] dark:bg-[#0D0E11]">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#17181C] p-6 text-center space-y-4 shadow-sm">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Academy Site Not Published Yet</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No public storefront was found for <span className="font-mono font-semibold">/c/{slug}</span>. The institute director can publish it from the Admin Console.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
            >
              Portal Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              VidyaOS Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const accentColor = profile.brandColor || '#4F46E5';

  const handleEnquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryName.trim() || !enquiryPhone.trim()) return;
    setEnquirySubmitted(true);
  };

  return (
    <div className="min-h-dvh bg-[#F8F9FB] dark:bg-[#0C0D10] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Institute Native Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#121318]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {profile.logoUrl ? (
              <img
                src={profile.logoUrl}
                alt={profile.name}
                className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div
                style={{ backgroundColor: accentColor }}
                className="w-10 h-10 rounded-xl text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm"
              >
                {(profile.logoText || profile.name.slice(0, 3)).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-base sm:text-lg truncate text-slate-900 dark:text-white">
                {profile.name}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                <MapPin className="w-3 h-3 shrink-0" />
                <span>{profile.city}, {profile.state}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="#courses"
              className="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Batches &amp; Courses
            </a>
            <a
              href="#faculty"
              className="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              Faculty
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Student / Parent Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 dark:border-slate-800/80 bg-gradient-to-br from-white via-indigo-50/50 to-amber-50/40 dark:from-[#121318] dark:via-[#161925] dark:to-[#1B1712]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20 grid lg:grid-cols-[1.15fr_0.85fr] gap-10 items-center">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admissions Open · Session 2026–27</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-slate-900 dark:text-white">
              {profile.heroTitle || profile.name}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {profile.heroSubtitle || profile.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#courses"
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold text-white shadow-md hover:opacity-95"
              >
                <BookOpen className="w-4 h-4" />
                <span>Explore {profile.batches.length} Active Batches</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#191B22] text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Existing Student Login</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Stats & Admission Callback Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16181E] p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Request Admission / Demo Class</span>
              </h2>
              {profile.phone && (
                <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {profile.phone}
                </span>
              )}
            </div>

            {enquirySubmitted ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-200 space-y-1">
                <div className="font-bold">Request Received!</div>
                <p className="text-xs">
                  Thank you, {enquiryName}. The {profile.name} admissions desk will reach out on {enquiryPhone}
                  {selectedBatch ? ` for ${selectedBatch.name}` : ''}.
                </p>
                <button
                  type="button"
                  onClick={() => { setEnquirySubmitted(false); setEnquiryName(''); setEnquiryPhone(''); }}
                  className="mt-2 text-xs font-bold underline cursor-pointer"
                >
                  Submit another enquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleEnquirySubmit} className="space-y-3">
                {selectedBatch && (
                  <div className="text-xs rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-3 py-2 font-semibold flex items-center justify-between">
                    <span>Selected: {selectedBatch.name}</span>
                    <button type="button" onClick={() => setSelectedBatch(null)} className="underline cursor-pointer">
                      Clear
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  required
                  value={enquiryName}
                  onChange={e => setEnquiryName(e.target.value)}
                  placeholder="Student / Parent Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101216] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
                <input
                  type="tel"
                  required
                  value={enquiryPhone}
                  onChange={e => setEnquiryPhone(e.target.value)}
                  placeholder="10-digit Mobile Number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101216] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: accentColor }}
                  className="w-full py-2.5 rounded-xl text-sm font-bold text-white hover:opacity-95 cursor-pointer"
                >
                  Book Free Demo / Callback
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Courses & Batches Catalog */}
      <section id="courses" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Courses &amp; Batches
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
              Explore Active Programs
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {profile.batches.length} batches · Multi-faculty instruction
          </span>
        </div>

        {profile.batches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Batches will appear here as soon as the institute publishes them.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {profile.batches.map(batch => (
              <div
                key={batch.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16181E] p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                      {batch.classGrade}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {batch.subject}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {batch.name}
                  </h3>
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        Faculty: {batch.teacherNames.length > 0 ? batch.teacherNames.join(', ') : 'Assigned Faculty'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{batch.scheduleDays.join(', ')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{batch.timeSlot}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Monthly Fee</span>
                    <strong className="text-lg font-extrabold text-slate-900 dark:text-white">
                      ₹{Number(batch.feeAmountMonthly || 0).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <a
                    href="#top"
                    onClick={() => setSelectedBatch(batch)}
                    style={{ backgroundColor: accentColor }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white hover:opacity-95 cursor-pointer"
                  >
                    Enquire / Join
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Faculty Showcase */}
      {profile.teachers.length > 0 && (
        <section id="faculty" className="border-t border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#121318]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Faculty Team
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                Learn from Experienced Mentors
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {profile.teachers.map(teacher => (
                <div
                  key={teacher.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9FB] dark:bg-[#181A20] p-5 space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <div
                      style={{ backgroundColor: accentColor }}
                      className="w-10 h-10 rounded-full text-white font-bold text-sm flex items-center justify-center shrink-0"
                    >
                      {teacher.name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{teacher.name}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{teacher.qualification}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {teacher.subjects.map(subj => (
                      <span
                        key={subj}
                        className="px-2 py-0.5 rounded-md bg-white dark:bg-[#121318] border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                      >
                        {subj}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C0D10] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} {profile.name} · {profile.city}, {profile.state}</span>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            Powered by VidyaOS
          </button>
        </div>
      </footer>
    </div>
  );
};
