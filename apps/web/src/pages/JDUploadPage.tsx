import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UploadCloud, CheckCircle2 } from 'lucide-react';
import { useCreateJD } from '@/features/jd/useJD';
import { PageHeader } from '@/components/PageHeader';
import { BackLink } from '@/components/BackLink';
import { Alert } from '@/components/Alert';
import { toApiError } from '@/lib/api';

type Mode = 'file' | 'paste';

const ACCEPT = '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain';

export function JDUploadPage() {
  const navigate = useNavigate();
  const create = useCreateJD();

  const [mode, setMode] = useState<Mode>('file');
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [dailyHours, setDailyHours] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const apiErr = create.isError ? toApiError(create.error) : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (mode === 'file' && !file) {
      setLocalError('Choose a PDF, DOCX, or text file to upload.');
      return;
    }
    if (mode === 'paste' && rawText.trim().length < 30) {
      setLocalError('Paste the full job description (at least a few sentences).');
      return;
    }

    const jd = await create.mutateAsync({
      file: mode === 'file' ? file : null,
      rawText: mode === 'paste' ? rawText.trim() : undefined,
      title: title.trim() || undefined,
      company: company.trim() || undefined,
      interviewDate: interviewDate || undefined,
      dailyHours: dailyHours ? Number(dailyHours) : undefined,
    });
    navigate(`/jd/${jd.id}`);
  }

  function pickFile(f: File | null) {
    setFile(f);
    setLocalError(null);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        kicker="New analysis"
        icon={UploadCloud}
        title="New job description"
        subtitle="Upload a file or paste the text. Your data stays private to your account."
        back={<BackLink to="/jd" label="Back to job descriptions" />}
      />

      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.05 }}
        className="card space-y-5"
      >
        {/* Mode toggle */}
        <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.03] p-1 backdrop-blur-md">
          {(['file', 'paste'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`relative rounded-md px-4 py-1.5 text-sm font-medium transition ${
                mode === m ? 'text-ink-950' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode === m ? (
                <motion.span layoutId="jd-mode-pill" className="absolute inset-0 -z-10 rounded-md bg-brand-gradient" />
              ) : null}
              {m === 'file' ? 'Upload file' : 'Paste text'}
            </button>
          ))}
        </div>

        {mode === 'file' ? (
          <div>
            <span className="label">Job description file</span>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                pickFile(e.dataTransfer.files?.[0] ?? null);
              }}
              className={`flex w-full flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-10 text-center transition-colors ${
                dragOver ? 'border-brand-400 bg-brand-500/5' : 'border-white/15 hover:border-brand-400/50'
              }`}
            >
              {file ? (
                <>
                  <CheckCircle2 className="h-9 w-9 text-emerald-400" strokeWidth={1.75} />
                  <span className="text-sm text-slate-200">
                    {file.name}{' '}
                    <span className="text-slate-500">({Math.max(1, Math.round(file.size / 1024))} KB)</span>
                  </span>
                  <span className="text-xs text-slate-500">Click to choose a different file</span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-9 w-9 text-brand-400" strokeWidth={1.75} />
                  <span className="text-sm text-slate-300">Click to browse or drag a file here</span>
                  <span className="text-xs text-slate-500">PDF, DOCX, or text — up to 5 MB</span>
                </>
              )}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
          </div>
        ) : (
          <div>
            <label htmlFor="rawText" className="label">
              Job description text
            </label>
            <textarea
              id="rawText"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={10}
              placeholder="Paste the full job description here…"
              className="input resize-y"
            />
            <p className="mt-1 text-xs text-slate-500">{rawText.trim().length} characters</p>
          </div>
        )}

        {/* Optional metadata */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="title" className="label">
              Role title <span className="text-slate-500">(optional)</span>
            </label>
            <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Senior Frontend Engineer" />
          </div>
          <div>
            <label htmlFor="company" className="label">
              Company <span className="text-slate-500">(optional)</span>
            </label>
            <input id="company" value={company} onChange={(e) => setCompany(e.target.value)} className="input" placeholder="Acme Inc." />
          </div>
          <div>
            <label htmlFor="interviewDate" className="label">
              Interview date <span className="text-slate-500">(optional)</span>
            </label>
            <input id="interviewDate" type="date" value={interviewDate} onChange={(e) => setInterviewDate(e.target.value)} className="input" />
          </div>
          <div>
            <label htmlFor="dailyHours" className="label">
              Hours / day <span className="text-slate-500">(optional)</span>
            </label>
            <input id="dailyHours" type="number" min="0.5" max="24" step="0.5" value={dailyHours} onChange={(e) => setDailyHours(e.target.value)} className="input" placeholder="2" />
          </div>
        </div>

        {localError ? <Alert variant="error">{localError}</Alert> : null}
        {apiErr ? (
          <Alert variant="error">
            <span className="font-mono text-xs opacity-80">[{apiErr.code}]</span> {apiErr.message}
          </Alert>
        ) : null}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button type="button" onClick={() => navigate('/jd')} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" disabled={create.isPending} className="btn-primary min-w-36">
            {create.isPending ? 'Saving…' : 'Save & continue'}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
