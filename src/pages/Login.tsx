import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { motion } from 'framer-motion';

export const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    // In a prototype scenario if backend isn't linked, this will fail or succeed
    // if the user has a real test user.
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
    } else {
      navigate('/plan');
    }
    setLoading(false);
  };

  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google' });
    if (error) setError(error.message);
  };

  return (
    <div className="flex flex-col h-[100dvh] relative bg-gradient-to-br from-[#0a0a0a] to-[#0d1a0d] w-full max-w-[375px] mx-auto overflow-hidden">
      <div className="absolute top-[-60px] left-1/2 -translate-x-1/2 w-[200px] h-[200px] bg-green/20 blur-[60px] rounded-full pointer-events-none" />
      
      <div className="px-7 pt-[60px] flex-1 flex flex-col items-center justify-center relative z-10 w-full overflow-y-auto no-scrollbar">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="text-center mb-8 w-full"
        >
          <div className="w-14 h-14 bg-green rounded-[18px] flex items-center justify-center mx-auto mb-3 shadow-[0_4px_20px_rgba(34,197,94,0.3)]">
            <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
              <path d="M15 4C15 4 8 8 8 16c0 4 3.5 7 7 7s7-3 7-7c0-4-3.5-6-3.5-6" stroke="#000" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M10 20l10-10" stroke="#000" strokeWidth="2.2" strokeLinecap="round"/>
              <circle cx="20" cy="10" r="2.5" fill="#000"/>
            </svg>
          </div>
          <div className="font-heading text-[32px] font-bold text-white mb-1.5 leading-tight tracking-tight">MealMD</div>
          <div className="text-sm text-muted">Your AI diet companion</div>
        </motion.div>

        {error && <div className="w-full bg-red-500/10 text-red-500 border border-red-500/20 p-3 rounded-[14px] mb-4 text-sm text-center">{error}</div>}

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.07 }}
          className="w-full mb-4"
        >
          <button onClick={handleGoogleLogin} className="btn-ghost flex items-center justify-center gap-2.5 bg-bg-3 border-border-2 hover:border-white/20 hover:bg-bg-3/80">
            <svg width="18" height="18" viewBox="0 0 18 18"><path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/><path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/><path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/><path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/></svg>
            Continue with Google
          </button>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.07 }}
          className="flex items-center gap-3 w-full text-muted-2 text-xs my-4"
        >
          <div className="flex-1 h-[0.5px] bg-border border-none" />
          or
          <div className="flex-1 h-[0.5px] bg-border border-none" />
        </motion.div>

        <motion.form 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.14 }}
          onSubmit={handleLogin} 
          className="w-full flex-col flex gap-2.5 mb-5"
        >
          <div>
            <label className="input-label">Email</label>
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} className="input-field" placeholder="you@example.com" required />
          </div>
          <div>
            <label className="input-label">Password</label>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} className="input-field" placeholder="••••••••" required />
          </div>
          
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.21 }} className="mt-3 text-center w-full">
            <button type="submit" disabled={loading} className="btn-primary flex items-center justify-center">
              {loading ? 'Validating...' : 'Sign in'}
            </button>
          </motion.div>
        </motion.form>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.28 }}
          className="text-center text-[13px] text-muted pb-8"
        >
          New to MealMD? <Link to="/signup" className="text-green font-semibold">Sign up free</Link>
        </motion.div>

      </div>
    </div>
  );
};
