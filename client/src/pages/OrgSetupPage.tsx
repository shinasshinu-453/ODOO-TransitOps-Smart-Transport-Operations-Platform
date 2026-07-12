import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../store/authContext';
import { Zap } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export function OrgSetupPage() {
  const { registerOrg } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    orgName: '', slug: '', name: '', email: '', password: '', confirmPassword: '',
  });

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const autoSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) { setError('Passwords do not match'); return; }
    setLoading(true); setError('');
    try {
      await registerOrg({ orgName: form.orgName, slug: form.slug, name: form.name, email: form.email, password: form.password });
      nav('/');
    } catch (err: any) {
      const errorData = err?.response?.data?.error;
      if (typeof errorData === 'string') {
        setError(errorData);
      } else if (errorData && typeof errorData === 'object' && errorData.fieldErrors) {
        const firstField = Object.keys(errorData.fieldErrors)[0];
        const firstMsg = errorData.fieldErrors[firstField][0];
        setError(`${firstField}: ${firstMsg}`);
      } else {
        setError('Registration failed. Please check your inputs.');
      }
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        
        {/* Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center gap-2 mb-2">
            <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center shadow-sm">
              <Zap className="w-6 h-6 text-white fill-current" />
            </div>
            <span className="text-3xl font-extrabold text-gray-900 tracking-tight">TransitOps</span>
          </div>
          <p className="mt-2 text-sm text-gray-600">Create your organization account</p>
        </div>

        {/* Steps */}
        <div className="flex justify-center items-center gap-2">
          {[1, 2].map(s => (
            <div key={s} className="flex items-center gap-2">
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors",
                step >= s ? "bg-brand-600 text-white" : "bg-white text-gray-400 border-2 border-gray-200"
              )}>
                {s}
              </div>
              {s < 2 && (
                <div className={cn(
                  "w-10 h-1 transition-colors rounded-full",
                  step > s ? "bg-brand-600" : "bg-gray-200"
                )} />
              )}
            </div>
          ))}
        </div>

        <motion.div 
          layout
          className="bg-white py-8 px-4 shadow sm:rounded-2xl sm:px-10 border border-gray-200"
        >
          <form onSubmit={step === 1 ? (e) => { e.preventDefault(); if (!form.orgName || !form.slug) { setError('Fill all fields'); return; } setError(''); setStep(2); } : handleSubmit}>
            
            <AnimatePresence mode="wait">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="mb-6 p-4 rounded-xl bg-red-50 border border-red-100 text-sm text-red-600"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {step === 1 ? (
              <motion.div 
                key="step1"
                initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Organization Details</h2>
                  <p className="text-sm text-gray-500 mb-4">Set up your company workspace.</p>
                </div>
                
                <div>
                  <label className="label">Company Name</label>
                  <input className="input" required placeholder="Kochi Logistics Pvt. Ltd."
                    value={form.orgName} onChange={e => { set('orgName', e.target.value); set('slug', autoSlug(e.target.value)); }} />
                </div>
                
                <div>
                  <label className="label">URL Slug <span className="text-gray-400 font-normal">(unique identifier)</span></label>
                  <input className="input font-mono" required placeholder="kochi-logistics"
                    value={form.slug} onChange={e => set('slug', autoSlug(e.target.value))} />
                </div>

                <button type="submit" className="w-full btn-primary py-3">Next: Admin Account</button>
              </motion.div>
            ) : (
              <motion.div 
                key="step2"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Fleet Manager Account</h2>
                  <p className="text-sm text-gray-500 mb-4">This will be the primary admin for <strong className="text-gray-900">{form.orgName}</strong></p>
                </div>

                <div className="space-y-4">
                  {[
                    { key: 'name', label: 'Full Name', type: 'text', placeholder: 'Arjun Menon' },
                    { key: 'email', label: 'Work Email', type: 'email', placeholder: 'arjun@kochilogistics.com' },
                    { key: 'password', label: 'Password', type: 'password', placeholder: '••••••••' },
                    { key: 'confirmPassword', label: 'Confirm Password', type: 'password', placeholder: '••••••••' },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="label">{f.label}</label>
                      <input className="input" required type={f.type} placeholder={f.placeholder}
                        value={form[f.key as keyof typeof form]} onChange={e => set(f.key, e.target.value)} />
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 pt-2">
                  <button type="button" onClick={() => setStep(1)} className="btn-secondary w-1/3 py-3">Back</button>
                  <button type="submit" disabled={loading} className="btn-primary w-2/3 py-3">
                    {loading ? 'Creating...' : 'Create Organization'}
                  </button>
                </div>
              </motion.div>
            )}
          </form>
        </motion.div>

        <p className="text-center text-sm text-gray-500">
          Already have an account? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-500">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
