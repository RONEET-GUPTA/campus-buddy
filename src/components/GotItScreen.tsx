import React, {useCallback, useEffect, useState} from 'react';
import {apiRequest} from '../lib/api';
import {AuthUser, LostFoundClaim, LostFoundItem} from '../types';

interface GotItScreenProps {
  user: AuthUser;
  onToast: (msg: string) => void;
}

export const GotItScreen: React.FC<GotItScreenProps> = ({user, onToast}) => {
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [myClaims, setMyClaims] = useState<LostFoundClaim[]>([]);
  const [staffClaims, setStaffClaims] = useState<LostFoundClaim[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'lost' | 'found'>('all');
  const [loading, setLoading] = useState(true);

  // Post Item Modal State
  const [showPostForm, setShowPostForm] = useState(false);
  const [itemType, setItemType] = useState<'lost' | 'found'>('found');
  const [category, setCategory] = useState('Accessories');
  const [title, setTitle] = useState('');
  const [publicSummary, setPublicSummary] = useState('');
  const [hiddenTraits, setHiddenTraits] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');

  // Claim Modal State
  const [claimingItem, setClaimingItem] = useState<LostFoundItem | null>(null);
  const [claimDesc, setClaimDesc] = useState('');
  const [claimFeedback, setClaimFeedback] = useState<{
    decision: string;
    reason: string;
    score: number;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{items: LostFoundItem[]; myClaims: LostFoundClaim[]}>(
        '/api/got-it',
      );
      setItems(res.items);
      setMyClaims(res.myClaims);

      if (user.role === 'staff') {
        const staffRes = await apiRequest<{claims: LostFoundClaim[]}>('/api/got-it/claims');
        setStaffClaims(staffRes.claims);
      }
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Unable to load Got It items.');
    } finally {
      setLoading(false);
    }
  }, [user.role, onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/got-it', {
        method: 'POST',
        body: JSON.stringify({
          itemType,
          category,
          title,
          publicSummary,
          hiddenTraits,
          location,
          date,
        }),
      });
      setTitle('');
      setPublicSummary('');
      setHiddenTraits('');
      setLocation('');
      setDate('');
      setShowPostForm(false);
      onToast('Posted item to Got It Lost & Found.');
      loadData();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Could not post item.');
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimingItem) return;
    setClaimFeedback(null);
    try {
      const res = await fetch(`/api/got-it/${claimingItem.id}/claim`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'X-Requested-With': 'fetch'},
        credentials: 'same-origin',
        body: JSON.stringify({description: claimDesc}),
      });
      const data = (await res.json()) as {
        evaluation?: {decision: string; reason: string; score: number};
        error?: string;
      };
      if (data.evaluation) {
        setClaimFeedback(data.evaluation);
        if (data.evaluation.decision !== 'rejected') {
          onToast('Claim queued for staff verification.');
          loadData();
        }
      } else if (data.error) {
        onToast(data.error);
      }
    } catch {
      onToast('Could not submit verification claim.');
    }
  };

  const handleStaffReview = async (claimId: string, status: 'approved' | 'rejected') => {
    try {
      await apiRequest(`/api/got-it/claims/${claimId}`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      onToast(status === 'approved' ? 'Claim approved and item resolved.' : 'Claim rejected.');
      loadData();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Review action failed.');
    }
  };

  const visibleItems = items.filter((i) => filterType === 'all' || i.itemType === filterType);

  return (
    <div className="flex flex-col gap-space-lg">
      <section className="pt-space-sm flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-on-surface tracking-tight font-extrabold">Got It</h1>
          <p className="text-body-lg text-on-surface-variant mt-1 max-w-2xl">
            Campus Lost &amp; Found board with private trait verification and staff release review.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowPostForm((p) => !p)}
          className="px-4 py-2.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold shadow-sm flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md">add</span>
          <span>{showPostForm ? 'Close Form' : 'Report Lost / Found'}</span>
        </button>
      </section>

      {showPostForm && (
        <form onSubmit={handleCreateItem} className="rounded-xl mirror-card p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-label-sm font-bold text-on-surface mb-1">Type</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as 'lost' | 'found')}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
              >
                <option value="found">Found Item</option>
                <option value="lost">Lost Item</option>
              </select>
            </div>
            <div>
              <label className="block text-label-sm font-bold text-on-surface mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Wallet, Keys, Electronics..."
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
              />
            </div>
            <div>
              <label className="block text-label-sm font-bold text-on-surface mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-label-sm font-bold text-on-surface mb-1">
                Item Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Short public item title"
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
              />
            </div>
            <div>
              <label className="block text-label-sm font-bold text-on-surface mb-1">
                Location *
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Building or room"
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-label-sm font-bold text-on-surface mb-1">
              Public Summary *
            </label>
            <input
              type="text"
              required
              value={publicSummary}
              onChange={(e) => setPublicSummary(e.target.value)}
              placeholder="Visible description (without revealing secret verification details)"
              className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
            />
          </div>

          <div>
            <label className="block text-label-sm font-bold text-on-surface mb-1">
              Private Verification Traits * (Hidden from public board)
            </label>
            <input
              type="text"
              required
              value={hiddenTraits}
              onChange={(e) => setHiddenTraits(e.target.value)}
              placeholder="Unique contents, brand, sticker, engraving, or serial clues..."
              className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-label-lg font-semibold cursor-pointer"
            >
              Publish Item
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        {(['all', 'found', 'lost'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-4 py-1.5 rounded-lg text-label-md font-bold capitalize transition-all cursor-pointer ${
              filterType === t
                ? 'bg-primary-container text-on-primary shadow-sm'
                : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
            }`}
          >
            {t === 'all' ? `All Items (${items.length})` : t}
          </button>
        ))}
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="rounded-xl mirror-card p-8 text-center text-body-sm text-on-surface-variant">
          Loading Got It board...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-xl mirror-card p-10 text-center">
          <h2 className="text-headline-sm font-bold text-on-surface">
            No Lost &amp; Found items posted yet
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Report a lost or found item above. Verification traits stay private and are checked
            server-side when someone submits a claim.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
          {visibleItems.map((item) => {
            const typeBadge =
              item.itemType === 'found'
                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                : 'bg-rose-100 text-rose-900 border border-rose-300';
            const statusLabel =
              item.status === 'resolved'
                ? 'Resolved'
                : item.status === 'pending_review'
                  ? 'Pending Staff Review'
                  : 'Open';

            return (
              <div key={item.id} className="rounded-xl mirror-card p-6 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className={`px-3 py-0.5 rounded-full text-label-sm font-bold uppercase ${typeBadge}`}>
                    {item.itemType} · {item.category}
                  </span>
                  <span className="text-label-sm font-semibold text-on-surface-variant">
                    {statusLabel}
                  </span>
                </div>

                <div>
                  <h3 className="text-headline-sm font-bold text-on-surface">{item.title}</h3>
                  <p className="text-body-sm text-on-surface-variant mt-1">{item.publicSummary}</p>
                </div>

                <div className="pt-2 border-t border-outline-variant/25 flex items-center justify-between gap-2 text-label-sm text-on-surface-variant">
                  <span>
                    {item.location} · {item.date}
                  </span>
                  {item.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => {
                        setClaimingItem(item);
                        setClaimDesc('');
                        setClaimFeedback(null);
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-md font-semibold cursor-pointer"
                    >
                      Verify &amp; Claim
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* My Claims Status */}
      {myClaims.length > 0 && (
        <section className="rounded-xl mirror-card p-6">
          <h2 className="text-headline-sm font-bold text-on-surface mb-3">Your Submitted Claims</h2>
          <div className="space-y-2.5">
            {myClaims.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-lg bg-surface-container-low/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-body-sm font-semibold text-on-surface">{c.claimDescription}</p>
                  <p className="text-label-sm text-on-surface-variant mt-0.5">{c.reason}</p>
                </div>
                <span className="text-label-sm font-bold capitalize shrink-0 text-primary">
                  {c.staffStatus} (Match {c.score}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Staff Verification Panel */}
      {user.role === 'staff' && (
        <section className="rounded-xl mirror-card p-6">
          <h2 className="text-headline-sm font-bold text-on-surface mb-1">
            Staff Verification Panel
          </h2>
          <p className="text-body-sm text-on-surface-variant mb-4">
            Compare claimant descriptions against hidden verification traits before releasing items.
          </p>
          {staffClaims.length === 0 ? (
            <p className="text-body-sm text-on-surface-variant">No claims in queue yet.</p>
          ) : (
            <div className="space-y-3">
              {staffClaims.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-surface-container-low/80 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-title-md font-bold text-on-surface">
                        {c.itemTitle}
                      </span>
                      <span className="text-label-sm font-bold text-primary">
                        Match Score: {c.score}% ({c.decision})
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface">
                      <strong>Claimant ({c.claimantName}):</strong> {c.claimDescription}
                    </p>
                    <p className="text-label-sm text-on-surface-variant">
                      <strong>Private Traits:</strong> {c.itemHiddenTraits}
                    </p>
                  </div>

                  {c.staffStatus === 'pending' ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStaffReview(c.id, 'approved')}
                        className="px-3.5 py-2 rounded-lg bg-secondary text-on-secondary text-label-md font-semibold cursor-pointer"
                      >
                        Approve &amp; Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStaffReview(c.id, 'rejected')}
                        className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span className="text-label-md font-bold capitalize text-secondary shrink-0">
                      {c.staffStatus}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Claim Verification Modal */}
      {claimingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/35 backdrop-blur-sm"
          onClick={() => setClaimingItem(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-surface-container-lowest/95 backdrop-blur-xl shadow-2xl border border-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-headline-sm font-bold text-on-surface">
              Verify Ownership: {claimingItem.title}
            </h3>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Describe specific identifying details (contents, brand, stickers, serial clues). Vague
              claims are automatically rejected.
            </p>

            <form onSubmit={handleSubmitClaim} className="mt-4 space-y-4">
              <textarea
                rows={3}
                required
                value={claimDesc}
                onChange={(e) => setClaimDesc(e.target.value)}
                placeholder="Enter specific identifying traits..."
                className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />

              {claimFeedback && (
                <div
                  className={`p-3 rounded-lg text-body-sm ${
                    claimFeedback.decision === 'rejected'
                      ? 'bg-error-container text-on-error-container'
                      : 'bg-secondary-fixed/60 text-on-secondary-fixed'
                  }`}
                >
                  <strong>
                    {claimFeedback.decision === 'rejected'
                      ? 'Claim Rejected'
                      : `Matched (${claimFeedback.score}%)`}
                    :
                  </strong>{' '}
                  {claimFeedback.reason}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClaimingItem(null)}
                  className="px-4 py-2 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold cursor-pointer"
                >
                  Submit Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
