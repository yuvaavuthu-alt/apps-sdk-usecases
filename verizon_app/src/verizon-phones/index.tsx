import React from 'react';
import { createRoot } from 'react-dom/client';
import { Smartphone, Camera, Battery, Cpu } from 'lucide-react';
import './index.css';

interface OpenAiGlobals {
  toolOutput?: unknown;
}

type OpenAiWindow = typeof window & {
  openai?: OpenAiGlobals;
  addEventListener: (
    type: string,
    listener: (event: CustomEvent<{ globals: OpenAiGlobals }>) => void,
    options?: boolean | AddEventListenerOptions,
  ) => void;
};

interface Phone {
  id: string;
  name: string;
  manufacturer: string;
  price: number;
  monthlyPrice?: number;
  image?: string;
  specs: {
    storage: string;
    camera: string;
    battery: string;
    processor: string;
  };
  colors: string[];
  inStock: boolean;
}

interface VerizonPhonesProps {
  phones: Phone[];
  category?: string;
}

const VerizonPhones: React.FC<VerizonPhonesProps> = ({ phones, category }) => {
  return (
    <div className="verizon-phones-container">
      <div className="phones-header">
        <h2>Latest Verizon Phones</h2>
        {category && <p className="category">{category}</p>}
      </div>
      
      <div className="phones-grid">
        {phones.map((phone) => (
          <div key={phone.id} className="phone-card">
            <div className="phone-image">
              {phone.image ? (
                <img src={phone.image} alt={phone.name} />
              ) : (
                <div className="phone-placeholder">
                  <Smartphone size={64} />
                </div>
              )}
              {!phone.inStock && <div className="out-of-stock">Out of Stock</div>}
            </div>
            
            <div className="phone-info">
              <p className="manufacturer">{phone.manufacturer}</p>
              <h3>{phone.name}</h3>
              
              <div className="phone-price">
                <div className="full-price">${phone.price.toLocaleString()}</div>
                {phone.monthlyPrice && (
                  <div className="monthly-price">
                    or ${phone.monthlyPrice}/mo for 36 months
                  </div>
                )}
              </div>
              
              <div className="phone-specs">
                <div className="spec-item">
                  <Cpu size={16} />
                  <span>{phone.specs.storage}</span>
                </div>
                <div className="spec-item">
                  <Camera size={16} />
                  <span>{phone.specs.camera}</span>
                </div>
                <div className="spec-item">
                  <Battery size={16} />
                  <span>{phone.specs.battery}</span>
                </div>
              </div>
              
              <div className="phone-colors">
                <span className="colors-label">Colors:</span>
                <div className="color-dots">
                  {phone.colors.map((color, idx) => (
                    <div
                      key={idx}
                      className="color-dot"
                      style={{ background: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
              
              <button className="buy-btn" disabled={!phone.inStock}>
                {phone.inStock ? 'Buy Now' : 'Notify When Available'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const container = document.getElementById('verizon-phones-root') ?? document.getElementById('root');
const root = container ? createRoot(container) : null;

function coerceProps(raw: unknown): VerizonPhonesProps | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  const phones = candidate.phones as Phone[] | undefined;
  if (!Array.isArray(phones) || phones.length === 0) {
    return null;
  }

  return {
    phones,
    category: candidate.category as string | undefined,
  };
}

function renderApp(raw: unknown) {
  if (!root) {
    return;
  }

  const props = coerceProps(raw);
  if (props) {
    root.render(<VerizonPhones {...props} />);
  } else {
    root.render(<div className="verizon-phones-container">Loading Verizon phones…</div>);
  }
}

if (root) {
  const win = window as OpenAiWindow;
  const injectedPayload = (win as any).__VERIZON_PHONES_DATA__;
  const initialPayload = win.openai?.toolOutput ?? injectedPayload;
  renderApp(initialPayload);

  win.addEventListener(
    'openai:set_globals',
    (event) => {
      const customEvent = event as CustomEvent<{ globals: OpenAiGlobals }>;
      const nextPayload = customEvent.detail?.globals?.toolOutput;
      if (nextPayload) {
        renderApp(nextPayload);
      }
    },
    { passive: true },
  );
}

export default VerizonPhones;
