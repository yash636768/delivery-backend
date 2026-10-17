import React from 'react';
import { 
  Zap, 
  MapPin, 
  Volume2, 
  VolumeX, 
  Columns, 
  Smartphone, 
  ShoppingBag, 
  Radio, 
  Activity 
} from 'lucide-react';
import { CITY_PRESETS } from '../utils/cityPresets';

export default function NavigationHeader({
  activeCity,
  onCityChange,
  viewMode,
  onViewModeChange,
  soundMuted,
  onToggleSound,
  socketConnected,
  isSurgeActive,
}) {
  return (
    <header style={styles.header}>
      {/* Brand Identity */}
      <div style={styles.brandRow}>
        <div style={styles.logoBadge}>
          <div style={styles.pulseDot} />
          <Zap size={20} color="#00f2fe" />
        </div>
        <div>
          <div style={styles.logoTitle}>
            UDMS <span style={{ color: '#00f2fe' }}>PULSE</span>
          </div>
          <div style={styles.logoSubtitle}>Autonomous Logistics Studio</div>
        </div>
      </div>

      {/* Preset Selector */}
      <div style={styles.centerControls}>
        <div className="glass-pill" style={styles.selectorPill}>
          <MapPin size={16} color="#00f2fe" style={{ marginRight: '8px' }} />
          <select
            value={activeCity.id}
            onChange={(e) => {
              const selected = CITY_PRESETS.find((c) => c.id === e.target.value);
              if (selected) onCityChange(selected);
            }}
            style={styles.citySelect}
          >
            {CITY_PRESETS.map((city) => (
              <option key={city.id} value={city.id} style={styles.cityOption}>
                {city.name} — {city.area}
              </option>
            ))}
          </select>
        </div>

        {/* Surge Status Badge */}
        {isSurgeActive && (
          <div className="glass-pill glow-amber" style={styles.surgeBadge}>
            <Zap size={14} color="#f59e0b" style={{ marginRight: '6px' }} />
            <span style={{ color: '#f59e0b', fontWeight: 600, fontSize: '0.8rem' }}>
              SURGE ACTIVE (1.6x)
            </span>
          </div>
        )}
      </div>

      {/* View Switchers & Settings */}
      <div style={styles.rightControls}>
        {/* Layout Mode Switcher */}
        <div className="glass-pill" style={styles.viewToggleGroup}>
          <button
            onClick={() => onViewModeChange('split')}
            style={{
              ...styles.viewBtn,
              ...(viewMode === 'split' ? styles.viewBtnActive : {}),
            }}
            title="Dual Persona Studio"
          >
            <Columns size={15} style={{ marginRight: '6px' }} />
            <span>Dual Studio</span>
          </button>
          <button
            onClick={() => onViewModeChange('customer')}
            style={{
              ...styles.viewBtn,
              ...(viewMode === 'customer' ? styles.viewBtnActive : {}),
            }}
            title="Customer View"
          >
            <ShoppingBag size={15} style={{ marginRight: '6px' }} />
            <span>Customer</span>
          </button>
          <button
            onClick={() => onViewModeChange('rider')}
            style={{
              ...styles.viewBtn,
              ...(viewMode === 'rider' ? styles.viewBtnActive : {}),
            }}
            title="Rider iPhone"
          >
            <Smartphone size={15} style={{ marginRight: '6px' }} />
            <span>Rider Phone</span>
          </button>
          <button
            onClick={() => onViewModeChange('map')}
            style={{
              ...styles.viewBtn,
              ...(viewMode === 'map' ? styles.viewBtnActive : {}),
            }}
            title="God Mode Map"
          >
            <Radio size={15} style={{ marginRight: '6px' }} />
            <span>Radar Map</span>
          </button>
        </div>

        {/* Audio Mute / Sound Toggle */}
        <button
          onClick={onToggleSound}
          className="glass-pill"
          style={styles.iconBtn}
          title={soundMuted ? 'Unmute Audio SFX' : 'Mute Audio SFX'}
        >
          {soundMuted ? (
            <VolumeX size={17} color="#94a3b8" />
          ) : (
            <Volume2 size={17} color="#00f2fe" />
          )}
        </button>

        {/* Socket Connectivity Status */}
        <div
          className="glass-pill"
          style={{
            ...styles.statusPill,
            borderColor: socketConnected ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)',
          }}
        >
          <Activity
            size={14}
            color={socketConnected ? '#10b981' : '#f59e0b'}
            style={{ marginRight: '6px' }}
          />
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: socketConnected ? '#10b981' : '#f59e0b',
            }}
          >
            {socketConnected ? 'ONLINE' : 'SIMULATOR'}
          </span>
        </div>
      </div>
    </header>
  );
}

const styles = {
  header: {
    height: '68px',
    padding: '0 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottom: '1px solid var(--border-subtle)',
    background: 'rgba(9, 14, 24, 0.85)',
    backdropFilter: 'blur(20px)',
    zIndex: 100,
  },
  brandRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoBadge: {
    position: 'relative',
    width: '38px',
    height: '38px',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, rgba(0, 242, 254, 0.2), rgba(139, 92, 246, 0.2))',
    border: '1px solid rgba(0, 242, 254, 0.4)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    position: 'absolute',
    top: '-2px',
    right: '-2px',
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: '#00f2fe',
    boxShadow: '0 0 8px #00f2fe',
  },
  logoTitle: {
    fontFamily: 'var(--font-heading)',
    fontSize: '1.15rem',
    fontWeight: 800,
    letterSpacing: '0.05em',
  },
  logoSubtitle: {
    fontSize: '0.72rem',
    color: 'var(--text-dim)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  centerControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  selectorPill: {
    padding: '6px 14px',
  },
  citySelect: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-main)',
    fontFamily: 'var(--font-body)',
    fontSize: '0.85rem',
    fontWeight: 600,
    outline: 'none',
    cursor: 'pointer',
  },
  cityOption: {
    background: '#0c1220',
    color: '#ffffff',
  },
  surgeBadge: {
    padding: '6px 12px',
  },
  rightControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  viewToggleGroup: {
    padding: '4px',
    gap: '4px',
  },
  viewBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    padding: '6px 12px',
    borderRadius: '9999px',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    transition: 'all 0.2s ease',
  },
  viewBtnActive: {
    background: 'rgba(0, 242, 254, 0.15)',
    color: 'var(--neon-cyan)',
    border: '1px solid rgba(0, 242, 254, 0.3)',
  },
  iconBtn: {
    width: '38px',
    height: '38px',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  statusPill: {
    padding: '6px 12px',
  },
};
