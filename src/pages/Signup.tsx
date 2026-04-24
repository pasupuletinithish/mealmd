import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { HeartPulse } from 'lucide-react';

export const Signup: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      setError(error.message);
    } else {
      // Typically Supabase requires email verification.
      // Assuming auto-verify for proto, or just redirect to login.
      navigate('/onboarding');
    }
    setLoading(false);
  };

  return (
    <div className="flex flex-col h-screen px-6 pt-20 bg-slate-50 items-center">
      <div className="flex bg-medic-100 p-4 rounded-full mb-6">
        <HeartPulse size={48} className="text-medic-600" />
      </div>
      <h1 className="text-3xl font-bold text-slate-800 mb-2">Create Account</h1>
      <p className="text-slate-500 mb-8 text-center text-sm">Join MealMD to start your health journey</p>
      
      {error && <div className="w-full bg-red-100 text-red-600 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      <form className="w-full space-y-4" onSubmit={handleSignup}>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
          <input 
            type="email" 
            className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-medic-500 transition-shadow"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
          <input 
            type="password" 
            className="w-full border border-slate-300 rounded-lg p-3 outline-none focus:ring-2 focus:ring-medic-500 transition-shadow"
            placeholder="Min. 6 characters"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={6}
          />
        </div>
        
        <button 
          type="submit" 
          disabled={loading}
          className="w-full bg-medic-600 text-white font-semibold p-3 rounded-lg hover:bg-medic-700 transition flex items-center justify-center disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Sign Up'}
        </button>
      </form>

      <p className="mt-8 text-sm text-slate-500">
        Already have an account? <Link to="/login" className="text-medic-600 font-semibold">Sign in</Link>
      </p>
    </div>
  );
};
