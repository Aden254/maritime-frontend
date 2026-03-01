import { getVesselTypeName, getStatusName } from '../utils/vesselTypes';
import { X } from 'lucide-react';

export default function VesselPanel({ 
    vessel, 
    onClose, 
    trackLoading, 
    trackPointCount,
    inline  // when true, no absolute positioning — flows in column
}) {
    if (!vessel) return null;

    const fields = [
        { label: 'MMSI',        value: vessel.mmsi,
          tooltip: 'Maritime Mobile Service Identity — unique 9-digit vessel ID' },
        { label: 'Type',        value: getVesselTypeName(vessel.vessel_type),
          tooltip: 'Vessel category based on AIS type code' },
        { label: 'Flag',        value: vessel.flag || 'Unknown',
          tooltip: 'Country where the vessel is registered' },
        { label: 'Speed',       value: vessel.speed ? `${vessel.speed} knots` : 'Unknown',
          tooltip: 'Speed Over Ground — actual GPS speed (1 knot = 1.15 mph)' },
        { label: 'Course',      value: vessel.course ? `${vessel.course}°` : 'Unknown',
          tooltip: 'Course Over Ground — actual direction of travel' },
        { label: 'Heading',     value: vessel.heading ? `${vessel.heading}°` : 'Unknown',
          tooltip: 'Direction the bow is physically pointing' },
        { label: 'Status',      value: getStatusName(vessel.status),
          tooltip: 'Current operational status reported by crew' },
        { label: 'Destination', value: vessel.destination || 'Not reported',
          tooltip: 'Self-reported destination — manually entered by crew' },
    ];

    return (
        <div style={{
            width: '100%',
            background: 'var(--panel-bg)',
            border: '1px solid var(--panel-border)',
            borderRadius: '12px',
            padding: '16px',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 25px 50px rgba(0,0,0,0.5)'
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                marginBottom: '14px'
            }}>
                <div>
                    <h2 style={{
                        color: 'var(--text-primary)',
                        fontSize: '16px', fontWeight: '700',
                        marginBottom: '4px'
                    }}>
                        {vessel.vessel_name || 'Unknown Vessel'}
                    </h2>
                    <span style={{
                        fontSize: '11px', color: 'var(--blue-bright)',
                        background: 'rgba(59,130,246,0.15)',
                        padding: '2px 8px', borderRadius: '4px'
                    }}>
                        {getVesselTypeName(vessel.vessel_type)}
                    </span>
                </div>
                <button onClick={onClose} style={{
                    background: 'none', border: 'none',
                    color: 'var(--text-muted)', cursor: 'pointer', padding: '4px'
                }}>
                    <X size={16} />
                </button>
            </div>

            {/* Fields */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {fields.map(field => (
                    <div
                        key={field.label}
                        title={field.tooltip}
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '6px 10px',
                            background: 'rgba(30,41,59,0.6)',
                            borderRadius: '6px',
                            cursor: 'help'
                        }}
                    >
                        <span style={{
                            color: 'var(--text-muted)',
                            fontSize: '11px', fontWeight: '500'
                        }}>
                            {field.label}
                        </span>
                        <span style={{
                            color: 'var(--text-primary)',
                            fontSize: '12px', fontWeight: '600',
                            textAlign: 'right', maxWidth: '170px'
                        }}>
                            {field.value}
                        </span>
                    </div>
                ))}
            </div>

            {/* Position */}
            <div style={{
                marginTop: '10px', padding: '8px 10px',
                background: 'rgba(16,185,129,0.1)',
                border: '1px solid rgba(16,185,129,0.2)',
                borderRadius: '6px'
            }}>
                <div style={{
                    color: 'var(--text-muted)',
                    fontSize: '10px', marginBottom: '3px'
                }}>
                    LAST KNOWN POSITION
                </div>
                <div style={{
                    color: 'var(--green-accent)',
                    fontSize: '11px', fontFamily: 'monospace'
                }}>
                    {Math.abs(vessel.latitude?.toFixed(5))}°{vessel.latitude >= 0 ? 'N' : 'S'},{' '}
                    {Math.abs(vessel.longitude?.toFixed(5))}°{vessel.longitude >= 0 ? 'E' : 'W'}
                </div>
            </div>

            {/* Track info */}
            {trackPointCount > 0 && (
                <div style={{
                    marginTop: '8px', padding: '8px 10px',
                    background: 'rgba(59,130,246,0.1)',
                    border: '1px solid rgba(59,130,246,0.2)',
                    borderRadius: '6px'
                }}>
                    <div style={{
                        color: 'var(--text-muted)',
                        fontSize: '10px', marginBottom: '3px'
                    }}>
                        VOYAGE TRAIL
                    </div>
                    <div style={{
                        color: 'var(--blue-bright)', fontSize: '12px'
                    }}>
                        {trackPointCount} position broadcasts
                    </div>
                </div>
            )}

            {trackLoading && (
                <div style={{
                    marginTop: '8px', padding: '8px 10px',
                    background: 'rgba(59,130,246,0.05)',
                    borderRadius: '6px',
                    color: 'var(--text-muted)', fontSize: '12px'
                }}>
                    Loading voyage trail...
                </div>
            )}
        </div>
    );
}