import React from 'react';
import { createRoot } from 'react-dom/client';
import { Signal, Zap, Globe } from 'lucide-react';
import './index.css';

interface CoverageData {
  location: string;
  network: string;
  signalStrength: number;
  speed5G: boolean;
  downloadSpeed: string;
  uploadSpeed: string;
  coverage: {
    type: string;
    quality: 'excellent' | 'good' | 'fair' | 'limited';
  }[];
}

interface VerizonCoverageProps {
  data: CoverageData;
}

const VerizonCoverage: React.FC<VerizonCoverageProps> = ({ data }) => {
  const getQualityColor = (quality: string) => {
    switch (quality) {
      case 'excellent': return '#10b981';
      case 'good': return '#3b82f6';
      case 'fair': return '#f59e0b';
      case 'limited': return '#ef4444';
      default: return '#6b7280';
    }
  };

  return (
    <div className="verizon-coverage-container">
      <div className="coverage-header">
        <h2>Network Coverage</h2>
        <p className="location-info">
          <Globe size={16} />
          {data.location}
        </p>
      </div>
      
      <div className="coverage-main">
        <div className="network-info">
          <div className="network-badge">
            {data.speed5G && <Zap size={20} />}
            <span>{data.network}</span>
          </div>
          
          <div className="signal-strength">
            <Signal size={32} />
            <div className="signal-bars">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className={`bar ${i < data.signalStrength ? 'active' : ''}`}
                />
              ))}
            </div>
            <span className="signal-text">
              {data.signalStrength}/5 Signal Strength
            </span>
          </div>
        </div>
        
        <div className="speed-info">
          <div className="speed-card">
            <div className="speed-label">Download</div>
            <div className="speed-value">{data.downloadSpeed}</div>
          </div>
          <div className="speed-card">
            <div className="speed-label">Upload</div>
            <div className="speed-value">{data.uploadSpeed}</div>
          </div>
        </div>
        
        <div className="coverage-types">
          <h3>Coverage Quality</h3>
          <div className="coverage-list">
            {data.coverage.map((item, idx) => (
              <div key={idx} className="coverage-item">
                <div className="coverage-type">{item.type}</div>
                <div className="coverage-quality">
                  <div
                    className="quality-indicator"
                    style={{ background: getQualityColor(item.quality) }}
                  />
                  <span className="quality-text">{item.quality}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  const data = (window as any).__VERIZON_COVERAGE_DATA__;
  root.render(<VerizonCoverage {...data} />);
}

export default VerizonCoverage;
