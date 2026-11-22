import React, { useState } from 'react';
import { X, Flag, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ReportReason } from '../types';
import { api } from '../services/api';

interface ReportModalProps {
  isOpen: boolean;
  videoId?: string;
  videoTitle?: string;
  channelHandle?: string;
  channelName?: string;
  targetType?: 'video' | 'channel';
  onClose: () => void;
  onReportSubmitted?: () => void;
}

const REPORT_REASONS: { label: ReportReason; description: string }[] = [
  { label: 'Spam', description: 'Misleading metadata, mass automated activity, or scam links' },
  { label: 'Impersonation', description: 'Pretending to be another creator, brand, or individual' },
  { label: 'Harassment', description: 'Hate speech, personal attacks, doxxing, or bullying' },
  { label: 'Copyright', description: 'Infringes intellectual property or broadcast rights' },
  { label: 'Scam', description: 'Fraudulent schemes, financial deception, or phishing' },
  { label: 'Non-consensual content', description: 'Depicts individuals without clear consent' },
  { label: 'Illegal content', description: 'Violates applicable regional laws or safety standards' },
  { label: 'Other', description: 'Other community guideline violations' },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  videoId,
  videoTitle,
  channelHandle,
  channelName,
  targetType = 'video',
  onClose,
  onReportSubmitted
}) => {
  const [reason, setReason] = useState<ReportReason>('Spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (targetType === 'channel' && channelHandle) {
        await api.reportChannel(channelHandle, reason, details);
      } else if (videoId) {
        await api.reportVideo(videoId, reason, details);
      } else {
        throw new Error('Target is missing for report');
      }

      setSubmitted(true);
      if (onReportSubmitted) onReportSubmitted();
      setTimeout(() => {
        setSubmitted(false);
        onClose();
      }, 1800);
    } catch (err: any) {
      setError(err.message || 'Failed to submit report');
      setSubmitting(false);
    }
  };

  const titleText = targetType === 'channel' ? 'Report Channel' : 'Report Video';
  const subtitleText = targetType === 'channel' ? (channelName || `@${channelHandle}`) : videoTitle;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white rounded-[24px] shadow-2xl border border-slate-100 overflow-hidden my-8">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-[#F04444] flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                {titleText}
              </h3>
              <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                {subtitleText}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {submitted ? (
          <div className="p-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="font-bold text-slate-900 text-base">Report Submitted</h4>
            <p className="text-xs text-slate-500">
              Thank you for keeping the CHENLLA community authentic and safe. Our moderation team has flagged this video for immediate review.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Select Reason
              </label>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r.label}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      reason === r.label
                        ? 'border-[#168BE8] bg-sky-50/60'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={r.label}
                      checked={reason === r.label}
                      onChange={() => setReason(r.label)}
                      className="mt-0.5 text-[#168BE8]"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-900">{r.label}</p>
                      <p className="text-[11px] text-slate-500">{r.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Additional Context (Optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Include timestamps or specific details that will assist our review team..."
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#168BE8] resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-full bg-[#F04444] hover:bg-[#db3131] text-white text-xs font-bold shadow-md shadow-rose-500/20 active:scale-95 transition-all"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
