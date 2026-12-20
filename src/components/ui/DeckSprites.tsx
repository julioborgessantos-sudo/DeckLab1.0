import { HelpCircle, Layers } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  getLimitlessSpriteUrl,
  resolveDeckSpriteSlugs,
} from '../../utils/pokemonSprites';

interface DeckSpritesProps {
  name: string;
  archetype?: string;
  cardList?: string;
  isUnknown?: boolean;
  size?: 'sm' | 'md';
}

function SpriteThumb({
  slug,
  sizeClass,
  hideOnError = false,
}: {
  slug: string;
  sizeClass: string;
  hideOnError?: boolean;
}) {
  const [activeSlug, setActiveSlug] = useState(slug);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setActiveSlug(slug);
    setFailed(false);
  }, [slug]);

  const handleImageError = () => {
    if (activeSlug.endsWith('-mega')) {
      setActiveSlug(activeSlug.replace(/-mega$/, ''));
      return;
    }
    setFailed(true);
  };

  if (failed) {
    if (hideOnError) {
      return null;
    }
    return (
      <span
        aria-hidden="true"
        className={`${sizeClass} inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300`}
      >
        {slug.slice(0, 2)}
      </span>
    );
  }

  return (
    <img
      src={getLimitlessSpriteUrl(activeSlug)}
      alt=""
      aria-hidden="true"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={handleImageError}
      className={`${sizeClass} object-contain pixel-sprite select-none shrink-0`}
    />
  );
}

export function DeckSprites({
  name,
  archetype,
  cardList,
  isUnknown = false,
  size = 'sm',
}: DeckSpritesProps) {
  const slugs = useMemo(() => {
    if (isUnknown) return [];
    return resolveDeckSpriteSlugs(name, archetype, cardList);
  }, [name, archetype, cardList, isUnknown]);

  const sizeClass =
    size === 'md' ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-6 w-6 sm:h-7 sm:w-7';

  if (isUnknown) {
    return (
      <span
        aria-hidden="true"
        className={`${sizeClass} inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0`}
      >
        <HelpCircle className="h-4 w-4" />
      </span>
    );
  }

  if (slugs.length === 0) {
    return (
      <span
        aria-hidden="true"
        className={`${sizeClass} inline-flex items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0`}
      >
        <Layers className="h-4 w-4" />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center -space-x-1 shrink-0">
      {slugs.map((slug, index) => (
        <SpriteThumb
          key={slug}
          slug={slug}
          sizeClass={sizeClass}
          hideOnError={index > 0}
        />
      ))}
    </span>
  );
}
