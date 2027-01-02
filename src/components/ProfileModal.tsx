import React, { useEffect, useState } from 'react';
import { X, UserCircle, Lock, Save, Loader2, CheckCircle2 } from 'lucide-react';
import { getUserProfile, updateUserProfile, UserProfile } from '../lib/guardrailsBridge';

interface ProfileModalProps {
  onClose: () => void;
  projectSlugs: string[];
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose, projectSlugs }) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [gitAuthorName, setGitAuthorName] = useState('');
  const [gitAuthorEmail, setGitAuthorEmail] = useState('');
  const [defaultProject, setDefaultProject] = useState('sutra-intranet');
  const [defaultBucket, setDefaultBucket] = useState<'ultra' | 'openrouter'>('ultra');

  useEffect(() => {
    setLoading(true);
    getUserProfile()
      .then((res) => {
        const p = res.profile;
        setProfile(p);
        setDisplayName(p.displayName || '');
        setContactEmail(p.contactEmail || p.loginEmail || '');
        setGitAuthorName(p.gitAuthorName || p.displayName || '');
        setGitAuthorEmail(p.gitAuthorEmail || p.loginEmail || '');
        setDefaultProject(p.defaultProject || 'sutra-intranet');
        setDefaultBucket(p.defaultBucket === 'openrouter' ? 'openrouter' : 'ultra');
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Failed to load profile');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await updateUserProfile({
        displayName,
        contactEmail,
        gitAuthorName,
        gitAuthorEmail,
        defaultProject,
        defaultBucket,
      });
      setProfile(res.profile);
      setSavedNotice('Profile saved. All future Hermes runs and Memory queries are bound to this profile.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <UserCircle className="h-5 w-5 text-terracotta" />
            <div>
              <h2 className="font-serif text-lg font-bold text-masi">Operator Profile</h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                UNIFIED IDENTITY • BOUND TO ALL GCP RUNS &amp; WARM MEMORY
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-rudraksha hover:bg-shweta hover:text-masi"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 font-telemetry text-xs text-rudraksha">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading operator profile...
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              {error && (
                <div className="rounded border border-terracotta/40 bg-terracotta/10 px-3 py-2 font-telemetry text-xs text-terracotta">
                  {error}
                </div>
              )}
              {savedNotice && (
                <div className="flex items-center gap-2 rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              <div className="rounded border border-rudraksha/25 bg-vibhuti/70 p-3">
                <div className="flex items-center gap-1.5 font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  <Lock className="h-3 w-3 text-sage" />
                  Immutable Identity Anchor (Bound at Login)
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <div className="font-telemetry text-[10px] text-rudraksha">Profile ID</div>
                    <div className="font-telemetry text-xs font-bold text-masi">
                      {profile?.profileId || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="font-telemetry text-[10px] text-rudraksha">Verified Login Email</div>
                    <div className="font-telemetry text-xs font-bold text-masi">
                      {profile?.loginEmail || '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded border border-rudraksha/30 bg-shweta px-2.5 py-1.5 text-xs text-masi focus:border-terracotta focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full rounded border border-rudraksha/30 bg-shweta px-2.5 py-1.5 text-xs text-masi focus:border-terracotta focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Git Author Name
                  </label>
                  <input
                    type="text"
                    value={gitAuthorName}
                    onChange={(e) => setGitAuthorName(e.target.value)}
                    className="w-full rounded border border-rudraksha/30 bg-shweta px-2.5 py-1.5 text-xs text-masi focus:border-terracotta focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Git Author Email
                  </label>
                  <input
                    type="email"
                    value={gitAuthorEmail}
                    onChange={(e) => setGitAuthorEmail(e.target.value)}
                    className="w-full rounded border border-rudraksha/30 bg-shweta px-2.5 py-1.5 text-xs text-masi focus:border-terracotta focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Default Project Scope
                  </label>
                  <input
                    type="text"
                    list="yantra-profile-projects"
                    value={defaultProject}
                    onChange={(e) => setDefaultProject(e.target.value)}
                    className="w-full rounded border border-rudraksha/30 bg-shweta px-2.5 py-1.5 text-xs text-masi focus:border-terracotta focus:outline-none"
                  />
                  <datalist id="yantra-profile-projects">
                    {Array.from(new Set(['sutra-intranet', ...projectSlugs])).map((slug) => (
                      <option key={slug} value={slug} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Default Intelligence Bucket
                  </label>
                  <select
                    value={defaultBucket}
                    onChange={(e) => setDefaultBucket(e.target.value === 'openrouter' ? 'openrouter' : 'ultra')}
                    className="w-full rounded border border-rudraksha/30 bg-shweta px-2.5 py-1.5 text-xs text-masi focus:border-terracotta focus:outline-none"
                  >
                    <option value="ultra">Ultra Bucket (Gemini)</option>
                    <option value="openrouter">OpenRouter (Multi-Model)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-rudraksha/15 pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded border border-rudraksha/25 bg-shweta px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-rudraksha hover:border-masi hover:text-masi"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded bg-masi px-4 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Profile
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
