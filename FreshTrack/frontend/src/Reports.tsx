import React, { useState } from 'react';
import api from './api';
import { Download, Filter, Calendar } from 'lucide-react';

export const AdminReports = () => {
    const [filters, setFilters] = useState({
        warehouse_id: '',
        vendor_name: '',
        start_date: '',
        end_date: ''
    });

    const handleDownload = async () => {
        try {
            // Build query string from filters
            const params = new URLSearchParams(filters).toString();
            const response = await api.get(`/admin/export-reconciliation?${params}`, {
                responseType: 'blob' // Important for file downloads
            });

            // Create a download link for the browser
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `FreshTrack_Report_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
        } catch (error) {
            alert("Error generating report. Ensure you are logged in as Admin.");
        }
    };

    return (
        <div className="p-8 bg-zinc-950 min-h-screen text-white">
            <div className="max-w-4xl mx-auto">
                <h1 className="text-3xl font-bold mb-8 flex items-center gap-3">
                    <Download className="text-yellow-500" /> Reconciliation Center
                </h1>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-zinc-900 p-8 rounded-xl border border-zinc-800 shadow-2xl">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Warehouse ID</label>
                        <input 
                            className="w-full bg-black border border-zinc-700 p-3 rounded focus:border-yellow-500 outline-none" 
                            placeholder="e.g. WH-DELHI-01"
                            onChange={(e) => setFilters({...filters, warehouse_id: e.target.value})}
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Vendor Name</label>
                        <input 
                            className="w-full bg-black border border-zinc-700 p-3 rounded focus:border-yellow-500 outline-none" 
                            placeholder="e.g. FreshFarm Ltd"
                            onChange={(e) => setFilters({...filters, vendor_name: e.target.value})}
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Start Date</label>
                        <input 
                            type="date"
                            className="w-full bg-black border border-zinc-700 p-3 rounded focus:border-yellow-500 outline-none text-white" 
                            onChange={(e) => setFilters({...filters, start_date: e.target.value})}
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">End Date</label>
                        <input 
                            type="date"
                            className="w-full bg-black border border-zinc-700 p-3 rounded focus:border-yellow-500 outline-none text-white" 
                            onChange={(e) => setFilters({...filters, end_date: e.target.value})}
                        />
                    </div>

                    <div className="md:col-span-2 pt-4">
                        <button 
                            onClick={handleDownload}
                            className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-4 rounded flex items-center justify-center gap-2 transition-all transform active:scale-95"
                        >
                            <Download size={20} /> GENERATE RECONCILIATION CSV
                        </button>
                    </div>
                </div>

                <div className="mt-8 text-center text-zinc-600 text-sm italic">
                    All calculations (Expected vs Received) are generated in real-time.
                </div>
            </div>
        </div>
    );
};