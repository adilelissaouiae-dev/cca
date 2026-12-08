import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NewsArticle } from '../types/club';
import { sanitizeImageUrl } from '../utils/security';
import { ResilientImage } from './ResilientImage';

interface ArticleModalProps {
  article: NewsArticle | null;
  onClose: () => void;
}

export function ArticleModal({ article, onClose }: ArticleModalProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Reset active image when article changes
  useEffect(() => {
    setActiveImageIdx(0);
  }, [article?.id]);

  useEffect(() => {
    if (!article) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [article, onClose]);

  if (!article) return null;

  // Aggregate all safe photos for this article
  const allImages = Array.from(
    new Set(
      [article.image, ...(article.images || [])]
        .map(sanitizeImageUrl)
        .filter((u): u is string => Boolean(u))
    )
  );

  const currentImage = allImages[activeImageIdx] || allImages[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#140407]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
    >
      <article
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-neutral-200 rounded-2xl shadow-xl flex flex-col justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-white/95 backdrop-blur-xs border-b border-neutral-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#C8102E] bg-red-50 px-2.5 py-1 rounded-md">
              {article.category}
            </span>
            <span className="text-xs text-neutral-500">
              {article.date} · {article.readTime}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المقال"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#171717] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Article Photos Showcase / Gallery */}
        {currentImage && (
          <div className="space-y-2 bg-neutral-900">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-neutral-900">
              <ResilientImage
                src={currentImage}
                alt={article.title}
                className="w-full h-full object-contain"
                fallbackTitle={article.title}
              />

              {allImages.length > 1 && (
                <>
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold text-white bg-black/60 backdrop-blur-xs flex items-center gap-1.5 font-mono">
                    <Images className="w-3.5 h-3.5" />
                    <span>
                      {activeImageIdx + 1} / {allImages.length}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev === 0 ? allImages.length - 1 : prev - 1))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white inline-flex items-center justify-center cursor-pointer"
                    aria-label="الصورة السابقة"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev + 1) % allImages.length)
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white inline-flex items-center justify-center cursor-pointer"
                    aria-label="الصورة التالية"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails row if multiple photos attached */}
            {allImages.length > 1 && (
              <div className="p-3 bg-neutral-950/80 flex items-center gap-2 overflow-x-auto border-t border-white/10">
                {allImages.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`relative w-16 h-11 rounded-md overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      activeImageIdx === idx
                        ? 'border-[#C8102E] scale-105'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt=""
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="w-full h-full object-cover select-none"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-5">
          <h2
            id="article-modal-title"
            className="font-display text-2xl font-bold text-[#171717] leading-snug"
          >
            {article.title}
          </h2>
          <div className="space-y-4 text-sm sm:text-base text-neutral-700 leading-relaxed">
            {article.body.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </div>
      </article>
    </div>
  );
}
