import React, { useState } from 'react';
import { 
  Play, 
  Pause, 
  FastForward, 
  CloudRain, 
  RotateCcw, 
  Terminal, 
  Radio, 
  ChevronUp, 
  ChevronDown 
} from 'lucide-react';
import { sounds } from '../utils/soundEffects';

export default function MissionControlDock({
  isSimulating,
  onToggleSimulate,
  simSpeed,
  onChangeSimSpeed,
  isSurgeActive,
  onToggleSurge,
  onResetSimulation,
  eventLogs,
}) {
  const [showLogs, setShowLogs] = useState(false);

  return (
    <div style={styles.dockWrapper}>
      {/* Main Floating Pill Dock */}
      <div className="glass-pill" style={styles.controlPill}>
        {/* Play/Pause Route Simulation */}
        <button
          onClick={onToggleSimulate}
          style={{
            ...styles.dockBtn,
            backgroundColor: isSimulating ? 'rgba(0, 242, 254, 0.2)' : 'rgba(255, 255, 255, 0.1)',
            borderColor: isSimulating ? '#00f2fe' : 'transparent',
          }}
          title={isSimulating ? 'Pause GPS Telemetry Simulation' : 'Start GPS Simulation'}
        >
          {isSimulating ? (
            <Pause size={16} color="#00f2fe" style={{ marginRight: '6px' }} />
          ) : (
            <Play size={16} color="#ffffff" style={{ marginRight: '6px' }} />
          )}
          <span style={{ color: isSimulating ? '#00f2fe' : '#ffffff' }}>
            {isSimulating ? 'Simulating' : 'Start Move'}
          </span>
        </button>

        <div style={styles.dockDivider} />

        {/* Speed Selector */}
        <div style={styles.speedGroup}>
          <FastForward size={14} color="var(--text-dim)" style={{ marginRight: '4px' }} />
          {[1, 2, 4].map((spd) => (
            <button
              key={spd}
              onClick={() => {
                onChangeSimSpeed(spd);
                sounds.playOtpClick();
              }}
              style={{
                ...styles.speedBtn,
                ...(simSpeed === spd ? styles.speedBtnActive : {}),
              }}
            >
              {spd}x
            </button>
          ))}
        </div>

        <div style={styles.dockDivider} />

        {/* Surge Weather Trigger */}
        <button
          onClick={() => {
            onToggleSurge();
            if (!isSurgeActive) sounds.playSurgeRise();
          }}
          style={{
            ...styles.dockBtn,
            backgroundColor: isSurgeActive ? 'rgba(245, 158, 11, 0.2)' : 'transparent',
            borderColor: isSurgeActive ? '#f59e0b' : 'transparent',
          }}
          title="Toggle Peak Weather Surge Factor"
        >
          <CloudRain size={16} color={isSurgeActive ? '#f59e0b' : '#94a3b8'} style={{ marginRight: '6px' }} />
          <span style={{ color: isSurgeActive ? '#f59e0b' : 'var(--text-muted)' }}>
            {isSurgeActive ? 'Surge ON (1.6x)' : 'Surge Off'}
          </span>
        </button>

        <div style={styles.dockDivider} />

        {/* Reset Simulation */}
        <button
          onClick={() => {
            onResetSimulation();
            sounds.playOtpClick();
          }}
          style={styles.dockIconBtn}
          title="Reset Simulation State"
        >
          <RotateCcw size={16} color="#94a3b8" />
        </button>

        {/* Toggle Event Logs Drawer */}
        <button
          onClick={() => setShowLogs(!showLogs)}
          style={{
            ...styles.dockIconBtn,
            backgroundColor: showLogs ? 'rgba(0, 242, 254, 0.15)' : 'transparent',
          }}
          title="Toggle Live Telemetry Terminal"
        >
          <Terminal size={16} color={showLogs ? '#00f2fe' : '#94a3b8'} />
        </button>
      </div>
      {/* Expandable Live Event Log Drawer */}
      {showLogs && (
        <div className="glass-panel" style={styles.logDrawer}>
          <div style={styles.logDrawerHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Radio size={14} color="#00f2fe" />
              <span style={styles.logDrawerTitle}>LIVE SOCKET.IO TELEMETRY & EVENT STREAM</span>
            </div>
            <span style={styles.logCount}>{eventLogs.length} events logged</span>
          </div>
          <div style={styles.logList}>
            {eventLogs.map((log, index) => (
              <div key={index} style={styles.logRow}>
                <span style={styles.logTime}>{log.time}</span>
                <span
                  style={{
                    ...styles.logTag,
                    color: log.type === 'DISPATCH' ? '#f59e0b' : log.type === 'FSM' ? '#00f2fe' : '#10b981',
                  }}
                >
                  [{log.type}]
                </span>
                <span style={styles.logMsg}>{log.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  dockWrapper: {
    position: 'absolute',
    top: '20px',
    right: '20px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    zIndex: 600,
  },
  controlPill: {
    padding: '6px 14px',
    gap: '10px',
    background: 'rgba(10, 16, 28, 0.92)',
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.7)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
  },
  dockBtn: {
    padding: '6px 12px',
    borderRadius: '9999px',
    border: '1px solid transparent',
    fontSize: '0.8rem',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    transition: 'all 0.2s ease',
  },
  dockDivider: {
    width: '1px',
    height: '20px',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  speedGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  speedBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    fontSize: '0.78rem',
    fontFamily: 'var(--font-mono)',
    fontWeight: 600,
    padding: '4px 8px',
    borderRadius: '6px',
    cursor: 'pointer',
  },
  speedBtnActive: {
    background: 'rgba(255, 255, 255, 0.15)',
    color: '#00f2fe',
  },
  dockIconBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    background: 'transparent',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  logDrawer: {
    width: '420px',
    maxHeight: '220px',
    marginTop: '10px',
    padding: '12px 16px',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    background: 'rgba(8, 12, 22, 0.95)',
  },
  logDrawerHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '6px',
    borderBottom: '1px solid var(--border-subtle)',
  },
  logDrawerTitle: {
    fontSize: '0.68rem',
    fontWeight: 800,
    color: '#00f2fe',
    letterSpacing: '0.06em',
  },
  logCount: {
    fontSize: '0.68rem',
    color: 'var(--text-dim)',
    fontFamily: 'var(--font-mono)',
  },
  logList: {
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  logRow: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.7rem',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  logTime: {
    color: 'var(--text-dim)',
  },
  logTag: {
    fontWeight: 700,
  },
  logMsg: {
    color: 'var(--text-main)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
};
