import React from 'react';
import { X } from 'lucide-react';

interface AboutModalProps {
  onClose: () => void;
}

const PIGMENTS = [
  { name: 'Shweta Robe', hex: '#FAF8F3', role: 'Primary canvas', meaning: 'Unbleached cotton clarity—open breathing room with zero sterile digital white.' },
  { name: 'Vibhuti Ash', hex: '#EFECE4', role: 'Inner dial wash', meaning: 'Sacred ash—what remains when clutter burns away; creates gentle tonal depth.' },
  { name: 'Rudraksha Brown', hex: '#5C4033', role: 'Bhūpura frame & rules', meaning: 'Tactile earth and wood—grounds the architectural perimeter in warmth.' },
  { name: 'Masi Graphite', hex: '#1C1E21', role: 'Aṣṭakoṇa & wordmark', meaning: 'Traditional palm-leaf carbon ink—reserved for structural precision and legibility.' },
  { name: 'Vermilion Agni', hex: '#D8522B', role: 'Bindu & focal gates', meaning: 'Restrained sacred fire—used sparingly (~2–5%) for active bearings and decision gates.' },
];

export const AboutModal: React.FC<AboutModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/50 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-rudraksha/30 bg-shweta p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1.5 text-rudraksha hover:bg-vibhuti"
          aria-label="Close About"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <img
            src="icons/emblem.png"
            alt="Yantra Command Emblem"
            className="mb-3 h-40 w-40 rounded border border-rudraksha/20 object-contain bg-shweta p-1"
          />
          <p className="font-telemetry text-[11px] uppercase tracking-[0.2em] text-rudraksha">
            AGENTIC CONTROL PLANE • OPERATIONAL HELM
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-masi">About Yantra Command</h2>
        </div>

        <div className="mt-5 space-y-4 text-[16px] leading-relaxed text-masi/90">
          <section>
            <h3 className="font-serif text-xl font-semibold text-masi">The Story: The Precision Instrument</h3>
            <p className="mt-1">
              In classical Indic scientific and architectural tradition, a <strong>Yantra</strong> is a precision
              instrument—an apparatus geometrically calibrated to observe, align, and direct forces without guesswork.
              <strong> Yantra Command</strong> brings that discipline to modern software and knowledge orchestration,
              sitting above individual AI models and execution harnesses as a calm, asynchronous Operational Helm.
            </p>
          </section>

          <section>
            <h3 className="font-serif text-xl font-semibold text-masi">Anatomy of the Emblem</h3>
            <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-[15px]">
              <li>
                <strong>The Bhūpura Threshold:</strong> Outer square with four symmetrical cardinal gateways representing
                Command&apos;s four hard governance gates: memory promotion, pre-flight cost checks, zero-drift style linting,
                and protected code review.
              </li>
              <li>
                <strong>The Telemetry Dial:</strong> Fine graduated azimuth ticks and orbital ring signaling that every
                token, cache hit, model route, and background run is metered and auditable.
              </li>
              <li>
                <strong>The Aṣṭakoṇa Octagram:</strong> Two interlocking squares rotated 45°—anchoring permanence (locked
                memory &amp; house styles) to kinetic execution (parallel threads &amp; async workers).
              </li>
              <li>
                <strong>The Central Bindu &amp; Compass Needles:</strong> Undivided human intent (<em>Ekāgratā</em>) at the core,
                with four cardinal needles turning sacred symmetry into a live navigational helm.
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-serif text-xl font-semibold text-masi">Chromatic Rationale: Five Mineral Pigments</h3>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PIGMENTS.map((p) => (
                <div
                  key={p.hex}
                  className="flex items-start gap-2.5 rounded border border-rudraksha/20 bg-vibhuti/60 p-2.5"
                >
                  <span
                    className="mt-0.5 h-6 w-6 shrink-0 rounded border border-rudraksha/30"
                    style={{ backgroundColor: p.hex }}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif text-sm font-semibold text-masi">{p.name}</span>
                      <span className="font-telemetry text-[10px] text-rudraksha">{p.hex}</span>
                    </div>
                    <p className="text-xs text-masi/80">{p.meaning}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded border border-rudraksha/20 bg-vibhuti/50 p-3 text-sm">
            <p className="font-telemetry text-[11px] uppercase tracking-wider text-rudraksha">
              Typographic Discipline: Two Voices Only
            </p>
            <p className="mt-1">
              <strong>EB Garamond</strong> carries literary weight and permanence for prose and headers;{' '}
              <span className="font-telemetry text-xs">Space Mono</span> handles instrument coordinates, Mudra FinOps
              telemetry, and status badges.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
