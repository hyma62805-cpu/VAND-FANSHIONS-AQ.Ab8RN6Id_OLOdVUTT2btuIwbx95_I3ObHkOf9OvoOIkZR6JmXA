import React, { useState } from 'react';
import { Mail, Lock, User as UserIcon, Keyboard, AlertCircle, Sparkles, LogIn, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { loginWithEmail, signUpWithEmail, loginWithGoogle } from '../firebase';

interface LoginScreenProps {
  onSuccess: (user: any, avatarColor: string) => void;
}

const AVATAR_COLORS = [
  { name: 'Mint Neon', class: 'bg-emerald-500 text-slate-950', hex: '#10b981' },
  { name: 'Electric Cyan', class: 'bg-cyan-500 text-slate-950', hex: '#06b6d4' },
  { name: 'Ultra Indigo', class: 'bg-indigo-500 text-white', hex: '#6366f1' },
  { name: 'Cyber Violet', class: 'bg-violet-500 text-white', hex: '#8b5cf6' },
  { name: 'Hot Crimson', class: 'bg-rose-500 text-white', hex: '#f43f5e' },
  { name: 'Amber Glow', class: 'bg-amber-500 text-slate-950', hex: '#f59e0b' },
];

export default function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedColor, setSelectedColor] = useState(AVATAR_COLORS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please fill in all credentials.');
      return;
    }
    if (isSignUp && !displayName.trim()) {
      setError('Please provide an alias / display name.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        const user = await signUpWithEmail(email, password, displayName);
        onSuccess(user, selectedColor.hex);
      } else {
        const user = await loginWithEmail(email, password);
        // For existing users, let's pick a random or sticky matching color, 
        // they can also customize this once logged in!
        const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)].hex;
        onSuccess(user, randomColor);
      }
    } catch (err: any) {
      console.error(err);
      let clientMsg = 'Authentication failed. Please verify credentials.';
      if (err.code === 'auth/email-already-in-use') {
        clientMsg = 'This email address is already in use by another workspace profile.';
      } else if (err.code === 'auth/weak-password') {
        clientMsg = 'Password strength inadequate. Must be at least 6 characters.';
      } else if (err.code === 'auth/invalid-email') {
        clientMsg = 'Incorrect or malformed email address.';
      } else if (err.code === 'auth/invalid-credential') {
        clientMsg = 'Incorrect workstation credentials provided.';
      } else if (err.message) {
        clientMsg = err.message;
      }
      setError(clientMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const user = await loginWithGoogle();
      const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)].hex;
      onSuccess(user, randomColor);
    } catch (errClassName: any) {
      console.error(errClassName);
      setError(errClassName.message || 'Google Auth flow interrupted.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login-container" className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Dynamic Grid Background Accent */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-60"></div>
      
      {/* Decorative Radial Orb */}
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none"></div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-950/40 border border-indigo-500/20 rounded-full text-indigo-400 text-xs font-mono tracking-widest uppercase mb-4">
            <Sparkles size={12} className="text-indigo-400" />
            <span>Workspace Node 1.0</span>
          </div>
          <h1 className="text-4xl font-extrabold text-white tracking-tight sm:text-5xl">
            Core<span className="text-indigo-400 font-medium">Chat</span>
          </h1>
          <p className="mt-2 text-sm text-slate-400 font-sans">
            Real-time collaboration, live presence & Gemini terminal integration.
          </p>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 backdrop-blur-md rounded-2xl p-6 shadow-2xl relative">
          
          {/* Sign In vs Sign Up Tabs */}
          <div className="flex border-b border-slate-800 mb-6">
            <button
              id="tab-login"
              type="button"
              onClick={() => { setIsSignUp(false); setError(null); }}
              className={`flex-1 pb-3 text-sm font-semibold tracking-wide border-b-2 transition-all ${
                !isSignUp
                  ? 'text-indigo-400 border-indigo-400 font-bold'
                  : 'text-slate-400 border-transparent hover:text-slate-300'
              }`}
            >
              Sign In
            </button>
            <button
              id="tab-register"
              type="button"
              onClick={() => { setIsSignUp(true); setError(null); }}
              className={`flex-1 pb-3 text-sm font-semibold tracking-wide border-b-2 transition-all ${
                isSignUp
                  ? 'text-indigo-400 border-indigo-400 font-bold'
                  : 'text-slate-400 border-transparent hover:text-slate-300'
              }`}
            >
              Register Alias
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.form
              key={isSignUp ? 'signup' : 'login'}
              initial={{ opacity: 0, x: isSignUp ? 10 : -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isSignUp ? -10 : 10 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg p-3 flex gap-2 text-rose-400 text-xs items-start">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {isSignUp && (
                <div>
                  <label className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-1.5 font-mono">
                    Workstation Alias
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                    <input
                      id="input-displayname"
                      type="text"
                      required
                      placeholder="e.g. Neil_Arm"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-lg text-white text-sm placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-1.5 font-mono">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                  <input
                    id="input-email"
                    type="email"
                    required
                    placeholder="name@organization.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-lg text-white text-sm placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-1.5 font-mono">
                  Workspace Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                  <input
                    id="input-password"
                    type="password"
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-950/60 border border-slate-800 rounded-lg text-white text-sm placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              {isSignUp && (
                <div>
                  <label className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-1.5 font-mono">
                    Select Display Color
                  </label>
                  <div className="grid grid-cols-6 gap-2 mt-2">
                    {AVATAR_COLORS.map((col) => (
                      <button
                        id={`color-btn-${col.name.toLowerCase().replace(' ', '-')}`}
                        key={col.name}
                        type="button"
                        title={col.name}
                        onClick={() => setSelectedColor(col)}
                        className={`h-9 w-full rounded-lg transition-transform flex items-center justify-center relative hover:scale-105 active:scale-95 ${col.class}`}
                      >
                        {selectedColor.name === col.name && (
                          <CheckCircle2 size={16} className="text-slate-950" />
                        )}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono mt-2 text-center">
                    Active avatar theme: <span className="text-slate-300 font-semibold">{selectedColor.name}</span>
                  </p>
                </div>
              )}

              <button
                id="submit-auth-btn"
                type="submit"
                disabled={loading}
                className="w-full mt-6 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm rounded-lg shadow-lg flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer"
              >
                {loading ? (
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <LogIn size={16} />
                    <span>{isSignUp ? 'Create Workspace Profile' : 'Gain Workplace Access'}</span>
                  </>
                )}
              </button>
            </motion.form>
          </AnimatePresence>

          {/* Social login divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase font-mono tracking-widest text-slate-500">
              <span className="bg-slate-900 px-3">or credentials</span>
            </div>
          </div>

          {/* Google Sign In option */}
          <button
            id="google-signin-btn"
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full py-2.5 px-4 bg-slate-950 hover:bg-slate-800 disabled:opacity-50 border border-slate-800 shadow-md text-slate-200 text-sm font-semibold rounded-lg flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Access with Google Services</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
