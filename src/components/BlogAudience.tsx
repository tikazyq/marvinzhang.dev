import React from 'react';

export const audiences = ['general', 'technical'] as const;
export type Audience = typeof audiences[number];

export const audienceLabels = {
  en: {all: 'All', general: 'General', technical: 'Technical'},
  zh: {all: '全部', general: '通俗', technical: '技术'},
};

export function isAudience(value: unknown): value is Audience {
  return value === 'general' || value === 'technical';
}

export function AudiencePill({audience, locale}: {audience: Audience; locale: keyof typeof audienceLabels}) {
  return (
    <span className={`blog-audience-pill blog-audience-pill--${audience}`}>
      {audienceLabels[locale][audience]}
    </span>
  );
}
