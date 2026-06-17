import { useState, useEffect } from 'react';
import MaritimeMap from './components/MaritimeMap';
import VesselPanel from './components/VesselPanel';
import PortAnalytics from './components/PortAnalytics';
import AnomalyDetection from './components/AnomalyDetection';

const API = import.meta.env.VITE_API_URL;

export default function App() {
    const [vessels, setVessels] = useState([]);
    const [activeTab, setActiveTab] = useState('map');
    const [selectedVessel, setSelectedVessel] = useState(null);
    const [track, setTrack] = useState(null);
    const [trackLoading, setTrackLoading] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [stats, setStats] = useState(null);
    const [showHeatmap, setShowHeatmap] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);

    // Compute stats helper so we can reuse it on updates
    const computeStats = (data) => ({
        total: data.length,
        underway: data.filter(v => parseFloat(v.speed) > 0.5).length,
        anchored: data.filter(v => parseFloat(v.speed) <= 0.5).length,
    });

    useEffect(() => {
        // 1. Initial load
        fetch(`${API}/api/vessels`)
            .then(res => {
                if (!res.ok) throw new Error(`Server error ${res.status}`);
                return res.json();
            })
            .then(data => {
                if (!Array.isArray(data)) throw new Error('Unexpected response from API');
                setVessels(data);
                setStats(computeStats(data));
                setLoading(false);
            })
            .catch(err => {
                setError(err.message);
                setLoading(false);
            });

        // 2. Live updates via SSE
        const es = new EventSource(`${API}/api/vessels/stream`);
        es.onmessage = (e) => {
            const update = JSON.parse(e.data);
            setVessels(prev => {
                if (!Array.isArray(prev)) return prev;
                const idx = prev.findIndex(v => v.mmsi === update.mmsi);
                let next;
                if (idx >= 0) {
                    next = [...prev];
                    next[idx] = { ...prev[idx], ...update };
                } else {
                    next = [update, ...prev];
                }
                setStats(computeStats(next));
                return next;
            });
        };
        es.onerror = () => {
            console.warn('[SSE] Connection lost — will auto-retry');
        };

        return () => es.close();
    }, []);

    const handleVesselClick = async (vessel) => {
        setSelectedVessel(vessel);
        setTrack(null);
        setTrackLoading(true);
        setSearchQuery('');
        setSearchResults([]);
        try {
            const res = await fetch(`${API}/api/vessels/${vessel.mmsi}/track`);
            const data = await res.json();
            if (data.trackPoints && data.trackPoints.length > 0) {
                setTrack(data);
            }
        } catch (err) {
            console.error('Track fetch failed:', err);
        } finally {
            setTrackLoading(false);
        }
    };

    const handleClose = () => {
        setSelectedVessel(null);
        setTrack(null);
        setSearchQuery('');
        setSearchResults([]);
    };

    const handleSearch = (e) => {
        const query = e.target.value;
        setSearchQuery(query);
        if (query.length < 2) {
            setSearchResults([]);
            return;
        }
        const results = vessels
            .filter(v => v.vessel_name?.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 6);
        setSearchResults(results);
    };

    if (loading) return (
        <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: '100vh', background: 'var(--navy-dark)',
            flexDirection: 'column', gap: '16px'
        }}>
            <div style={{
                width: '40px', height: '40px',
                border: '3px solid var(--slate)',
                borderTop: '3px solid var(--blue-accent)',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
            }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <p style={{ color: 'var(--text-secondary)' }}>Loading vessel data...</p>
        </div>
    );

    if (error) return (
        <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            height: '100vh', background: 'var(--navy-dark)', color: 'var(--red-accent)'
        }}>
            API Error: {error}
        </div>
    );

    return (
        <div style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
            {/* ── TAB BAR ── */}
<div style={{
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: '56px',
    background: 'var(--navy-mid)',
    borderBottom: '1px solid var(--panel-border)',
    zIndex: 2000,
    display: 'flex',
    alignItems: 'center',
    padding: '0 20px',
    gap: '4px'
}}>
    {/* Logo */}
    <div style={{
        color: 'var(--text-primary)',
        fontSize: '13px',
        fontWeight: '800',
        letterSpacing: '0.1em',
        marginRight: '24px',
        whiteSpace: 'nowrap'
    }}>
        ⚓ MARITIME INTEL
    </div>

    {[
        { id: 'map',      icon: '◉', label: 'Live Map'       },
        { id: 'ports',    icon: '≡', label: 'Port Analytics'  },
        { id: 'anomaly',  icon: '△', label: 'Anomalies'       },
    ].map(tab => (
        <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
                background: activeTab === tab.id
                    ? 'rgba(59,130,246,0.2)'
                    : 'none',
                border: activeTab === tab.id
                    ? '1px solid var(--blue-accent)'
                    : '1px solid transparent',
                borderRadius: '6px',
                padding: '6px 16px',
                color: activeTab === tab.id
                    ? 'var(--blue-bright)'
                    : 'var(--text-muted)',
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap'
            }}
        >
            {tab.icon} {tab.label}
        </button>
    ))}
</div>
{/* ── MAP TAB ── */}
{activeTab === 'map' && (
    <>

            {/* ── TOP LEFT — Stats + Heatmap toggle ── */}
            {stats && (
                <div style={{
                    position: 'absolute',
                    top: '76px', left: '20px',
                    zIndex: 1000,
                    display: 'flex',
                    gap: '10px',
                    alignItems: 'stretch'
                }}>
                    {[
                        { label: 'VESSELS',  value: stats.total,    color: 'var(--blue-bright)'   },
                        { label: 'UNDERWAY', value: stats.underway, color: 'var(--green-accent)'  },
                        { label: 'ANCHORED', value: stats.anchored, color: 'var(--yellow-accent)' },
                    ].map(stat => (
                        <div key={stat.label} style={{
                            background: 'var(--panel-bg)',
                            border: '1px solid var(--panel-border)',
                            borderRadius: '8px',
                            padding: '10px 16px',
                            backdropFilter: 'blur(8px)',
                            textAlign: 'center',
                            minWidth: '90px'
                        }}>
                            <div style={{
                                color: stat.color, fontSize: '22px',
                                fontWeight: '800', lineHeight: 1
                            }}>
                                {stat.value.toLocaleString()}
                            </div>
                            <div style={{
                                color: 'var(--text-muted)', fontSize: '10px',
                                fontWeight: '600', letterSpacing: '0.1em',
                                marginTop: '4px'
                            }}>
                                {stat.label}
                            </div>
                        </div>
                    ))}

                    {/* Heatmap toggle */}
                    <button
                        onClick={() => setShowHeatmap(prev => !prev)}
                        style={{
                            background: showHeatmap
                                ? 'rgba(59,130,246,0.3)'
                                : 'var(--panel-bg)',
                            border: `1px solid ${showHeatmap
                                ? 'var(--blue-accent)'
                                : 'var(--panel-border)'}`,
                            borderRadius: '8px',
                            padding: '10px 16px',
                            color: showHeatmap
                                ? 'var(--blue-bright)'
                                : 'var(--text-secondary)',
                            fontSize: '11px',
                            fontWeight: '600',
                            letterSpacing: '0.1em',
                            cursor: 'pointer',
                            backdropFilter: 'blur(8px)',
                            transition: 'all 0.2s ease',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {showHeatmap ? ' HEATMAP ON' : ' HEATMAP'}
                    </button>
                </div>
            )}

            {/* ── TOP RIGHT — Search bar + dropdown + vessel panel ── */}
            <div style={{
                position: 'absolute',
                top: '76px', right: '20px',
                zIndex: 1000,
                width: '320px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
            }}>
                {/* Search input */}
                <div style={{
                    background: 'var(--panel-bg)',
                    border: '1px solid var(--panel-border)',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    backdropFilter: 'blur(8px)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                        
                    </span>
                    <input
                        type="text"
                        value={searchQuery}
                        placeholder="Search vessel name or MMSI..."
                        onChange={handleSearch}
                        style={{
                            background: 'none', border: 'none', outline: 'none',
                            color: 'var(--text-primary)', fontSize: '13px', width: '100%'
                        }}
                    />
                    {searchQuery && (
                        <button
                            onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                            style={{
                                background: 'none', border: 'none',
                                color: 'var(--text-muted)', cursor: 'pointer',
                                fontSize: '16px', lineHeight: 1, padding: 0
                            }}
                        >
                            ×
                        </button>
                    )}
                </div>

                {/* Search results dropdown */}
                {searchResults.length > 0 && (
                    <div style={{
                        background: 'var(--panel-bg)',
                        border: '1px solid var(--panel-border)',
                        borderRadius: '8px',
                        backdropFilter: 'blur(8px)',
                        overflow: 'hidden'
                    }}>
                        {searchResults.map((vessel, i) => (
                            <div
                                key={vessel.mmsi}
                                onClick={() => handleVesselClick(vessel)}
                                style={{
                                    padding: '10px 14px',
                                    cursor: 'pointer',
                                    borderTop: i > 0
                                        ? '1px solid var(--panel-border)'
                                        : 'none',
                                    transition: 'background 0.15s ease',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}
                                onMouseEnter={e => {
                                    e.currentTarget.style.background =
                                        'rgba(51,65,85,0.6)';
                                }}
                                onMouseLeave={e => {
                                    e.currentTarget.style.background = 'none';
                                }}
                            >
                                <div>
                                    <div style={{
                                        color: 'var(--text-primary)',
                                        fontSize: '13px', fontWeight: '600'
                                    }}>
                                        {vessel.vessel_name || 'Unknown'}
                                    </div>
                                    <div style={{
                                        color: 'var(--text-muted)', fontSize: '11px'
                                    }}>
                                        {vessel.mmsi}
                                    </div>
                                </div>
                                <div style={{
                                    color: 'var(--text-secondary)',
                                    fontSize: '11px', textAlign: 'right'
                                }}>
                                    <div>{parseFloat(vessel.speed).toFixed(1)} kts</div>
                                    <div style={{ color: 'var(--text-muted)' }}>
                                        {vessel.flag || '—'}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Vessel details panel — appears below search */}
                {selectedVessel && (
                    <VesselPanel
                        vessel={selectedVessel}
                        onClose={handleClose}
                        trackLoading={trackLoading}
                        trackPointCount={track?.trackPoints?.length || 0}
                        inline={true}
                    />
                )}
            </div>

            {/* ── BOTTOM LEFT — Title ── */}
            <div style={{
                position: 'absolute',
                bottom: '30px', left: '20px',
                zIndex: 1000
            }}>
                <div style={{
                    color: 'var(--text-muted)', fontSize: '11px',
                    letterSpacing: '0.15em', fontWeight: '600'
                }}>
                    MARITIME INTELLIGENCE DASHBOARD
                </div>
                <div style={{
                    color: 'var(--text-secondary)',
                    fontSize: '10px', marginTop: '2px'
                }}>
                    Live AIS Data — Global
                </div>
            </div>

            {/* ── BOTTOM RIGHT — Legend ── */}
            <div style={{
                position: 'absolute',
                bottom: '30px', right: '20px',
                zIndex: 1000,
                background: 'var(--panel-bg)',
                border: '1px solid var(--panel-border)',
                borderRadius: '10px',
                padding: '14px 16px',
                backdropFilter: 'blur(8px)',
                minWidth: '160px'
            }}>
                <div style={{
                    color: 'var(--text-muted)', fontSize: '10px',
                    fontWeight: '600', letterSpacing: '0.12em',
                    marginBottom: '10px'
                }}>
                    VESSEL TYPES
                </div>
                {[
                    { label: 'Cargo',          color: '#22c55e' },
                    { label: 'Tanker',         color: '#ef4444' },
                    { label: 'Passenger',      color: '#3b82f6' },
                    { label: 'Towing',         color: '#a855f7' },
                    { label: 'Fishing',        color: '#fbbf24' },
                    { label: 'Pleasure Craft', color: '#06b6d4' },
                    { label: 'Sailing',        color: '#10b981' },
                    { label: 'Other',          color: '#94a3b8' },
                ].map(item => (
                    <div key={item.label} style={{
                        display: 'flex', alignItems: 'center',
                        gap: '8px', marginBottom: '6px'
                    }}>
                        <div style={{
                            width: '10px', height: '10px',
                            borderRadius: '50%',
                            background: item.color,
                            flexShrink: 0
                        }} />
                        <span style={{
                            color: 'var(--text-secondary)', fontSize: '12px'
                        }}>
                            {item.label}
                        </span>
                    </div>
                ))}
            </div>

            {/* ── MAP ── */}
            <MaritimeMap
                vessels={vessels}
                onVesselClick={handleVesselClick}
                track={track}
                selectedVessel={selectedVessel}
                showHeatmap={showHeatmap}
            />
    </>
)}
{/* ── PORT ANALYTICS TAB ── */}
{activeTab === 'ports' && (
    <PortAnalytics vessels={vessels} />
)}

{/* ── ANOMALY TAB ── */}
{activeTab === 'anomaly' && (
    <AnomalyDetection vessels={vessels} />
)}

        </div>

 
    );
}