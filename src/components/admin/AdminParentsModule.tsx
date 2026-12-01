import React from 'react';
import { Share2, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User } from '../../types';
import { ConsoleButton, DataTable, StatusChip } from '../ui';

interface AdminParentsModuleProps {
  onEditPerson: (user: User) => void;
}

export const AdminParentsModule: React.FC<AdminParentsModuleProps> = ({ onEditPerson }) => {
  const { students, invoices, currentOrg, setActiveWhatsappModal } = useApp();

  return (
    <DataTable
      columns={[
        {
          key: 'parentName',
          header: 'Parent Name',
          sortable: true,
          render: (s) => (
            <div className="font-medium text-[#202124] dark:text-[#E8EAED]">{s.guardian.fatherName}</div>
          )
        },
        {
          key: 'student',
          header: 'Linked Student',
          render: (s) => (
            <div className="text-[#5F6368] dark:text-[#9AA0A6]">{s.name} ({s.classGrade})</div>
          )
        },
        {
          key: 'contact',
          header: 'Mobile Contact',
          render: (s) => (
            <div className="font-mono text-[#5F6368] dark:text-[#9AA0A6]">{s.guardian.fatherPhone}</div>
          )
        },
        {
          key: 'status',
          header: 'Fee Status',
          render: (s) => {
            const sInvoices = invoices.filter(i => i.studentId === s.id);
            const hasDue = sInvoices.some(i => i.status !== 'paid');
            return (
              <StatusChip
                label={hasDue ? 'Fee Due' : 'Paid'}
                variant={hasDue ? 'warning' : 'success'}
                size="xs"
              />
            );
          }
        },
        {
          key: 'actions',
          header: '',
          align: 'right',
          render: (s) => (
            <div className="flex items-center justify-end space-x-1.5">
              <ConsoleButton
                variant="secondary"
                size="xs"
                icon={<UserCheck className="w-3 h-3 text-[var(--fb-primary)]" />}
                onClick={() => {
                  const parentUser: User = {
                    id: s.guardian.parentUserId || '',
                    name: s.guardian.fatherName,
                    email: `parent.${s.rollNo.toLowerCase()}@example.com`,
                    phone: s.guardian.fatherPhone,
                    avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(s.guardian.fatherName)}`,
                    role: 'PARENT',
                    orgId: currentOrg.id,
                    occupation: s.guardian.fatherOccupation,
                    address: s.address,
                    emergencyContact: s.guardian.motherPhone || s.guardian.fatherPhone
                  };
                  onEditPerson(parentUser);
                }}
              >
                Edit Profile
              </ConsoleButton>
              <ConsoleButton
                variant="secondary"
                size="xs"
                icon={<Share2 className="w-3 h-3 text-[#188038]" />}
                onClick={() => {
                  setActiveWhatsappModal({
                    title: `Chat with ${s.guardian.fatherName}`,
                    phone: s.guardian.fatherPhone,
                    message: `Namaste Shri ${s.guardian.fatherName}, greetings from ${currentOrg.name}. We would like to share an update regarding ${s.name}.`
                  });
                }}
              >
                WhatsApp
              </ConsoleButton>
            </div>
          )
        }
      ]}
      data={students}
      keyExtractor={(s) => s.id}
      searchPlaceholder="Search parents by name or phone..."
    />
  );
};
