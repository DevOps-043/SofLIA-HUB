import { useEffect, useState } from 'react';
import { OrgMembersError, orgService, type OrgMember } from '../../services/org-service';
import type { SofiaOrganization } from '../../lib/sofia-client';
import type { MemberStatus, OrganizationRole } from './types';

export function useOrganizationMembers(isOpen: boolean, organization: SofiaOrganization | null, isAdmin: boolean) {
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const fetchMembers = async () => {
    if (!organization?.id) return;
    setLoading(true);
    setError(null);
    try {
      setMembers(await orgService.getOrganizationMembers(organization.id));
    } catch (err) {
      setError(err instanceof OrgMembersError ? err.message : 'Error al cargar miembros.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && organization) void fetchMembers();
  }, [isOpen, organization]);

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!organization || !inviteEmail.trim()) return;
    setInviting(true);
    setError(null);
    setSuccess(null);
    try {
      await orgService.inviteUser(organization.id, inviteEmail.trim(), inviteRole);
      setSuccess(`Invitacion enviada a ${inviteEmail}`);
      setInviteEmail('');
      void fetchMembers();
    } catch (err: any) {
      setError(err.message || 'Error al invitar');
    } finally {
      setInviting(false);
      setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 5000);
    }
  };

  const handleRoleChange = async (membershipId: string, newRole: OrganizationRole) => {
    if (!isAdmin) return;
    setError(null);
    try {
      await orgService.updateMemberRole(membershipId, newRole);
      setMembers(prev => prev.map(member => member.id === membershipId ? { ...member, role: newRole } : member));
    } catch {
      setError('No se pudo actualizar el rol.');
    }
  };

  const handleStatusChange = async (membershipId: string, newStatus: MemberStatus) => {
    if (!isAdmin) return;
    setError(null);
    try {
      await orgService.updateMemberStatus(membershipId, newStatus);
      setMembers(prev => newStatus === 'removed'
        ? prev.filter(member => member.id !== membershipId)
        : prev.map(member => member.id === membershipId ? { ...member, status: newStatus } : member));
    } catch {
      setError('No se pudo actualizar el acceso del miembro.');
    }
  };

  return {
    members,
    loading,
    inviteEmail,
    inviteRole,
    error,
    success,
    inviting,
    setInviteEmail,
    setInviteRole,
    fetchMembers,
    handleInvite,
    handleRoleChange,
    handleStatusChange,
  };
}
