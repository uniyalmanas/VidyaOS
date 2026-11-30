import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Trash2,
  Pencil,
  AlertCircle,
  Video,
  Copy,
  Check,
  Clock,
  Users,
  DoorOpen,
  CalendarDays,
  Printer,
  ExternalLink,
  Filter
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ConsoleCard, ConsoleButton } from '../ui';
import { TimetableSlot } from '../../types';
import { getIndiaDayName } from '../../lib/date';
import {
  TIMETABLE_DAYS,
  DAY_SHORT,
  findTimetableClashes,
  formatSlotRange,
  meetProviderLabel,
  normalizeMeetUrl,
  slotsForDay,
  validateTimetableSlot
} from '../../lib/timetable';

type FormState = {
  batchId: string;
  teacherId: string;
  subject: string;
  dayOfWeek: TimetableSlot['dayOfWeek'];
  startTime: string;
  endTime: string;
  classroom: string;
  meetUrl: string;
  meetPassword: string;
};

const EMPTY_FORM: FormState = {
  batchId: '',
  teacherId: '',
  subject: '',
  dayOfWeek: 'Monday',
  startTime: '17:00',
  endTime: '18:30',
  classroom: '',
  meetUrl: '',
  meetPassword: ''
};

const field =
  'w-full border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#282A2C] text-[#202124] dark:text-[#E8EAED] rounded-lg p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--fb-primary)]/40';

/**
 * F6 — the admin's weekly timetable: a Monday–Saturday board of classes, each
 * optionally carrying a Google Meet / Zoom link that students and parents open
 * with one "Join Class" tap. The editor warns about faculty/room/batch clashes
 * before saving.
 */
export const TimetableModule: React.FC = () => {
  const {
    timetableSlots,
    batches,
    teachers,
    addTimetableSlot,
    updateTimetableSlot,
    deleteTimetableSlot,
    showToast
  } = useApp();

  const todayDay = getIndiaDayName();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimetableSlot | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filters & Tabs
  const [selectedBatchFilter, setSelectedBatchFilter] = useState<string>('all');
  const [selectedTeacherFilter, setSelectedTeacherFilter] = useState<string>('all');
  const [selectedDayTab, setSelectedDayTab] = useState<'all' | TimetableSlot['dayOfWeek']>('all');
  const [onlineOnlyFilter, setOnlineOnlyFilter] = useState<boolean>(false);

  const batchName = (id: string) => batches.find(b => b.id === id)?.name || 'Batch';
  const teacherName = (id: string) => teachers.find(t => t.id === id)?.name || 'Unassigned';

  const liveCount = useMemo(
    () => timetableSlots.filter(s => !!normalizeMeetUrl(s.meetUrl)).length,
    [timetableSlots]
  );

  const activeFacultyCount = useMemo(
    () => new Set(timetableSlots.map(s => s.teacherId).filter(Boolean)).size,
    [timetableSlots]
  );

  const todaySlotsCount = useMemo(
    () => slotsForDay(timetableSlots, todayDay as TimetableSlot['dayOfWeek']).length,
    [timetableSlots, todayDay]
  );

  const filteredSlots = useMemo(() => {
    return timetableSlots.filter(s => {
      if (selectedBatchFilter !== 'all' && s.batchId !== selectedBatchFilter) return false;
      if (selectedTeacherFilter !== 'all' && s.teacherId !== selectedTeacherFilter) return false;
      if (onlineOnlyFilter && !normalizeMeetUrl(s.meetUrl)) return false;
      return true;
    });
  }, [timetableSlots, selectedBatchFilter, selectedTeacherFilter, onlineOnlyFilter]);

  const visibleDays = useMemo(() => {
    if (selectedDayTab === 'all') return TIMETABLE_DAYS;
    return TIMETABLE_DAYS.filter(d => d === selectedDayTab);
  }, [selectedDayTab]);

  const hasActiveFilters = selectedBatchFilter !== 'all' || selectedTeacherFilter !== 'all' || onlineOnlyFilter || selectedDayTab !== 'all';

  const openAdd = (day?: TimetableSlot['dayOfWeek']) => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      dayOfWeek: day || 'Monday',
      batchId: batches[0]?.id || '',
      teacherId: teachers[0]?.id || ''
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (slot: TimetableSlot) => {
    setEditingId(slot.id);
    setForm({
      batchId: slot.batchId,
      teacherId: slot.teacherId,
      subject: slot.subject,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
      classroom: slot.classroom,
      meetUrl: slot.meetUrl || '',
      meetPassword: slot.meetPassword || ''
    });
    setFormError(null);
    setFormOpen(true);
  };

  const submitForm = () => {
    const validationError = validateTimetableSlot({
      batchId: form.batchId,
      dayOfWeek: form.dayOfWeek,
      startTime: form.startTime,
      endTime: form.endTime,
      classroom: form.classroom,
      teacherId: form.teacherId,
      subject: form.subject,
      meetUrl: form.meetUrl
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }

    // Conflict-free promise: refuse a slot that double-books the same faculty,
    // room or batch in an overlapping window.
    const existing = editingId ? timetableSlots.find(s => s.id === editingId) : undefined;
    const candidate: TimetableSlot = {
      id: editingId || 'candidate',
      orgId: existing?.orgId || timetableSlots[0]?.orgId || '',
      branchId: existing?.branchId || timetableSlots[0]?.branchId || '',
      batchId: form.batchId,
      teacherId: form.teacherId,
      subject: form.subject.trim(),
      dayOfWeek: form.dayOfWeek,
      startTime: form.startTime,
      endTime: form.endTime,
      classroom: form.classroom.trim(),
      meetUrl: normalizeMeetUrl(form.meetUrl) || undefined,
      meetPassword: form.meetPassword.trim() || undefined
    };
    const clashes = findTimetableClashes(candidate, timetableSlots, editingId || undefined);
    if (clashes.length > 0) {
      const first = clashes[0];
      const what =
        first.kind === 'teacher'
          ? `faculty (${teacherName(first.slot.teacherId)})`
          : first.kind === 'classroom'
          ? `classroom (${first.slot.classroom})`
          : `batch (${batchName(first.slot.batchId)})`;
      setFormError(
        `Time clash: this ${form.dayOfWeek} ${form.startTime}–${form.endTime} overlaps another class using the same ${what}. Adjust the timing or room.`
      );
      return;
    }

    const payload = {
      batchId: form.batchId,
      teacherId: form.teacherId,
      subject: form.subject.trim(),
      dayOfWeek: form.dayOfWeek,
      startTime: form.startTime,
      endTime: form.endTime,
      classroom: form.classroom.trim(),
      meetUrl: normalizeMeetUrl(form.meetUrl) || undefined,
      meetPassword: form.meetPassword.trim() || undefined
    };

    if (editingId) {
      updateTimetableSlot(editingId, payload);
      showToast('Class updated on the timetable.', 'success');
    } else {
      const saved = addTimetableSlot(payload);
      showToast(
        candidate.meetUrl
          ? 'Class scheduled — students can now Join Class.'
          : 'Class added to the timetable.',
        'success'
      );
      if (!saved) {
        setFormError('Could not save this class — please try again.');
        return;
      }
    }
    setFormOpen(false);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteTimetableSlot(deleteTarget.id);
    showToast('Class removed from the timetable.', 'success');
    setDeleteTarget(null);
  };

  const copyLink = async (slot: TimetableSlot) => {
    const url = normalizeMeetUrl(slot.meetUrl);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(slot.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast('Could not copy the link — open it instead.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Timetable KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] shadow-sm">
          <div className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">Total Classes</div>
          <div className="text-xl font-bold text-[#202124] dark:text-[#E8EAED] mt-0.5">{timetableSlots.length}</div>
          <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">Across weekly schedule</div>
        </div>
        <div className="p-3.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] shadow-sm">
          <div className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">Today ({todayDay})</div>
          <div className="text-xl font-bold text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] mt-0.5">
            {todaySlotsCount}
          </div>
          <div className="text-[10px] text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] mt-0.5">Scheduled for today</div>
        </div>
        <div className="p-3.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] shadow-sm">
          <div className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">Online / Live Classes</div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{liveCount}</div>
          <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">With Meet/Zoom links</div>
        </div>
        <div className="p-3.5 rounded-xl border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] shadow-sm">
          <div className="text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6]">Active Faculty</div>
          <div className="text-xl font-bold text-[#202124] dark:text-[#E8EAED] mt-0.5">
            {activeFacultyCount} <span className="text-xs font-normal text-[#5F6368] dark:text-[#9AA0A6]">/ {teachers.length}</span>
          </div>
          <div className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">Assigned to slots</div>
        </div>
      </div>

      <ConsoleCard
        title="Master Institute Timetable"
        subtitle={`Zero-conflict weekly schedule · ${liveCount} class(es) with a live link`}
        icon={<CalendarDays className="w-4 h-4" />}
        action={
          <div className="flex items-center gap-2">
            <ConsoleButton
              variant="secondary"
              size="sm"
              icon={<Printer className="w-3.5 h-3.5" />}
              onClick={() => window.print()}
              title="Print timetable for classroom notice board"
            >
              Print
            </ConsoleButton>
            <ConsoleButton
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => openAdd(selectedDayTab !== 'all' ? selectedDayTab : undefined)}
            >
              Add class
            </ConsoleButton>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Filter Bar & Day Tabs */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-3 border-b border-[#DADCE0] dark:border-[#3C4043]">
            {/* Day Selector Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedDayTab('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedDayTab === 'all'
                    ? 'bg-[var(--fb-primary)] text-white shadow-sm'
                    : 'bg-[#F8F9FA] dark:bg-[#282A2C] text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#F1F3F4] dark:hover:bg-[#3C4043]'
                }`}
              >
                All Days
              </button>
              {TIMETABLE_DAYS.map(day => {
                const isToday = day === todayDay;
                const isSelected = selectedDayTab === day;
                const dayCount = slotsForDay(timetableSlots, day).length;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDayTab(day)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-[var(--fb-primary)] text-white shadow-sm'
                        : isToday
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] border border-[var(--fb-primary)]/30'
                        : 'bg-[#F8F9FA] dark:bg-[#282A2C] text-[#5F6368] dark:text-[#9AA0A6] hover:bg-[#F1F3F4] dark:hover:bg-[#3C4043]'
                    }`}
                  >
                    <span>{DAY_SHORT[day]}</span>
                    {dayCount > 0 && (
                      <span
                        className={`text-[10px] px-1 rounded font-mono ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-black/10 dark:bg-white/10 text-inherit'
                        }`}
                      >
                        {dayCount}
                      </span>
                    )}
                    {isToday && !isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--fb-primary)]" title="Today" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Batch & Faculty Filters */}
            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="Filter classes by batch"
                value={selectedBatchFilter}
                onChange={e => setSelectedBatchFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
              >
                <option value="all">All Batches ({batches.length})</option>
                {batches.map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>

              <select
                aria-label="Filter classes by faculty"
                value={selectedTeacherFilter}
                onChange={e => setSelectedTeacherFilter(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1E1F20] text-[#202124] dark:text-[#E8EAED] focus:outline-none focus:ring-1 focus:ring-[var(--fb-primary)]"
              >
                <option value="all">All Faculty ({teachers.length})</option>
                {teachers.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setOnlineOnlyFilter(prev => !prev)}
                className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 ${
                  onlineOnlyFilter
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-semibold'
                    : 'bg-white dark:bg-[#1E1F20] text-[#5F6368] dark:text-[#9AA0A6] border-[#DADCE0] dark:border-[#3C4043]'
                }`}
              >
                <Video className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Online Only</span>
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBatchFilter('all');
                    setSelectedTeacherFilter('all');
                    setSelectedDayTab('all');
                    setOnlineOnlyFilter(false);
                  }}
                  className="text-xs text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)] hover:underline whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Timetable Grid */}
          <div
            className={
              visibleDays.length === 1
                ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3'
            }
          >
            {visibleDays.map(day => {
              const daySlots = slotsForDay(filteredSlots, day);
              const isToday = day === todayDay;
              return (
                <div
                  key={day}
                  className={`rounded-xl border p-2.5 space-y-2 ${
                    isToday
                      ? 'border-[var(--fb-primary)]/40 bg-[var(--fb-primary)]/[0.03]'
                      : 'border-[#DADCE0] dark:border-[#3C4043] bg-[#F8F9FA] dark:bg-[#282A2C]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider ${
                        isToday ? 'text-[var(--fb-primary)] dark:text-[var(--fb-primary-light)]' : 'text-[#5F6368] dark:text-[#9AA0A6]'
                      }`}
                    >
                      {visibleDays.length === 1 ? day : DAY_SHORT[day]}
                      {isToday ? ' · today' : ''}
                    </span>
                    <button
                      onClick={() => openAdd(day)}
                      aria-label={`Add a class on ${day}`}
                      className="p-1 rounded-md text-[#5F6368] dark:text-[#9AA0A6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition"
                      title={`Add class on ${day}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {daySlots.length === 0 ? (
                    <div className="text-center py-6 px-2 space-y-1">
                      <p className="text-[11px] text-[#9AA0A6]">
                        {hasActiveFilters ? 'No classes match filters' : 'No classes scheduled'}
                      </p>
                      <button
                        type="button"
                        onClick={() => openAdd(day)}
                        className="text-[10px] text-[var(--fb-primary)] hover:underline inline-flex items-center gap-0.5"
                      >
                        <Plus className="w-2.5 h-2.5" />
                        <span>Schedule class</span>
                      </button>
                    </div>
                  ) : (
                    daySlots.map(slot => {
                      const link = normalizeMeetUrl(slot.meetUrl);
                      return (
                        <div
                          key={slot.id}
                          className="rounded-lg border border-[#DADCE0] dark:border-[#3C4043] bg-white dark:bg-[#1C1C1E] p-2.5 space-y-1.5 shadow-xs hover:border-[var(--fb-primary)]/40 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-[11px] font-bold text-[#202124] dark:text-[#E8EAED] leading-tight">
                              {slot.subject}
                            </span>
                            <div className="flex items-center gap-0.5 flex-shrink-0">
                              <button
                                onClick={() => openEdit(slot)}
                                aria-label={`Edit ${slot.subject}`}
                                className="p-1 rounded text-[#5F6368] dark:text-[#9AA0A6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                                title="Edit class"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(slot)}
                                aria-label={`Delete ${slot.subject}`}
                                className="p-1 rounded text-[#D93025] dark:text-[#F28B82] hover:bg-[#FCE8E6] dark:hover:bg-[#3C2020]"
                                title="Delete class"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                            <Clock className="w-3 h-3 text-[var(--fb-primary)]" />
                            <span className="font-mono tabular-nums font-medium text-[#202124] dark:text-[#E8EAED]">{formatSlotRange(slot)}</span>
                          </div>
                          <div className="text-[10px] font-medium text-[#5F6368] dark:text-[#9AA0A6] truncate bg-[#F8F9FA] dark:bg-[#282A2C] px-1.5 py-0.5 rounded border border-[#DADCE0]/50 dark:border-[#3C4043]/50">
                            {batchName(slot.batchId)}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                            <Users className="w-3 h-3" />
                            <span className="truncate">{teacherName(slot.teacherId)}</span>
                          </div>
                          {slot.classroom && (
                            <div className="flex items-center gap-1 text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                              <DoorOpen className="w-3 h-3" />
                              <span className="truncate">{slot.classroom}</span>
                            </div>
                          )}
                          {link ? (
                            <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#DADCE0]/50 dark:border-[#3C4043]/50">
                              <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60">
                                <Video className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                                {meetProviderLabel(slot.meetUrl)}
                              </span>
                              <div className="flex items-center gap-0.5">
                                <a
                                  href={link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 rounded text-[#5F6368] dark:text-[#9AA0A6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                                  title="Test launch live class"
                                >
                                  <ExternalLink className="w-3 h-3 text-[var(--fb-primary)]" />
                                </a>
                                <button
                                  onClick={() => copyLink(slot)}
                                  aria-label="Copy class link"
                                  className="p-1 rounded text-[#5F6368] dark:text-[#9AA0A6] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                                  title="Copy meeting URL"
                                >
                                  {copiedId === slot.id ? (
                                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[10px] text-[#9AA0A6] italic">In-person class</div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </ConsoleCard>

      {/* Add / edit modal */}
      <AnimatePresence>
        {formOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={() => setFormOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1F1F1F] border border-[#DADCE0] dark:border-[#3C4043] rounded-2xl shadow-2xl p-5 space-y-3"
            >
              <div>
                <h3 className="text-sm font-bold text-[#202124] dark:text-[#E8EAED]">
                  {editingId ? 'Edit class' : 'Add a class'}
                </h3>
                <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                  Add a live link and students/parents get a one-tap <strong>Join Class</strong> button.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">Batch</span>
                  <select
                    value={form.batchId}
                    onChange={e => setForm(prev => ({ ...prev, batchId: e.target.value }))}
                    className={field}
                  >
                    <option value="">Select batch…</option>
                    {batches.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">Faculty</span>
                  <select
                    value={form.teacherId}
                    onChange={e => setForm(prev => ({ ...prev, teacherId: e.target.value }))}
                    className={field}
                  >
                    <option value="">Unassigned</option>
                    {teachers.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">Subject / title</span>
                <input
                  type="text"
                  value={form.subject}
                  onChange={e => setForm(prev => ({ ...prev, subject: e.target.value }))}
                  placeholder="e.g. Class 10 Mathematics"
                  className={field}
                />
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">Day</span>
                  <select
                    value={form.dayOfWeek}
                    onChange={e =>
                      setForm(prev => ({ ...prev, dayOfWeek: e.target.value as TimetableSlot['dayOfWeek'] }))
                    }
                    className={field}
                  >
                    {TIMETABLE_DAYS.map(d => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">Start</span>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={e => setForm(prev => ({ ...prev, startTime: e.target.value }))}
                    className={field}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">End</span>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={e => setForm(prev => ({ ...prev, endTime: e.target.value }))}
                    className={field}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#5F6368] dark:text-[#9AA0A6]">Classroom / lab</span>
                <input
                  type="text"
                  value={form.classroom}
                  onChange={e => setForm(prev => ({ ...prev, classroom: e.target.value }))}
                  placeholder="e.g. Hall 1 (Aryabhata Room)"
                  className={field}
                />
              </label>

              <div className="rounded-xl border border-[var(--fb-primary)]/25 bg-[var(--fb-primary)]/[0.04] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--fb-primary)]">
                  <Video className="w-3.5 h-3.5" />
                  Online class link (optional)
                </div>
                <input
                  type="text"
                  value={form.meetUrl}
                  onChange={e => setForm(prev => ({ ...prev, meetUrl: e.target.value }))}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  className={field}
                />
                <input
                  type="text"
                  value={form.meetPassword}
                  onChange={e => setForm(prev => ({ ...prev, meetPassword: e.target.value }))}
                  placeholder="Passcode (optional)"
                  className={field}
                />
                {form.meetUrl.trim() && (
                  <p className="text-[10px] text-[#5F6368] dark:text-[#9AA0A6]">
                    {normalizeMeetUrl(form.meetUrl)
                      ? `✓ Valid ${meetProviderLabel(form.meetUrl)} link — students will see a Join Class button.`
                      : '✗ Not a valid http(s) web address.'}
                  </p>
                )}
              </div>

              {formError && (
                <p className="flex items-start gap-1.5 text-[11px] text-[#D93025] dark:text-[#F28B82]">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-px" />
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <ConsoleButton variant="ghost" size="sm" onClick={() => setFormOpen(false)}>
                  Cancel
                </ConsoleButton>
                <ConsoleButton variant="primary" size="sm" onClick={submitForm}>
                  {editingId ? 'Save changes' : 'Add class'}
                </ConsoleButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete confirm */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={() => setDeleteTarget(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm bg-white dark:bg-[#1F1F1F] border border-[#DADCE0] dark:border-[#3C4043] rounded-2xl shadow-2xl p-5 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <Trash2 className="w-5 h-5 text-[#D93025] dark:text-[#F28B82] flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-[#202124] dark:text-[#E8EAED]">Remove this class?</h3>
                  <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] mt-1">
                    {deleteTarget.subject} · {deleteTarget.dayOfWeek} {formatSlotRange(deleteTarget)} will be removed
                    from everyone's timetable.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <ConsoleButton variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
                  Keep it
                </ConsoleButton>
                <ConsoleButton
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={confirmDelete}
                >
                  Delete
                </ConsoleButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};