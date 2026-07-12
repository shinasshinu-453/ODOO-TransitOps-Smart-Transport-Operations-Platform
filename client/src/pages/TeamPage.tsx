import { useEffect, useState } from 'react';
import { useAuth } from '../store/authContext';
import { orgsApi, authApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { Modal } from '../components/Modal';
import { Users, UserPlus } from 'lucide-react';

interface User extends Record<string, unknown> {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export function TeamPage() {
  const { org } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'DRIVER' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const { data } = await orgsApi.users();
      setUsers(data);
    } catch {
      setError('Failed to load team members');
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org?.id) return;
    setSubmitting(true);
    setError('');
    
    try {
      await authApi.signup({
        ...form,
        organizationId: org.id,
      });
      setIsModalOpen(false);
      setForm({ name: '', email: '', password: '', role: 'DRIVER' });
      fetchUsers();
    } catch (err: any) {
      const errorData = err?.response?.data?.error;
      if (typeof errorData === 'string') setError(errorData);
      else if (errorData?.fieldErrors) {
        const firstField = Object.keys(errorData.fieldErrors)[0];
        setError(`${firstField}: ${errorData.fieldErrors[firstField][0]}`);
      } else {
        setError('Failed to add user. Ensure email is unique and password >= 6 chars.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const roleStyles: Record<string, { bg: string, text: string }> = {
    FLEET_MANAGER: { bg: 'bg-red-100', text: 'text-red-700' },
    DRIVER: { bg: 'bg-blue-100', text: 'text-blue-700' },
    SAFETY_OFFICER: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
    FINANCIAL_ANALYST: { bg: 'bg-amber-100', text: 'text-amber-700' },
  };

  const columns: Column<User>[] = [
    { header: 'Name', key: 'name', render: (u) => <span className="font-medium text-gray-900">{u.name}</span> },
    { header: 'Email', key: 'email', render: (u) => <span className="text-gray-500">{u.email}</span> },
    { 
      header: 'Role', 
      key: 'role',
      render: (u) => {
        const style = roleStyles[u.role] || { bg: 'bg-gray-100', text: 'text-gray-700' };
        return (
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${style.bg} ${style.text}`}>
            {u.role.replace('_', ' ')}
          </span>
        );
      }
    },
    { 
      header: 'Joined', 
      key: 'createdAt',
      render: (u) => <span className="text-gray-500">{new Date(u.createdAt).toLocaleDateString()}</span>
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-brand-600" />
            Team Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">Manage accounts for your drivers, safety officers, and finance team.</p>
        </div>
        <button 
          onClick={() => { setError(''); setIsModalOpen(true); }}
          className="btn-primary"
        >
          <UserPlus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      <div className="card">
        {loading ? (
          <div className="flex justify-center p-12">
            <div className="spinner w-8 h-8" />
          </div>
        ) : (
          <DataTable data={users} columns={columns} keyField="id" />
        )}
      </div>

      <Modal open={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Team Member">
        <form onSubmit={handleAddUser} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-600">
              {error}
            </div>
          )}
          
          <div>
            <label className="label">Full Name</label>
            <input className="input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          
          <div>
            <label className="label">Email Address</label>
            <input type="email" className="input" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>

          <div>
            <label className="label">Password (min 6 chars)</label>
            <input type="password" className="input" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          </div>

          <div>
            <label className="label">Role</label>
            <select className="select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
              <option value="DRIVER">Driver</option>
              <option value="SAFETY_OFFICER">Safety Officer</option>
              <option value="FINANCIAL_ANALYST">Financial Analyst</option>
              <option value="FLEET_MANAGER">Fleet Manager (Admin)</option>
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1 py-2.5">Cancel</button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1 py-2.5">
              {submitting ? 'Adding...' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
