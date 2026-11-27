import React, { useState, useEffect } from 'react';
import { StatusBadge, LightButton } from '@hms/shared-ui';
import { formatDate, formatCurrency } from '@hms/shared-utils';
export function ViewDoctorModal({
  isOpen,
  onClose,
  doctorId,
  onEdit,
  apiService
}) {
  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (isOpen && doctorId) {
      loadDoctorDetails();
    }
  }, [isOpen, doctorId]);
  const loadDoctorDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiService.getDoctorById(doctorId);
      setDoctor(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load doctor profile');
    } finally {
      setLoading(false);
    }
  };
  if (!isOpen) return null;
  return <div className="fixed inset-0 bg-slate-900/45 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        {/* Header */}
        <div className="py-[18px] px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="m-0 text-lg font-semibold text-slate-900">
              {doctor ? `Dr. ${doctor.full_name}` : 'Doctor Details'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              License: <strong className="text-primary">{doctor?.medical_license_number || '...'}</strong>
            </p>
          </div>
          <button onClick={onClose} className="bg-transparent border-0 text-2xl cursor-pointer text-slate-500 py-1 px-2">
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading && <div className="text-center py-[30px] px-0 text-slate-500">
              Loading doctor profile...
            </div>}

          {error && <div className="bg-red-50 border border-red-200 text-red-800 rounded-md py-3 px-4 text-sm">
              {error}
            </div>}

          {doctor && !loading && <div className="flex flex-col gap-5">
              {/* Highlights & Status Bar */}
              <div className="flex items-center justify-between py-3 px-4 bg-slate-50 rounded-lg border border-slate-200 flex-wrap gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600 font-medium">Account:</span>
                  <StatusBadge status={doctor.account_status === 'ACTIVE' ? 'active' : 'neutral'} label={doctor.account_status} />
                  <span className="text-xs text-slate-600 font-medium ml-2">
                    Clinical Status:
                  </span>
                  <StatusBadge status={doctor.availability_status === 'AVAILABLE' ? 'active' : doctor.availability_status === 'BUSY' ? 'warning' : 'neutral'} label={doctor.availability_status} />
                </div>

                <LightButton variant="secondary" onClick={() => {
              onClose();
              onEdit(doctor);
            }} className="py-[5px] px-3 text-xs">
                  Edit Profile
                </LightButton>
              </div>

              {/* Grid Cards */}
              <div className="grid grid-cols-2 gap-4">
                {/* Contact Card */}
                <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-2.5 text-xs">
                  <h4 className="m-0 text-sm font-semibold text-slate-900">
                    Contact & Authentication
                  </h4>
                  <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Portal Login Email
                    </span>
                    <strong className="text-slate-900">{doctor.email}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Phone Number
                    </span>
                    <strong className="text-slate-900">{doctor.phone || 'Not provided'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Password Change Status
                    </span>
                    <span className={"font-medium" + " " + (doctor.must_change_password ? "text-amber-700" : "text-emerald-700")}>
                      {doctor.must_change_password ? 'Temporary Password Active (Change Pending)' : 'Password Set'}
                    </span>
                  </div>
                </div>

                {/* Professional Card */}
                <div className="border border-slate-200 rounded-lg p-4 flex flex-col gap-2.5 text-xs">
                  <h4 className="m-0 text-sm font-semibold text-slate-900">
                    Clinical & Department Affiliation
                  </h4>
                  <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Department
                    </span>
                    <strong className="text-slate-900">
                      {doctor.department_name} ({doctor.department_code})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Designation
                    </span>
                    <strong className="text-slate-900">
                      {doctor.designation_title || 'General Doctor'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px] uppercase">
                      Specialization & Qualification
                    </span>
                    <strong className="text-slate-900">
                      {doctor.specialization} — {doctor.qualification}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <div>
                      <span className="text-slate-500 block text-[11px] uppercase">
                        Experience
                      </span>
                      <strong className="text-slate-900">{doctor.experience_years} years</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px] uppercase">
                        OPD Fee
                      </span>
                      <strong className="text-slate-900">{formatCurrency(doctor.consultation_fee)}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bio Card */}
              {doctor.bio && <div className="border border-slate-200 rounded-lg p-4 text-xs">
                  <h4 className="mb-2 text-sm font-semibold text-slate-900">
                    Professional Biography
                  </h4>
                  <p className="m-0 text-slate-700 leading-relaxed">{doctor.bio}</p>
                </div>}

              {/* Metadata */}
              <div className="text-xs text-slate-400 flex justify-between border-t border-slate-100 pt-3">
                <span>Registered: {formatDate(doctor.created_at)}</span>
                {doctor.creator_name && <span>By: {doctor.creator_name}</span>}
                {doctor.updated_at && <span>Last Updated: {formatDate(doctor.updated_at)}</span>}
              </div>
            </div>}
        </div>

        {/* Footer */}
        <div className="py-3.5 px-6 border-t border-slate-200 flex items-center justify-end bg-slate-50">
          <LightButton variant="secondary" onClick={onClose}>
            Close
          </LightButton>
        </div>
      </div>
    </div>;
}