import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useParams } from 'react-router-dom';

const INFO_CONTENT = {
  about: {
    title: 'About StudyBridge',
    subtitle: 'Bridge the Gap. Share the Knowledge.',
    paragraphs: [
      'StudyBridge is an academic resource exchange built to help college students discover reliable, module-organized lecture notes, solved assignments, and university question papers.',
      'Unlike unmoderated shared drives, every resource uploaded to StudyBridge goes through an administrative verification gate. Students can inspect PDFs before downloading, bookmark key modules, rate note quality, and flag errors or duplicates.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How StudyBridge handles student profiles and uploaded documents.',
    paragraphs: [
      'StudyBridge stores only the profile details you provide (name, academic department, semester, college, and optional bio) to attribute contributions and tailor your study workspace.',
      'Email addresses and private account statuses are protected on our servers and are never sold or shared with third-party advertisers. Administrators access account directories solely to verify resources and uphold academic guidelines.',
    ],
  },
  terms: {
    title: 'Terms of Academic Use',
    subtitle: 'Community standards for sharing study materials.',
    paragraphs: [
      'By uploading a PDF to StudyBridge, you confirm that the material is your original class notes, openly permitted campus coursework, or authorized study material that does not infringe third-party textbook copyrights.',
      'Moderators reserve the right to reject or remove duplicate, illegible, misleading, or policy-violating uploads. Repeated submission of spam or non-academic files may result in account suspension.',
    ],
  },
  contact: {
    title: 'Contact StudyBridge',
    subtitle: 'Questions about department indexing, verification, or account access.',
    paragraphs: [
      'Use the form below to reach the StudyBridge academic moderation team regarding missing subjects, verification appeals, or campus partnerships.',
    ],
  },
} as const;

export function InfoPage() {
  const { slug } = useParams<{ slug: string }>();
  const key = (slug && slug in INFO_CONTENT ? slug : 'about') as keyof typeof INFO_CONTENT;
  const content = INFO_CONTENT[key];

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <p className="text-xs font-semibold text-sky-700">StudyBridge Academic Portal</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
          {content.title}
        </h1>
        <p className="mt-2 text-base text-slate-600">{content.subtitle}</p>

        <div className="mt-6 space-y-4 border-t border-slate-100 pt-6 text-sm leading-relaxed text-slate-700">
          {content.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        {key === 'contact' && (
          <form onSubmit={handleSubmit} className="mt-8 space-y-4 border-t border-slate-100 pt-6">
            {sent && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Your inquiry has been logged for the academic moderation team.</span>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700">
                  Your Name
                </label>
                <input
                  id="contact-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="contact-msg" className="block text-xs font-medium text-slate-700">
                Message
              </label>
              <textarea
                id="contact-msg"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Send Message
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
