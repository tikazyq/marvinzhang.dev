import React from 'react';

export const categories = ['essays', 'engineering', 'guides'] as const;
export type Category = typeof categories[number];

export const categoryLabels = {
  en: {all: 'All', essays: 'Essays', engineering: 'Engineering', guides: 'Guides'},
  zh: {all: '全部', essays: '思考', engineering: '工程', guides: '实战'},
};

export function isCategory(value: unknown): value is Category {
  return categories.some(category => category === value);
}

export function CategoryPill({category, locale}: {category: Category; locale: keyof typeof categoryLabels}) {
  return (
    <span className={`blog-category-pill blog-category-pill--${category}`}>
      {categoryLabels[locale][category]}
    </span>
  );
}
