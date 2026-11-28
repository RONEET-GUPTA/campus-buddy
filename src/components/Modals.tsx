import React, {useState} from 'react';
import {CATEGORY_CONFIG, CATEGORY_LIST} from '../data/categories';
import {CampusEvent, EventCategory, SiteBranding} from '../types';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({title, subtitle, onClose, children}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/35 backdrop-blur-sm"
    onClick={onClose}
  >
    <div
      className="w-full max-w-lg rounded-2xl bg-surface-container-lowest/95 backdrop-blur-xl shadow-2xl border border-white p-6 max-h-[90vh] overflow-y-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-outline-variant/40">
        <div>
          <h3 className="text-headline-sm font-bold text-on-surface">{title}</h3>
          {subtitle && <p className="text-body-sm text-on-surface-variant mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          aria-label="Close modal"
          onClick={onClose}
          className="p-1.5 rounded-full text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
      </div>
      <div className="pt-4">{children}</div>
    </div>
  </div>
);

/* 1. Brand / Site Name & Tagline Editor */
export const BrandEditorModal: React.FC<{
  branding: SiteBranding;
  onSave: (next: SiteBranding) => void;
  onClose: () => void;
}> = ({branding, onSave, onClose}) => {
  const [name, setName] = useState(branding.name);
  const [tagline, setTagline] = useState(branding.tagline);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim() || 'Site Name (TBD)',
      tagline: tagline.trim() || 'Tagline to be decided',
    });
    onClose();
  };

  return (
    <ModalShell
      title="Website Name & Tagline"
      subtitle="Set your project's official name and tagline (or leave as TBD)"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-label-md font-semibold text-on-surface mb-1">
            Website Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Site Name (TBD)"
            className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div>
          <label className="block text-label-md font-semibold text-on-surface mb-1">Tagline</label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="e.g., Tagline to be decided"
            className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold cursor-pointer"
          >
            Save Branding
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* 2. Add / Edit Real Event Modal */
export const EventFormModal: React.FC<{
  initialEvent?: CampusEvent | null;
  onSave: (data: Omit<CampusEvent, 'id' | 'createdBy' | 'bookmarked' | 'createdAt'>) => void;
  onClose: () => void;
}> = ({initialEvent, onSave, onClose}) => {
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [category, setCategory] = useState<EventCategory>(initialEvent?.category ?? 'state');
  const [date, setDate] = useState(initialEvent?.date ?? '');
  const [time, setTime] = useState(initialEvent?.time ?? '');
  const [location, setLocation] = useState(initialEvent?.location ?? '');
  const [organizer, setOrganizer] = useState(initialEvent?.organizer ?? '');
  const [linkUrl, setLinkUrl] = useState(initialEvent?.linkUrl ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [onRadar, setOnRadar] = useState(initialEvent?.onRadar ?? true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date.trim() || !description.trim()) return;
    onSave({
      title: title.trim(),
      category,
      date: date.trim(),
      time: time.trim() || undefined,
      location: location.trim() || undefined,
      organizer: organizer.trim() || undefined,
      linkUrl: linkUrl.trim() || undefined,
      description: description.trim(),
      onRadar,
    });
    onClose();
  };

  return (
    <ModalShell
      title={initialEvent ? 'Edit Event or Alert' : 'Add Real Event or Alert'}
      subtitle="Choose a category and enter your verified details"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-label-md font-semibold text-on-surface mb-1.5">
            Category
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATEGORY_LIST.map((cat) => {
              const selected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-left text-label-md font-semibold transition-all cursor-pointer ${
                    selected
                      ? CATEGORY_CONFIG[cat.id].activeTabClass
                      : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      selected ? 'bg-white' : cat.dotClass
                    }`}
                  />
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-label-md font-semibold text-on-surface mb-1">
            Title *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event or notice title"
            className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-label-md font-semibold text-on-surface mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div>
            <label className="block text-label-md font-semibold text-on-surface mb-1">
              Time (optional)
            </label>
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="e.g., 10:00 AM – 12:00 PM"
              className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-label-md font-semibold text-on-surface mb-1">
              Location (optional)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Hall, room, or online link"
              className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div>
            <label className="block text-label-md font-semibold text-on-surface mb-1">
              Department / Organizer (optional)
            </label>
            <input
              type="text"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="Issuing office or club"
              className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>

        <div>
          <label className="block text-label-md font-semibold text-on-surface mb-1">
            Description *
          </label>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Key details, instructions, or eligibility..."
            className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <div>
          <label className="block text-label-md font-semibold text-on-surface mb-1">
            Reference Link (optional)
          </label>
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low text-body-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <label className="flex items-center gap-2.5 text-body-sm text-on-surface cursor-pointer">
          <input
            type="checkbox"
            checked={onRadar}
            onChange={(e) => setOnRadar(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span>Pin to Schedule Radar</span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-label-lg font-semibold cursor-pointer"
          >
            {initialEvent ? 'Save Changes' : 'Publish Event'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
