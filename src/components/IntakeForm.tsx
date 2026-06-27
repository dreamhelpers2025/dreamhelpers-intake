import { useEffect, useMemo, useState } from 'react';
import type { IntakeFormState, Segment } from '../lib/types';
import { submitIntakeResponse, isConfigured } from '../lib/supabase';

function parseUrlParams(): { clientName: string; segment: Segment } {
  if (typeof window === 'undefined') return { clientName: '', segment: 'other' };
  const params = new URLSearchParams(window.location.search);
  const clientName = params.get('clientName') ?? '';
  const segRaw = (params.get('segment') ?? 'other').toLowerCase();
  const segment: Segment = (['vet', 'insurance', 'shopify', 'other'].includes(segRaw)
    ? segRaw
    : 'other') as Segment;
  return { clientName, segment };
}

const SEGMENT_LABEL: Record<Segment, string> = {
  vet: 'Veterinary clinic',
  insurance: 'Insurance agency',
  shopify: 'Shopify store',
  other: 'Other',
};

const REVENUE_BANDS = [
  'Under $25K',
  '$25K – $100K',
  '$100K – $250K',
  '$250K – $500K',
  '$500K – $1M',
  '$1M – $3M',
  '$3M – $5M',
  '$5M – $10M',
  '$10M+',
];

export default function IntakeForm() {
  const initial = useMemo(() => parseUrlParams(), []);
  const [state, setState] = useState<IntakeFormState>({
    segment: initial.segment,
    clientName: initial.clientName,
    businessName: initial.clientName, // pre-fill from URL
  });
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // If clientName/segment from URL ever changes (back/forward), keep state in sync
  useEffect(() => {
    setState(s => ({
      ...s,
      clientName: initial.clientName,
      segment: initial.segment,
      businessName: s.businessName || initial.clientName,
    }));
  }, [initial.clientName, initial.segment]);

  const set = <K extends keyof IntakeFormState>(key: K, value: IntakeFormState[K]) => {
    setState(prev => ({ ...prev, [key]: value }));
  };

  const setHours = (key: keyof NonNullable<IntakeFormState['hoursByCategory']>, value: string) => {
    setState(prev => ({
      ...prev,
      hoursByCategory: { ...(prev.hoursByCategory ?? defaultHours()), [key]: value },
    }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    if (!isConfigured) {
      setError("Submission isn't connected yet — Supabase credentials are not configured. Tell whoever sent you this link.");
      setSubmitting(false);
      return;
    }

    const payload = {
      ...state,
      submittedAt: new Date().toISOString(),
    };

    const result = await submitIntakeResponse(payload, files);
    if (!result.ok) {
      setError(`Submission failed: ${result.error}. Try again, or email dreamhelpers2025@gmail.com.`);
      setSubmitting(false);
      return;
    }

    // Redirect to thank-you. Astro's BASE_URL is exposed at build time.
    const base = (import.meta as any).env.BASE_URL ?? '/';
    window.location.href = `${base.replace(/\/$/, '')}/thank-you/`;
  };

  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <div className="pb-2">
        <h1 className="text-2xl font-semibold text-ink-50">Founder Hours Audit — Discovery Questionnaire</h1>
        <p className="text-sm text-ink-300 mt-2">
          This takes about 45 minutes if you fill it in one sitting, or you can spread it out across the sections.
          {state.clientName && <> Welcome, <span className="text-brand-accent">{state.clientName}</span>.</>}{' '}
          Segment detected: <span className="text-brand-accent">{SEGMENT_LABEL[state.segment]}</span>.
        </p>
        <p className="help mt-2">
          Answer in plain English. If you don't know an answer, write "don't know" and move on — we'll dig into it on the call.
        </p>
      </div>

      {!isConfigured && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-200 px-3 py-2 text-sm">
          <strong>Setup mode:</strong> Supabase credentials aren't set yet, so submissions won't save. The form is fully usable for testing the UI.
        </div>
      )}

      {/* SECTION A */}
      <section className="section">
        <header>
          <h2 className="section-header">A. About your business</h2>
        </header>
        <Field label="A1. Business name and your role" required>
          <input className="input" value={state.businessName ?? ''} onChange={e => set('businessName', e.target.value)} placeholder="e.g., Acme Veterinary Clinic — Dr. Smith, owner" />
        </Field>
        <Field label="A2. How long has the business been running?">
          <input className="input" value={state.yearsRunning ?? ''} onChange={e => set('yearsRunning', e.target.value)} />
        </Field>
        <Field label="A3. Approximate annual revenue band" required>
          <select className="input" value={state.revenueBand ?? ''} onChange={e => set('revenueBand', e.target.value)}>
            <option value="">Choose one…</option>
            {REVENUE_BANDS.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </Field>
        <Field label="A4. How many employees / contractors?">
          <input className="input" value={state.employees ?? ''} onChange={e => set('employees', e.target.value)} placeholder="e.g., 2 full-time + 1 VA" />
        </Field>
        <Field label="A5. Who is the buyer for this audit?">
          <input className="input" value={state.buyer ?? ''} onChange={e => set('buyer', e.target.value)} placeholder="You? A partner? A board?" />
        </Field>
        <Field label="A6. One-sentence description of what your business does">
          <textarea className="input min-h-[60px]" value={state.description ?? ''} onChange={e => set('description', e.target.value)} />
        </Field>
      </section>

      {/* SECTION B */}
      <section className="section">
        <header>
          <h2 className="section-header">B. Your operations today</h2>
        </header>
        <Field label="B1. Best estimate of weekly hours by category" help="Total doesn't need to add to a clean number. Approximate.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <HourField label="Customer-facing" value={state.hoursByCategory?.customerFacing} onChange={v => setHours('customerFacing', v)} />
            <HourField label="Service delivery" value={state.hoursByCategory?.serviceDelivery} onChange={v => setHours('serviceDelivery', v)} />
            <HourField label="Operations (scheduling, invoicing, admin)" value={state.hoursByCategory?.operations} onChange={v => setHours('operations', v)} />
            <HourField label="Marketing / outreach" value={state.hoursByCategory?.marketing} onChange={v => setHours('marketing', v)} />
            <HourField label="Finance / bookkeeping" value={state.hoursByCategory?.finance} onChange={v => setHours('finance', v)} />
            <HourField label="Strategy / planning" value={state.hoursByCategory?.strategy} onChange={v => setHours('strategy', v)} />
            <HourField label="Other" value={state.hoursByCategory?.other} onChange={v => setHours('other', v)} />
          </div>
        </Field>
        <Field label="B2. The single workflow that eats the most of your time" help="Describe it in 2–3 sentences. Example: 'Responding to where-is-my-order emails — ~5 hours/week.'">
          <textarea className="input min-h-[80px]" value={state.workflowEatingMostTime ?? ''} onChange={e => set('workflowEatingMostTime', e.target.value)} />
        </Field>
        <Field label="B3. The one operational thing you keep meaning to fix but haven't">
          <textarea className="input min-h-[60px]" value={state.thingMeaningToFix ?? ''} onChange={e => set('thingMeaningToFix', e.target.value)} />
        </Field>
        <Field label="B4. What hours do you typically work?">
          <input className="input" value={state.workingHours ?? ''} onChange={e => set('workingHours', e.target.value)} placeholder="e.g., 7am – 6pm weekdays, occasional weekends" />
        </Field>
      </section>

      {/* SECTION C — Tool stack (universal + segment variant) */}
      <section className="section">
        <header>
          <h2 className="section-header">C. Your tool stack</h2>
          <p className="section-sub">Name the specific product. "Don't have one" or "don't know" is fine.</p>
        </header>
        <Field label="C1. Website"><input className="input" value={state.website ?? ''} onChange={e => set('website', e.target.value)} placeholder="Squarespace, Shopify, WordPress, custom…" /></Field>
        <Field label="C2. Payment processor"><input className="input" value={state.paymentProcessor ?? ''} onChange={e => set('paymentProcessor', e.target.value)} placeholder="Stripe, Square, PayPal, manual invoice…" /></Field>
        <Field label="C3. Email tool"><input className="input" value={state.emailTool ?? ''} onChange={e => set('emailTool', e.target.value)} placeholder="Gmail, Outlook, Klaviyo, Mailchimp…" /></Field>
        <Field label="C4. Customer / member tracking"><input className="input" value={state.customerTracking ?? ''} onChange={e => set('customerTracking', e.target.value)} placeholder="HubSpot, Notion, Airtable, none…" /></Field>
        <Field label="C5. Other monthly software (with approximate cost)"><textarea className="input min-h-[60px]" value={state.monthlySoftware ?? ''} onChange={e => set('monthlySoftware', e.target.value)} placeholder="Triple Whale $200, Klaviyo $60, Acuity $30…" /></Field>
        <Field label="C6. Any software you hate? Why?"><textarea className="input min-h-[60px]" value={state.hatedTools ?? ''} onChange={e => set('hatedTools', e.target.value)} /></Field>

        {state.segment === 'vet' && (
          <div className="border-l-2 border-brand-accent/40 pl-4 space-y-4">
            <p className="text-xs uppercase tracking-wider text-brand-accent font-semibold">Veterinary clinic specifics</p>
            <Field label="What PIMS do you use?"><input className="input" value={state.vetPims ?? ''} onChange={e => set('vetPims', e.target.value)} placeholder="ezyVet, Shepherd, AVImark Cloud, Provet…" /></Field>
            <Field label="Do you have a practice manager / office manager as a distinct role? Who fills it?"><textarea className="input min-h-[60px]" value={state.vetPracticeManager ?? ''} onChange={e => set('vetPracticeManager', e.target.value)} /></Field>
            <Field label="Are you a member of VMG, IVPA, or another peer network?"><input className="input" value={state.vetAssociation ?? ''} onChange={e => set('vetAssociation', e.target.value)} /></Field>
            <Field label="Has any PE-backed consolidator (VCA, Ethos, Mars, etc.) contacted you in the last 12 months?"><textarea className="input min-h-[60px]" value={state.vetPeContact ?? ''} onChange={e => set('vetPeContact', e.target.value)} placeholder="Yes / No / Doesn't matter — context is fine" /></Field>
          </div>
        )}
        {state.segment === 'insurance' && (
          <div className="border-l-2 border-brand-accent/40 pl-4 space-y-4">
            <p className="text-xs uppercase tracking-wider text-brand-accent font-semibold">Insurance agency specifics</p>
            <Field label="What AMS do you use?"><input className="input" value={state.insAms ?? ''} onChange={e => set('insAms', e.target.value)} placeholder="Applied Epic, AMS360, EZLynx, HawkSoft, NowCerts, Veruna…" /></Field>
            <Field label="Are you part of Big I, IIABA, or a state association?"><input className="input" value={state.insAssociation ?? ''} onChange={e => set('insAssociation', e.target.value)} /></Field>
            <Field label="How many carriers do you represent? Any MGAs?"><textarea className="input min-h-[60px]" value={state.insCarriers ?? ''} onChange={e => set('insCarriers', e.target.value)} /></Field>
            <Field label="Has an aggregator (Smart Choice, Renaissance, Iroquois…) approached you about joining or selling?"><textarea className="input min-h-[60px]" value={state.insAggregator ?? ''} onChange={e => set('insAggregator', e.target.value)} /></Field>
          </div>
        )}
        {state.segment === 'shopify' && (
          <div className="border-l-2 border-brand-accent/40 pl-4 space-y-4">
            <p className="text-xs uppercase tracking-wider text-brand-accent font-semibold">Shopify specifics</p>
            <Field label="Standard Shopify or Plus? What plan / monthly cost?"><input className="input" value={state.shopPlan ?? ''} onChange={e => set('shopPlan', e.target.value)} /></Field>
            <Field label="Are you actively using Shopify Sidekick? For what?"><textarea className="input min-h-[60px]" value={state.shopSidekick ?? ''} onChange={e => set('shopSidekick', e.target.value)} /></Field>
            <Field label="Klaviyo — monthly cost? Last time flows were updated?"><textarea className="input min-h-[60px]" value={state.shopKlaviyo ?? ''} onChange={e => set('shopKlaviyo', e.target.value)} /></Field>
            <Field label="What helpdesk do you use?"><input className="input" value={state.shopHelpdesk ?? ''} onChange={e => set('shopHelpdesk', e.target.value)} placeholder="Gorgias, Help Scout, Zendesk, Gmail…" /></Field>
            <Field label="Are you using Claude for Small Business?"><input className="input" value={state.shopCfsb ?? ''} onChange={e => set('shopCfsb', e.target.value)} /></Field>
            <Field label="Do you have a VA? Where based? Hours? What do they handle?"><textarea className="input min-h-[60px]" value={state.shopVa ?? ''} onChange={e => set('shopVa', e.target.value)} /></Field>
          </div>
        )}
      </section>

      {/* SECTION D — Touch points */}
      <section className="section">
        <header>
          <h2 className="section-header">D. Customer / member touch points</h2>
        </header>
        <Field label="D1. How many customers / members / patients do you have today?"><input className="input" value={state.customerCount ?? ''} onChange={e => set('customerCount', e.target.value)} /></Field>
        <Field label="D2. Top 3 reasons they reach out to you"><textarea className="input min-h-[80px]" value={state.topReachReasons ?? ''} onChange={e => set('topReachReasons', e.target.value)} placeholder="1. … 2. … 3. …" /></Field>
        <Field label="D3. How do they reach out?" help="Approximate percentages by channel"><textarea className="input min-h-[60px]" value={state.channelMix ?? ''} onChange={e => set('channelMix', e.target.value)} placeholder="60% email, 25% phone, 15% contact form…" /></Field>
        <Field label="D4. Average first-response time today, honestly"><input className="input" value={state.responseTime ?? ''} onChange={e => set('responseTime', e.target.value)} /></Field>
        <Field label="D5. How much customer service do YOU personally handle vs. delegated?"><textarea className="input min-h-[60px]" value={state.delegationLevel ?? ''} onChange={e => set('delegationLevel', e.target.value)} /></Field>

        {state.segment === 'vet' && (
          <div className="border-l-2 border-brand-accent/40 pl-4 space-y-4">
            <p className="text-xs uppercase tracking-wider text-brand-accent font-semibold">Veterinary specifics</p>
            <Field label="Average number of appointments per week"><input className="input" value={state.vetAppointments ?? ''} onChange={e => set('vetAppointments', e.target.value)} /></Field>
            <Field label="What percentage of inbound calls do you currently miss or send to voicemail?"><input className="input" value={state.vetMissedCalls ?? ''} onChange={e => set('vetMissedCalls', e.target.value)} /></Field>
          </div>
        )}
        {state.segment === 'insurance' && (
          <div className="border-l-2 border-brand-accent/40 pl-4 space-y-4">
            <p className="text-xs uppercase tracking-wider text-brand-accent font-semibold">Insurance specifics</p>
            <Field label="Average number of renewals processed per month"><input className="input" value={state.insRenewals ?? ''} onChange={e => set('insRenewals', e.target.value)} /></Field>
            <Field label="Certificate request volume per month — who handles it?"><textarea className="input min-h-[60px]" value={state.insCertificates ?? ''} onChange={e => set('insCertificates', e.target.value)} /></Field>
            <Field label="How do you currently track x-dates?"><textarea className="input min-h-[60px]" value={state.insXdates ?? ''} onChange={e => set('insXdates', e.target.value)} /></Field>
          </div>
        )}
        {state.segment === 'shopify' && (
          <div className="border-l-2 border-brand-accent/40 pl-4 space-y-4">
            <p className="text-xs uppercase tracking-wider text-brand-accent font-semibold">Shopify specifics</p>
            <Field label="Average orders per month + average order value"><input className="input" value={state.shopOrders ?? ''} onChange={e => set('shopOrders', e.target.value)} /></Field>
            <Field label="Refund / return rate"><input className="input" value={state.shopRefundRate ?? ''} onChange={e => set('shopRefundRate', e.target.value)} /></Field>
            <Field label="Subscription / repeat customer percentage"><input className="input" value={state.shopRepeatRate ?? ''} onChange={e => set('shopRepeatRate', e.target.value)} /></Field>
          </div>
        )}
      </section>

      {/* SECTION E */}
      <section className="section">
        <header>
          <h2 className="section-header">E. Money flow</h2>
        </header>
        <Field label="E1. Revenue mix" help="Rough percentages across categories"><textarea className="input min-h-[80px]" value={state.revenueMix ?? ''} onChange={e => set('revenueMix', e.target.value)} placeholder="60% workshops, 25% memberships, 10% products, 5% other" /></Field>
        <Field label="E2. Where do you have unpaid invoices, dormant subscribers, or pricing you suspect is too low?"><textarea className="input min-h-[80px]" value={state.unpaidOrUnderpriced ?? ''} onChange={e => set('unpaidOrUnderpriced', e.target.value)} /></Field>
        <Field label="E3. Most recent revenue month? Best month ever?"><input className="input" value={state.recentBestMonths ?? ''} onChange={e => set('recentBestMonths', e.target.value)} /></Field>
        <Field label="E4. What single workflow change would have the biggest revenue impact, in your gut?"><textarea className="input min-h-[80px]" value={state.biggestRevenueLever ?? ''} onChange={e => set('biggestRevenueLever', e.target.value)} /></Field>
      </section>

      {/* SECTION F */}
      <section className="section">
        <header>
          <h2 className="section-header">F. AI / automation today</h2>
        </header>
        <Field label="F1. Are you already using any AI tools? For what?"><textarea className="input min-h-[60px]" value={state.aiToolsUsed ?? ''} onChange={e => set('aiToolsUsed', e.target.value)} placeholder="ChatGPT, Claude, Sidekick, CFSB, Intuit Assist…" /></Field>
        <Field label="F2. What's already automated in your operation?"><textarea className="input min-h-[60px]" value={state.alreadyAutomated ?? ''} onChange={e => set('alreadyAutomated', e.target.value)} placeholder="Auto-reply emails, recurring invoices, scheduled posts…" /></Field>
        <Field label="F3. The first thing you'd want automated if it were free and trivial"><textarea className="input min-h-[60px]" value={state.firstThingToAutomate ?? ''} onChange={e => set('firstThingToAutomate', e.target.value)} /></Field>
        <Field label="F4. Something you would NEVER let AI touch"><textarea className="input min-h-[60px]" value={state.neverLetAi ?? ''} onChange={e => set('neverLetAi', e.target.value)} help="We respect this." /></Field>
      </section>

      {/* SECTION G */}
      <section className="section">
        <header>
          <h2 className="section-header">G. Constraints and context</h2>
        </header>
        <Field label="G1. Are you regulated? Briefly describe."><textarea className="input min-h-[60px]" value={state.regulated ?? ''} onChange={e => set('regulated', e.target.value)} placeholder="HIPAA, ABA, SEC, state DOI, TTB…" /></Field>
        <Field label="G2. Budget reality for new tools or services in the next 90 days"><textarea className="input min-h-[60px]" value={state.budgetReality ?? ''} onChange={e => set('budgetReality', e.target.value)} /></Field>
        <Field label="G3. Considering selling the business in 3–5 years?" help="Not a sales question — affects what we prioritize."><textarea className="input min-h-[60px]" value={state.exitPlanning ?? ''} onChange={e => set('exitPlanning', e.target.value)} /></Field>
        <Field label="G4. What does success look like from this audit, in your words?"><textarea className="input min-h-[80px]" value={state.successDefinition ?? ''} onChange={e => set('successDefinition', e.target.value)} /></Field>
      </section>

      {/* SECTION H — only for 'other' */}
      {state.segment === 'other' && (
        <section className="section">
          <header>
            <h2 className="section-header">H. Anything else</h2>
            <p className="section-sub">Optional. Add custom notes specific to your business model that didn't fit the questions above.</p>
          </header>
          <Field label="Notes"><textarea className="input min-h-[100px]" value={state.otherCustomNotes ?? ''} onChange={e => set('otherCustomNotes', e.target.value)} /></Field>
        </section>
      )}

      {/* FILE UPLOAD */}
      <section className="section">
        <header>
          <h2 className="section-header">Optional — upload supporting docs</h2>
          <p className="section-sub">Rate sheets, paper-based workflows, current SOPs, anything that helps us understand your operation. We'll request the formal data exports after the discovery call.</p>
        </header>
        <input
          type="file"
          multiple
          onChange={e => setFiles(Array.from(e.target.files ?? []))}
          className="block w-full text-sm text-ink-300 file:mr-3 file:rounded-md file:border-0 file:bg-brand-accent file:text-ink-950 file:px-3 file:py-2 file:cursor-pointer hover:file:bg-brand-accent2"
        />
        {files.length > 0 && (
          <ul className="text-xs text-ink-400 mt-2 space-y-0.5">
            {files.map((f, i) => <li key={i}>· {f.name} ({Math.round(f.size / 1024)} KB)</li>)}
          </ul>
        )}
      </section>

      {/* SUBMIT */}
      <div className="pt-6 pb-12">
        {error && (
          <div className="mb-4 rounded-md border border-rose-500/40 bg-rose-500/10 text-rose-200 px-3 py-2 text-sm">
            {error}
          </div>
        )}
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit audit intake'}
        </button>
        <p className="help mt-3">
          You'll get a confirmation email + a shared folder link within a few minutes.
        </p>
      </div>
    </form>
  );
}

function Field({ label, required, help, children }: { label: string; required?: boolean; help?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}{required && <span className="req">*</span>}</label>
      {children}
      {help && <p className="help">{help}</p>}
    </div>
  );
}

function HourField({ label, value, onChange }: { label: string; value: string | undefined; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs text-ink-400">{label}</span>
      <input type="number" min="0" max="80" step="0.5" className="input mt-1" value={value ?? ''} onChange={e => onChange(e.target.value)} placeholder="hrs/wk" />
    </label>
  );
}

function defaultHours(): NonNullable<IntakeFormState['hoursByCategory']> {
  return { customerFacing: '', serviceDelivery: '', operations: '', marketing: '', finance: '', strategy: '', other: '' };
}
