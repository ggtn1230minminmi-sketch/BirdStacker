import { useState } from 'react';
import { ImageOff, X } from 'lucide-react';

interface PhotoStripProps {
  photos: string[];
  onOpenLightbox: (index: number) => void;
  onDeletePhoto: (index: number) => void;
}

function PhotoThumb({
  src,
  index,
  onOpen,
  onDelete,
}: {
  src: string;
  index: number;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
      {failed ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 bg-slate-100 p-1">
          <ImageOff className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">読込不可</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          className="w-full h-full block focus-visible:outline-2 focus-visible:outline-[#214e39]"
          aria-label={`現地写真 ${index + 1} を拡大`}
        >
          <img
            src={src}
            alt={`現地写真 ${index + 1}`}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover"
          />
        </button>
      )}
      <button
        type="button"
        onClick={(ev) => {
          ev.stopPropagation();
          onDelete();
        }}
        aria-label={`写真 ${index + 1} を削除`}
        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/75 hover:bg-black text-white flex items-center justify-center transition"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function PhotoStrip({ photos, onOpenLightbox, onDeletePhoto }: PhotoStripProps) {
  if (!photos || photos.length === 0) return null;

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {photos.map((src, idx) => (
        <PhotoThumb
          key={`${idx}_${src.slice(0, 24)}`}
          src={src}
          index={idx}
          onOpen={() => onOpenLightbox(idx)}
          onDelete={() => onDeletePhoto(idx)}
        />
      ))}
    </div>
  );
}
