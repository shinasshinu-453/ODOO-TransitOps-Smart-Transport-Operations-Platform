import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../store/authContext';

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
        // Extract the first Zod field error
        const firstField = Object.keys(errorData.fieldErrors)[0];
        const firstMsg = errorData.fieldErrors[firstField][0];
        setError(`${firstField}: ${firstMsg}`);
      } else {
        setError('Registration failed. Please check your inputs.');
      }
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)' }}>
      <div style={{ width: '100%', maxWidth: 520, padding: '0 24px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{ width: 48, height: 48, background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>🚛</div>
            <span style={{ fontSize: 28, fontWeight: 800, background: 'linear-gradient(135deg, #60a5fa, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>TransitOps</span>
          </div>
          <p style={{ color: '#94a3b8', fontSize: 15 }}>Create your organization account</p>
        </div>

        {/* Step indicators */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 32 }}>
          {[1, 2].map(s => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, background: step >= s ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : '#1e293b', color: step >= s ? '#fff' : '#64748b', border: `2px solid ${step >= s ? '#3b82f6' : '#334155'}` }}>{s}</div>
              {s < 2 && <div style={{ width: 40, height: 2, background: step > s ? '#3b82f6' : '#334155' }} />}
            </div>
          ))}
        </div>

        <form onSubmit={step === 1 ? (e) => { e.preventDefault(); if (!form.orgName || !form.slug) { setError('Fill all fields'); return; } setError(''); setStep(2); } : handleSubmit}
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20, padding: 36, backdropFilter: 'blur(20px)' }}>

          {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', padding: '12px 16px', borderRadius: 10, marginBottom: 20, fontSize: 14 }}>{error}</div>}

          {step === 1 ? (
            <>
              <h2 style={{ color: '#f1f5f9', fontSize: 20, fontWeight: 700, marginBottom: 24 }}>Organization Details</h2>
              <div style={{ marginBottom: 20 }}>
                <label style={{ color: '#94a3b8', fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>Company Name</label>
                <input value={form.orgName} onChange={e => { set('orgName', e.target.value); set('slug', autoSlug(e.target.value)); }}
                  placeholder="Kochi Logistics Pvt. Ltd." required
                  style={{ width: '100%', padding: '12px 16px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#f1f5f9', fontSize: 15, boxSizing: 'border-box', outline: 'none' }} />
              </div>
              <div style={{ marginBottom: 28 }}>
                <label style={{ color: '#94a3b8', fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>URL Slug <span style={{ color: '#64748b', fontWeight: 400 }}>(unique identifier)</span></label>
                <input value={form.slug} onChange={e => set('slug', autoSlug(e.target.value))}
                  placeholder="kochi-logistics" required
                  style={{ width: '100%', padding: '12px 16px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#f1f5f9', fontSize: 15, boxSizing: 'border-box', outline: 'none', fontFamily: 'monospace' }} />
                <p style={{ color: '#475569', fontSize: 12, marginTop: 6 }}>Only lowercase letters, numbers, hyphens</p>
              </div>
              <button type="submit" style={{ width: '100%', padding: '14px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', border: 'none', borderRadius: 10, color: '#fff', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>
                Next: Admin Account →
              </button>
            </>
          ) : (
            <>
              <h2 style={{ color: '#f1f5f9', fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Fleet Manager Account</h2>
              <p style={{ color: '#64748b', fontSize: 14, marginBottom: 24 }}>This will be the primary admin for <strong style={{ color: '#94a3b8' }}>{form.orgName}</strong></p>
              {[
                { key: 'name', label: 'Full Name', placeholder: 'Arjun Menon', type: 'text' },
                { key: 'email', label: 'Work Email', placeholder: 'arjun@kochilogistics.com', type: 'email' },
                { key: 'password', label: 'Password', placeholder: '••••••••', type: 'password' },
                { key: 'confirmPassword', label: 'Confirm Password', placeholder: '••••••••', type: 'password' },
              ].map(f => (
                <div key={f.key} style={{ marginBottom: 20 }}>
                  <label style={{ color: '#94a3b8', fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 8 }}>{f.label}</label>
                  <input value={form[f.key as keyof typeof form]} onChange={e => set(f.key, e.target.value)}
                    type={f.type} placeholder={f.placeholder} required
                    style={{ width: '100%', padding: '12px 16px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#f1f5f9', fontSize: 15, boxSizing: 'border-box', outline: 'none' }} />
                </div>
              ))}
              <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
                <button type="button" onClick={() => setStep(1)} style={{ flex: 1, padding: '14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#94a3b8', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>← Back</button>
                <button type="submit" disabled={loading} style={{ flex: 2, padding: '14px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', border: 'none', borderRadius: 10, color: '#fff', fontSize: 16, fontWeight: 700, cursor: 'pointer', opacity: loading ? 0.7 : 1 }}>
                  {loading ? 'Creating...' : '🚀 Create Organization'}
                </button>
              </div>
            </>
          )}
        </form>

        <p style={{ textAlign: 'center', color: '#475569', fontSize: 14, marginTop: 24 }}>
          Already have an account? <Link to="/login" style={{ color: '#60a5fa', textDecoration: 'none', fontWeight: 600 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
