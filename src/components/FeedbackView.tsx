import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  canManageFeedbackReport,
  formatShortTimestamp,
  validateFeedbackInput,
} from '../shared/roommarkRules';
import {
  FEEDBACK_STATUSES,
  type ActiveActor,
  type FeedbackReport,
  type FeedbackStatus,
  type FeedbackType,
  type Room,
} from '../shared/types';

export interface FeedbackPrefill {
  type?: FeedbackType;
  roomId?: string;
  itemCode?: string;
}

interface FeedbackViewProps {
  actor: ActiveActor;
  rooms: Room[];
  allRoomsMap: Map<string, Room>;
  reports: FeedbackReport[];
  prefill?: FeedbackPrefill | null;
  onClearPrefill?: () => void;
  onSubmitFeedback: (payload: {
    type: FeedbackType;
    subject: string;
    message: string;
    room_id?: string;
    item_code?: string;
    reporter_name?: string;
    reporter_contact?: string;
  }) => Promise<FeedbackReport>;
  onUpdateReport?: (
    reportId: string,
    payload: { status?: FeedbackStatus; admin_note?: string },
  ) => Promise<void>;
  onDeleteReport?: (reportId: string) => Promise<void>;
  onOpenRoom?: (roomId: string) => void;
  onLookupItemCode?: (code: string) => void;
}

function StatusLabel({ status }: { status: FeedbackStatus }) {
  if (status === 'Resolved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Resolved</span>
      </span>
    );
  }
  if (status === 'In Review') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        <span>In Review</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Open</span>
    </span>
  );
}

export function FeedbackView({
  actor,
  rooms,
  allRoomsMap,
  reports,
  prefill,
  onClearPrefill,
  onSubmitFeedback,
  onUpdateReport,
  onDeleteReport,
  onOpenRoom,
  onLookupItemCode,
}: FeedbackViewProps) {
  const isAdmin = actor.role === 'super_admin';
  const canSeeInbox = actor.role === 'super_admin' || actor.role === 'custodian';

  const [activeTab, setActiveTab] = useState<'submit' | 'inbox'>(() =>
    isAdmin ? 'inbox' : 'submit',
  );

  // Submission form state
  const [type, setType] = useState<FeedbackType>(prefill?.type || 'problem');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [roomId, setRoomId] = useState(prefill?.roomId || '');
  const [itemCode, setItemCode] = useState(prefill?.itemCode || '');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Inbox filter state
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<
    'all' | 'problem' | 'feedback' | 'Open' | 'Resolved'
  >('all');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [draftStatus, setDraftStatus] = useState<Record<string, FeedbackStatus>>({});
  const [savingReportId, setSavingReportId] = useState<string | null>(null);
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null);
  const [inboxError, setInboxError] = useState('');

  useEffect(() => {
    if (prefill) {
      if (prefill.type) setType(prefill.type);
      if (prefill.roomId !== undefined) setRoomId(prefill.roomId);
      if (prefill.itemCode !== undefined) setItemCode(prefill.itemCode);
      setActiveTab('submit');
      setFormError('');
      setFormSuccess('');
      onClearPrefill?.();
    }
  }, [prefill, onClearPrefill]);

  useEffect(() => {
    if (!canSeeInbox && activeTab === 'inbox') {
      setActiveTab('submit');
    }
  }, [canSeeInbox, activeTab]);

  const counts = useMemo(() => {
    let open = 0;
    let inReview = 0;
    let resolved = 0;
    for (const r of reports) {
      if (r.status === 'Resolved') resolved += 1;
      else if (r.status === 'In Review') inReview += 1;
      else open += 1;
    }
    return { total: reports.length, open, inReview, resolved };
  }, [reports]);

  const filteredReports = useMemo(() => {
    const query = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (filterMode === 'problem' && r.type !== 'problem') return false;
      if (filterMode === 'feedback' && r.type !== 'feedback') return false;
      if (filterMode === 'Open' && r.status === 'Resolved') return false;
      if (filterMode === 'Resolved' && r.status !== 'Resolved') return false;
      if (!query) return true;
      const roomName = r.room_id ? allRoomsMap.get(r.room_id)?.name || '' : '';
      return (
        r.subject.toLowerCase().includes(query) ||
        r.message.toLowerCase().includes(query) ||
        r.reporter_name.toLowerCase().includes(query) ||
        (r.item_code || '').toLowerCase().includes(query) ||
        roomName.toLowerCase().includes(query)
      );
    });
  }, [reports, filterMode, search, allRoomsMap]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateFeedbackInput({
      type,
      subject,
      message,
      reporter_name: reporterName,
      reporter_contact: reporterContact,
      item_code: itemCode,
    });
    if (!check.valid) {
      setFormError(check.error);
      return;
    }

    setFormError('');
    setFormSuccess('');
    setSubmitting(true);
    try {
      const created = await onSubmitFeedback({
        type: check.value.type,
        subject: check.value.subject,
        message: check.value.message,
        room_id: roomId || undefined,
        item_code: check.value.item_code || undefined,
        reporter_name: actor.role === 'guest' ? check.value.reporter_name || undefined : undefined,
        reporter_contact: check.value.reporter_contact || undefined,
      });
      setSubject('');
      setMessage('');
      setRoomId('');
      setItemCode('');
      setFormSuccess(
        created.type === 'problem'
          ? `Problem report submitted (${created.id}). Staff can now review it.`
          : `Feedback submitted (${created.id}). Thank you for helping improve RoomMark.`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTriage(report: FeedbackReport) {
    if (!onUpdateReport) return;
    const nextStatus = draftStatus[report.id] || report.status;
    const nextNote =
      draftNotes[report.id] !== undefined ? draftNotes[report.id] : report.admin_note || '';
    setInboxError('');
    setSavingReportId(report.id);
    try {
      await onUpdateReport(report.id, {
        status: nextStatus,
        admin_note: nextNote,
      });
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Unable to update report.');
    } finally {
      setSavingReportId(null);
    }
  }

  async function handleDelete(reportId: string) {
    if (!onDeleteReport) return;
    setInboxError('');
    setDeletingReportId(reportId);
    try {
      await onDeleteReport(reportId);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Unable to delete report.');
    } finally {
      setDeletingReportId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Feedback & problem reports' : 'Report a problem or feedback'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? 'Review equipment issues and user feedback submitted across RoomMark.'
              : 'Flag damaged equipment, missing items, or share suggestions directly with campus staff.'}
          </p>
        </div>

        {canSeeInbox && (
          <div
            role="tablist"
            aria-label="Feedback view tabs"
            className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'inbox'}
              onClick={() => setActiveTab('inbox')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'inbox'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isAdmin ? `Reports inbox (${counts.open + counts.inReview})` : `Room reports (${reports.length})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'submit'}
              onClick={() => setActiveTab('submit')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'submit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Submit report / feedback
            </button>
          </div>
        )}
      </div>

      {activeTab === 'submit' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              {formError && (
                <div
                  role="alert"
                  className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                >
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div
                  role="status"
                  className="p-3.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  What would you like to send?
                </span>
                <div
                  role="group"
                  aria-label="Submission type"
                  className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
                >
                  <button
                    type="button"
                    aria-pressed={type === 'problem'}
                    onClick={() => {
                      setType('problem');
                      setFormError('');
                    }}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      type === 'problem'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Report a problem
                  </button>
                  <button
                    type="button"
                    aria-pressed={type === 'feedback'}
                    onClick={() => {
                      setType('feedback');
                      setFormError('');
                    }}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      type === 'feedback'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Share feedback
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="feedback-subject"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Subject
                </label>
                <input
                  id="feedback-subject"
                  type="text"
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={
                    type === 'problem'
                      ? 'e.g. Projector HDMI cable is damaged'
                      : 'e.g. Add quick room filter on mobile'
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="feedback-room"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Related room (optional)
                  </label>
                  <select
                    id="feedback-room"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="">General / No specific room</option>
                    {rooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.name} ({room.building})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="feedback-item-code"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Item ID (optional)
                  </label>
                  <input
                    id="feedback-item-code"
                    type="text"
                    maxLength={40}
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    placeholder="e.g. RM-1005"
                    className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="feedback-message"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Details
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {message.length}/2000
                  </span>
                </div>
                <textarea
                  id="feedback-message"
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    type === 'problem'
                      ? 'Describe what is broken, missing, or needs attention...'
                      : 'Tell us what works well or what we should improve...'
                  }
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>

              {actor.role === 'guest' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="feedback-name"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Your name (optional)
                    </label>
                    <input
                      id="feedback-name"
                      type="text"
                      maxLength={80}
                      value={reporterName}
                      onChange={(e) => setReporterName(e.target.value)}
                      placeholder="Leave blank for Guest User"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="feedback-contact"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Email or contact (optional)
                    </label>
                    <input
                      id="feedback-contact"
                      type="text"
                      maxLength={120}
                      value={reporterContact}
                      onChange={(e) => setReporterContact(e.target.value)}
                      placeholder="For follow-up if needed"
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>
              )}

              <div className="pt-1 flex items-center justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Submitting...'
                      : type === 'problem'
                        ? 'Submit problem report'
                        : 'Send feedback'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">
              {actor.role === 'guest' ? 'Submitted in this session' : 'Recent submissions'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {actor.role === 'guest'
                ? 'Confirmation receipts for reports sent while browsing.'
                : 'Reports submitted by you or tied to your assigned rooms.'}
            </p>

            {reports.length === 0 ? (
              <p className="mt-5 text-sm text-slate-500">
                No reports submitted yet. Use the form to report an equipment problem or share feedback.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {reports.slice(0, 6).map((report) => {
                  const room = report.room_id ? allRoomsMap.get(report.room_id) : undefined;
                  return (
                    <div key={report.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {report.type === 'problem' ? 'Problem' : 'Feedback'}
                        </span>
                        <StatusLabel status={report.status} />
                      </div>
                      <div className="text-sm font-medium text-slate-900">{report.subject}</div>
                      <p className="text-xs text-slate-600 line-clamp-2">{report.message}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                        <span>{formatShortTimestamp(report.created_at)}</span>
                        {room && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{room.name}</span>
                          </>
                        )}
                        {report.item_code && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{report.item_code}</span>
                          </>
                        )}
                      </div>
                      {report.admin_note && (
                        <div className="pt-1 text-xs text-emerald-800">
                          Staff note: {report.admin_note}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-white border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Total reports</div>
              <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {counts.total}
              </div>
            </div>
            <div className="p-4 bg-white border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Open</div>
              <div className="mt-1 text-2xl font-bold text-blue-700 tabular-nums">
                {counts.open}
              </div>
            </div>
            <div className="p-4 bg-white border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">In review</div>
              <div className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
                {counts.inReview}
              </div>
            </div>
            <div className="p-4 bg-white border border-slate-200 rounded-xl">
              <div className="text-xs text-slate-500">Resolved</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                {counts.resolved}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search subject, details, room, or item ID..."
                  aria-label="Search reports and feedback"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'problem', label: 'Problems' },
                    { id: 'feedback', label: 'Feedback' },
                    { id: 'Open', label: 'Unresolved' },
                    { id: 'Resolved', label: 'Resolved' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFilterMode(option.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      filterMode === option.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {inboxError && (
              <div
                role="alert"
                className="m-4 p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
              >
                {inboxError}
              </div>
            )}

            {filteredReports.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-900">
                  {reports.length === 0
                    ? 'No reports or feedback submitted yet'
                    : 'No matching reports'}
                </p>
                <p className="text-xs text-slate-500">
                  {reports.length === 0
                    ? 'Problem reports and suggestions from guest users or staff will appear here.'
                    : 'Try clearing your search or changing the status filter.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredReports.map((report) => {
                  const room = report.room_id ? allRoomsMap.get(report.room_id) : undefined;
                  const canManage = canManageFeedbackReport(actor, report, room);
                  const currentStatus = draftStatus[report.id] || report.status;
                  const currentNote =
                    draftNotes[report.id] !== undefined
                      ? draftNotes[report.id]
                      : report.admin_note || '';
                  const isDirty =
                    currentStatus !== report.status ||
                    currentNote.trim() !== (report.admin_note || '');

                  return (
                    <div key={report.id} className="p-6 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-slate-800">
                              {report.type === 'problem' ? 'Problem report' : 'User feedback'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{report.reporter_name}</span>
                            {report.reporter_contact && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{report.reporter_contact}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatShortTimestamp(report.created_at)}
                            </span>
                          </div>
                          <h2 className="text-base font-semibold text-slate-900">
                            {report.subject}
                          </h2>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <StatusLabel status={report.status} />
                          {isAdmin && onDeleteReport && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(report.id)}
                              disabled={deletingReportId === report.id}
                              aria-label={`Delete report ${report.subject}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-200 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {report.message}
                      </p>

                      {(room || report.item_code) && (
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          {room && (
                            <button
                              type="button"
                              onClick={() => onOpenRoom?.(room.id)}
                              className="font-medium text-blue-600 hover:underline"
                            >
                              Room: {room.name}
                            </button>
                          )}
                          {report.item_code && (
                            <button
                              type="button"
                              onClick={() => onLookupItemCode?.(report.item_code!)}
                              className="font-mono font-medium text-blue-600 hover:underline"
                            >
                              Item: {report.item_code}
                            </button>
                          )}
                        </div>
                      )}

                      {canManage && onUpdateReport && (
                        <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
                          <select
                            aria-label={`Status for ${report.subject}`}
                            value={currentStatus}
                            onChange={(e) =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [report.id]: e.target.value as FeedbackStatus,
                              }))
                            }
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            {FEEDBACK_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            aria-label={`Resolution note for ${report.subject}`}
                            value={currentNote}
                            onChange={(e) =>
                              setDraftNotes((prev) => ({
                                ...prev,
                                [report.id]: e.target.value,
                              }))
                            }
                            placeholder="Add resolution note for staff..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />

                          <button
                            type="button"
                            aria-label={`Save update for ${report.subject}`}
                            onClick={() => void handleSaveTriage(report)}
                            disabled={savingReportId === report.id || !isDirty}
                            className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                          >
                            {savingReportId === report.id ? 'Saving...' : 'Save update'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface ScannerFeedbackModalProps {
  initialItemCode?: string;
  initialRoomId?: string;
  onClose: () => void;
  onSubmitFeedback: (payload: {
    type: FeedbackType;
    subject: string;
    message: string;
    room_id?: string;
    item_code?: string;
    reporter_name?: string;
    reporter_contact?: string;
  }) => Promise<FeedbackReport>;
}

export function ScannerFeedbackModal({
  initialItemCode,
  initialRoomId,
  onClose,
  onSubmitFeedback,
}: ScannerFeedbackModalProps) {
  const [type, setType] = useState<FeedbackType>('problem');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [itemCode, setItemCode] = useState(initialItemCode || '');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedReport, setSubmittedReport] = useState<FeedbackReport | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validateFeedbackInput({
      type,
      subject,
      message,
      reporter_name: reporterName,
      reporter_contact: reporterContact,
      item_code: itemCode,
    });
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const report = await onSubmitFeedback({
        type: check.value.type,
        subject: check.value.subject,
        message: check.value.message,
        room_id: initialRoomId || undefined,
        item_code: check.value.item_code || undefined,
        reporter_name: check.value.reporter_name || undefined,
        reporter_contact: check.value.reporter_contact || undefined,
      });
      setSubmittedReport(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scanner-feedback-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <h2 id="scanner-feedback-title" className="text-base font-semibold text-slate-900">
              Report a problem or feedback
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedReport ? (
          <div className="p-6 space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900 space-y-1">
              <div className="font-semibold">Thank you! Your submission has been received.</div>
              <div className="text-xs text-emerald-800 font-mono">
                Reference ID: {submittedReport.id}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
              >
                {error}
              </div>
            )}

            <div
              role="group"
              aria-label="Report type"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setType('problem')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  type === 'problem'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Report a problem
              </button>
              <button
                type="button"
                onClick={() => setType('feedback')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  type === 'feedback'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Share feedback
              </button>
            </div>

            <div>
              <label
                htmlFor="scanner-fb-subject"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Subject
              </label>
              <input
                id="scanner-fb-subject"
                type="text"
                maxLength={120}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the issue or feedback"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div>
              <label
                htmlFor="scanner-fb-item"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Item ID (optional)
              </label>
              <input
                id="scanner-fb-item"
                type="text"
                maxLength={40}
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                placeholder="e.g. RM-1005"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="scanner-fb-message"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Details
              </label>
              <textarea
                id="scanner-fb-message"
                rows={3}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe what happened or what needs fixing..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="scanner-fb-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Your name (optional)
                </label>
                <input
                  id="scanner-fb-name"
                  type="text"
                  maxLength={80}
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="scanner-fb-contact"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Contact (optional)
                </label>
                <input
                  id="scanner-fb-contact"
                  type="text"
                  maxLength={120}
                  value={reporterContact}
                  onChange={(e) => setReporterContact(e.target.value)}
                  placeholder="Email or phone"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
