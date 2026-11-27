import React, { useState, useEffect, useCallback } from 'react';
import {
  StatusBadge,
  AppCard,
  BedIcon,
  AdmissionIcon,
  QueueIcon,
  CloseIcon,
} from '@hms/shared-ui';
import { useAuth } from '../context/AuthContext.jsx';
import { createWardBedApiService } from '../api/wardBedApi.js';
import AddWardModal from '../components/AddWardModal.jsx';
import EditWardModal from '../components/EditWardModal.jsx';
import ViewWardDetailsModal from '../components/ViewWardDetailsModal.jsx';
import AddBedModal from '../components/AddBedModal.jsx';
import EditBedModal from '../components/EditBedModal.jsx';
export default function WardBedManagementPage() {
  const {
    token
  } = useAuth();
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  const apiService = createWardBedApiService(apiUrl, token);
  const [activeTab, setActiveTab] = useState('WARDS'); // 'WARDS' | 'BEDS'

  // Overview metrics
  const [metrics, setMetrics] = useState({
    wards: {
      total_wards: 0,
      active_wards: 0,
      inactive_wards: 0,
      maintenance_wards: 0
    },
    beds: {
      total_beds: 0,
      available_beds: 0,
      occupied_beds: 0,
      maintenance_beds: 0
    },
    occupancyRate: 0
  });

  // Wards State
  const [wards, setWards] = useState([]);
  const [loadingWards, setLoadingWards] = useState(false);
  const [wardSearch, setWardSearch] = useState('');
  const [wardStatusFilter, setWardStatusFilter] = useState('ALL');

  // Beds State
  const [beds, setBeds] = useState([]);
  const [loadingBeds, setLoadingBeds] = useState(false);
  const [bedSearch, setBedSearch] = useState('');
  const [bedStatusFilter, setBedStatusFilter] = useState('ALL');
  const [bedWardFilter, setBedWardFilter] = useState('');

  // Notifications / Alert
  const [alert, setAlert] = useState(null);

  // Modal Controls
  const [isAddWardOpen, setIsAddWardOpen] = useState(false);
  const [editingWard, setEditingWard] = useState(null);
  const [viewingWardId, setViewingWardId] = useState(null);
  const [isAddBedOpen, setIsAddBedOpen] = useState(false);
  const [addBedWardId, setAddBedWardId] = useState(null);
  const [editingBed, setEditingBed] = useState(null);
  const showAlert = (message, type = 'success') => {
    setAlert({
      message,
      type
    });
    setTimeout(() => setAlert(null), 5000);
  };
  const fetchMetrics = useCallback(async () => {
    try {
      const res = await apiService.getBedMetrics();
      if (res.data) setMetrics(res.data);
    } catch (err) {
      console.error('Failed to fetch bed metrics:', err);
    }
  }, [apiService]);
  const fetchWards = useCallback(async () => {
    try {
      setLoadingWards(true);
      const res = await apiService.getWards({
        search: wardSearch,
        status: wardStatusFilter,
        limit: 100
      });
      setWards(res.data?.wards || []);
    } catch (err) {
      console.error('Failed to fetch wards:', err);
      showAlert(err.message || 'Failed to fetch wards', 'error');
    } finally {
      setLoadingWards(false);
    }
  }, [apiService, wardSearch, wardStatusFilter]);
  const fetchBeds = useCallback(async () => {
    try {
      setLoadingBeds(true);
      const res = await apiService.getBeds({
        search: bedSearch,
        status: bedStatusFilter,
        wardId: bedWardFilter || undefined,
        limit: 100
      });
      setBeds(res.data?.beds || []);
    } catch (err) {
      console.error('Failed to fetch beds:', err);
      showAlert(err.message || 'Failed to fetch beds', 'error');
    } finally {
      setLoadingBeds(false);
    }
  }, [apiService, bedSearch, bedStatusFilter, bedWardFilter]);
  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);
  useEffect(() => {
    if (activeTab === 'WARDS') {
      fetchWards();
    } else {
      fetchBeds();
    }
  }, [activeTab, fetchWards, fetchBeds]);
  const handleRefreshAll = () => {
    fetchMetrics();
    fetchWards();
    fetchBeds();
  };
  const handleDeleteWard = async ward => {
    if ((ward.occupied_beds_count || 0) > 0) {
      showAlert(`Cannot delete ward "${ward.name}": contains active occupied beds.`, 'error');
      return;
    }
    if ((ward.actual_beds_count || 0) > 0) {
      if (!window.confirm(`Ward "${ward.name}" contains ${ward.actual_beds_count} beds. Please delete or reassign all beds first. Proceed anyway?`)) {
        return;
      }
    } else {
      if (!window.confirm(`Are you sure you want to permanently delete Ward "${ward.name}"?`)) {
        return;
      }
    }
    try {
      await apiService.deleteWard(ward.id);
      showAlert(`Ward "${ward.name}" deleted successfully.`);
      handleRefreshAll();
    } catch (err) {
      showAlert(err.message || 'Failed to delete ward', 'error');
    }
  };
  const handleDeleteBed = async bed => {
    if (bed.status === 'OCCUPIED') {
      showAlert(`Cannot delete Bed "${bed.bed_number}": currently occupied by a patient.`, 'error');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete Bed "${bed.bed_number}"?`)) {
      return;
    }
    try {
      await apiService.deleteBed(bed.id);
      showAlert(`Bed "${bed.bed_number}" deleted successfully.`);
      handleRefreshAll();
    } catch (err) {
      showAlert(err.message || 'Failed to delete bed', 'error');
    }
  };
  const handleToggleBedStatus = async bed => {
    if (bed.status === 'OCCUPIED') {
      showAlert('Occupied bed status cannot be toggled directly.', 'error');
      return;
    }
    const newStatus = bed.status === 'AVAILABLE' ? 'MAINTENANCE' : 'AVAILABLE';
    try {
      await apiService.updateBed(bed.id, {
        status: newStatus
      });
      showAlert(`Bed "${bed.bed_number}" is now ${newStatus}.`);
      handleRefreshAll();
    } catch (err) {
      showAlert(err.message || 'Failed to update bed status', 'error');
    }
  };
  return <div>
      {/* Alert Notification */}
      {alert && <div className={"py-3 px-[18px] mb-5 rounded-lg border text-sm flex justify-between items-center" + " " + (alert.type === 'error' ? "bg-red-50" : "bg-emerald-50") + " " + (alert.type === 'error' ? "border-red-300" : "border-emerald-200") + " " + (alert.type === 'error' ? "text-red-800" : "text-emerald-800")}>
          <span>{alert.type === 'error' ? '⚠️ ' : '✓ '} {alert.message}</span>
          <button onClick={() => setAlert(null)} className="border-0 bg-transparent cursor-pointer text-inherit">
            ✕
          </button>
        </div>}

      {/* Header Section */}
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-primary shadow-xs">
            <BedIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="m-0 text-2xl font-bold text-slate-900 leading-tight">
              Ward &amp; Bed Management
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Configure hospital wards, monitor bed occupancy rates, and manage inpatient availability
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => {
              setAddBedWardId(null);
              setIsAddBedOpen(true);
            }}
            className="py-2.5 px-4 bg-white text-primary border border-primary/30 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-2 hover:bg-sky-50 transition-colors shadow-2xs"
          >
            <BedIcon className="w-4 h-4" />
            <span>Add Bed</span>
          </button>
          <button
            onClick={() => setIsAddWardOpen(true)}
            className="py-2.5 px-4 bg-primary text-white border-0 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-2 hover:bg-primary-700 transition-colors shadow-2xs"
          >
            <AdmissionIcon className="w-4 h-4" />
            <span>Add New Ward</span>
          </button>
        </div>
      </div>

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5 mb-6">
        <AppCard className="py-3.5 px-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Total Wards</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {metrics.wards.total_wards || 0}
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-1">
            {metrics.wards.active_wards || 0} active
          </div>
        </AppCard>

        <AppCard className="py-3.5 px-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Total Hospital Beds</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {metrics.beds.total_beds || 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Configured capacity
          </div>
        </AppCard>

        <AppCard className="py-3.5 px-4 rounded-xl bg-emerald-50/70 border border-emerald-200 shadow-2xs">
          <div className="text-xs font-semibold text-emerald-800">Available Beds</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {metrics.beds.available_beds || 0}
          </div>
          <div className="text-[11px] text-emerald-600 mt-1">
            Ready for admission
          </div>
        </AppCard>

        <AppCard className="py-3.5 px-4 rounded-xl bg-blue-50/70 border border-blue-200 shadow-2xs">
          <div className="text-xs font-semibold text-blue-800">Occupied Beds</div>
          <div className="text-2xl font-bold text-blue-700 mt-1">
            {metrics.beds.occupied_beds || 0}
          </div>
          <div className="text-[11px] text-blue-600 mt-1">
            Active inpatients
          </div>
        </AppCard>

        <AppCard className="py-3.5 px-4 rounded-xl bg-amber-50/70 border border-amber-200 shadow-2xs">
          <div className="text-xs font-semibold text-amber-800">In Maintenance</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {metrics.beds.maintenance_beds || 0}
          </div>
          <div className="text-[11px] text-amber-600 mt-1">
            Cleaning / repairs
          </div>
        </AppCard>

        <AppCard className="py-3.5 px-4 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs">
          <div className="text-xs font-medium text-slate-600">Occupancy Rate</div>
          <div className="text-2xl font-bold text-primary mt-1">
            {metrics.occupancyRate}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Bed utilization
          </div>
        </AppCard>
      </div>

      {/* Tab Switcher & Filters Bar */}
      <div className="bg-white rounded-xl border border-slate-200 py-4 px-5 mb-5">
        <div className="flex justify-between items-center flex-wrap gap-4">
          {/* Tab Buttons */}
          <div className="inline-flex bg-slate-100 rounded-lg p-1 gap-1">
            <button
              onClick={() => setActiveTab('WARDS')}
              className={`py-2 px-4 rounded-md border-0 text-xs cursor-pointer flex items-center gap-2 transition-all ${
                activeTab === 'WARDS'
                  ? 'bg-white text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              <AdmissionIcon className="w-4 h-4 shrink-0" />
              <span>Hospital Wards ({wards.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('BEDS')}
              className={`py-2 px-4 rounded-md border-0 text-xs cursor-pointer flex items-center gap-2 transition-all ${
                activeTab === 'BEDS'
                  ? 'bg-white text-primary font-semibold shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              <BedIcon className="w-4 h-4 shrink-0" />
              <span>All Beds Directory ({metrics.beds.total_beds})</span>
            </button>
          </div>

          {/* Search & Status Filters */}
          <div className="flex gap-3 items-center flex-wrap">
            {activeTab === 'WARDS' ? <>
                <input type="text" placeholder="Search ward name, floor..." value={wardSearch} onChange={e => setWardSearch(e.target.value)} className="py-2 px-3.5 rounded-md border border-slate-300 text-xs w-55" />
                <select value={wardStatusFilter} onChange={e => setWardStatusFilter(e.target.value)} className="py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="ALL">All Ward Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </> : <>
                <input type="text" placeholder="Search bed #, occupant, ward..." value={bedSearch} onChange={e => setBedSearch(e.target.value)} className="py-2 px-3.5 rounded-md border border-slate-300 text-xs w-60" />
                <select value={bedStatusFilter} onChange={e => setBedStatusFilter(e.target.value)} className="py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="ALL">All Bed Statuses</option>
                  <option value="AVAILABLE">AVAILABLE (Vacant)</option>
                  <option value="OCCUPIED">OCCUPIED (Admitted)</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                </select>

                <select value={bedWardFilter} onChange={e => setBedWardFilter(e.target.value)} className="py-2 px-3 rounded-md border border-slate-300 text-xs bg-white">
                  <option value="">All Wards</option>
                  {wards.map(w => <option key={w.id} value={w.id}>
                      {w.name}
                    </option>)}
                </select>
              </>}

            <button
              onClick={handleRefreshAll}
              title="Refresh Data"
              className="py-2 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 shadow-2xs"
            >
              <QueueIcon className="w-3.5 h-3.5 text-slate-500" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: WARDS VIEW */}
      {activeTab === 'WARDS' && <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {loadingWards ? <div className="p-15 text-center text-slate-500">
              Loading hospital wards...
            </div> : wards.length > 0 ? <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-[18px]">Ward Name & Type</th>
                  <th className="py-3 px-[18px]">Department</th>
                  <th className="py-3 px-[18px]">Floor / Location</th>
                  <th className="py-3 px-[18px]">Configured Beds</th>
                  <th className="py-3 px-[18px]">Occupancy Breakdown</th>
                  <th className="py-3 px-[18px]">Status</th>
                  <th className="py-3 px-[18px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {wards.map(w => {
            const actualCount = w.actual_beds_count || 0;
            const availCount = w.available_beds_count || 0;
            const occCount = w.occupied_beds_count || 0;
            const maintCount = w.maintenance_beds_count || 0;
            return <tr key={w.id} className="border-b border-slate-100">
                      <td className="py-3.5 px-[18px]">
                        <div className="font-semibold text-slate-900 text-sm">
                          {w.name}
                        </div>
                        <div className="text-xs text-primary mt-0.5">
                          {w.ward_type}
                        </div>
                      </td>
                      <td className="py-3.5 px-[18px] text-slate-700">
                        {w.department_name || 'General Medicine'}
                      </td>
                      <td className="py-3.5 px-[18px] text-slate-600">
                        {w.floor_number || '—'}
                      </td>
                      <td className="py-3.5 px-[18px] text-slate-900 font-medium">
                        {actualCount} beds{' '}
                        <span className="text-[11px] text-slate-500">
                          (planned: {w.total_beds})
                        </span>
                      </td>
                      <td className="py-3.5 px-[18px]">
                        <div className="flex gap-1.5 text-[11px]">
                          <span title="Available Beds" className="py-0.5 px-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-semibold">
                            {availCount} Avail
                          </span>
                          <span title="Occupied Beds" className="py-0.5 px-2 bg-blue-50 text-blue-700 border border-blue-200 rounded font-semibold">
                            {occCount} Occ
                          </span>
                          {maintCount > 0 && <span title="Maintenance Beds" className="py-0.5 px-2 bg-amber-50 text-amber-700 border border-amber-200 rounded font-semibold">
                              {maintCount} Maint
                            </span>}
                        </div>
                      </td>
                      <td className="py-3.5 px-[18px]">
                        <StatusBadge status={w.status} />
                      </td>
                      <td className="py-3.5 px-[18px] text-right">
                        <div className="inline-flex gap-2">
                          <button onClick={() => setViewingWardId(w.id)} className="py-1.5 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-primary font-semibold cursor-pointer text-xs shadow-2xs">
                            View Beds
                          </button>
                          <button onClick={() => setEditingWard(w)} className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer text-xs shadow-2xs">
                            Edit
                          </button>
                          <button onClick={() => handleDeleteWard(w)} className="py-1.5 px-2.5 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold cursor-pointer text-xs">
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>;
          })}
              </tbody>
            </table> : <div className="p-15 text-center text-slate-500">
              <p className="m-0 text-sm">No hospital wards found matching your filters.</p>
              <button onClick={() => setIsAddWardOpen(true)} className="mt-3 py-2 px-4 bg-primary text-white rounded-md border-0 text-xs cursor-pointer">
                Create First Ward
              </button>
            </div>}
        </div>}

      {/* TAB 2: BEDS DIRECTORY VIEW */}
      {activeTab === 'BEDS' && <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {loadingBeds ? <div className="p-15 text-center text-slate-500">
              Loading beds directory...
            </div> : beds.length > 0 ? <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-[18px]">Bed Number</th>
                  <th className="py-3 px-[18px]">Ward & Location</th>
                  <th className="py-3 px-[18px]">Rate / Day</th>
                  <th className="py-3 px-[18px]">Status</th>
                  <th className="py-3 px-[18px]">Current Occupant Details</th>
                  <th className="py-3 px-[18px] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {beds.map(b => {
            const isOccupied = b.status === 'OCCUPIED';
            return <tr key={b.id} className="border-b border-slate-100">
                      <td className="py-3.5 px-[18px] font-bold text-slate-900 text-sm">
                        {b.bed_number}
                      </td>
                      <td className="py-3.5 px-[18px]">
                        <div className="font-semibold text-slate-700">{b.ward_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {b.ward_type} • {b.department_name || 'Dept'}
                        </div>
                      </td>
                      <td className="py-3.5 px-[18px] text-slate-900 font-medium">
                        ₹{Number(b.daily_charge).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-[18px]">
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="py-3.5 px-[18px]">
                        {isOccupied ? <div>
                            <div className="font-semibold text-primary-700">
                              {b.occupant_name || 'Admitted Patient'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              UHID: {b.occupant_uhid} | Adm #{b.admission_number}
                            </div>
                            <div className="text-[11px] text-emerald-600 mt-0.5">
                              Doctor: {b.admitting_doctor_name || 'Assigned Consultant'}
                            </div>
                          </div> : <span className="text-slate-400">— Vacant —</span>}
                      </td>
                      <td className="py-3.5 px-[18px] text-right">
                        <div className="inline-flex gap-2">
                          {!isOccupied && <button onClick={() => handleToggleBedStatus(b)} title={b.status === 'AVAILABLE' ? 'Set to Maintenance' : 'Set to Available'} className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer text-[11px] shadow-2xs">
                              {b.status === 'AVAILABLE' ? 'Set Maintenance' : 'Set Available'}
                            </button>}
                          <button onClick={() => setEditingBed(b)} className="py-1.5 px-2.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-primary font-semibold cursor-pointer text-[11px] shadow-2xs">
                            Edit
                          </button>
                          {!isOccupied && <button onClick={() => handleDeleteBed(b)} title="Delete Bed" className="py-1.5 px-2.5 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold cursor-pointer text-[11px]">
                              Delete
                            </button>}
                        </div>
                      </td>
                    </tr>;
          })}
              </tbody>
            </table> : <div className="p-15 text-center text-slate-500">
              <p className="m-0 text-sm">No beds found matching your filters.</p>
              <button onClick={() => {
          setAddBedWardId(null);
          setIsAddBedOpen(true);
        }} className="mt-3 py-2 px-4 bg-primary text-white rounded-md border-0 text-xs cursor-pointer">
                Add First Bed
              </button>
            </div>}
        </div>}

      {/* MODALS */}
      <AddWardModal isOpen={isAddWardOpen} onClose={() => setIsAddWardOpen(false)} onSuccess={() => {
      showAlert('Ward created successfully.');
      handleRefreshAll();
    }} apiService={apiService} />

      <EditWardModal isOpen={Boolean(editingWard)} onClose={() => setEditingWard(null)} onSuccess={() => {
      showAlert('Ward updated successfully.');
      handleRefreshAll();
    }} ward={editingWard} apiService={apiService} />

      <ViewWardDetailsModal isOpen={Boolean(viewingWardId)} onClose={() => setViewingWardId(null)} wardId={viewingWardId} apiService={apiService} onOpenAddBed={wardId => {
      setAddBedWardId(wardId);
      setIsAddBedOpen(true);
    }} onOpenEditBed={bed => setEditingBed(bed)} onRefreshParent={handleRefreshAll} />

      <AddBedModal isOpen={isAddBedOpen} onClose={() => setIsAddBedOpen(false)} onSuccess={() => {
      showAlert('Bed added successfully.');
      handleRefreshAll();
    }} initialWardId={addBedWardId} wards={wards} apiService={apiService} />

      <EditBedModal isOpen={Boolean(editingBed)} onClose={() => setEditingBed(null)} onSuccess={() => {
      showAlert('Bed updated successfully.');
      handleRefreshAll();
    }} bed={editingBed} wards={wards} apiService={apiService} />
    </div>;
}