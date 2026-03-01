import { useState, useEffect } from 'react';
import { MAJOR_PORTS, getVesselCategory } from '../utils/ports';

const CATEGORY_COLORS = {
    Cargo:     '#22c55e',
    Tanker:    '#ef4444',
    Passenger: '#3b82f6',
    Towing:    '#a855f7',
    Fishing:   '#fbbf24',
    Pleasure:  '#06b6d4',
    Other:     '#94a3b8',
};

export default function PortAnalytics({ vessels }) {
    const [selectedPort, setSelectedPort] = useState(MAJOR_PORTS[0]);
    const [portVessels, setPortVessels] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!vessels.length || !selectedPort) return;
        setLoading(true);

        // Filter vessels near this port using client-side distance calculation
        // In production you'd call the /nearby API endpoint
        // Here we use the already-loaded vessel data for speed
        const nearby = vessels.filter(v => {
            const dLat = parseFloat(v.latitude)  - selectedPort.latitude;
            const dLon = parseFloat(v.longitude) - selectedPort.longitude;
            // Rough distance in km (good enough for filtering)
            const dist = Math.sqrt(dLat * dLat + dLon * dLon) * 111;
            return dist <= selectedPort.radius_km;
        });

        setPortVessels(nearby);
        setLoading(false);
    }, [selectedPort, vessels]);

    // Compute statistics from port vessels
    const stats = {
        total:    portVessels.length,
        underway: portVessels.filter(v => parseFloat(v.speed) > 0.5).length,
        anchored: portVessels.filter(v => parseFloat(v.speed) <= 0.5).length,
        avgSpeed: portVessels.length
            ? (portVessels.reduce((sum, v) =>
                sum + parseFloat(v.speed || 0), 0) / portVessels.length
              ).toFixed(1)
            : 0,
    };

    // Count by category
    const byCategory = portVessels.reduce((acc, v) => {
        const cat = getVesselCategory(v.vessel_type);
        acc[cat] = (acc[cat] || 0) + 1;
        return acc;
    }, {});

    const categorySorted = Object.entries(byCategory)
        .sort((a, b) => b[1] - a[1]);

    // Top destinations
    const destinations = portVessels
        .filter(v => v.destination && v.destination !== 'Not reported')
        .reduce((acc, v) => {
            acc[v.destination] = (acc[v.destination] || 0) + 1;
            return acc;
        }, {});

    const topDestinations = Object.entries(destinations)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    return (
        <div style={{
            position: 'absolute',
            top: '56px', left: 0, right: 0, bottom: 0,
            background: 'var(--navy-dark)',
            display: 'flex',
            overflow: 'hidden'
        }}>
            {/* ── LEFT SIDEBAR — Port list ── */}
            <div style={{
                width: '260px',
                borderRight: '1px solid var(--panel-border)',
                overflowY: 'auto',
                flexShrink: 0
            }}>
                <div style={{
                    padding: '16px',
                    borderBottom: '1px solid var(--panel-border)',
                    color: 'var(--text-muted)',
                    fontSize: '10px',
                    fontWeight: '600',
                    letterSpacing: '0.12em'
                }}>
                    SELECT PORT
                </div>
                {MAJOR_PORTS.map(port => (
                    <div
                        key={port.id}
                        onClick={() => setSelectedPort(port)}
                        style={{
                            padding: '14px 16px',
                            cursor: 'pointer',
                            borderBottom: '1px solid var(--panel-border)',
                            background: selectedPort.id === port.id
                                ? 'rgba(59,130,246,0.15)'
                                : 'none',
                            borderLeft: selectedPort.id === port.id
                                ? '3px solid var(--blue-accent)'
                                : '3px solid transparent',
                            transition: 'all 0.15s ease'
                        }}
                        onMouseEnter={e => {
                            if (selectedPort.id !== port.id)
                                e.currentTarget.style.background = 'rgba(51,65,85,0.4)';
                        }}
                        onMouseLeave={e => {
                            if (selectedPort.id !== port.id)
                                e.currentTarget.style.background = 'none';
                        }}
                    >
                        <div style={{
                            color: 'var(--text-primary)',
                            fontSize: '13px',
                            fontWeight: '600',
                            marginBottom: '3px'
                        }}>
                            {port.name}
                        </div>
                        <div style={{
                            color: 'var(--text-muted)',
                            fontSize: '11px'
                        }}>
                            {port.state} · {port.type}
                        </div>
                    </div>
                ))}
            </div>

            {/* ── MAIN CONTENT — Port dashboard ── */}
            <div style={{
                flex: 1,
                overflowY: 'auto',
                padding: '28px'
            }}>
                {/* Port header */}
                <div style={{ marginBottom: '28px' }}>
                    <h1 style={{
                        color: 'var(--text-primary)',
                        fontSize: '24px',
                        fontWeight: '800',
                        marginBottom: '6px'
                    }}>
                        {selectedPort.name}
                    </h1>
                    <p style={{
                        color: 'var(--text-muted)',
                        fontSize: '13px'
                    }}>
                        {selectedPort.description} · 
                        Showing vessels within {selectedPort.radius_km}km radius
                    </p>
                </div>

                {loading ? (
                    <div style={{ color: 'var(--text-muted)' }}>
                        Loading...
                    </div>
                ) : (
                    <>
                        {/* Stat cards */}
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: '16px',
                            marginBottom: '28px'
                        }}>
                            {[
                                { label: 'TOTAL VESSELS', value: stats.total,    color: 'var(--blue-bright)'   },
                                { label: 'UNDERWAY',      value: stats.underway, color: 'var(--green-accent)'  },
                                { label: 'AT ANCHOR',     value: stats.anchored, color: 'var(--yellow-accent)' },
                                { label: 'AVG SPEED',     value: `${stats.avgSpeed} kts`, color: 'var(--text-primary)' },
                            ].map(s => (
                                <div key={s.label} style={{
                                    background: 'var(--navy-light)',
                                    border: '1px solid var(--panel-border)',
                                    borderRadius: '10px',
                                    padding: '20px',
                                }}>
                                    <div style={{
                                        color: s.color,
                                        fontSize: '32px',
                                        fontWeight: '800',
                                        lineHeight: 1,
                                        marginBottom: '8px'
                                    }}>
                                        {s.value}
                                    </div>
                                    <div style={{
                                        color: 'var(--text-muted)',
                                        fontSize: '10px',
                                        fontWeight: '600',
                                        letterSpacing: '0.1em'
                                    }}>
                                        {s.label}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Two column layout */}
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '20px',
                            marginBottom: '28px'
                        }}>
                            {/* Vessel type breakdown */}
                            <div style={{
                                background: 'var(--navy-light)',
                                border: '1px solid var(--panel-border)',
                                borderRadius: '10px',
                                padding: '20px'
                            }}>
                                <div style={{
                                    color: 'var(--text-muted)',
                                    fontSize: '10px',
                                    fontWeight: '600',
                                    letterSpacing: '0.12em',
                                    marginBottom: '16px'
                                }}>
                                    VESSEL TYPE BREAKDOWN
                                </div>
                                {categorySorted.length === 0 ? (
                                    <div style={{
                                        color: 'var(--text-muted)',
                                        fontSize: '13px'
                                    }}>
                                        No vessels in range
                                    </div>
                                ) : categorySorted.map(([cat, count]) => (
                                    <div key={cat} style={{ marginBottom: '12px' }}>
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            marginBottom: '5px'
                                        }}>
                                            <span style={{
                                                color: 'var(--text-secondary)',
                                                fontSize: '12px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '6px'
                                            }}>
                                                <span style={{
                                                    width: '8px', height: '8px',
                                                    borderRadius: '50%',
                                                    background: CATEGORY_COLORS[cat] || '#94a3b8',
                                                    display: 'inline-block'
                                                }} />
                                                {cat}
                                            </span>
                                            <span style={{
                                                color: 'var(--text-primary)',
                                                fontSize: '12px',
                                                fontWeight: '700'
                                            }}>
                                                {count}
                                            </span>
                                        </div>
                                        {/* Progress bar */}
                                        <div style={{
                                            height: '4px',
                                            background: 'var(--slate)',
                                            borderRadius: '2px',
                                            overflow: 'hidden'
                                        }}>
                                            <div style={{
                                                height: '100%',
                                                width: `${(count / stats.total * 100).toFixed(1)}%`,
                                                background: CATEGORY_COLORS[cat] || '#94a3b8',
                                                borderRadius: '2px',
                                                transition: 'width 0.5s ease'
                                            }} />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Top destinations */}
                            <div style={{
                                background: 'var(--navy-light)',
                                border: '1px solid var(--panel-border)',
                                borderRadius: '10px',
                                padding: '20px'
                            }}>
                                <div style={{
                                    color: 'var(--text-muted)',
                                    fontSize: '10px',
                                    fontWeight: '600',
                                    letterSpacing: '0.12em',
                                    marginBottom: '16px'
                                }}>
                                    TOP REPORTED DESTINATIONS
                                </div>
                                {topDestinations.length === 0 ? (
                                    <div style={{
                                        color: 'var(--text-muted)',
                                        fontSize: '13px'
                                    }}>
                                        No destinations reported
                                    </div>
                                ) : topDestinations.map(([dest, count], i) => (
                                    <div key={dest} style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '12px',
                                        padding: '10px 0',
                                        borderBottom: i < topDestinations.length - 1
                                            ? '1px solid var(--panel-border)'
                                            : 'none'
                                    }}>
                                        <span style={{
                                            color: 'var(--text-muted)',
                                            fontSize: '11px',
                                            fontWeight: '700',
                                            width: '16px',
                                            textAlign: 'center'
                                        }}>
                                            {i + 1}
                                        </span>
                                        <span style={{
                                            color: 'var(--text-primary)',
                                            fontSize: '13px',
                                            flex: 1,
                                            fontFamily: 'monospace'
                                        }}>
                                            {dest}
                                        </span>
                                        <span style={{
                                            color: 'var(--blue-bright)',
                                            fontSize: '12px',
                                            fontWeight: '700'
                                        }}>
                                            {count}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Vessel list */}
                        <div style={{
                            background: 'var(--navy-light)',
                            border: '1px solid var(--panel-border)',
                            borderRadius: '10px',
                            padding: '20px'
                        }}>
                            <div style={{
                                color: 'var(--text-muted)',
                                fontSize: '10px',
                                fontWeight: '600',
                                letterSpacing: '0.12em',
                                marginBottom: '16px'
                            }}>
                                VESSELS IN RANGE ({portVessels.length})
                            </div>

                            {/* Table header */}
                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr',
                                gap: '8px',
                                padding: '0 0 10px 0',
                                borderBottom: '1px solid var(--panel-border)',
                                marginBottom: '8px'
                            }}>
                                {['VESSEL', 'TYPE', 'SPEED', 'HEADING', 'STATUS'].map(h => (
                                    <span key={h} style={{
                                        color: 'var(--text-muted)',
                                        fontSize: '10px',
                                        fontWeight: '600',
                                        letterSpacing: '0.08em'
                                    }}>
                                        {h}
                                    </span>
                                ))}
                            </div>

                            {/* Table rows */}
                            {portVessels
                                .sort((a, b) =>
                                    parseFloat(b.speed) - parseFloat(a.speed))
                                .slice(0, 30)
                                .map((v, i) => (
                                <div
                                    key={v.mmsi}
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr',
                                        gap: '8px',
                                        padding: '8px 0',
                                        borderBottom: '1px solid rgba(51,65,85,0.4)',
                                        alignItems: 'center'
                                    }}
                                >
                                    <div>
                                        <div style={{
                                            color: 'var(--text-primary)',
                                            fontSize: '12px',
                                            fontWeight: '600'
                                        }}>
                                            {v.vessel_name || 'Unknown'}
                                        </div>
                                        <div style={{
                                            color: 'var(--text-muted)',
                                            fontSize: '10px'
                                        }}>
                                            {v.mmsi}
                                        </div>
                                    </div>
                                    <span style={{
                                        color: CATEGORY_COLORS[getVesselCategory(v.vessel_type)],
                                        fontSize: '11px',
                                        fontWeight: '600'
                                    }}>
                                        {getVesselCategory(v.vessel_type)}
                                    </span>
                                    <span style={{
                                        color: parseFloat(v.speed) > 0.5
                                            ? 'var(--green-accent)'
                                            : 'var(--text-muted)',
                                        fontSize: '12px',
                                        fontWeight: '600'
                                    }}>
                                        {parseFloat(v.speed).toFixed(1)} kts
                                    </span>
                                    <span style={{
                                        color: 'var(--text-secondary)',
                                        fontSize: '12px'
                                    }}>
                                        {v.heading || v.course
                                            ? `${v.heading || v.course}°`
                                            : '—'}
                                    </span>
                                    <span style={{
                                        color: parseFloat(v.speed) > 0.5
                                            ? 'var(--green-accent)'
                                            : 'var(--yellow-accent)',
                                        fontSize: '11px'
                                    }}>
                                        {parseFloat(v.speed) > 0.5
                                            ? 'Underway'
                                            : 'Anchored'}
                                    </span>
                                </div>
                            ))}
                            {portVessels.length > 30 && (
                                <div style={{
                                    color: 'var(--text-muted)',
                                    fontSize: '12px',
                                    padding: '12px 0 0 0',
                                    textAlign: 'center'
                                }}>
                                    Showing 30 of {portVessels.length} vessels
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}