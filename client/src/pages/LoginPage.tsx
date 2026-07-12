import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, Eye, EyeOff, Sparkles, ShieldCheck } from 'lucide-react';
import { useAuth } from '../store/authContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setError(msg || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-white">
      
      {/* Left Panel: Feature Showcase */}
      <div className="lg:w-1/2 relative hidden lg:flex flex-col justify-between p-12 overflow-hidden bg-gradient-to-br from-[#5c374c] via-[#432943] to-[#181d39]">
        {/* Subtle glow orb */}
        <div className="absolute -bottom-40 -left-20 w-96 h-96 bg-[#2d4ec6]/40 blur-[100px] rounded-full pointer-events-none" />
        
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center backdrop-blur-sm">
            <span className="font-bold text-white text-sm">T</span>
          </div>
          <span className="font-semibold text-lg tracking-tight">TransitOps</span>
        </div>

        <div className="relative z-10 max-w-lg mt-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 backdrop-blur-sm mb-8 text-xs font-semibold tracking-wider text-[#e2c5d3]">
            <Sparkles className="w-3.5 h-3.5" />
            SMART FLEET OPERATIONS
          </div>
          
          <h1 className="text-5xl font-bold leading-tight mb-6">
            Run your fleet with clarity, control, and calm.
          </h1>
          
          <p className="text-[#d8c3d0] text-lg leading-relaxed mb-12 max-w-md">
            A unified operating system for dispatch, drivers, maintenance, fuel and finance — built for modern logistics teams that value speed and simplicity.
          </p>

          {/* Stats / Badges */}
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
              <p className="text-xl font-bold text-white mb-1">Live</p>
              <p className="text-[10px] uppercase tracking-widest text-[#d8c3d0] font-semibold">Dispatch</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
              <p className="text-xl font-bold text-white mb-1">↓ 30%</p>
              <p className="text-[10px] uppercase tracking-widest text-[#d8c3d0] font-semibold">Idle Time</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
              <p className="text-xl font-bold text-white mb-1">100%</p>
              <p className="text-[10px] uppercase tracking-widest text-[#d8c3d0] font-semibold">Tenant Isolation</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-[#a3909e] mt-20">
          <ShieldCheck className="w-4 h-4" />
          <span>Multi-tenant • RBAC • Audit-ready</span>
        </div>
      </div>

      {/* Right Panel: Login Form */}
      <div className="lg:w-1/2 flex-1 flex flex-col justify-center items-center bg-[#13151f] p-6 sm:p-12">
        <div className="w-full max-w-[400px]">
          
          <div className="mb-10">
            <p className="text-[#848b9f] text-[10px] uppercase tracking-widest font-bold mb-3">Welcome Back</p>
            <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">Sign in to your workspace</h2>
            <p className="text-sm text-[#848b9f]">
              New here? <Link to="/register" className="text-[#c2869d] hover:text-[#e4aabf] font-medium transition-colors">Create an organization</Link>
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#848b9f] uppercase tracking-wider mb-2">Email Address</label>
              <input
                id="email"
                type="email"
                className="w-full bg-[#181a25] border border-[#2a2d3c] rounded-xl px-4 py-3 text-white placeholder:text-[#555a6d] focus:outline-none focus:border-[#c2869d] focus:ring-1 focus:ring-[#c2869d] transition-colors"
                placeholder="you@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-xs font-semibold text-[#848b9f] uppercase tracking-wider">Password</label>
                <a href="#" className="text-xs text-[#848b9f] hover:text-white transition-colors">Forgot?</a>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  className="w-full bg-[#181a25] border border-[#2a2d3c] rounded-xl pl-4 pr-10 py-3 text-white placeholder:text-[#555a6d] focus:outline-none focus:border-[#c2869d] focus:ring-1 focus:ring-[#c2869d] transition-colors tracking-widest"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button type="button" onClick={() => setShowPw(s => !s)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-[#555a6d] hover:text-[#848b9f] transition-colors">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" id="login-btn" 
                    className="w-full bg-[#b88096] hover:bg-[#c98ca5] text-[#13151f] font-bold py-3 rounded-xl transition-all duration-200 mt-2 flex items-center justify-center gap-2" 
                    disabled={loading}>
              {loading ? <div className="w-5 h-5 border-2 border-[#13151f]/20 border-t-[#13151f] rounded-full animate-spin" /> : 'Sign in →'}
            </button>
          </form>

          {/* Demo Credentials */}
          <div className="mt-12 relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#2a2d3c]"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-[#13151f] text-[#848b9f] font-semibold uppercase tracking-widest">Try a Demo Role</span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {[
              { role: 'Fleet Manager', email: 'fleet@transitops.com' },
              { role: 'Driver', email: 'driver@transitops.com' },
              { role: 'Safety Officer', email: 'safety@transitops.com' },
              { role: 'Finance Analyst', email: 'finance@transitops.com' },
            ].map(({ role, email: e }) => (
              <button
                key={e}
                type="button"
                onClick={() => { setEmail(e); setPassword('password123'); }}
                className="text-left px-4 py-3 rounded-xl border border-[#2a2d3c] bg-[#181a25] hover:bg-[#1f2231] hover:border-[#383d50] transition-all group"
              >
                <p className="font-semibold text-white text-xs mb-0.5 group-hover:text-[#b88096] transition-colors">{role}</p>
                <p className="text-[10px] text-[#555a6d] truncate">{e}</p>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-[#555a6d] text-center mt-4">Universal password: <span className="font-mono text-[#848b9f]">password123</span></p>

        </div>
      </div>

    </div>
  );
}
