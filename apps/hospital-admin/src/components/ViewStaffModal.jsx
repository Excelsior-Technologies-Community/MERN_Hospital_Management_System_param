import React, { useState, useEffect } from 'react';
import { LightButton, StatusBadge } from '@hms/shared-ui';
import { formatDate } from '@hms/shared-utils';
export function ViewStaffModal({
  isOpen,
  onClose,
  staffId,
  apiService,
  onEditClick
}) {
  const [staff, setStaff] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && staffId) {
      loadDetails();
    } else {
      setStaff(null);
    }
  }, [isOpen, staffId]);
  const loadDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getStaffById(staffId);
      setStaff(res.data);
    } catch (err) {
      console.error('Failed to load staff details:', err);
      setError(err.message || 'Failed to retrieve staff details');
    } finally {
      setLoading(false);
    }
  };
  const getStaffTypeBadge = type => {
    switch (type) {
      case 'NURSE':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-blue-50 text-blue-700">Nurse</span>;
      case 'PHARMACIST':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-purple-50 text-purple-700">Pharmacist</span>;
      case 'LAB_TECHNICIAN':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-emerald-50 text-emerald-700">Lab Technician</span>;
      case 'RECEPTIONIST':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-amber-50 text-amber-700">Receptionist</span>;
      case 'ACCOUNTANT':
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-red-50 text-red-700">Accountant</span>;
      default:
        return <span className="py-[3px] px-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-600">Other Staff</span>;
    }
  };
  if (!isOpen) return null;
  return <div className="fixed top-0 left-0 right-0 bottom-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="py-5 px-6 border-b border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-sky-100 text-primary flex items-center justify-center text-xl font-semibold">
              👥
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 m-0">
                {staff?.full_name || 'Staff Profile'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Employee ID: <strong>{staff?.employee_code || '---'}</strong>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-xl text-slate-400 cursor-pointer p-1">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? <div className="p-10 text-center text-slate-500">
              Loading staff profile details...
            </div> : error ? <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg text-sm">
              ⚠️ {error}
            </div> : staff ? <div className="flex flex-col gap-5">
              {/* Badges bar */}
              <div className="flex items-center gap-2.5 py-3 px-4 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-xs text-slate-500">Role:</div>
                {getStaffTypeBadge(staff.staff_type)}

                <div className="h-3.5 w-[1px] bg-slate-300 my-0 mx-1" />

                <div className="text-xs text-slate-500">Status:</div>
                <StatusBadge status={staff.account_status} />

                {staff.must_change_password && <span className="ml-auto text-xs text-amber-700 bg-amber-100 py-[3px] px-2 rounded font-medium">
                    🔑 First-login password change pending
                  </span>}
              </div>

              {/* Department & Designation */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-white border border-slate-200 rounded-lg">
                <div>
                  <div className="text-xs text-slate-500 font-medium">Hospital Department</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {staff.department_name} ({staff.department_code})
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 font-medium">Designation Title</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {staff.designation_title || 'General Staff'}
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-white border border-slate-200 rounded-lg">
                <div>
                  <div className="text-xs text-slate-500 font-medium">Work Email</div>
                  <div className="text-sm text-slate-900 mt-0.5">
                    {staff.email}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-500 font-medium">Phone Number</div>
                  <div className="text-sm text-slate-900 mt-0.5">
                    {staff.phone || 'Not provided'}
                  </div>
                </div>
              </div>

              {/* System Metadata */}
              <div className="text-xs text-slate-400 border-t border-slate-200 pt-3 flex justify-between">
                <span>Registered: {formatDate(staff.created_at)}</span>
                {staff.creator_name && <span>Provisioned by: {staff.creator_name}</span>}
              </div>
            </div> : null}
        </div>

        {/* Footer */}
        <div className="py-4 px-6 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
          <div>
            {staff && onEditClick && <LightButton variant="secondary" onClick={() => {
            onClose();
            onEditClick(staff);
          }}>
                ✏️ Edit Staff Details
              </LightButton>}
          </div>
          <LightButton variant="primary" onClick={onClose}>
            Close
          </LightButton>
        </div>
      </div>
    </div>;
}