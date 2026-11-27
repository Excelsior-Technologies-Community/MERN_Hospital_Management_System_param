import React, { useState } from 'react';
import { AppCard } from './AppCard.jsx';
import { StatusBadge } from './StatusBadge.jsx';
import { LightButton } from './LightButton.jsx';

const DEMO_CREDENTIALS = {
  3000: [
    { label: 'Patient Demo', email: 'patient@hms.local', password: 'Patient@2026' },
  ],
  3001: [
    { label: 'Super Admin Demo', email: 'superadmin@hms.local', password: 'SuperAdmin@2026' },
  ],
  3002: [
    { label: 'Apex Hospital Admin Demo', email: 'admin@apex.hospital', password: 'HospitalAdmin@2026' },
  ],
  3003: [
    { label: 'Apex Doctor Demo', email: 'doctor@apex.hospital', password: 'Doctor@2026' },
  ],
  3004: [
    { label: 'Pharmacist', email: 'pharmacist@apex.hospital', password: 'Pharmacist@2026' },
    { label: 'Receptionist', email: 'receptionist@apex.hospital', password: 'Receptionist@2026' },
    { label: 'Nurse', email: 'nurse@apex.hospital', password: 'Nurse@2026' },
    { label: 'Lab Tech', email: 'labtech@apex.hospital', password: 'LabTech@2026' },
  ],
};

export function LoginForm({
  portalTitle,
  allowedRoleName,
  portNumber,
  onLogin,
  loading = false,
  error = null,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState(null);
  const [demoNotice, setDemoNotice] = useState(null);

  const handleSubmit = (e) => {
    if (e && e.preventDefault) {
      e.preventDefault();
    }
    const cleanEmail = email.trim();
    const cleanPassword = password;

    if (!cleanEmail) {
      setLocalError('Please enter your email address.');
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (!cleanPassword) {
      setLocalError('Please enter your password.');
      return;
    }

    setLocalError(null);
    setDemoNotice(null);
    onLogin(cleanEmail, cleanPassword);
  };

  const handleApplyDemo = (demoCred) => {
    setEmail(demoCred.email);
    setPassword(demoCred.password);
    setLocalError(null);
    setDemoNotice(`Loaded ${demoCred.label} credentials. Tap "Sign In" to proceed.`);
  };

  const demoList = DEMO_CREDENTIALS[portNumber] || [];
  const displayError = localError || error;

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full">
        <AppCard
          title={portalTitle}
          subtitle="Hospital Management System – Sign In"
        >
          <div className="flex gap-2 mb-5 flex-wrap">
            <StatusBadge status="info" label={`Port ${portNumber}`} />
            <StatusBadge status="neutral" label={`Role: ${allowedRoleName}`} />
          </div>

          {displayError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs font-semibold text-red-800 mb-4 leading-relaxed">
              ⚠️ {displayError}
            </div>
          )}

          {demoNotice && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 mb-4 leading-relaxed">
              ✓ {demoNotice}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-4">
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="name@hospital.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
              />
            </div>

            <div className="mb-4">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (localError) setLocalError(null);
                }}
                placeholder="Enter password"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
              />
            </div>

            {demoList.length > 0 && (
              <div className="mb-5 p-3 bg-slate-100 rounded-md border border-dashed border-slate-300">
                <div className="flex gap-1.5 flex-wrap">
                  {demoList.map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => handleApplyDemo(demo)}
                      className="px-2.5 py-1 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded hover:bg-sky-100 transition-colors"
                    >
                      Fill {demo.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <LightButton
              type="submit"
              variant="primary"
              disabled={loading}
              className="w-full py-2.5 text-sm font-semibold shadow-sm"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
            </LightButton>
          </form>

          
        </AppCard>
      </div>
    </div>
  );
}
