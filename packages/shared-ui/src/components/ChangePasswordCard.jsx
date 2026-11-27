import React, { useState } from 'react';
import { AppCard } from './AppCard.jsx';
import { LightButton } from './LightButton.jsx';

export function ChangePasswordCard({ mustChange = false, onChangePassword }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    setSuccess(null);

    if (newPassword.length < 8) {
      setLocalError('New password must be at least 8 characters long');
      return;
    }

    if (newPassword !== confirmPassword) {
      setLocalError('New password and confirmation do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await onChangePassword(currentPassword, newPassword);
      if (res.success) {
        setSuccess('Password updated successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setLocalError(res.message || 'Failed to update password');
      }
    } catch (err) {
      setLocalError(err.message || 'Error updating password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppCard
      title="Security & Password Management"
      subtitle={mustChange ? 'Action Required: First-Login Password Change' : 'Update your account access credentials'}
    >
      {mustChange && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-md text-xs font-medium text-amber-800 mb-4 leading-relaxed">
          Important: For security, your account was provisioned with a temporary password. Please establish a new secure password.
        </div>
      )}

      {localError && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 mb-4">
          {localError}
        </div>
      )}

      {success && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 mb-4">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-md">
        <div className="mb-3.5">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Current Password
          </label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
          />
        </div>

        <div className="mb-3.5">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            New Password (min 8 chars, letters & numbers)
          </label>
          <input
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
          />
        </div>

        <div className="mb-4">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Confirm New Password
          </label>
          <input
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
          />
        </div>

        <LightButton type="submit" variant="primary" disabled={loading}>
          {loading ? 'Updating Password...' : 'Change Password'}
        </LightButton>
      </form>
    </AppCard>
  );
}
