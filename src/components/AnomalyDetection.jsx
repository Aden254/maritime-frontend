import { useMemo, useState } from 'react';
import { getVesselTypeName } from '../utils/vesselTypes';

// ── Anomaly detection rules ──────────────────────────────────────────────────
// Each function takes the vessels array and returns flagged vessels with reasons

function detectSpeedAnomalies(vessels) {
    // Commercial vessel speed limits by type:
    // Tankers/Cargo: ~18 knots max, Towing: ~12 knots max
    // Anything above 30 knots for any commercial vessel is suspicious
    return vessels
        .filter(v => {
            const speed = parseFloat(v.speed);
            const type  = parseInt(v.vessel_type);
            if (isNaN(speed) || speed <= 0) return false;
            if (speed > 30) return true;
            // Towing vessels above 15 knots is physically unlikely
            if ((type === 31 || type === 32 || type === 52) && speed > 15) return true;
            // Tankers above 20 knots is very unusual
            if (type >= 80 && type < 90 && speed > 20) return true;
            return false;
        })
        .map(v => ({
            ...v,
            anomaly_type:   'Speed Anomaly',
            anomaly_detail: `Reporting ${parseFloat(v.speed).toFixed(1)} knots — unusually fast for vessel type`,
            severity:       parseFloat(v.speed) > 40 ? 'HIGH' : 'MEDIUM',
        }));
}

function detectHeadingCourseMismatch(vessels) {
    // Heading = direction bow points
    // Course  = direction vessel is actually moving
    // Large difference (>45°) at speed indicates severe drift, current,
    // or potentially spoofed GPS data
    return vessels
        .filter(v => {
            const speed   = parseFloat(v.speed);
            const heading = parseFloat(v.heading);
            const course  = parseFloat(v.course);
            if (speed < 2) return false; // Only check underway vessels
            if (isNaN(heading) || isNaN(course)) return false;
            if (heading === 511) return false; // AIS "not available" code
            // Calculate angular difference accounting for 0/360 wraparound
            let diff = Math.abs(heading - course);
            if (diff > 180) diff = 360 - diff;
            return diff > 45;
        })
        .map(v => {
            let diff = Math.abs(parseFloat(v.heading) - parseFloat(v.course));
            if (diff > 180) diff = 360 - diff;
            return {
                ...v,
                anomaly_type:   'Course/Heading Mismatch',
                anomaly_detail: `${diff.toFixed(0)}° difference between heading and course at ${parseFloat(v.speed).toFixed(1)} kts`,
                severity:       diff > 90 ? 'HIGH' : 'MEDIUM',
            };
        });
}

function detectStationaryWithEngine(vessels) {
    // Vessel reports "Under way using engine" (status 0) but speed is 0
    // Could be: stuck, GPS error, or AIS status not updated
    return vessels
        .filter(v => {
            const speed  = parseFloat(v.speed);
            const status = parseInt(v.status);
            return status === 0 && speed < 0.3;
        })
        .map(v => ({
            ...v,
            anomaly_type:   'Status Mismatch',
            anomaly_detail: `Reporting "Under way" but speed is ${parseFloat(v.speed).toFixed(1)} knots`,
            severity:       'LOW',
        }));
}

function detectInvalidCoordinates(vessels) {
    // Vessels near 0,0 (Null Island) or with impossible coordinates
    // These are GPS malfunctions or data corruption
    return vessels
        .filter(v => {
            const lat = parseFloat(v.latitude);
            const lon = parseFloat(v.longitude);
            if (Math.abs(lat) < 0.5 && Math.abs(lon) < 0.5) return true;
            if (lat < -90  || lat > 90)  return true;
            if (lon < -180 || lon > 180) return true;
            return false;
        })
        .map(v => ({
            ...v,
            anomaly_type:   'Invalid Position',
            anomaly_detail: `Reporting position near Null Island or impossible coordinates`,
            severity:       'HIGH',
        }));
}

function detectFastTankers(vessels) {
    // Tankers doing over 16 knots while "at anchor" or "moored"
    // Classic sign of AIS status not being updated, or spoofing
    return vessels
        .filter(v => {
            const speed  = parseFloat(v.speed);
            const status = parseInt(v.status);
            const type   = parseInt(v.vessel_type);
            const isTankerOrCargo = (type >= 70 && type < 90);
            const isStoppedStatus = (status === 1 || status === 5); // anchored or moored
            return isTankerOrCargo && isStoppedStatus && speed > 3;
        })
        .map(v => ({
            ...v,
            anomaly_type:   'AIS Status Conflict',
            anomaly_detail: `Reports "${v.status === 1 ? 'At anchor' : 'Moored'}" but moving at ${parseFloat(v.speed).toFixed(1)} kts`,
            severity:       'MEDIUM',
        }));
}

// ── Severity config ──────────────────────────────────────────────────────────
const SEVERITY = {
    HIGH:   { color: '#ef4444', bg: 'rgba(239,68,68,0.1)',   border: 'rgba(239,68,68,0.3)'   },
    MEDIUM: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)',  border: 'rgba(245,158,11,0.3)'  },
    LOW:    { color: '#3b82f6', bg: 'rgba(59,130,246,0.1)',  border: 'rgba(59,130,246,0.3)'  },
};

const ANOMALY_TYPES = [
    'All',
    'Speed Anomaly',
    'Course/Heading Mismatch',
    'Status Mismatch',
    'AIS Status Conflict',
    'Invalid Position',
];

// ── Component ────────────────────────────────────────────────────────────────
export default function AnomalyDetection({ vessels }) {
    const [filter, setFilter]   = useState('All');
    const [severity, setSeverity] = useState('All');
    const [expanded, setExpanded] = useState(null);

    // Run all detectors — useMemo so it only recalculates when vessels change
    const allAnomalies = useMemo(() => {
        if (!vessels.length) return [];
        const detected = [
            ...detectSpeedAnomalies(vessels),
            ...detectHeadingCourseMismatch(vessels),
            ...detectStationaryWithEngine(vessels),
            ...detectInvalidCoordinates(vessels),
            ...detectFastTankers(vessels),
        ];
        // Deduplicate by mmsi + anomaly_type
        const seen = new Set();
        return detected.filter(v => {
            const key = `${v.mmsi}-${v.anomaly_type}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }, [vessels]);

    // Summary counts
    const counts = useMemo(() => ({
        total:  allAnomalies.length,
        high:   allAnomalies.filter(v => v.severity === 'HIGH').length,
        medium: allAnomalies.filter(v => v.severity === 'MEDIUM').length,
        low:    allAnomalies.filter(v => v.severity === 'LOW').length,
    }), [allAnomalies]);

    // Type breakdown
    const byType = useMemo(() => {
        return ANOMALY_TYPES.slice(1).map(type => ({
            type,
            count: allAnomalies.filter(v => v.anomaly_type === type).length
        })).filter(t => t.count > 0);
    }, [allAnomalies]);

    // Filtered list
    const filtered = allAnomalies
        .filter(v => filter   === 'All' || v.anomaly_type === filter)
        .filter(v => severity === 'All' || v.severity     === severity)
        .sort((a, b) => {
            const order = { HIGH: 0, MEDIUM: 1, LOW: 2 };
            return order[a.severity] - order[b.severity];
        });

    return (
        <div style={{
            position: 'absolute',
            top: '56px', left: 0, right: 0, bottom: 0,
            background: 'var(--navy-dark)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
        }}>
            {/* ── Header ── */}
            <div style={{
                padding: '24px 28px 20px',
                borderBottom: '1px solid var(--panel-border)',
                flexShrink: 0
            }}>
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    marginBottom: '20px'
                }}>
                    <div>
                        <h1 style={{
                            color: 'var(--text-primary)',
                            fontSize: '24px',
                            fontWeight: '800',
                            marginBottom: '4px'
                        }}>
                            Anomaly Detection
                        </h1>
                        <p style={{
                            color: 'var(--text-muted)',
                            fontSize: '13px'
                        }}>
                            Automated analysis of {vessels.length.toLocaleString()} vessels 
                            across 5 behavioral rules
                        </p>
                    </div>

                    {/* Summary badges */}
                    <div style={{ display: 'flex', gap: '10px' }}>
                        {[
                            { label: 'TOTAL FLAGS', value: counts.total, color: 'var(--text-primary)' },
                            { label: 'HIGH',        value: counts.high,   color: '#ef4444' },
                            { label: 'MEDIUM',      value: counts.medium, color: '#f59e0b' },
                            { label: 'LOW',         value: counts.low,    color: '#3b82f6' },
                        ].map(s => (
                            <div key={s.label} style={{
                                background: 'var(--navy-light)',
                                border: '1px solid var(--panel-border)',
                                borderRadius: '8px',
                                padding: '10px 16px',
                                textAlign: 'center',
                                minWidth: '80px'
                            }}>
                                <div style={{
                                    color: s.color,
                                    fontSize: '22px',
                                    fontWeight: '800',
                                    lineHeight: 1
                                }}>
                                    {s.value}
                                </div>
                                <div style={{
                                    color: 'var(--text-muted)',
                                    fontSize: '9px',
                                    fontWeight: '600',
                                    letterSpacing: '0.1em',
                                    marginTop: '4px'
                                }}>
                                    {s.label}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Type breakdown pills */}
                <div style={{
                    display: 'flex',
                    gap: '8px',
                    flexWrap: 'wrap',
                    marginBottom: '16px'
                }}>
                    {byType.map(({ type, count }) => (
                        <div key={type} style={{
                            background: 'var(--navy-light)',
                            border: '1px solid var(--panel-border)',
                            borderRadius: '20px',
                            padding: '4px 12px',
                            fontSize: '11px',
                            color: 'var(--text-secondary)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                        }}>
                            <span>{type}</span>
                            <span style={{
                                background: 'var(--slate)',
                                borderRadius: '10px',
                                padding: '1px 6px',
                                color: 'var(--text-primary)',
                                fontWeight: '700'
                            }}>
                                {count}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Filters */}
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <span style={{
                        color: 'var(--text-muted)',
                        fontSize: '11px',
                        fontWeight: '600'
                    }}>
                        FILTER:
                    </span>

                    {/* Type filter */}
                    <select
                        value={filter}
                        onChange={e => setFilter(e.target.value)}
                        style={{
                            background: 'var(--navy-light)',
                            border: '1px solid var(--panel-border)',
                            borderRadius: '6px',
                            padding: '6px 10px',
                            color: 'var(--text-primary)',
                            fontSize: '12px',
                            cursor: 'pointer',
                            outline: 'none'
                        }}
                    >
                        {ANOMALY_TYPES.map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>

                    {/* Severity filter */}
                    <select
                        value={severity}
                        onChange={e => setSeverity(e.target.value)}
                        style={{
                            background: 'var(--navy-light)',
                            border: '1px solid var(--panel-border)',
                            borderRadius: '6px',
                            padding: '6px 10px',
                            color: 'var(--text-primary)',
                            fontSize: '12px',
                            cursor: 'pointer',
                            outline: 'none'
                        }}
                    >
                        {['All', 'HIGH', 'MEDIUM', 'LOW'].map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>

                    <span style={{
                        color: 'var(--text-muted)',
                        fontSize: '11px'
                    }}>
                        Showing {filtered.length} of {allAnomalies.length} flags
                    </span>
                </div>
            </div>

            {/* ── Anomaly list ── */}
            <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '16px 28px'
            }}>
                {filtered.length === 0 ? (
                    <div style={{
                        color: 'var(--text-muted)',
                        fontSize: '14px',
                        textAlign: 'center',
                        marginTop: '60px'
                    }}>
                        No anomalies match the selected filters
                    </div>
                ) : filtered.map((v, i) => {
                    const sev  = SEVERITY[v.severity];
                    const isOpen = expanded === `${v.mmsi}-${v.anomaly_type}`;

                    return (
                        <div
                            key={`${v.mmsi}-${v.anomaly_type}-${i}`}
                            onClick={() => setExpanded(isOpen ? null : `${v.mmsi}-${v.anomaly_type}`)}
                            style={{
                                background: sev.bg,
                                border: `1px solid ${sev.border}`,
                                borderLeft: `4px solid ${sev.color}`,
                                borderRadius: '8px',
                                padding: '14px 16px',
                                marginBottom: '10px',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease'
                            }}
                        >
                            {/* Row */}
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: '140px 1fr 140px 90px',
                                alignItems: 'center',
                                gap: '12px'
                            }}>
                                {/* Severity badge */}
                                <span style={{
                                    color: sev.color,
                                    fontSize: '10px',
                                    fontWeight: '700',
                                    letterSpacing: '0.1em',
                                    background: `${sev.color}22`,
                                    padding: '3px 8px',
                                    borderRadius: '4px',
                                    textAlign: 'center',
                                    width: 'fit-content'
                                }}>
                                    {v.severity} · {v.anomaly_type}
                                </span>

                                {/* Vessel name */}
                                <div>
                                    <div style={{
                                        color: 'var(--text-primary)',
                                        fontSize: '13px',
                                        fontWeight: '700'
                                    }}>
                                        {v.vessel_name || 'Unknown Vessel'}
                                    </div>
                                    <div style={{
                                        color: 'var(--text-muted)',
                                        fontSize: '11px'
                                    }}>
                                        {v.mmsi} · {getVesselTypeName(v.vessel_type)}
                                    </div>
                                </div>

                                {/* Anomaly detail */}
                                <div style={{
                                    color: 'var(--text-secondary)',
                                    fontSize: '11px',
                                    lineHeight: 1.4
                                }}>
                                    {v.anomaly_detail}
                                </div>

                                {/* Expand indicator */}
                                <div style={{
                                    color: 'var(--text-muted)',
                                    fontSize: '11px',
                                    textAlign: 'right'
                                }}>
                                    {isOpen ? '▲ less' : '▼ more'}
                                </div>
                            </div>

                            {/* Expanded detail */}
                            {isOpen && (
                                <div style={{
                                    marginTop: '14px',
                                    paddingTop: '14px',
                                    borderTop: `1px solid ${sev.border}`,
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(4, 1fr)',
                                    gap: '12px'
                                }}>
                                    {[
                                        { label: 'Speed',       value: `${parseFloat(v.speed).toFixed(1)} kts` },
                                        { label: 'Course',      value: v.course  ? `${parseFloat(v.course).toFixed(1)}°`  : '—' },
                                        { label: 'Heading',     value: v.heading ? `${v.heading}°` : '—' },
                                        { label: 'Status',      value: v.status ?? '—' },
                                        { label: 'Latitude',    value: parseFloat(v.latitude).toFixed(4)  },
                                        { label: 'Longitude',   value: parseFloat(v.longitude).toFixed(4) },
                                        { label: 'Flag',        value: v.flag        || 'Unknown' },
                                        { label: 'Destination', value: v.destination || 'Not reported' },
                                    ].map(field => (
                                        <div key={field.label} style={{
                                            background: 'rgba(0,0,0,0.2)',
                                            borderRadius: '6px',
                                            padding: '8px 12px'
                                        }}>
                                            <div style={{
                                                color: 'var(--text-muted)',
                                                fontSize: '10px',
                                                marginBottom: '3px'
                                            }}>
                                                {field.label}
                                            </div>
                                            <div style={{
                                                color: 'var(--text-primary)',
                                                fontSize: '12px',
                                                fontWeight: '600',
                                                fontFamily: 'monospace'
                                            }}>
                                                {field.value}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}