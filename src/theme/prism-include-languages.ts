import prismIncludeLanguages from '@theme-original/prism-include-languages';

const includeLanguages: typeof prismIncludeLanguages = (prism) => {
  prismIncludeLanguages(prism);

  // Unified hunk headers may include a section name after the second @@.
  // The file and index lines have no prefix in Prism's default diff grammar.
  prism.languages.diff.coord = [
    /^(?:\*{3}|-{3}|\+{3}).*$/m,
    /^@@.*?@@.*$/m,
    /^(?:diff --git |index ).*$/m,
    /^\d.*$/m,
  ];
};

export default includeLanguages;
