import React, { useState, useEffect } from 'react';
import { ScannerView } from './Scanner';
import {
  login,
  getMyInvoices,
  getReport,
  uploadInvoice,
  seedDemoData,
  downloadReportCsv,
} from './api';

type View = 'login' | 'scanner' | 'report' | 'admin';

interface Invoice {
  id: string;
  vendor_name: string;
  target_warehouse_id: string;
}

interface ReportItem {
  Invoice_ID: string;
  SKU: string;
  Item_Name: string;
  Expected_Quantity: number;
  Received_Quantity: number;
  Variance: number;
}

function parseJwt(token: string): Record<string, string> {
  try {
    return JSON.parse(atob(token.split('.')[1]));
  } catch {
    return {};
  }
}

export default function App() {
  const [view, setView] = useState<View>('login');
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState('');
  const [report, setReport] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [msgType, setMsgType] = useState<'info' | 'error' | 'success'>('info');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [currentUser, setCurrentUser] = useState<{ sub: string; role: string } | null>(null);

  const showMsg = (text: string, type: 'info' | 'error' | 'success' = 'info') => {
    setMessage(text);
    setMsgType(type);
    setTimeout(() => setMessage(''), 5000);
  };

  const loadInvoices = async () => {
    try {
      const res = await getMyInvoices();
      setInvoices(res.data);
    } catch {
      setInvoices([]);
    }
  };

  useEffect(() => {
    const token = sessionStorage.getItem('ft_token');
    if (token) {
      const payload = parseJwt(token);
      setCurrentUser({ sub: payload.sub, role: payload.role });
      loadInvoices();
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return showMsg('Enter username and password', 'error');
    setLoading(true);
    try {
      const res = await login(username, password);
      const token: string = res.data.access_token;
      sessionStorage.setItem('ft_token', token);
      const payload = parseJwt(token);
      setCurrentUser({ sub: payload.sub, role: payload.role });
      await loadInvoices();
      showMsg(`Welcome, ${payload.sub}!`, 'success');
    } catch {
      showMsg('Invalid username or password', 'error');
    }
    setLoading(false);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('ft_token');
    setCurrentUser(null);
    setInvoices([]);
    setSelectedInvoice('');
    setView('login');
  };

  const handleReport = async () => {
    if (!selectedInvoice) return showMsg('Select an invoice first', 'error');
    setLoading(true);
    try {
      const res = await getReport(selectedInvoice);
      setReport(res.data);
      setView('report');
    } catch {
      showMsg('Failed to load report — Admin role required', 'error');
    }
    setLoading(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const res = await uploadInvoice(file);
      showMsg(res.data.message, 'success');
    } catch {
      showMsg('Upload failed — check CSV format or Admin role', 'error');
    }
    setLoading(false);
    e.target.value = '';
  };

  const handleSeed = async () => {
    setLoading(true);
    try {
      const res = await seedDemoData();
      showMsg(res.data.message, 'success');
    } catch {
      showMsg('Seed failed', 'error');
    }
    setLoading(false);
  };

  const handleCsvDownload = async () => {
    try {
      const res = await downloadReportCsv();
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `FreshTrack_Report_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showMsg('CSV export failed — Admin role required', 'error');
    }
  };

  const msgBg =
    msgType === 'error'
      ? 'bg-red-800 text-red-200'
      : msgType === 'success'
      ? 'bg-green-800 text-green-200'
      : 'bg-zinc-700 text-zinc-200';

  // ── Not logged in: Login form ─────────────────────────────────────────────
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-zinc-900 text-white flex flex-col items-center justify-center p-8">
        <h1 className="text-5xl font-black text-yellow-500 tracking-tight">FRESH-TRACK</h1>
        <p className="text-zinc-400 text-lg mt-1 mb-10">Dock Receiving System</p>

        {message && (
          <div className={`mb-5 w-full max-w-sm p-3 rounded text-sm text-center font-medium ${msgBg}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleLogin} className="w-full max-w-sm space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1 uppercase tracking-wider">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              className="w-full p-3 bg-zinc-800 rounded border border-zinc-700 focus:border-yellow-500 focus:outline-none"
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1 uppercase tracking-wider">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full p-3 bg-zinc-800 rounded border border-zinc-700 focus:border-yellow-500 focus:outline-none"
              autoComplete="current-password"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full p-4 bg-yellow-500 text-black font-black text-lg rounded hover:bg-yellow-400 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Logging in…' : 'LOGIN'}
          </button>
        </form>

        <p className="mt-6 text-xs text-zinc-600">
          No account? Click <strong className="text-zinc-400">ADMIN</strong> after logging in to seed demo data.
        </p>
      </div>
    );
  }

  // ── Home: Invoice selector ────────────────────────────────────────────────
  if (view === 'login') {
    return (
      <div className="min-h-screen bg-zinc-900 text-white flex flex-col items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-4xl font-black text-yellow-500">FRESH-TRACK</h1>
              <p className="text-zinc-400 text-sm mt-1">
                Logged in as <strong className="text-white">{currentUser.sub}</strong>{' '}
                <span className="text-zinc-500">({currentUser.role})</span>
              </p>
            </div>
            <button onClick={handleLogout} className="px-3 py-2 bg-zinc-700 rounded text-sm hover:bg-zinc-600">
              Logout
            </button>
          </div>

          {message && (
            <div className={`mb-4 p-3 rounded text-sm font-medium ${msgBg}`}>{message}</div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1 uppercase tracking-wider">Select Invoice</label>
              <select
                className="w-full p-3 bg-zinc-800 rounded border border-zinc-700 focus:border-yellow-500 focus:outline-none"
                onChange={(e) => setSelectedInvoice(e.target.value)}
                defaultValue=""
              >
                <option value="" disabled>— Select Invoice —</option>
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.id} — {inv.vendor_name}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => {
                if (!selectedInvoice) return showMsg('Select an invoice first', 'error');
                setView('scanner');
              }}
              className="w-full p-4 bg-yellow-500 text-black font-black text-lg rounded hover:bg-yellow-400 transition-colors"
            >
              START RECEIVING
            </button>

            <div className="flex gap-3">
              {currentUser.role === 'CentralAdmin' && (
                <button
                  onClick={() => setView('admin')}
                  className="flex-1 p-3 bg-zinc-700 text-white rounded hover:bg-zinc-600"
                >
                  ADMIN
                </button>
              )}
              <button
                onClick={handleReport}
                disabled={!selectedInvoice || loading}
                className="flex-1 p-3 bg-blue-700 text-white rounded hover:bg-blue-600 disabled:opacity-40"
              >
                {loading ? 'Loading…' : 'REPORT'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Scanner ───────────────────────────────────────────────────────────────
  if (view === 'scanner') {
    return (
      <div className="bg-zinc-900 min-h-screen">
        <div className="p-4 bg-zinc-800 flex justify-between items-center border-b border-zinc-700">
          <span className="text-zinc-400 text-sm">
            <strong className="text-white">{currentUser.sub}</strong>
            &nbsp;|&nbsp; Invoice: <strong className="text-white">{selectedInvoice}</strong>
          </span>
          <div className="flex gap-2">
            <button onClick={handleReport} className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-500">
              Report
            </button>
            <button onClick={() => setView('login')} className="px-4 py-2 bg-zinc-600 text-white rounded text-sm hover:bg-zinc-500">
              Exit
            </button>
          </div>
        </div>
        <ScannerView invoiceId={selectedInvoice} />
      </div>
    );
  }

  // ── Report ────────────────────────────────────────────────────────────────
  if (view === 'report') {
    const complete = report.filter((r) => r.Variance === 0).length;
    const over = report.filter((r) => r.Variance < 0).length;
    const short = report.filter((r) => r.Variance > 0).length;
    return (
      <div className="min-h-screen bg-zinc-900 text-white p-8">
        <div className="flex justify-between items-center mb-2">
          <h1 className="text-3xl font-bold text-yellow-500">Reconciliation Report</h1>
          <div className="flex gap-2">
            <button
              onClick={handleCsvDownload}
              className="px-4 py-2 bg-green-700 text-white rounded hover:bg-green-600 text-sm font-medium"
            >
              ↓ Download CSV
            </button>
            <button onClick={() => setView('login')} className="px-4 py-2 bg-zinc-700 rounded hover:bg-zinc-600">
              ← Back
            </button>
          </div>
        </div>
        <p className="text-zinc-400 mb-4 text-sm">
          Invoice: <strong className="text-white">{selectedInvoice}</strong>
        </p>
        <div className="flex gap-4 mb-6">
          <span className="px-3 py-1 bg-green-900 text-green-300 rounded-full text-sm font-medium">✓ Complete: {complete}</span>
          <span className="px-3 py-1 bg-yellow-900 text-yellow-300 rounded-full text-sm font-medium">↓ Short: {short}</span>
          <span className="px-3 py-1 bg-red-900 text-red-300 rounded-full text-sm font-medium">↑ Over: {over}</span>
        </div>
        <div className="space-y-3">
          {report.map((item, i) => (
            <div
              key={i}
              className={`p-4 rounded flex justify-between items-center border ${
                item.Variance === 0
                  ? 'bg-green-950 border-green-700'
                  : item.Variance > 0
                  ? 'bg-zinc-800 border-yellow-600'
                  : 'bg-red-950 border-red-700'
              }`}
            >
              <div>
                <p className="font-bold">{item.Item_Name}</p>
                <p className="text-sm text-zinc-400 font-mono">{item.SKU}</p>
              </div>
              <div className="text-right">
                <p className="text-xl font-mono">{item.Received_Quantity} / {item.Expected_Quantity}</p>
                <p className={`text-sm font-bold ${
                  item.Variance === 0 ? 'text-green-400'
                  : item.Variance > 0 ? 'text-yellow-400'
                  : 'text-red-400'
                }`}>
                  {item.Variance === 0 ? '✓ Complete'
                    : item.Variance > 0 ? `Short by ${item.Variance}`
                    : `Over by ${Math.abs(item.Variance)}`}
                </p>
              </div>
            </div>
          ))}
          {report.length === 0 && <p className="text-zinc-500">No data for this invoice.</p>}
        </div>
      </div>
    );
  }

  // ── Admin ─────────────────────────────────────────────────────────────────
  if (view === 'admin') {
    return (
      <div className="min-h-screen bg-zinc-900 text-white p-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-yellow-500">Admin Panel</h1>
          <button onClick={() => setView('login')} className="px-4 py-2 bg-zinc-700 rounded hover:bg-zinc-600">
            ← Back
          </button>
        </div>
        {message && (
          <div className={`mb-6 p-3 rounded text-sm font-medium ${msgBg}`}>{message}</div>
        )}
        <div className="grid gap-6 max-w-lg">
          <div className="p-6 bg-zinc-800 rounded border border-zinc-700">
            <h2 className="text-xl font-bold mb-2">Load Demo Data</h2>
            <p className="text-sm text-zinc-400 mb-4">
              Seeds warehouses, users, and invoice INV-2024-001 with demo credentials.
            </p>
            <button
              onClick={handleSeed}
              disabled={loading}
              className="px-6 py-3 bg-yellow-500 text-black font-bold rounded hover:bg-yellow-400 disabled:opacity-40"
            >
              {loading ? 'Seeding…' : 'SEED DEMO DATA'}
            </button>
          </div>
          <div className="p-6 bg-zinc-800 rounded border border-zinc-700">
            <h2 className="text-xl font-bold mb-2">Upload Invoice CSV</h2>
            <code className="text-xs text-yellow-300 block mb-4 bg-zinc-900 p-2 rounded">
              Invoice_ID, Item_SKU, Item_Name, Expected_Quantity, Target_Warehouse_ID, Vendor_Name
            </code>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="w-full p-2 bg-zinc-700 rounded text-sm file:mr-3 file:py-1 file:px-3 file:rounded file:border-0 file:bg-yellow-500 file:text-black file:font-bold cursor-pointer"
            />
            {loading && <p className="mt-2 text-yellow-400 text-sm">Uploading…</p>}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
