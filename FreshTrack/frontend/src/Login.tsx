import React, { useState } from 'react';
import api from './api';

export const LoginView = ({ onLoginSuccess }: any) => {
  const [identifier, setIdentifier] = useState(""); // Email or Username
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    // OAuth2 standard requires form-data
    const bodyFormData = new FormData();
    bodyFormData.append('username', identifier); 
    bodyFormData.append('password', password);

    try {
      const response = await api.post('/login', bodyFormData);
      
      // Session Management (Requirement 3.1)
      localStorage.setItem('ft_token', response.data.access_token);
      localStorage.setItem('wh_id', response.data.warehouse_id);
      
      onLoginSuccess();
    } catch (error) {
      alert("Unauthorized: Check Email/Username and Password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-black">
      <div className="w-full max-w-md p-8 bg-zinc-900 border-t-4 border-yellow-500 rounded-lg shadow-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tighter">FRESH<span className="text-yellow-500">TRACK</span></h1>
          <p className="text-zinc-500 text-sm mt-2">Logistics Inbound Portal</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase">Username or Email</label>
            <input 
              required
              className="w-full p-3 mt-1 bg-zinc-800 text-white border border-zinc-700 rounded focus:border-yellow-500 outline-none"
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase">Password</label>
            <input 
              required
              type="password"
              className="w-full p-3 mt-1 bg-zinc-800 text-white border border-zinc-700 rounded focus:border-yellow-500 outline-none"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button 
            disabled={loading}
            className="w-full py-4 bg-yellow-500 text-black font-bold uppercase hover:bg-yellow-400 transition-colors"
          >
            {loading ? "Verifying..." : "Enter Warehouse"}
          </button>
        </form>
      </div>
    </div>
  );
};