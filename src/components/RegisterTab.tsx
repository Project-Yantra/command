import React, { useState } from 'react';
import { Project, RegisterItemKind, RegisterItemStatus } from '../types/command';
import { Plus, ArrowRight, Link2 } from 'lucide-react';

interface RegisterTabProps {
  project: Project;
  onAddRegisterItem: (kind: RegisterItemKind, title: string, linkedParentCode?: string) => void;
  onUpdateStatus: (itemId: string, status: RegisterItemStatus) => void;
  onPushToJobSheet: (itemIds: string[]) => void;
}

export const RegisterTab: React.FC<RegisterTabProps> = ({
  project,
  onAddRegisterItem,
  onUpdateStatus,
  onPushToJobSheet,
}) => {
  const [kind, setKind] = useState<RegisterItemKind>('BUG');
  const [title, setTitle] = useState('');
  const [parentCode, setParentCode] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    project.activeJobSheet.assignedRegisterIds
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddRegisterItem(kind, title.trim(), parentCode.trim() || undefined);
    setTitle('');
    setParentCode('');
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2.5">
        <div>
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            TRACEABLE RUNNING REGISTER • PUSH ITEMS TO JOB SHEET
          </p>
          <h3 className="font-serif text-xl font-semibold text-masi">
            Requirements, Features &amp; Known Bugs
          </h3>
        </div>

        <button
          disabled={selectedIds.length === 0}
          onClick={() => onPushToJobSheet(selectedIds)}
          className="inline-flex items-center gap-1.5 rounded bg-agni px-3.5 py-2 font-telemetry text-xs font-bold uppercase text-shweta shadow-sm transition hover:opacity-90 disabled:opacity-40"
        >
          Push Selected ({selectedIds.length}) to Job Sheet
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick Add Row */}
      <form onSubmit={handleAdd} className="mb-4 flex flex-wrap gap-2">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as RegisterItemKind)}
          className="rounded border border-rudraksha/30 bg-vibhuti px-2.5 py-1.5 font-telemetry text-xs text-masi"
        >
          <option value="BUG">BUG</option>
          <option value="FEAT">FEAT</option>
          <option value="REQ">REQ</option>
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Log a requirement, feature, or known bug..."
          className="min-w-[200px] flex-1 rounded border border-rudraksha/25 bg-vibhuti/40 px-3 py-1.5 text-sm text-masi focus:border-sage focus:bg-shweta focus:outline-none"
        />
        <input
          type="text"
          value={parentCode}
          onChange={(e) => setParentCode(e.target.value)}
          placeholder="Parent (e.g. FEAT-02)"
          className="w-36 rounded border border-rudraksha/25 bg-vibhuti/40 px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:bg-shweta focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded bg-sage px-3 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Register Table */}
      {project.register.length === 0 ? (
        <p className="py-5 text-center font-telemetry text-xs text-rudraksha">
          Register is empty. Log items above or push them directly from Discussions.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-rudraksha/20 bg-vibhuti/60 font-telemetry text-[10px] uppercase text-rudraksha">
                <th className="p-2">Select</th>
                <th className="p-2">ID</th>
                <th className="p-2">Item &amp; Link</th>
                <th className="p-2">Status</th>
                <th className="p-2">In Sheet?</th>
                <th className="p-2">Last Handled By</th>
                <th className="p-2">Closed By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rudraksha/15">
              {project.register.map((item) => {
                const inSheet = project.activeJobSheet.assignedRegisterIds.includes(item.id);
                const checked = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className={item.status === 'CLOSED' ? 'bg-sage/5 opacity-75' : 'hover:bg-vibhuti/35'}
                  >
                    <td className="p-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(item.id)}
                        className="accent-agni"
                      />
                    </td>
                    <td className="whitespace-nowrap p-2 font-telemetry text-[11px] font-bold text-masi">
                      {item.code}
                    </td>
                    <td className="p-2">
                      <div className="font-medium text-masi">{item.title}</div>
                      {item.linkedParentCode && (
                        <span className="mt-0.5 inline-flex items-center gap-0.5 font-telemetry text-[10px] text-rudraksha">
                          <Link2 className="h-3 w-3 text-sage" />
                          Linked to {item.linkedParentCode}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap p-2">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          onUpdateStatus(item.id, e.target.value as RegisterItemStatus)
                        }
                        className={`rounded border px-1.5 py-0.5 font-telemetry text-[10px] font-bold ${
                          item.status === 'CLOSED'
                            ? 'border-sage bg-sage/15 text-sage'
                            : item.status === 'IN_PROGRESS'
                            ? 'border-gold bg-gold/20 text-masi'
                            : item.status === 'PARTIAL'
                            ? 'border-agni/50 bg-agni/10 text-agni'
                            : 'border-rudraksha/25 bg-shweta text-rudraksha'
                        }`}
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN PROGRESS</option>
                        <option value="PARTIAL">PARTIAL</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap p-2 font-telemetry text-[10px]">
                      {inSheet ? (
                        <span className="rounded bg-sage px-1.5 py-0.5 font-bold text-shweta">
                          ✓ ACTIVE
                        </span>
                      ) : (
                        <span className="text-rudraksha/60">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap p-2 font-telemetry text-[10px] text-masi">
                      {item.lastHandledByJobId || '—'}
                    </td>
                    <td className="whitespace-nowrap p-2 font-telemetry text-[10px] font-bold text-sage">
                      {item.closedByJobId || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
