import React from 'react';

interface Props {
  total: number;
  activeCount: number;
  inactiveCount: number;
  variant?: 'default' | 'user-groups';
  /** When provided, a fourth "Draft" tile is shown and network-style icons are used (Distribution Management). */
  draftCount?: number;
}

const colors = {
  total: '#0B5AA0',
  active: '#009765',
  inactive: '#d82929',
  draft: '#c9820a',
};

export default function StatCards({ total, activeCount, inactiveCount, variant = 'default', draftCount }: Props) {
  const userGroups = variant === 'user-groups';
  if (draftCount !== undefined) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14, marginBottom: 26 }}>
        <Card label="Total" value={total} tone={colors.total} icon={<HubIcon color={colors.total} />} compact={false} />
        <Card label="Active" value={activeCount} tone={colors.active} icon={<HubIcon color={colors.active} />} compact={false} />
        <Card label="Inactive" value={inactiveCount} tone={colors.inactive} icon={<HubIcon color={colors.inactive} />} compact={false} />
        <Card label="Draft" value={draftCount} tone={colors.draft} icon={<HubIcon color={colors.draft} />} compact={false} />
      </div>
    );
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14, marginBottom: 26 }}>
      <Card label="Total" value={total} tone={colors.total} icon={<TotalIcon color={colors.total} compact={userGroups} />} compact={false} />
      <Card label="Active" value={activeCount} tone={colors.active} icon={<ActiveIcon color={colors.active} compact={userGroups} />} compact={false} />
      <Card label="Inactive" value={inactiveCount} tone={colors.inactive} icon={<InactiveIcon color={colors.inactive} compact={userGroups} />} compact={false} />
    </div>
  );
}

function Card({ label, value, icon, tone, compact }: { label: string; value: number; icon: React.ReactNode; tone: string; compact: boolean }) {
  return (
    <div style={{
      minHeight: compact ? 64 : 80,
      height: compact ? 64 : undefined,
      boxSizing: 'border-box',
      background: 'linear-gradient(90deg, #fff8ff 0%, #f2ffff 100%)',
      borderRadius: 6,
      padding: compact ? '8px 12px' : '14px 12px',
      border: '1px solid #e4eaf0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}>
      <div>
        <div style={{ fontSize: compact ? 11 : 13, color: '#111827', marginBottom: compact ? 3 : 4, fontWeight: 500 }}>{label}</div>
        <div style={{ fontSize: compact ? 24 : 30, fontWeight: 800, color: tone, lineHeight: 1 }}>{value}</div>
      </div>
      <div style={{ color: tone, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </div>
    </div>
  );
}

function HubIcon({ color }: { color: string }) {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="7" r="4" stroke={color} strokeWidth="2.4" />
      <circle cx="24" cy="22" r="5" stroke={color} strokeWidth="2.4" />
      <circle cx="9" cy="39" r="4" stroke={color} strokeWidth="2.4" />
      <circle cx="39" cy="39" r="4" stroke={color} strokeWidth="2.4" />
      <path d="M24 11v6M20.5 26 12 35.5M27.5 26 36 35.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function TotalIcon({ color, compact }: { color: string; compact: boolean }) {
  if (compact) return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="24" cy="26" r="6.5" /><path d="M14.5 45c0-7 4-11 9.5-11s9.5 4 9.5 11" />
      <circle cx="10.5" cy="12" r="4.3" /><path d="M2.5 28c0-5.5 3.2-9 8-9 1.7 0 3 .4 4.4 1.3" />
      <circle cx="37.5" cy="12" r="4.3" /><path d="M45.5 28c0-5.5-3.2-9-8-9-1.7 0-3 .4-4.4 1.3" />
    </svg>
  );
  return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="19" cy="15" r="7" stroke={color} strokeWidth="2.6" /><path d="M5 42c0-8.5 6-14.5 14-14.5 3.2 0 6 .9 8.3 2.6" stroke={color} strokeWidth="2.6" strokeLinecap="round" /><path d="M40 19l-8 15h6l-5 13 13-17h-7l5-11z" stroke={color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" /></svg>
  );
}

function ActiveIcon({ color, compact }: { color: string; compact: boolean }) {
  if (compact) return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="29" cy="11" r="6" /><path d="M19 28c0-5.5 4-9 10-9 4.5 0 8 2.5 9 6.5" />
      <circle cx="14" cy="26.5" r="6" /><path d="M3.5 45c0-6.5 4-10.5 10.5-10.5S24.5 38.5 24.5 45" />
      <path d="M27 39.5l5 5 10-10" />
    </svg>
  );
  return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="19" cy="15" r="7" stroke={color} strokeWidth="2.6" /><path d="M5 42c0-8.5 6-14.5 14-14.5 3.2 0 6 .9 8.3 2.6" stroke={color} strokeWidth="2.6" strokeLinecap="round" /><path d="M29 37l5 5 10-11" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
}

function InactiveIcon({ color, compact }: { color: string; compact: boolean }) {
  if (compact) return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="29" cy="11" r="6" /><path d="M19 28c0-5.5 4-9 10-9 4.5 0 8 2.5 9 6.5" />
      <circle cx="14" cy="26.5" r="6" /><path d="M3.5 45c0-6.5 4-10.5 10.5-10.5S24.5 38.5 24.5 45" />
      <circle cx="36" cy="38" r="6.5" /><path d="M31.4 33.4l9.2 9.2" />
    </svg>
  );
  return (
    <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="19" cy="15" r="7" stroke={color} strokeWidth="2.6" /><path d="M5 42c0-8.5 6-14.5 14-14.5 3.2 0 6 .9 8.3 2.6" stroke={color} strokeWidth="2.6" strokeLinecap="round" /><circle cx="37" cy="36" r="7" stroke={color} strokeWidth="2.6" /><path d="M32 31l10 10" stroke={color} strokeWidth="2.6" strokeLinecap="round" /></svg>
  );
}
