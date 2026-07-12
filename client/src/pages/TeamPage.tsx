import { useEffect, useState } from 'react';
import { useAuth } from '../store/authContext';
import { orgsApi, authApi } from '../lib/api';
import { DataTable, Column } from '../components/DataTable';
import { Modal } from '../components/Modal';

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

  const roleStyles: Record<string, { bg: string, text: string, border: string }> = {
    FLEET_MANAGER: { bg: 'rgba(239, 68, 68, 0.1)', text: '#fca5a5', border: 'rgba(239, 68, 68, 0.2)' },
    DRIVER: { bg: 'rgba(59, 130, 246, 0.1)', text: '#93c5fd', border: 'rgba(59, 130, 246, 0.2)' },
    SAFETY_OFFICER: { bg: 'rgba(16, 185, 129, 0.1)', text: '#6ee7b7', border: 'rgba(16, 185, 129, 0.2)' },
    FINANCIAL_ANALYST: { bg: 'rgba(245, 158, 11, 0.1)', text: '#fcd34d', border: 'rgba(245, 158, 11, 0.2)' },
  };

  const columns: Column<User>[] = [
    { header: 'Name', key: 'name' },
    { header: 'Email', key: 'email' },
    { 
      header: 'Role', 
      key: 'role',
      render: (u) => {
        const style = roleStyles[u.role] || { bg: 'rgba(255,255,255,0.1)', text: '#cbd5e1', border: 'rgba(255,255,255,0.2)' };
        return (
          <span style={{ 
            padding: '4px 8px', borderRadius: 12, fontSize: 12, fontWeight: 600,
            background: style.bg, color: style.text, border: `1px solid ${style.border}`
          }}>
            {u.role.replace('_', ' ')}
          </span>
        );
      }
    },
    { 
      header: 'Joined', 
      key: 'createdAt',
      render: (u) => new Date(u.createdAt).toLocaleDateString() 
    }
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#f1f5f9' }}>Team Management</h1>
          <p style={{ color: '#94a3b8' }}>Manage accounts for your drivers, safety officers, and finance team.</p>
        </div>
        <button 
          onClick={() => { setError(''); setIsModalOpen(true); }}
          style={{ padding: '8px 16px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', borderRadius: 8, fontWeight: 600, border: 'none', cursor: 'pointer' }}
        >
          + Add Member
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8' }}>Loading team...</p>
      ) : (
        <DataTable data={users} columns={columns} keyField="id" />
      )}

      <Modal open={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Team Member">
        <form onSubmit={handleAddUser}>
          {error && <div style={{ background: 'rgba(239,68,68,0.1)', color: '#fca5a5', padding: '12px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>{error}</div>}
          
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: 14, marginBottom: 6 }}>Full Name</label>
            <input 
              required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
              style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'white', boxSizing: 'border-box' }}
            />
          </div>
          
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: 14, marginBottom: 6 }}>Email</label>
            <input 
              type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
              style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'white', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: 14, marginBottom: 6 }}>Password (min 6 chars)</label>
            <input 
              type="password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
              style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'white', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: 14, marginBottom: 6 }}>Role</label>
            <select 
              value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}
              style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: 'white', boxSizing: 'border-box' }}
            >
              <option value="DRIVER">Driver</option>
              <option value="SAFETY_OFFICER">Safety Officer</option>
              <option value="FINANCIAL_ANALYST">Financial Analyst</option>
              <option value="FLEET_MANAGER">Fleet Manager (Admin)</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: 12 }}>
            <button type="button" onClick={() => setIsModalOpen(false)} style={{ flex: 1, padding: '10px', background: 'transparent', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={submitting} style={{ flex: 1, padding: '10px', background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', color: 'white', border: 'none', borderRadius: 8, cursor: submitting ? 'wait' : 'pointer' }}>
              {submitting ? 'Adding...' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
