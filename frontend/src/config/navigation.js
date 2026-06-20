import {
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Stethoscope,
  UserCog,
  Users,
} from 'lucide-react'

/**
 * Navigation items per role.
 * ONLY show pages that have working functionality.
 * Placeholder pages (Prescriptions, Labs, Messages, Billing, Inventory, Reports, Announcements) are hidden until backend is ready.
 */

export const doctorNavItems = [
  { id: 'doctor-dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'consultation', label: 'Consultation', icon: Stethoscope, badge: 'LIVE' },
  { id: 'doctor-appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'doctor-patients', label: 'Patients', icon: Users },
  { id: 'doctor-records', label: 'Medical Records', icon: ClipboardList },
  // Hidden until backend is ready:
  // { id: 'doctor-prescriptions', label: 'Prescriptions', icon: Pill },
  // { id: 'doctor-labs', label: 'Lab Results', icon: FlaskConical },
  // { id: 'doctor-messages', label: 'Messages', icon: MessageSquare },
]

export const adminNavItems = [
  { id: 'admin-dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'admin-doctors', label: 'Doctors', icon: UserCog },
  { id: 'admin-patients', label: 'Patients', icon: Users },
  { id: 'admin-schedule', label: 'Schedule', icon: CalendarDays },
  // Hidden until backend is ready:
  // { id: 'admin-billing', label: 'Billing', icon: Wallet },
  // { id: 'admin-inventory', label: 'Inventory', icon: Package },
  // { id: 'admin-reports', label: 'Reports', icon: ReceiptText },
  // { id: 'admin-announcements', label: 'Announcements', icon: Bell },
]

export const footerNavItems = [
  { id: 'settings', label: 'Settings', icon: Settings },
]

export const pageMeta = {
  consultation: {
    label: 'Consultation',
    title: 'AI-assisted mental health consultation',
  },
  'doctor-dashboard': {
    label: 'Dashboard',
    title: 'Today\'s overview',
  },
  'doctor-appointments': {
    label: 'Appointments',
    title: 'Manage your schedule',
  },
  'doctor-patients': {
    label: 'Patients',
    title: 'Patient directory',
  },
  'doctor-records': {
    label: 'Medical Records',
    title: 'Patient medical history',
  },
  'admin-dashboard': {
    label: 'Dashboard',
    title: 'Clinic operations overview',
  },
  'admin-doctors': {
    label: 'Doctors',
    title: 'Manage medical staff',
  },
  'admin-patients': {
    label: 'Patients',
    title: 'Patient registry',
  },
  'admin-schedule': {
    label: 'Schedule',
    title: 'Coordinate appointments',
  },
  settings: {
    label: 'Settings',
    title: 'Workspace preferences',
  },
}
